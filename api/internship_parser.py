from typing import Optional

from api.parsing.practical_terms import (
    extract_duration_and_hours,
    extract_stipend_and_compensation,
)
from api.parsing.work_mode import extract_work_mode
from api.parsing.skills import extract_skills_from_text
from api.parsing.conditions import (
    extract_formal_eligibility_conditions,
)
from api.parsing.risk import analyze_listing_risks  # noqa: F401

from api.models import (
    InternshipDetail,
)


def parse_internship(
    title: str,
    description: str,
    company: str = "",
    source_url: Optional[str] = None,
    internship_id: str = "0",
) -> InternshipDetail:
    work_mode, location = extract_work_mode(description)
    (
        stipend_amount,
        stipend_currency,
        stipend_period,
        stipend_disclosed,
        is_unpaid,
        stipend_contradictions,
    ) = extract_stipend_and_compensation(description)
    duration_months, weekly_hours, duration_contradictions = extract_duration_and_hours(
        description
    )
    conditions = extract_formal_eligibility_conditions(description)
    required_skills, preferred_skills = extract_skills_from_text(description)

    contradictions = stipend_contradictions + duration_contradictions

    return InternshipDetail(
        id=internship_id,
        title=title.strip() or "Internship Position",
        company=company.strip() or "Organization Not Specified",
        source_url=source_url,
        description=description.strip(),
        domain="",
        responsibilities=[],
        work_mode=work_mode,
        location=location,
        duration_months=duration_months,
        weekly_hours=weekly_hours,
        stipend_amount=stipend_amount,
        stipend_currency=stipend_currency,
        stipend_period=stipend_period,
        stipend_disclosed=stipend_disclosed,
        is_unpaid=is_unpaid,
        eligibility_conditions=conditions,
        required_skills=required_skills,
        preferred_skills=preferred_skills,
        tools_and_tech=[],
        has_contradictions=bool(contradictions),
        contradiction_details=contradictions,
    )
