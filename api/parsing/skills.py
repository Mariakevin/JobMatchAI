from __future__ import annotations

import re

from api.taxonomy import SKILL_ALIASES

AMBIGUOUS_SKILL_ALIASES = {
    "go",
    "express",
    "react",
    "node",
    "ts",
    "ml",
    "py",
    "js",
    "r",
}
PREF_EXPLICIT_LINE_PATTERN = re.compile(
    r"(?i)\b(?:preferred|nice\s+to\s+have|bonus|good\s+to\s+have|plus|desired)\b"
)
REQ_EXPLICIT_LINE_PATTERN = re.compile(
    r"(?i)\b(?:required|requirements?|qualifications?|must\s+have|skills?|"
    r"technologies|tech\s+stack|stack|tools?)\b"
)


def extract_skills_from_text(text: str) -> tuple[list[str], list[str]]:
    required: set[str] = set()
    preferred: set[str] = set()
    pref_patterns = [
        r"(?i)(?:preferred|nice to have|bonus|good to have|plus|desired)[:\n](.*?)(?=\n[A-Z][a-z]+|\Z)"
    ]
    req_patterns = [
        r"(?i)(?:required|qualifications|must have|requirements|skills)[:\n](.*?)(?=\n[A-Z][a-z]+|\Z)"
    ]
    pref_block = ""
    for pat in pref_patterns:
        m = re.search(pat, text, re.DOTALL)
        if m:
            pref_block += " " + m.group(1)
    req_block = ""
    for pat in req_patterns:
        m = re.search(pat, text, re.DOTALL)
        if m:
            req_block += " " + m.group(1)
    pref_lines = "\n".join(
        line for line in text.splitlines() if PREF_EXPLICIT_LINE_PATTERN.search(line)
    )
    req_lines = "\n".join(
        line for line in text.splitlines() if REQ_EXPLICIT_LINE_PATTERN.search(line)
    )
    norm_text = text.casefold()
    pref_norm = pref_block.casefold()
    req_norm = req_block.casefold()
    pref_explicit_norm = pref_lines.casefold()
    req_explicit_norm = req_lines.casefold()
    explicit_norm = "\n".join((pref_block, req_block, pref_lines, req_lines)).casefold()
    for alias, canonical in SKILL_ALIASES.items():
        alias_norm = alias.casefold()
        pattern = rf"(?<!\w){re.escape(alias_norm)}(?!\w)"
        is_ambiguous = alias_norm in AMBIGUOUS_SKILL_ALIASES
        search_text = explicit_norm if is_ambiguous else norm_text
        if not re.search(pattern, search_text):
            continue
        if pref_norm and re.search(pattern, pref_norm):
            preferred.add(canonical)
        elif req_norm and re.search(pattern, req_norm):
            required.add(canonical)
        elif is_ambiguous:
            if pref_explicit_norm and re.search(pattern, pref_explicit_norm):
                preferred.add(canonical)
            elif req_explicit_norm and re.search(pattern, req_explicit_norm):
                required.add(canonical)
        else:
            sent_match = re.search(
                rf"([^.!?\n]*?{re.escape(alias_norm)}[^.!?\n]*)", norm_text
            )
            sentence = sent_match.group(1) if sent_match else ""
            if any(
                w in sentence
                for w in ("preferred", "plus", "bonus", "nice to have", "good to have")
            ):
                preferred.add(canonical)
            else:
                required.add(canonical)
    for skill in required:
        preferred.discard(skill)
    return sorted(list(required)), sorted(list(preferred))
