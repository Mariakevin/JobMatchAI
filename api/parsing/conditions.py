from __future__ import annotations

import re
from typing import Optional

from api.models import EligibilityCondition
from api.taxonomy import normalize_degree, normalize_discipline

KEYWORD_MARKS_PATTERN = re.compile(
    r"\b(?:minimum\s+)?(?:cgpa|gpa|aggregate|marks|percentage)\s*"
    r"(?:of|:|>=|at least)?\s*"
    r"(?P<value>[0-9]+(?:\.[0-9]+)?)\s*"
    r"(?:(?:/\s*(?P<scale>[0-9]+(?:\.[0-9]+)?))|(?P<pct>%))?",
    re.IGNORECASE,
)
BARE_PERCENT_MARKS_PATTERN = re.compile(
    r"\bminimum\s+(?P<value>[0-9]+(?:\.[0-9]+)?)\s*%",
    re.IGNORECASE,
)


def _extract_marks_condition(text: str) -> Optional[tuple[float, Optional[float], str]]:
    """
    Returns (min_value, scale, original_text) for a marks/CGPA requirement.

    An explicit scale is used only when stated: ``X/Y`` (e.g. 3.5/4, 8.5/10) or
    ``X%`` (scale 100). With no explicit scale, a value <= 4.0 is ambiguous and
    yields scale=None (never inferred as 4.0); values > 4.0 and <= 10.0 infer
    10.0; values > 10 infer 100.
    """
    match = KEYWORD_MARKS_PATTERN.search(text)
    if match is not None:
        scale_grp = match.group("scale")
        explicit_percent = match.group("pct") is not None
    else:
        match = BARE_PERCENT_MARKS_PATTERN.search(text)
        if match is None:
            return None
        scale_grp = None
        explicit_percent = True

    value = float(match.group("value"))
    if scale_grp is not None:
        scale: Optional[float] = float(scale_grp)
    elif explicit_percent:
        scale = 100.0
    elif value <= 4.0:
        scale = None
    elif value <= 10.0:
        scale = 10.0
    else:
        scale = 100.0

    return value, scale, match.group(0)


def extract_formal_eligibility_conditions(text: str) -> list[EligibilityCondition]:
    conditions: list[EligibilityCondition] = []

    # 1. Degree conditions
    KNOWN_DEGREES = [
        (
            "B.Tech",
            r"\b(?:B\.?Tech|B\.?E\.?|Bachelor of Technology|Bachelor of Engineering)\b",
        ),
        ("BCA", r"\b(?:BCA|Bachelor of Computer Applications)\b"),
        ("B.Sc", r"\b(?:B\.?Sc|B\.?S\.?|Bachelor of Science)\b"),
        (
            "M.Tech",
            r"\b(?:M\.?Tech|M\.?E\.?|Master of Technology|Master of Engineering)\b",
        ),
        ("MCA", r"\b(?:MCA|Master of Computer Applications)\b"),
        ("M.Sc", r"\b(?:M\.?Sc|M\.?S\.?|Master of Science)\b"),
        ("MBA", r"\b(?:MBA|Master of Business Administration)\b"),
        ("PhD", r"\b(?:Ph\.?D|Doctorate)\b"),
        ("Diploma", r"\b(?:Diploma)\b"),
    ]

    # Look for degree/qualification statements
    deg_stmt_match = re.search(
        r"(?i)\b(?:degree|qualification|qualifications|eligibility|education|course|courses)\s*[:=]?\s*([^\n;]+)",
        text,
    )
    if deg_stmt_match:
        clause = deg_stmt_match.group(1)
        found_degrees: list[str] = []
        for canonical, pattern in KNOWN_DEGREES:
            if re.search(pattern, clause, re.IGNORECASE):
                norm = normalize_degree(canonical)
                if norm not in found_degrees:
                    found_degrees.append(norm)

        # Check if "only" or "mandatory" is present
        is_only = bool(re.search(r"\b(?:only|mandatory)\b", clause, re.IGNORECASE))

        if len(found_degrees) > 1:
            conditions.append(
                EligibilityCondition(
                    condition_id=f"cond_{len(conditions) + 1}",
                    condition_type="degree",
                    operator="in",
                    value=found_degrees,
                    logic_group="degree_req",
                    is_mandatory=True,
                    original_text=deg_stmt_match.group(0),
                    source_reference="Degree requirement clause",
                    extraction_confidence=0.95,
                )
            )
        elif len(found_degrees) == 1:
            conditions.append(
                EligibilityCondition(
                    condition_id=f"cond_{len(conditions) + 1}",
                    condition_type="degree",
                    operator="==",
                    value=found_degrees[0],
                    logic_group="degree_req",
                    is_mandatory=True,
                    original_text=deg_stmt_match.group(0),
                    source_reference="Degree requirement clause",
                    extraction_confidence=1.0 if is_only else 0.9,
                )
            )
    else:
        # Check if a single degree + only appears anywhere, e.g. "B.Tech only"
        only_match = re.search(
            r"\b(B\.?Tech|B\.?E\.?|BCA|B\.?Sc|M\.?Tech|MCA)\s+(?:only|mandatory)\b",
            text,
            re.IGNORECASE,
        )
        if only_match:
            deg = normalize_degree(only_match.group(1))
            conditions.append(
                EligibilityCondition(
                    condition_id=f"cond_{len(conditions) + 1}",
                    condition_type="degree",
                    operator="==",
                    value=deg,
                    logic_group="degree_req",
                    is_mandatory=True,
                    original_text=only_match.group(0),
                    source_reference="Degree clause",
                    extraction_confidence=1.0,
                )
            )

    # 2. Level conditions (e.g. "postgraduate student", "enrolled postgraduate")
    pg_match = re.search(
        r"\b(?:enrolled\s+)?(postgraduate|post-graduate|masters?|graduate student)\b",
        text,
        re.IGNORECASE,
    )
    if pg_match:
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="level",
                operator="==",
                value="postgraduate",
                logic_group="level_req",
                is_mandatory=True,
                original_text=pg_match.group(0),
                source_reference="Academic level requirement",
                extraction_confidence=0.95,
            )
        )

    # 3. Enrolment status
    enrolment_match = re.search(
        r"\b(currently enrolled|currently pursuing|must be enrolled|current student)\b",
        text,
        re.IGNORECASE,
    )
    if enrolment_match:
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="enrolment",
                operator="==",
                value="enrolled",
                logic_group="enrolment_req",
                is_mandatory=True,
                original_text=enrolment_match.group(0),
                source_reference="Enrolment clause",
                extraction_confidence=1.0,
            )
        )

    # 4. Discipline conditions (e.g. "Computer Science or IT", "B.Tech in CS").
    # "in" alone is too broad (matches "assist in building it"), so only use it
    # when it follows a degree token.
    disc_match = re.search(
        r"(?i)\b(?:branch|discipline|major|stream)\s*[:=]?\s*([^\n.;]+)",
        text,
    )
    if not disc_match:
        disc_match = re.search(
            r"(?i)\b(?:degree|bachelor(?:'s)?|master(?:'s)?|b\.?tech|bca|m\.?tech|mca|b\.?sc|m\.?sc)\b[^\n.;]*?\bin\s+([^\n.;]+)",
            text,
        )
    if disc_match:
        raw_disc = disc_match.group(1)
        found_discs: list[str] = []
        for disc, pat in [
            ("Computer Science", r"(?i)\b(?:Computer Science|CS|CSE)\b"),
            ("Information Technology", r"\b(?:Information Technology)\b|\bIT\b"),
            ("Data Science", r"(?i)\b(?:Data Science|AI|Artificial Intelligence)\b"),
            ("Electronics and Communication", r"(?i)\b(?:Electronics|ECE)\b"),
            ("Electrical Engineering", r"(?i)\b(?:Electrical|EEE)\b"),
            ("Mechanical Engineering", r"(?i)\b(?:Mechanical)\b"),
            ("Civil Engineering", r"(?i)\b(?:Civil)\b"),
        ]:
            if disc == "Information Technology":
                matched = bool(
                    re.search(r"(?i)\bInformation Technology\b", raw_disc)
                    or re.search(r"\bIT\b", raw_disc)
                )
            else:
                matched = bool(re.search(pat, raw_disc))
            if matched:
                norm = normalize_discipline(disc)
                if norm not in found_discs:
                    found_discs.append(norm)

        if found_discs:
            conditions.append(
                EligibilityCondition(
                    condition_id=f"cond_{len(conditions) + 1}",
                    condition_type="discipline",
                    operator="in" if len(found_discs) > 1 else "==",
                    value=found_discs if len(found_discs) > 1 else found_discs[0],
                    logic_group="discipline_req",
                    is_mandatory=True,
                    original_text=disc_match.group(0),
                    source_reference="Discipline clause",
                    extraction_confidence=0.9,
                )
            )

    # 5. Marks / CGPA conditions
    marks_condition = _extract_marks_condition(text)
    if marks_condition is not None:
        min_value, scale, original_text = marks_condition
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="marks",
                operator=">=",
                value={"min_value": min_value, "scale": scale},
                logic_group="marks_req",
                is_mandatory=True,
                original_text=original_text,
                source_reference="Academic marks requirement",
                extraction_confidence=1.0,
            )
        )

    # 6. Graduation window conditions (e.g. "Graduating between 2024 and 2026", "Batch of 2025")
    grad_range_match = re.search(
        r"\b(?:graduating|graduation|batch)\s*(?:between|from|in)?\s*(20[2-3][0-9])\s*(?:and|to|-)\s*(20[2-3][0-9])\b",
        text,
        re.IGNORECASE,
    )
    if grad_range_match:
        start_yr = int(grad_range_match.group(1))
        end_yr = int(grad_range_match.group(2))
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="graduation_date",
                operator="between",
                value=[start_yr, end_yr],
                logic_group="grad_req",
                is_mandatory=True,
                original_text=grad_range_match.group(0),
                source_reference="Graduation window clause",
                extraction_confidence=1.0,
            )
        )
    else:
        grad_single_match = re.search(
            r"\b(?:batch of|graduating in)\s*(20[2-3][0-9])\b",
            text,
            re.IGNORECASE,
        )
        if grad_single_match:
            yr = int(grad_single_match.group(1))
            conditions.append(
                EligibilityCondition(
                    condition_id=f"cond_{len(conditions) + 1}",
                    condition_type="graduation_date",
                    operator="==",
                    value=yr,
                    logic_group="grad_req",
                    is_mandatory=True,
                    original_text=grad_single_match.group(0),
                    source_reference="Graduation year clause",
                    extraction_confidence=1.0,
                )
            )

    # 7. Year / Semester conditions (e.g. "3rd year or 4th year students", "minimum 5th semester")
    sem_match = re.search(
        r"\b(?:minimum\s+)?([1-8])(?:st|nd|rd|th)?\s*(?:semester|sem)\b",
        text,
        re.IGNORECASE,
    )
    if not sem_match:
        sem_match = re.search(
            r"\b(?:semester|sem)\s*[:=]?\s*([1-8])\b",
            text,
            re.IGNORECASE,
        )
    if sem_match:
        num = int(sem_match.group(1))
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="semester",
                operator=">=",
                value=num,
                logic_group="sem_req",
                is_mandatory=True,
                original_text=sem_match.group(0),
                source_reference="Academic semester requirement",
                extraction_confidence=0.9,
            )
        )

    # Academic year context only: an ordinal year, "students in 3rd year", or
    # "year of study". A bare "2 year contract" is not an academic condition.
    year_context_patterns = (
        r"\b([1-4])(?:st|nd|rd|th)\s+year\b",
        r"\b(?:student|students)\s+in\s+(?:the\s+)?([1-4])(?:st|nd|rd|th)?\s+year\b",
        r"\byear\s+of\s+study\s*[:=]?\s*([1-4])\b",
    )
    year_exclude = re.compile(r"(?i)\b(?:contract|program|programme|duration)\b")

    yr_match = None
    for pattern in year_context_patterns:
        candidate = re.search(pattern, text, re.IGNORECASE)
        if candidate and not year_exclude.search(
            text[candidate.end() : candidate.end() + 20]
        ):
            yr_match = candidate
            break

    if yr_match and not sem_match:
        num = int(yr_match.group(1))
        conditions.append(
            EligibilityCondition(
                condition_id=f"cond_{len(conditions) + 1}",
                condition_type="year",
                operator=">=",
                value=num,
                logic_group="year_req",
                is_mandatory=True,
                original_text=yr_match.group(0),
                source_reference="Academic year requirement",
                extraction_confidence=0.9,
            )
        )

    return conditions


FEE_BLOCK_PATTERN = re.compile(
    r"([^.!?\n]*?\b(?:application\s+fee|registration\s+fee|fee\s+to\s+apply|"
    r"exam\s+fee|processing\s+fee|pay\s+to\s+apply)\b[^.!?\n]*)",
    re.IGNORECASE,
)
FEE_KEYWORD_PATTERN = re.compile(
    r"(?i)\b(?:application\s+fee|registration\s+fee|fee\s+to\s+apply|"
    r"exam\s+fee|processing\s+fee|pay\s+to\s+apply)\b"
)
DEPOSIT_BLOCK_PATTERN = re.compile(
    r"([^.!?\n]*?\b(?:security\s+deposit|refundable\s+deposit|"
    r"equipment\s+deposit|laptop\s+fee|deposit\s+required)\b[^.!?\n]*)",
    re.IGNORECASE,
)
DEPOSIT_KEYWORD_PATTERN = re.compile(
    r"(?i)\b(?:security\s+deposit|refundable\s+deposit|equipment\s+deposit|"
    r"laptop\s+fee|deposit\s+required)\b"
)
TRAINING_BLOCK_PATTERN = re.compile(
    r"([^.!?\n]*?\b(?:paid\s+training|training\s+fee|"
    r"must\s+purchase\s+training|training\s+charges)\b[^.!?\n]*)",
    re.IGNORECASE,
)
TRAINING_KEYWORD_PATTERN = re.compile(
    r"(?i)\b(?:paid\s+training|training\s+fee|must\s+purchase\s+training|"
    r"training\s+charges)\b"
)
GUARANTEE_BLOCK_PATTERN = re.compile(
    r"([^.!?\n]*?\b(?:100%\s+guaranteed|guaranteed\s+selection|guaranteed\s+job|"
    r"direct\s+selection\s+without\s+interview)\b[^.!?\n]*)",
    re.IGNORECASE,
)
GUARANTEE_KEYWORD_PATTERN = re.compile(
    r"(?i)\b(?:100%\s+guaranteed|guaranteed\s+selection|guaranteed\s+job|"
    r"direct\s+selection\s+without\s+interview)\b"
)
