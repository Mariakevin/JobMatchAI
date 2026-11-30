"""Regression tests: P1-4 body caps + rate limiting, P2-9 magic/zip-safety,
P2-10 stipend/duration/risk edges, P2-7 internship file upload,
START-DATE product fit."""

import asyncio
import os
import threading
import unittest
import zipfile
from io import BytesIO

from fastapi import HTTPException
from pydantic import ValidationError

from api.fit_scorer import calculate_practical_fit
from api.internship_parser import analyze_listing_risks, parse_internship
from api.main import (
    MAX_REQUEST_BODY,
    SlidingWindowRateLimiter,
    extract_internship_from_file,
    limit_request_body_size,
    rate_limit,
    _rate_limit_per_min,
)
from api.models import (
    EligibilityCondition,
    InternshipDetail,
    StudentPreferences,
    StudentProfile,
    WorkMode,
)
from api.resume_parser import extract_file_text


class _MockUpload:
    def __init__(self, filename: str, content: bytes) -> None:
        self.filename = filename
        self._content = content

    async def read(self, size: int = -1) -> bytes:
        if size is None or size < 0:
            return self._content
        return self._content[:size]


# ---------------------------------------------------------------------------
# P2-10: stipend bare amounts + ranges
# ---------------------------------------------------------------------------


class StipendEdgeTests(unittest.TestCase):
    def test_bare_amount_with_stipend_naming_and_period(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: 10,000 per month. Python."
        )
        self.assertEqual(intern.stipend_amount, 10000.0)
        self.assertEqual(intern.stipend_period, "monthly")
        self.assertFalse(intern.has_contradictions)

    def test_bare_salary_weekly(self) -> None:
        intern = parse_internship(title="Intern", description="Salary 5000 weekly")
        self.assertEqual(intern.stipend_amount, 5000.0)
        self.assertEqual(intern.stipend_period, "weekly")

    def test_bare_pay_per_month(self) -> None:
        intern = parse_internship(title="Intern", description="Pay 1000 per month")
        self.assertEqual(intern.stipend_amount, 1000.0)

    def test_bare_amount_without_stipend_naming_is_not_stipend(self) -> None:
        intern = parse_internship(
            title="Intern", description="The team has 5 members per month. Python."
        )
        self.assertIsNone(intern.stipend_amount)

    def test_bare_amount_without_period_is_not_stipend(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: 10,000. Python."
        )
        self.assertIsNone(intern.stipend_amount)

    def test_years_are_not_amounts(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: 2024 per month. Batch of 2025."
        )
        self.assertIsNone(intern.stipend_amount)
        self.assertFalse(
            any(c.condition_type == "year" for c in intern.eligibility_conditions)
        )

    def test_bare_amount_fee_exclusion_kept(self) -> None:
        intern = parse_internship(
            title="Intern", description="Application fee of 49 is required."
        )
        self.assertIsNone(intern.stipend_amount)

    def test_range_dollar_amounts_single_figure_lower_bound(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: $20,000 - $25,000 per month."
        )
        self.assertEqual(intern.stipend_amount, 20000.0)
        self.assertFalse(
            any("inconsistent" in c.lower() for c in intern.contradiction_details)
        )
        self.assertFalse(intern.has_contradictions)

    def test_range_en_dash(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: $20,000 \u2013 $25,000 per month."
        )
        self.assertEqual(intern.stipend_amount, 20000.0)
        self.assertFalse(intern.has_contradictions)

    def test_range_to(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: $20,000 to $25,000 per month."
        )
        self.assertEqual(intern.stipend_amount, 20000.0)
        self.assertFalse(intern.has_contradictions)

    def test_range_k_suffix_usd(self) -> None:
        intern = parse_internship(title="Intern", description="USD 20k-25k per month.")
        self.assertEqual(intern.stipend_amount, 20000.0)
        self.assertEqual(intern.stipend_currency, "USD")
        self.assertFalse(intern.has_contradictions)

    def test_separate_inconsistent_claims_still_contradict(self) -> None:
        intern = parse_internship(
            title="Intern",
            description="Stipend: $2,000 per month. Stipend: $3,000 per month.",
        )
        self.assertTrue(
            any("inconsistent" in c.lower() for c in intern.contradiction_details)
        )

    def test_currency_amounts_unaffected_by_year_rule(self) -> None:
        intern = parse_internship(
            title="Intern", description="Stipend: $2,000 per month."
        )
        self.assertEqual(intern.stipend_amount, 2000.0)


# ---------------------------------------------------------------------------
# P2-10: duration ranges
# ---------------------------------------------------------------------------


class DurationEdgeTests(unittest.TestCase):
    def test_duration_range_upper_bound(self) -> None:
        intern = parse_internship(title="Intern", description="Duration is 2-3 months.")
        self.assertEqual(intern.duration_months, 3)
        self.assertFalse(
            any("duration" in c.lower() for c in intern.contradiction_details)
        )

    def test_duration_range_to_upper_bound(self) -> None:
        intern = parse_internship(
            title="Intern", description="Duration: 2 to 3 months."
        )
        self.assertEqual(intern.duration_months, 3)
        self.assertFalse(intern.has_contradictions)

    def test_duration_range_no_spurious_contradiction(self) -> None:
        intern = parse_internship(title="Intern", description="Duration is 2-3 months.")
        self.assertFalse(intern.has_contradictions)

    def test_duration_week_to_month_conversion_kept(self) -> None:
        intern = parse_internship(title="Intern", description="Duration: 8 weeks.")
        self.assertEqual(intern.duration_months, 2)

    def test_separate_duration_claims_still_contradict(self) -> None:
        intern = parse_internship(
            title="Intern", description="Duration is 3 months and 6 months."
        )
        self.assertTrue(intern.has_contradictions)

    def test_hours_range_upper_bound(self) -> None:
        intern = parse_internship(
            title="Intern", description="Requires 20-30 hours/week."
        )
        self.assertEqual(intern.weekly_hours, 30)

    def test_hours_range_upper_bound_to(self) -> None:
        intern = parse_internship(
            title="Intern", description="20 to 30 hours per week."
        )
        self.assertEqual(intern.weekly_hours, 30)


# ---------------------------------------------------------------------------
# P2-10: guaranteed_job negation
# ---------------------------------------------------------------------------


class GuaranteedJobNegationTests(unittest.TestCase):
    def test_negated_guaranteed_job_does_not_fire(self) -> None:
        risks = analyze_listing_risks("We do not offer a guaranteed job.")
        self.assertFalse(any(r.category == "guaranteed_job" for r in risks))

    def test_positive_guaranteed_job_fires(self) -> None:
        risks = analyze_listing_risks("Guaranteed job placement after completion.")
        self.assertTrue(any(r.category == "guaranteed_job" for r in risks))

    def test_negated_guaranteed_selection_does_not_fire(self) -> None:
        risks = analyze_listing_risks("There is no guaranteed selection here.")
        self.assertFalse(any(r.category == "guaranteed_job" for r in risks))


# ---------------------------------------------------------------------------
# P2-9: magic bytes + zip safety
# ---------------------------------------------------------------------------


class MagicByteTests(unittest.TestCase):
    def test_pdf_without_magic_415(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.pdf", b"not a pdf at all")
        self.assertEqual(ctx.exception.status_code, 415)

    def test_docx_without_zip_magic_415(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.docx", b"not a zip file")
        self.assertEqual(ctx.exception.status_code, 415)

    def test_txt_non_utf8_400(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.txt", b"\xff\xfe\x00\x00")
        self.assertEqual(ctx.exception.status_code, 400)

    def test_unsupported_extension_415(self) -> None:
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.exe", b"binary")
        self.assertEqual(ctx.exception.status_code, 415)

    def _make_docx_bytes(
        self, entries: dict[str, bytes], compression: int = zipfile.ZIP_STORED
    ) -> bytes:
        buf = BytesIO()
        with zipfile.ZipFile(buf, "w", compression=compression) as zf:
            for name, data in entries.items():
                zf.writestr(name, data)
        return buf.getvalue()

    def test_docx_zip_slip_rejected_400(self) -> None:
        content = self._make_docx_bytes(
            {"word/document.xml": b"<x/>", "../evil.txt": b"x"}
        )
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.docx", content)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_docx_absolute_path_rejected_400(self) -> None:
        content = self._make_docx_bytes(
            {"/etc/passwd": b"x", "word/document.xml": b"<x/>"}
        )
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.docx", content)
        self.assertEqual(ctx.exception.status_code, 400)

    def test_docx_zip_bomb_uncompressed_size_rejected_400(self) -> None:
        # Highly compressible large payload -> huge uncompressed size.
        big = b"0" * (60 * 1024 * 1024)
        content = self._make_docx_bytes(
            {"word/document.xml": big}, compression=zipfile.ZIP_DEFLATED
        )
        self.assertLess(len(content), 5 * 1024 * 1024)  # compressed is tiny...
        with self.assertRaises(HTTPException) as ctx:
            extract_file_text("r.docx", content)
        self.assertEqual(ctx.exception.status_code, 400)


# ---------------------------------------------------------------------------
# P1-4: model length caps
# ---------------------------------------------------------------------------


class ModelCapTests(unittest.TestCase):
    def test_raw_text_cap(self) -> None:
        with self.assertRaises(ValidationError):
            StudentProfile(raw_text="a" * 60001)

    def test_raw_text_within_cap(self) -> None:
        StudentProfile(raw_text="a" * 60000)

    def test_skills_list_cap(self) -> None:
        from api.models import SkillProvenance

        skills = [
            SkillProvenance(name=f"s{i}", normalized_name=f"s{i}") for i in range(501)
        ]
        with self.assertRaises(ValidationError):
            StudentProfile(skills=skills)

    def test_preferred_work_modes_cap(self) -> None:
        with self.assertRaises(ValidationError):
            StudentPreferences(
                preferred_work_modes=[
                    WorkMode.REMOTE,
                    WorkMode.HYBRID,
                    WorkMode.ONSITE,
                    WorkMode.ANY,
                ]
            )

    def test_internship_list_caps(self) -> None:
        with self.assertRaises(ValidationError):
            InternshipDetail(title="X", description="Y", required_skills=["s"] * 101)
        with self.assertRaises(ValidationError):
            InternshipDetail(title="X", description="Y", responsibilities=["r"] * 201)
        with self.assertRaises(ValidationError):
            InternshipDetail(
                title="X", description="Y", contradiction_details=["c"] * 101
            )

    def test_source_url_cap(self) -> None:
        with self.assertRaises(ValidationError):
            InternshipDetail(title="X", description="Y", source_url="h" * 2001)

    def test_eligibility_condition_string_caps(self) -> None:
        with self.assertRaises(ValidationError):
            EligibilityCondition(
                condition_id="c",
                condition_type="degree",
                operator="==",
                value="x",
                original_text="a" * 4001,
            )
        with self.assertRaises(ValidationError):
            EligibilityCondition(
                condition_id="c",
                condition_type="degree",
                operator="==",
                value="x",
                source_reference="a" * 4001,
            )

    def test_eligibility_condition_value_size_bound(self) -> None:
        with self.assertRaises(ValidationError):
            EligibilityCondition(
                condition_id="c",
                condition_type="other",
                operator="==",
                value={"k": "v" * 9000},
            )


# ---------------------------------------------------------------------------
# P1-4: request body cap middleware
# ---------------------------------------------------------------------------


class _FakeRequest:
    def __init__(
        self,
        headers: dict[str, str],
        body_chunks: list[bytes],
        method: str = "POST",
        path: str = "/api/match",
        client_host: str = "1.2.3.4",
    ) -> None:
        self.headers = headers
        self._body_chunks = body_chunks
        self.method = method
        self.url = type("U", (), {"path": path})()
        self.client = type("C", (), {"host": client_host})()

    async def stream(self):
        for chunk in self._body_chunks:
            yield chunk


class RequestBodyCapTests(unittest.TestCase):
    def test_max_request_body_constant(self) -> None:
        self.assertEqual(MAX_REQUEST_BODY, 6 * 1024 * 1024)

    def test_content_length_over_max_rejected_413(self) -> None:
        async def run():
            called = False

            async def call_next(req):
                nonlocal called
                called = True
                return type("R", (), {"status_code": 200})()

            req = _FakeRequest(
                headers={"content-length": str(MAX_REQUEST_BODY + 1)}, body_chunks=[]
            )
            resp = await limit_request_body_size(req, call_next)
            return resp.status_code, called

        status, called = asyncio.run(run())
        self.assertEqual(status, 413)
        self.assertFalse(called)

    def test_unknown_length_stream_over_max_rejected_413(self) -> None:
        async def run():
            called = False

            async def call_next(req):
                nonlocal called
                called = True
                return type("R", (), {"status_code": 200})()

            # No content-length; stream delivers more than max.
            chunks = [b"x" * 1024] * (MAX_REQUEST_BODY // 1024 + 2)
            req = _FakeRequest(headers={}, body_chunks=chunks)
            resp = await limit_request_body_size(req, call_next)
            return resp.status_code, called

        status, called = asyncio.run(run())
        self.assertEqual(status, 413)
        self.assertFalse(called)

    def test_unknown_length_within_max_passes_and_replays(self) -> None:
        async def run():
            seen = {}

            async def call_next(req):
                seen["body"] = getattr(req, "_body", None)
                return type("R", (), {"status_code": 200})()

            req = _FakeRequest(headers={}, body_chunks=[b"hello", b"world"])
            resp = await limit_request_body_size(req, call_next)
            return resp.status_code, seen.get("body")

        status, body = asyncio.run(run())
        self.assertEqual(status, 200)
        self.assertEqual(body, b"helloworld")

    def test_content_length_within_max_passes(self) -> None:
        async def run():
            async def call_next(req):
                return type("R", (), {"status_code": 200})()

            req = _FakeRequest(headers={"content-length": "10"}, body_chunks=[])
            resp = await limit_request_body_size(req, call_next)
            return resp.status_code

        self.assertEqual(asyncio.run(run()), 200)


# ---------------------------------------------------------------------------
# P1-4: rate limiting
# ---------------------------------------------------------------------------


class RateLimitTests(unittest.TestCase):
    def test_sliding_window_allows_then_rejects(self) -> None:
        limiter = SlidingWindowRateLimiter(window_seconds=60.0)
        for _ in range(3):
            allowed, _ = limiter.check("ip", 3, now=1000.0)
            self.assertTrue(allowed)
        allowed, retry_after = limiter.check("ip", 3, now=1000.0)
        self.assertFalse(allowed)
        self.assertGreaterEqual(retry_after, 0.0)

    def test_sliding_window_expires(self) -> None:
        limiter = SlidingWindowRateLimiter(window_seconds=60.0)
        for _ in range(3):
            limiter.check("ip", 3, now=1000.0)
        allowed, _ = limiter.check("ip", 3, now=1061.0)
        self.assertTrue(allowed)

    def test_per_key_isolation(self) -> None:
        limiter = SlidingWindowRateLimiter(window_seconds=60.0)
        for _ in range(3):
            limiter.check("a", 3, now=1000.0)
        allowed, _ = limiter.check("b", 3, now=1000.0)
        self.assertTrue(allowed)

    def test_thread_safe(self) -> None:
        limiter = SlidingWindowRateLimiter(window_seconds=60.0)
        results = []

        def worker():
            for _ in range(50):
                allowed, _ = limiter.check("ip", 1000, now=1000.0)
                results.append(allowed)

        threads = [threading.Thread(target=worker) for _ in range(4)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()
        # Total allowed == 200 <= limit 1000, no crash, count consistent.
        self.assertEqual(len(results), 200)
        self.assertTrue(all(results))

    def test_env_config_default(self) -> None:
        os.environ.pop("JOBMATCH_RATE_LIMIT_PER_MIN", None)
        self.assertEqual(_rate_limit_per_min(), 120)

    def test_env_config_custom_and_disable(self) -> None:
        os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "5"
        self.assertEqual(_rate_limit_per_min(), 5)
        os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "0"
        self.assertEqual(_rate_limit_per_min(), 0)
        os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "-1"
        self.assertEqual(_rate_limit_per_min(), -1)
        os.environ.pop("JOBMATCH_RATE_LIMIT_PER_MIN", None)

    def test_middleware_429_retry_after(self) -> None:
        async def run():
            async def call_next(req):
                return type("R", (), {"status_code": 200})()

            req = _FakeRequest(
                headers={},
                body_chunks=[],
                method="POST",
                path="/api/match",
                client_host="9.9.9.9",
            )
            os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "1"
            try:
                r1 = await rate_limit(req, call_next)
                r2 = await rate_limit(req, call_next)
                return r1.status_code, r2.status_code, r2.headers.get("retry-after")
            finally:
                os.environ.pop("JOBMATCH_RATE_LIMIT_PER_MIN", None)

        s1, s2, retry = asyncio.run(run())
        self.assertEqual(s1, 200)
        self.assertEqual(s2, 429)
        self.assertIsNotNone(retry)

    def test_health_exempt_and_get_not_limited(self) -> None:
        async def run():
            async def call_next(req):
                return type("R", (), {"status_code": 200})()

            os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "1"
            try:
                req_h = _FakeRequest(
                    headers={},
                    body_chunks=[],
                    method="POST",
                    path="/api/health",
                    client_host="9.9.9.9",
                )
                a = await rate_limit(req_h, call_next)
                b = await rate_limit(req_h, call_next)
                req_get = _FakeRequest(
                    headers={},
                    body_chunks=[],
                    method="GET",
                    path="/api/match",
                    client_host="9.9.9.9",
                )
                c = await rate_limit(req_get, call_next)
                d = await rate_limit(req_get, call_next)
                return a.status_code, b.status_code, c.status_code, d.status_code
            finally:
                os.environ.pop("JOBMATCH_RATE_LIMIT_PER_MIN", None)

        a, b, c, d = asyncio.run(run())
        self.assertEqual((a, b, c, d), (200, 200, 200, 200))

    def test_disabled_when_nonpositive(self) -> None:
        async def run():
            async def call_next(req):
                return type("R", (), {"status_code": 200})()

            os.environ["JOBMATCH_RATE_LIMIT_PER_MIN"] = "0"
            try:
                req = _FakeRequest(
                    headers={},
                    body_chunks=[],
                    method="POST",
                    path="/api/match",
                    client_host="9.9.9.9",
                )
                statuses = [
                    (await rate_limit(req, call_next)).status_code for _ in range(5)
                ]
                return statuses
            finally:
                os.environ.pop("JOBMATCH_RATE_LIMIT_PER_MIN", None)

        self.assertEqual(asyncio.run(run()), [200] * 5)


# ---------------------------------------------------------------------------
# P2-7: internship file upload
# ---------------------------------------------------------------------------


class InternshipFileUploadTests(unittest.TestCase):
    def test_txt_upload_returns_internship_text_filename(self) -> None:
        body = (
            "Senior Data Intern\n"
            "We need Python and SQL skills. Stipend: $2,000 per month. "
            "Duration: 3 months. Remote."
        ).encode("utf-8")
        upload = _MockUpload("internship.txt", body)
        result = asyncio.run(extract_internship_from_file(upload, title=None))
        self.assertEqual(set(result.keys()), {"internship", "text", "filename"})
        self.assertEqual(result["filename"], "internship.txt")
        self.assertEqual(result["text"], body.decode("utf-8"))
        self.assertEqual(result["internship"]["title"], "Senior Data Intern")
        self.assertEqual(result["internship"]["stipend_amount"], 2000.0)

    def test_title_defaults_when_not_derivable(self) -> None:
        upload = _MockUpload("x.txt", b"Python internship, 3 months.")
        result = asyncio.run(extract_internship_from_file(upload, title=None))
        self.assertTrue(result["internship"]["title"])

    def test_no_readable_text_422(self) -> None:
        upload = _MockUpload("x.txt", b"   \n  ")
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(extract_internship_from_file(upload, title=None))
        self.assertEqual(ctx.exception.status_code, 422)

    def test_unsupported_format_415(self) -> None:
        upload = _MockUpload("x.exe", b"binary")
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(extract_internship_from_file(upload, title=None))
        self.assertEqual(ctx.exception.status_code, 415)

    def test_oversized_upload_413(self) -> None:
        upload = _MockUpload("x.txt", b"a" * (5 * 1024 * 1024 + 1))
        with self.assertRaises(HTTPException) as ctx:
            asyncio.run(extract_internship_from_file(upload, title=None))
        self.assertEqual(ctx.exception.status_code, 413)


# ---------------------------------------------------------------------------
# START-DATE product fit
# ---------------------------------------------------------------------------


class StartDateFitTests(unittest.TestCase):
    def _profile(self, earliest=None, latest=None) -> StudentProfile:
        return StudentProfile(
            preferences=StudentPreferences(
                earliest_start_date=earliest, latest_start_date=latest
            )
        )

    def test_start_date_within_window_match(self) -> None:
        profile = self._profile(earliest="2025-01", latest="2025-12")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="2025-06"
        )
        self.assertTrue(fit.start_date_match)

    def test_start_date_outside_window_no_match(self) -> None:
        profile = self._profile(earliest="2025-01", latest="2025-06")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="2025-09"
        )
        self.assertFalse(fit.start_date_match)

    def test_year_only_accepted(self) -> None:
        profile = self._profile(earliest="2025", latest="2025")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="2025"
        )
        self.assertTrue(fit.start_date_match)

    def test_yyyy_mm_dd_accepted(self) -> None:
        profile = self._profile(earliest="2025-06-01", latest="2025-06-30")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="2025-06-15"
        )
        self.assertTrue(fit.start_date_match)

    def test_unknown_internship_start_none(self) -> None:
        profile = self._profile(earliest="2025-01", latest="2025-12")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date=None
        )
        self.assertIsNone(fit.start_date_match)

    def test_unknown_bound_none(self) -> None:
        profile = self._profile(earliest=None, latest=None)
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="2025-06"
        )
        self.assertIsNone(fit.start_date_match)

    def test_unparseable_none(self) -> None:
        profile = self._profile(earliest="2025-01", latest="2025-12")
        fit, _ = calculate_practical_fit(
            profile, WorkMode.ANY, "", internship_start_date="sometime"
        )
        self.assertIsNone(fit.start_date_match)

    def test_backward_compatible_signature(self) -> None:
        profile = StudentProfile()
        fit, _ = calculate_practical_fit(profile, WorkMode.ANY, "")
        self.assertIsNone(fit.start_date_match)

    def test_orchestrator_passes_start_date(self) -> None:
        from api.orchestrator import analyze_single_internship

        profile = self._profile(earliest="2025-01", latest="2025-12")
        intern = InternshipDetail(
            title="X", description="Python intern", start_date="2025-06"
        )
        analysis = analyze_single_internship(profile, intern)
        self.assertTrue(analysis.practical_fit.start_date_match)


if __name__ == "__main__":
    unittest.main()
