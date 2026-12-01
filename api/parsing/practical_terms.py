from __future__ import annotations

import re
from typing import Optional

_DURATION_CONTEXT_PATTERN = re.compile(
    r"\b(?:internships?|interns?|duration|tenure|programme|program|engagement)\b",
    re.IGNORECASE,
)
_DURATION_EXCLUSION_PATTERN = re.compile(
    r"\b(?:experiences?|notice|probation(?:ary)?|contracts?|contractual)\b",
    re.IGNORECASE,
)
_DURATION_SENTENCE_BOUNDARY = re.compile(r"[.!?;]+|\n+")


def _duration_sentence_bounds(text: str, position: int) -> tuple[int, int]:
    """Return the start/end offsets of the sentence containing `position`."""
    start = 0
    for boundary in _DURATION_SENTENCE_BOUNDARY.finditer(text):
        if boundary.end() <= position:
            start = boundary.end()
            continue
        if boundary.start() >= position:
            return start, boundary.end()
        return start, boundary.end()
    return start, len(text)


def _duration_context_is_relevant(
    text: str, sentence_start: int, sentence_end: int, match: "re.Match[str]"
) -> bool:
    """True when a duration match describes the internship, not something else."""
    sentence = text[sentence_start:sentence_end]
    local_start = match.start() - sentence_start
    local_end = match.end() - sentence_start
    before_words = re.findall(
        r"[A-Za-z]+", sentence[max(0, local_start - 40) : local_start]
    )[-3:]
    after_words = re.findall(r"[A-Za-z]+", sentence[local_end : local_end + 40])[:3]
    if _DURATION_EXCLUSION_PATTERN.search(" ".join(before_words + after_words)):
        return False
    context_window = text[
        max(sentence_start, match.start() - 100) : min(sentence_end, match.end() + 100)
    ]
    return bool(_DURATION_CONTEXT_PATTERN.search(context_window))


def extract_duration_and_hours(
    text: str,
) -> tuple[Optional[int], Optional[int], list[str]]:
    contradictions: list[str] = []
    duration_matches = list(
        re.finditer(
            r"\b([0-9]+)\s*(?:-|\u2013|\u2014|to)?\s*([0-9]+)?\s*"
            r"(month|months|mo|weeks|wks)\b",
            text,
            re.IGNORECASE,
        )
    )
    duration_months: Optional[int] = None
    durations_found: list[int] = []
    for m in duration_matches:
        sentence_start, sentence_end = _duration_sentence_bounds(text, m.start())
        if not _duration_context_is_relevant(text, sentence_start, sentence_end, m):
            continue
        d1, d2, unit = m.groups()
        first = int(d1)
        second = int(d2) if d2 else None
        is_week = "week" in unit.lower() or "wk" in unit.lower()
        endpoint = second if second is not None else first
        val = endpoint
        if is_week:
            val = max(1, round(val / 4.0))
        durations_found.append(val)
        if duration_months is None:
            duration_months = val
    if len(set(durations_found)) > 1:
        contradictions.append(
            f"Inconsistent duration terms found in posting: {durations_found} months."
        )
    hours_match = re.search(
        r"\b([0-9]{1,2})\s*(?:-|to)?\s*([0-9]{1,2})?\s*(?:hours|hrs)\s*"
        r"(?:/|per|a|each)\s*(?:week|wk)\b",
        text,
        re.IGNORECASE,
    )
    weekly_hours: Optional[int] = None
    if hours_match:
        weekly_hours = int(hours_match.group(2) or hours_match.group(1))
    return duration_months, weekly_hours, contradictions


from api.parsing.patterns import (  # noqa: E402
    AMOUNT_PATTERN,
    EXCLUDED_STIPEND_CONTEXT,
    PERIOD_HOUR_RE,
    PERIOD_MONTH_RE,
    PERIOD_TOTAL_RE,
    PERIOD_WEEK_RE,
    PERIOD_YEAR_RE,
    RANGE_PATTERN,
    STIPEND_NAMING_PATTERN,
    YEAR_RANGE_MAX,
    YEAR_RANGE_MIN,
)
from api.parsing.text import _split_clauses  # noqa: E402
from api.taxonomy import normalize_currency  # noqa: E402


def _parse_amount(raw: str, k_suffix: Optional[str]) -> Optional[float]:
    cleaned = (raw or "").replace(",", "").strip()
    if not cleaned:
        return None
    try:
        value = float(cleaned)
    except ValueError:
        return None
    if k_suffix:
        value *= 1000.0
    return value


def _is_year_number(value: float, raw: str) -> bool:
    """True when a bare number is really a year (1900-2100)."""
    if "." in raw or "," in raw:
        return False
    return YEAR_RANGE_MIN <= value <= YEAR_RANGE_MAX and float(int(value)) == value


def _norm_period(p_raw: Optional[str]) -> str:
    p_raw = (p_raw or "").lower()
    if "hr" in p_raw or "hour" in p_raw:
        return "hourly"
    if "wk" in p_raw or "week" in p_raw:
        return "weekly"
    if "yr" in p_raw or "year" in p_raw or "annual" in p_raw:
        return "yearly"
    if "total" in p_raw or "lump" in p_raw:
        return "total"
    return "monthly"


def _detect_period(clause: str) -> Optional[str]:
    if PERIOD_HOUR_RE.search(clause):
        return "hourly"
    if PERIOD_WEEK_RE.search(clause):
        return "weekly"
    if PERIOD_YEAR_RE.search(clause):
        return "yearly"
    if PERIOD_TOTAL_RE.search(clause):
        return "total"
    if PERIOD_MONTH_RE.search(clause):
        return "monthly"
    return None


def _period_for_match(clause: str, end_pos: int) -> str:
    rest = clause[end_pos : end_pos + 32]
    attached = re.match(
        r"\s*(?:(?:per|/|-)\s*(?P<p1>month|mo|week|wk|hour|hr|year|yr|total|lump\s+sum)\b"
        r"|\b(?P<p2>monthly|weekly|hourly|yearly|annually)\b)",
        rest,
        re.IGNORECASE,
    )
    if attached:
        return _norm_period(attached.group("p1") or attached.group("p2"))
    detected = _detect_period(clause)
    if detected:
        return detected
    return "monthly"


def _period_evidence(clause: str, end_pos: int) -> bool:
    rest = clause[end_pos : end_pos + 32]
    if re.match(
        r"\s*(?:(?:per|/|-)\s*(?:month|mo|week|wk|hour|hr|year|yr|total|lump\s+sum)\b"
        r"|\b(?:monthly|weekly|hourly|yearly|annually)\b)",
        rest,
        re.IGNORECASE,
    ):
        return True
    return _detect_period(clause) is not None


def _currency_token(token: Optional[str]) -> Optional[str]:
    if token is None:
        return None
    cleaned = token.strip()
    if not cleaned:
        return None
    return cleaned


def extract_stipend_and_compensation(
    text: str,
) -> tuple[Optional[float], str, str, bool, bool, list[str]]:
    lower = text.casefold()
    contradictions: list[str] = []

    is_unpaid = bool(
        re.search(
            r"\b(?:unpaid|non-?paid|volunteer|no stipend|without stipend|0 stipend)\b",
            lower,
        )
    )

    amount: Optional[float] = None
    currency = "USD"
    period = "monthly"
    disclosed = False
    amounts_found: list[tuple[float, str]] = []

    def record(val: float, cur: str, p: str, prefix: str) -> None:
        nonlocal amount, currency, period, disclosed
        if EXCLUDED_STIPEND_CONTEXT.search(prefix):
            return
        key = f"{cur} {val} / {p}"
        amounts_found.append((val, key))
        if amount is None:
            amount = val
            currency = cur
            period = p
            disclosed = True

    for clause in _split_clauses(text):
        clause_has_stipend_naming = bool(STIPEND_NAMING_PATTERN.search(clause))
        range_spans: list[tuple[int, int]] = []
        for m in RANGE_PATTERN.finditer(clause):
            num1_raw = m.group("num1")
            num2_raw = m.group("num2")
            v1 = _parse_amount(num1_raw, m.group("k1"))
            v2 = _parse_amount(num2_raw, m.group("k2"))
            range_spans.append((m.start(), m.end()))
            if v1 is None or v2 is None:
                continue
            cur_token = (
                _currency_token(m.group("cur_pre1"))
                or _currency_token(m.group("cur_pre2"))
                or _currency_token(m.group("cur_post"))
            )
            has_currency = cur_token is not None
            prefix = clause[: m.start()]
            if EXCLUDED_STIPEND_CONTEXT.search(prefix):
                continue
            if not has_currency:
                if not clause_has_stipend_naming:
                    continue
                if _is_year_number(v1, num1_raw) or _is_year_number(v2, num2_raw):
                    continue
                if not _period_evidence(clause, m.end()):
                    continue
            cur = normalize_currency(cur_token or "USD")
            p = _period_for_match(clause, m.end())
            lower_bound = min(v1, v2)
            record(lower_bound, cur, p, prefix)

        def inside_range(start: int, end: int) -> bool:
            return any(
                s <= start < e or s < end <= e or (s >= start and e <= end)
                for s, e in range_spans
            )

        for m in AMOUNT_PATTERN.finditer(clause):
            if inside_range(m.start(), m.end()):
                continue
            num_raw = m.group("num")
            val = _parse_amount(num_raw, m.group("k"))
            if val is None:
                continue
            cur_token = _currency_token(m.group("cur_pre")) or _currency_token(
                m.group("cur_post")
            )
            has_currency = cur_token is not None
            prefix = clause[: m.start()]
            if EXCLUDED_STIPEND_CONTEXT.search(prefix):
                continue
            if not has_currency:
                if not clause_has_stipend_naming:
                    continue
                if _is_year_number(val, num_raw):
                    continue
                if not _period_evidence(clause, m.end()):
                    continue
            cur = normalize_currency(cur_token or "USD")
            p = _period_for_match(clause, m.end())
            record(val, cur, p, prefix)

    if is_unpaid and amount is not None and amount > 0:
        contradictions.append(
            f"Listing states both 'unpaid' and specifies a stipend of {currency} {amount}."
        )

    if len(set(a[1] for a in amounts_found)) > 1:
        details = ", ".join(sorted(set(a[1] for a in amounts_found)))
        contradictions.append(
            f"Multiple inconsistent stipend amounts mentioned: {details}"
        )

    if not is_unpaid and amount is None:
        disclosed = False

    return amount, currency, period, disclosed, is_unpaid, contradictions
