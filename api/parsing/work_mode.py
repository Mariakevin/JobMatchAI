from __future__ import annotations

import re

from api.models import WorkMode
from api.parsing.text import _first_non_negated


def _mode_from_fragment(fragment: str) -> WorkMode:
    lower = fragment.casefold()
    hybrid_match = _first_non_negated(r"\bhybrid\b", lower)
    remote_match = _first_non_negated(r"\b(?:remote|work from home|wfh)\b", lower)
    onsite_match = _first_non_negated(
        r"\b(?:on-?site|in-?office|at office|office)\b", lower
    )
    if hybrid_match:
        return WorkMode.HYBRID
    if remote_match and onsite_match:
        return (
            WorkMode.REMOTE
            if remote_match.start() < onsite_match.start()
            else WorkMode.ONSITE
        )
    if remote_match:
        return WorkMode.REMOTE
    if onsite_match:
        return WorkMode.ONSITE
    return WorkMode.ANY


def extract_work_mode(text: str) -> tuple[WorkMode, str]:
    explicit_match = re.search(r"(?im)\b(?:work\s+mode|mode)\s*[:=]\s*([^\n.;]+)", text)
    mode = (
        _mode_from_fragment(explicit_match.group(1)) if explicit_match else WorkMode.ANY
    )
    if mode == WorkMode.ANY:
        mode = _mode_from_fragment(text)
    is_remote = mode == WorkMode.REMOTE
    location = ""
    loc_match = re.search(
        r"\b(?:location|city|based in|stationed at|office in)\s*[:=]?\s*([A-Za-z\s,]+?)(?=[.\n;]|\b(?:mode|stipend|duration)\b)",
        text,
        re.IGNORECASE,
    )
    if loc_match:
        location = loc_match.group(1).strip()
    elif not is_remote:
        in_match = re.search(
            r"\b(?:based in|located in|office in|in)\s+([A-Z][A-Za-z]+(?:[\s\-][A-Z][A-Za-z]+)*)",
            text,
        )
        city_match = re.search(
            r"\b(Bangalore|Bengaluru|Mumbai|Delhi|Hyderabad|Pune|Chennai|New York|San Francisco|London|Seattle|Austin|Berlin|Singapore)\b",
            text,
            re.IGNORECASE,
        )
        if in_match:
            location = in_match.group(1).strip()
        elif city_match:
            location = city_match.group(1)
    return mode, location
