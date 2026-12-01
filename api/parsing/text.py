from __future__ import annotations

import re
from typing import Optional

NEGATION_PATTERN = re.compile(r"(?i)\b(?:no|not|never|without|zero)\b")


def _first_non_negated(pattern: str, text: str) -> Optional[re.Match[str]]:
    for match in re.finditer(pattern, text):
        prefix = text[max(0, match.start() - 25) : match.start()]
        if not re.search(r"(?i)\b(?:not|no|never|without)\b", prefix):
            return match
    return None


def _split_clauses(text: str) -> list[str]:
    clauses: list[str] = []
    start = 0
    n = len(text)
    for i, ch in enumerate(text):
        if ch in ";!?\n":
            clauses.append(text[start:i])
            start = i + 1
        elif ch == ".":
            prev_digit = i > 0 and text[i - 1].isdigit()
            next_digit = i + 1 < n and text[i + 1].isdigit()
            if prev_digit and next_digit:
                continue
            clauses.append(text[start:i])
            start = i + 1
    clauses.append(text[start:])
    return [c for c in clauses if c.strip()]


def _is_negated_before(text: str, position: int) -> bool:
    prefix = text[max(0, position - 30) : position]
    return bool(NEGATION_PATTERN.search(prefix))


def _first_active_excerpt(
    block_pattern: re.Pattern[str],
    keyword_pattern: re.Pattern[str],
    text: str,
) -> Optional[str]:
    for match in block_pattern.finditer(text):
        excerpt = match.group(1).strip()
        keyword = keyword_pattern.search(excerpt)
        if keyword is None:
            continue
        if _is_negated_before(excerpt, keyword.start()):
            continue
        return excerpt
    return None
