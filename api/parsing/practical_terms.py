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
