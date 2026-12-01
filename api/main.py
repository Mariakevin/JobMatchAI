from __future__ import annotations

import logging
import math
import os
import threading
import time
from collections import deque
from typing import Any, Optional, Union

from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.encoders import jsonable_encoder
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from starlette.concurrency import run_in_threadpool
from starlette.responses import JSONResponse

from api.internship_parser import parse_internship
from api.matcher import rank_internships
from api.models import (
    InternshipDetail,
    StudentProfile,
)
from api.orchestrator import orchestrate_matching
from api.resume_parser import (
    MAX_RESUME_SIZE,
    extract_file_text,
    parse_resume,
)

logger = logging.getLogger(__name__)

MAX_TEXT_LENGTH = 60_000
MAX_REQUEST_BODY = 6 * 1024 * 1024

app = FastAPI(
    title="JobMatch AI API",
    version="0.2.0",
    description="Student-side internship decision-support and eligibility assistant.",
)

# ---------------------------------------------------------------------------
# Request body size cap (DoS protection)
# ---------------------------------------------------------------------------


def _too_large_response() -> JSONResponse:
    return JSONResponse(
        status_code=413,
        content={"detail": f"Request body exceeds {MAX_REQUEST_BODY} bytes."},
    )


@app.middleware("http")
async def limit_request_body_size(request: Request, call_next: Any) -> Any:
    """Reject request bodies larger than MAX_REQUEST_BODY.

    If Content-Length is present it is checked first; when the length is
    unknown (e.g. chunked transfer), the stream is read up to MAX_REQUEST_BODY+1
    bytes and rejected, then replayed to the downstream app.
    """
    content_length = request.headers.get("content-length")
    length_known_within_limit = False
    if content_length is not None:
        try:
            declared_length = int(content_length)
        except ValueError:
            declared_length = -1
        if declared_length > MAX_REQUEST_BODY:
            return _too_large_response()
        # Negative/unparseable length is treated as unknown.
        length_known_within_limit = declared_length >= 0

    if not length_known_within_limit:
        # Unknown length: read the stream up to MAX_REQUEST_BODY+1 and reject.
        body = bytearray()
        async for chunk in request.stream():
            body.extend(chunk)
            if len(body) > MAX_REQUEST_BODY:
                return _too_large_response()
        # Replay the captured body to downstream handlers.
        request._body = bytes(body)  # noqa: SLF001

    return await call_next(request)


# ---------------------------------------------------------------------------
# Per-IP sliding-window rate limiting (thread-safe, in-memory)
# ---------------------------------------------------------------------------

RATE_LIMIT_METHODS = frozenset({"POST", "PUT", "DELETE"})
RATE_LIMIT_PREFIX = "/api/"
RATE_LIMIT_EXEMPT_PATHS = frozenset({"/api/health", "/health"})
RATE_LIMIT_WINDOW_SECONDS = 60.0
DEFAULT_RATE_LIMIT_PER_MIN = 120
MAX_TRACKED_RATE_LIMIT_KEYS = 4096
RATE_LIMIT_ENV_VAR = "JOBMATCH_RATE_LIMIT_PER_MIN"


class SlidingWindowRateLimiter:
    """Thread-safe per-key sliding-window rate limiter."""

    def __init__(self, window_seconds: float = RATE_LIMIT_WINDOW_SECONDS) -> None:
        self._window_seconds = window_seconds
        self._lock = threading.Lock()
        self._hits: dict[str, deque[float]] = {}

    def _evict_for_new_key(self, cutoff: float) -> None:
        """Bound the key map; called with self._lock held."""
        if len(self._hits) < MAX_TRACKED_RATE_LIMIT_KEYS:
            return
        stale = [
            key
            for key, window in self._hits.items()
            if not window or window[-1] <= cutoff
        ]
        for key in stale:
            del self._hits[key]
        while len(self._hits) >= MAX_TRACKED_RATE_LIMIT_KEYS:
            oldest_key = min(self._hits, key=lambda key: self._hits[key][-1])
            del self._hits[oldest_key]

    def check(
        self, key: str, limit: int, now: Optional[float] = None
    ) -> tuple[bool, float]:
        """Return (allowed, retry_after_seconds)."""
        if now is None:
            now = time.monotonic()
        cutoff = now - self._window_seconds
        with self._lock:
            window = self._hits.get(key)
            if window is None:
                self._evict_for_new_key(cutoff)
                window = deque()
                self._hits[key] = window
            while window and window[0] <= cutoff:
                window.popleft()
            if len(window) >= limit:
                retry_after = self._window_seconds - (now - window[0])
                retry_after = max(0.0, retry_after)
                return False, retry_after
            window.append(now)
            return True, 0.0


_rate_limiter = SlidingWindowRateLimiter()


def _rate_limit_per_min() -> int:
    raw = os.environ.get(RATE_LIMIT_ENV_VAR)
    if raw is None or raw.strip() == "":
        return DEFAULT_RATE_LIMIT_PER_MIN
    try:
        return int(raw.strip())
    except ValueError as error:
        raise ValueError(
            f"Invalid {RATE_LIMIT_ENV_VAR} value: {raw.strip()!r}"
        ) from error


@app.middleware("http")
async def rate_limit(request: Request, call_next: Any) -> Any:
    """Per-IP sliding-window rate limit for mutating /api/* requests."""
    limit = _rate_limit_per_min()
    path = request.url.path
    if (
        limit > 0
        and request.method in RATE_LIMIT_METHODS
        and path.startswith(RATE_LIMIT_PREFIX)
        and path not in RATE_LIMIT_EXEMPT_PATHS
    ):
        client_ip = request.client.host if request.client else "unknown"
        allowed, retry_after = _rate_limiter.check(client_ip, limit)
        if not allowed:
            retry_after_seconds = max(1, math.ceil(retry_after))
            return JSONResponse(
                status_code=429,
                content={"detail": "Rate limit exceeded. Try again later."},
                headers={"Retry-After": str(retry_after_seconds)},
            )

    return await call_next(request)


# CORS is registered last so it stays the outermost middleware (unchanged config).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allow_headers=["*"],
)


class InternshipInput(BaseModel):
    id: Optional[str] = None
    title: str = Field(min_length=1, max_length=200)
    company: str = Field(default="", max_length=200)
    description: str = Field(min_length=1, max_length=20000)
    source_url: Optional[str] = None


class LegacyMatchRequest(BaseModel):
    resume_text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)
    internships: list[InternshipInput] = Field(min_length=1, max_length=20)


class StructuredMatchRequest(BaseModel):
    profile: StudentProfile
    internships: list[InternshipDetail] = Field(min_length=1, max_length=20)


class TextParseRequest(BaseModel):
    text: str = Field(min_length=1, max_length=MAX_TEXT_LENGTH)


class InternshipParseRequest(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    company: str = Field(default="", max_length=200)
    description: str = Field(min_length=1, max_length=20000)
    source_url: Optional[str] = None


def _ensure_text_length(text: str) -> None:
    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(
            status_code=422,
            detail=(
                f"Resume text exceeds {MAX_TEXT_LENGTH:,} characters. "
                "Please upload a shorter resume or paste only the relevant sections."
            ),
        )


# ---------------------------------------------------------------------------
# JSON-safe validation errors (non-finite numbers cannot be serialized)
# ---------------------------------------------------------------------------


def _json_safe_numbers(value: Any) -> Any:
    """Return a copy of value with non-finite floats replaced by string markers."""
    if isinstance(value, float):
        if math.isnan(value):
            return "NaN"
        if math.isinf(value):
            return "Infinity" if value > 0 else "-Infinity"
        return value
    if isinstance(value, dict):
        return {key: _json_safe_numbers(item) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [_json_safe_numbers(item) for item in value]
    return value


@app.exception_handler(RequestValidationError)
async def handle_request_validation_error(
    request: Request, exc: RequestValidationError
) -> JSONResponse:
    """Return 422 with a payload that never contains non-finite floats.

    Pydantic rejects NaN/Infinity for constrained numbers, but its error payload
    echoes the offending input. Starlette serializes JSON with allow_nan=False,
    so that raw value would turn the expected 422 into a 500.
    """
    try:
        errors = jsonable_encoder(exc.errors())
    except Exception:
        logger.exception(
            "Failed to encode validation errors while processing %s",
            request.url.path,
        )
        errors = [{"msg": "Invalid request."}]
    return JSONResponse(
        status_code=422,
        content={"detail": _json_safe_numbers(errors)},
    )


@app.exception_handler(Exception)
async def handle_unexpected_exception(request: Request, exc: Exception) -> JSONResponse:
    logger.error(
        "Unhandled server error while processing %s",
        request.url.path,
        exc_info=exc,
    )
    return JSONResponse(status_code=500, content={"detail": "Internal server error."})


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "version": "0.2.0"}


@app.get("/health")
def health_alias() -> dict[str, str]:
    return health()


@app.post("/api/resume/extract")
async def extract_resume(file: UploadFile = File(...)) -> dict[str, Any]:
    filename = file.filename or ""
    try:
        content = await file.read(MAX_RESUME_SIZE + 1)
        text = await run_in_threadpool(extract_file_text, filename, content)
        _ensure_text_length(text)
        profile = await run_in_threadpool(parse_resume, text)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to parse uploaded resume '%s'", filename)
        raise HTTPException(
            status_code=422, detail="Could not parse the uploaded resume."
        ) from error

    return {
        "text": text,
        "filename": filename,
        "structured_profile": profile.model_dump(),
    }


@app.post("/api/resume/parse-text")
def parse_resume_text(request: TextParseRequest) -> dict[str, Any]:
    try:
        _ensure_text_length(request.text)
        profile = parse_resume(request.text)
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to parse resume text")
        raise HTTPException(
            status_code=422, detail="Could not parse the provided resume text."
        ) from error

    return {
        "structured_profile": profile.model_dump(),
    }


@app.post("/api/internship/extract")
def extract_internship_details(request: InternshipParseRequest) -> dict[str, Any]:
    try:
        detail = parse_internship(
            title=request.title,
            description=request.description,
            company=request.company,
            source_url=request.source_url,
        )
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to parse internship details")
        raise HTTPException(
            status_code=422, detail="Could not parse the internship details."
        ) from error

    return {
        "internship": detail.model_dump(),
    }


@app.post("/api/internship/extract-file")
async def extract_internship_from_file(
    file: UploadFile = File(...),
    title: Optional[str] = Form(default=None),
) -> dict[str, Any]:
    """Extract internship details from an uploaded .txt/.pdf/.docx file."""
    filename = file.filename or ""
    try:
        content = await file.read(MAX_RESUME_SIZE + 1)
        text = await run_in_threadpool(extract_file_text, filename, content)
        _ensure_text_length(text)
        if not text or not text.strip():
            raise HTTPException(
                status_code=422, detail="No readable text found in document."
            )

        # Title: explicit value, else first non-empty line, else default.
        chosen_title = (title or "").strip()
        if not chosen_title:
            first_line = next(
                (ln.strip() for ln in text.splitlines() if ln.strip()), ""
            )
            chosen_title = first_line[:200].strip()
        chosen_title = chosen_title or "Internship Position"

        detail = await run_in_threadpool(
            parse_internship,
            chosen_title,
            text.strip()[:20000],
            "",
            None,
            "0",
        )
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to parse uploaded internship file '%s'", filename)
        raise HTTPException(
            status_code=422, detail="Could not parse the uploaded internship file."
        ) from error

    return {
        "internship": detail.model_dump(),
        "text": text,
        "filename": filename,
    }


@app.post("/api/match")
def match(request: Union[StructuredMatchRequest, LegacyMatchRequest]) -> dict[str, Any]:
    try:
        if isinstance(request, StructuredMatchRequest):
            response = orchestrate_matching(request.profile, request.internships)
            return response.model_dump()

        # Legacy request handling
        raw_internships = [
            internship.model_dump() for internship in request.internships
        ]
        # rank_internships already parses and orchestrates the same inputs.
        return rank_internships(request.resume_text, raw_internships).to_payload()
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to complete internship matching")
        raise HTTPException(
            status_code=500, detail="Could not complete matching."
        ) from error


@app.post("/api/reanalyze")
def reanalyze(request: StructuredMatchRequest) -> dict[str, Any]:
    try:
        response = orchestrate_matching(request.profile, request.internships)
        return response.model_dump()
    except HTTPException:
        raise
    except Exception as error:
        logger.exception("Failed to complete re-analysis")
        raise HTTPException(
            status_code=500, detail="Could not complete analysis."
        ) from error
