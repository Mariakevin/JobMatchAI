from __future__ import annotations

import calendar
import math
import re
from typing import Optional

from api.models import (
    FitConfidence,
    FitScore,
    OverallEligibility,
    PracticalFitComparison,
    ScoreBreakdown,
    SkillEvidenceState,
    SkillMatchItem,
    StudentProfile,
    WorkMode,
)
from api.taxonomy import normalize_currency, normalize_discipline

DEFAULT_WEIGHTS = {
    "required_skills": 0.30,
    "preferred_skills": 0.15,
    "project_experience": 0.25,
    "education_relevance": 0.15,
    "practical_preferences": 0.15,
}

HOURS_PER_MONTH = 160
WEEKS_PER_MONTH = 4
RELEVANT_DISCIPLINES = {
    "computer science",
    "information technology",
    "data science",
    "artificial intelligence",
}


def _to_monthly(
    amount: float, period: str, duration_months: Optional[int]
) -> Optional[float]:
    """Normalize a stipend to a monthly amount, or None when not convertible.

    Non-finite inputs (NaN, +/-inf) and results are rejected so they cannot
    leak into comparisons as arbitrary true/false outcomes.
    """
    if isinstance(amount, bool):
        return None
    try:
        value = float(amount)
    except (TypeError, ValueError, OverflowError):
        return None
    if not math.isfinite(value):
        return None

    normalized = (period or "monthly").casefold()
    if normalized == "monthly":
        result = value
    elif normalized == "hourly":
        result = value * HOURS_PER_MONTH
    elif normalized == "weekly":
        result = value * WEEKS_PER_MONTH
    elif normalized == "yearly":
        result = value / 12.0
    elif normalized == "total":
        if duration_months and duration_months > 0:
            result = value / duration_months
        else:
            return None
    else:
        return None
    if not math.isfinite(result):
        return None
    return result


_ISO_DATE_PATTERN = re.compile(r"^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$")


def _parse_iso_date(value: Optional[str]) -> Optional[tuple[int, int, int, bool, bool]]:
    """Parse ISO YYYY, YYYY-MM, or YYYY-MM-DD.

    Returns (year, month, day, has_month, has_day) or None for
    unknown/invalid values. Missing month/day default to 1.
    """
    if not value or not isinstance(value, str):
        return None
    match = _ISO_DATE_PATTERN.match(value.strip())
    if not match:
        return None
    year = int(match.group(1))
    has_month = match.group(2) is not None
    has_day = match.group(3) is not None
    month = int(match.group(2) or 1)
    day = int(match.group(3) or 1)
    if not (1 <= month <= 12):
        return None
    if not (1 <= day <= 31):
        return None
    return (year, month, day, has_month, has_day)


def _norm_start_date(value: Optional[str]) -> Optional[tuple[int, int, int]]:
    """Normalize a date to (year, month, day), start-of-period for partials."""
    parsed = _parse_iso_date(value)
    if parsed is None:
        return None
    year, month, day, _has_month, _has_day = parsed
    return (year, month, day)


def _norm_bound_date(
    value: Optional[str], latest: bool
) -> Optional[tuple[int, int, int]]:
    """Normalize a preference bound; partial dates expand to period start/end."""
    parsed = _parse_iso_date(value)
    if parsed is None:
        return None
    year, month, day, has_month, has_day = parsed
    if not latest:
        return (year, month if has_month else 1, day if has_day else 1)
    # Latest bound: partial dates include the whole remaining period.
    if not has_month:
        return (year, 12, 31)
    if not has_day:
        return (year, month, calendar.monthrange(year, month)[1])
    return (year, month, day)


COVERAGE_PROVISIONAL_THRESHOLD = 60.0


def calculate_practical_fit(
    profile: StudentProfile,
    internship_mode: WorkMode,
    internship_location: str,
    internship_duration: Optional[int] = None,
    internship_hours: Optional[int] = None,
    stipend_amount: Optional[float] = None,
    is_unpaid: bool = False,
    stipend_currency: str = "USD",
    stipend_period: str = "monthly",
    internship_start_date: Optional[str] = None,
) -> tuple[PracticalFitComparison, Optional[float]]:
    prefs = profile.preferences
    details: list[str] = []
    comparisons: list[float] = []

    # 1. Work mode
    mode_match: Optional[bool] = None
    if internship_mode != WorkMode.ANY and prefs.preferred_work_modes:
        if internship_mode in prefs.preferred_work_modes:
            mode_match = True
            comparisons.append(1.0)
            details.append(f"Work mode matches ({internship_mode.value}).")
        else:
            mode_match = False
            comparisons.append(0.0)
            details.append(
                f"Work mode mismatch: Role is {internship_mode.value}, but you prefer {', '.join(m.value for m in prefs.preferred_work_modes)}."
            )

    # 2. Location
    loc_match: Optional[bool] = None
    if (
        internship_location
        and prefs.preferred_locations
        and internship_mode != WorkMode.REMOTE
    ):
        norm_cand_locs = [loc.casefold() for loc in prefs.preferred_locations]
        if (
            any(loc in internship_location.casefold() for loc in norm_cand_locs)
            or prefs.willing_to_relocate
        ):
            loc_match = True
            comparisons.append(1.0)
            details.append(f"Location ({internship_location}) is acceptable.")
        else:
            loc_match = False
            comparisons.append(0.0)
            details.append(
                f"Location preference mismatch: Role is in {internship_location}, and relocation is marked as false."
            )

    # 3. Duration
    dur_match: Optional[bool] = None
    if internship_duration and prefs.preferred_duration_months:
        if abs(internship_duration - prefs.preferred_duration_months) <= 1:
            dur_match = True
            comparisons.append(1.0)
            details.append(f"Duration matches ({internship_duration} months).")
        else:
            dur_match = False
            comparisons.append(0.5)
            details.append(
                f"Duration difference: Role is {internship_duration} months; your preferred duration is {prefs.preferred_duration_months} months."
            )

    # 4. Weekly hours
    hours_match: Optional[bool] = None
    if internship_hours and prefs.available_hours_per_week:
        if prefs.available_hours_per_week >= internship_hours:
            hours_match = True
            comparisons.append(1.0)
            details.append(
                f"Available weekly hours ({prefs.available_hours_per_week}h) cover required ({internship_hours}h)."
            )
        else:
            hours_match = False
            comparisons.append(0.3)
            details.append(
                f"Weekly hours tight: Role requires {internship_hours}h/wk; you indicated {prefs.available_hours_per_week}h/wk available."
            )

    # 5. Stipend
    stipend_match: Optional[bool] = None
    if is_unpaid:
        if prefs.unpaid_acceptable is True:
            stipend_match = True
            comparisons.append(0.8)
            details.append("Role is unpaid; your preference allows unpaid internships.")
        elif prefs.unpaid_acceptable is False:
            stipend_match = False
            comparisons.append(0.0)
            details.append(
                "Role is unpaid, but your preferences require a paid stipend."
            )
        else:
            stipend_match = None
            details.append("No unpaid preference specified.")
    elif stipend_amount is not None and prefs.minimum_stipend is not None:
        offered_currency = normalize_currency(stipend_currency or "USD")
        minimum_currency = normalize_currency(prefs.stipend_currency or "USD")
        if offered_currency != minimum_currency:
            stipend_match = None
            details.append(
                f"Stipend currency is {offered_currency} but your minimum is in {minimum_currency}; direct comparison not possible."
            )
        else:
            offered_monthly = _to_monthly(
                stipend_amount, stipend_period, internship_duration
            )
            minimum_monthly = _to_monthly(
                prefs.minimum_stipend, prefs.stipend_period, internship_duration
            )
            if offered_monthly is None or minimum_monthly is None:
                stipend_match = None
                details.append(
                    "Stipend period could not be normalized to a monthly basis; direct comparison not possible."
                )
            elif offered_monthly >= minimum_monthly:
                stipend_match = True
                comparisons.append(1.0)
                details.append(
                    f"Offered stipend ({stipend_amount}) meets your minimum ({prefs.minimum_stipend})."
                )
            else:
                stipend_match = False
                comparisons.append(0.4)
                details.append(
                    f"Offered stipend ({stipend_amount}) is below your minimum preference ({prefs.minimum_stipend})."
                )

    # 6. Start date window
    start_date_match: Optional[bool] = None
    intern_start = _norm_start_date(internship_start_date)
    earliest = _norm_bound_date(prefs.earliest_start_date, latest=False)
    latest = _norm_bound_date(prefs.latest_start_date, latest=True)
    if intern_start is not None and (earliest is not None or latest is not None):
        within = True
        if earliest is not None and intern_start < earliest:
            within = False
        if latest is not None and intern_start > latest:
            within = False
        start_date_match = within
        comparisons.append(1.0 if within else 0.0)
        if within:
            details.append(
                f"Start date ({internship_start_date}) is within your preferred window."
            )
        else:
            details.append(
                f"Start date ({internship_start_date}) is outside your preferred window "
                f"({prefs.earliest_start_date or '...'} to {prefs.latest_start_date or '...'})."
            )

    practical_score = (
        (sum(comparisons) / len(comparisons) * 100.0) if comparisons else None
    )

    return (
        PracticalFitComparison(
            work_mode_match=mode_match,
            location_match=loc_match,
            duration_match=dur_match,
            hours_match=hours_match,
            stipend_match=stipend_match,
            start_date_match=start_date_match,
            details=details,
        ),
        practical_score,
    )


def _first_reason(reasons: list[str]) -> str | None:
    return reasons[0] if reasons else None


def _fit_confidence(
    *,
    score: Optional[int],
    is_provisional: bool,
    coverage: float,
    label: str,
    unresolved_reasons: list[str],
) -> FitConfidence:
    cov = (
        coverage
        if isinstance(coverage, (int, float)) and math.isfinite(coverage)
        else 0.0
    )
    sc = score if isinstance(score, int) and not isinstance(score, bool) else None
    provisional_total = sc if is_provisional and sc is not None else None
    reason = _first_reason(unresolved_reasons)

    if is_provisional and cov < COVERAGE_PROVISIONAL_THRESHOLD:
        return FitConfidence(
            state="NOT_ENOUGH_EVIDENCE",
            display_score=None,
            band="Not enough evidence",
            tone="warn",
            coverage=cov,
            provisional_total=provisional_total,
            reason=reason,
            is_provisional=True,
        )
    if sc is None:
        stripped = label.strip() if isinstance(label, str) else ""
        band = (
            stripped
            if stripped and stripped != "Profile fit"
            else "Not enough information"
        )
        return FitConfidence(
            state="NOT_SCORED",
            display_score=None,
            band=band,
            tone="unknown",
            coverage=cov,
            provisional_total=None,
            reason=reason,
            is_provisional=is_provisional,
        )
    if is_provisional:
        return FitConfidence(
            state="PROVISIONAL",
            display_score=sc,
            band="Provisional fit",
            tone="warn",
            coverage=cov,
            provisional_total=sc,
            reason=reason,
            is_provisional=True,
        )
    if sc >= 75:
        band, tone = "Strong fit", "pass"
    elif sc >= 50:
        band, tone = "Moderate fit", "info"
    elif sc >= 25:
        band, tone = "Limited fit", "warn"
    else:
        band, tone = "Low fit", "fail"
    return FitConfidence(
        state="SCORED",
        display_score=sc,
        band=band,
        tone=tone,
        coverage=cov,
        provisional_total=None,
        reason=reason,
        is_provisional=False,
    )


def calculate_fit_score(
    skill_matches: list[SkillMatchItem],
    profile: StudentProfile,
    eligibility_status: OverallEligibility,
    practical_score: Optional[float],
    role_title: str = "",
    weights: dict[str, float] | None = None,
) -> FitScore:
    if weights is None:
        weights = DEFAULT_WEIGHTS

    req_matches = [m for m in skill_matches if m.is_required]
    pref_matches = [m for m in skill_matches if not m.is_required]

    # 1. Required skills score (0-100)
    req_score: Optional[float] = None
    if req_matches:
        points = 0.0
        for m in req_matches:
            if m.status == SkillEvidenceState.DEMONSTRATED:
                points += 1.0
            elif m.status == SkillEvidenceState.SELF_REPORTED:
                points += 0.75
            elif m.status == SkillEvidenceState.NOT_FOUND_IN_RESUME:
                points += 0.0
            elif m.status == SkillEvidenceState.CONFIRMED_GAP:
                points += 0.0
        req_score = (points / len(req_matches)) * 100.0

    # 2. Preferred skills score (0-100)
    pref_score: Optional[float] = None
    if pref_matches:
        points = 0.0
        for m in pref_matches:
            if m.status == SkillEvidenceState.DEMONSTRATED:
                points += 1.0
            elif m.status == SkillEvidenceState.SELF_REPORTED:
                points += 0.75
            else:
                points += 0.0
        pref_score = (points / len(pref_matches)) * 100.0

    # 3. Project and experience evidence score (0-100)
    proj_exp_score: Optional[float] = None
    if profile.projects or profile.experience:
        # Check relevance to required skills
        demonstrated_count = sum(
            1 for m in skill_matches if m.status == SkillEvidenceState.DEMONSTRATED
        )
        total_skills = len(skill_matches)
        if total_skills > 0:
            proj_exp_score = min(
                100.0, (demonstrated_count / total_skills) * 100.0 + 20.0
            )
        else:
            proj_exp_score = 75.0 if profile.projects else 50.0

    # 4. Education relevance score (0-100)
    edu_score: Optional[float] = None
    if profile.education:
        edu = profile.education[0]
        pts = 60.0
        if edu.discipline:
            normalized_discipline = normalize_discipline(edu.discipline)
            if normalized_discipline in RELEVANT_DISCIPLINES:
                pts += 30.0
        if edu.cgpa is not None:
            # High CGPA bonus; only when both the value and an explicit,
            # positive grading scale are finite. Never infer the scale.
            cgpa = edu.cgpa
            scale = edu.cgpa_scale
            if (
                math.isfinite(cgpa)
                and scale is not None
                and math.isfinite(scale)
                and scale > 0
                and (cgpa / scale) >= 0.75
            ):
                pts += 10.0
        edu_score = min(100.0, pts)

    # 5. Practical preference fit score
    # practical_score is passed in

    breakdown = ScoreBreakdown(
        required_skills=round(req_score, 1) if req_score is not None else None,
        preferred_skills=round(pref_score, 1) if pref_score is not None else None,
        project_experience=round(proj_exp_score, 1)
        if proj_exp_score is not None
        else None,
        education_relevance=round(edu_score, 1) if edu_score is not None else None,
        practical_preferences=round(practical_score, 1)
        if practical_score is not None
        else None,
    )

    component_values = {
        "required_skills": req_score,
        "preferred_skills": pref_score,
        "project_experience": proj_exp_score,
        "education_relevance": edu_score,
        "practical_preferences": practical_score,
    }

    evaluable_weights = {
        key: weights.get(key, DEFAULT_WEIGHTS[key])
        for key, value in component_values.items()
        if value is not None
    }
    total_evaluable_weight = sum(evaluable_weights.values())

    coverage_pct = round(total_evaluable_weight * 100.0, 1)
    unresolved_reasons: list[str] = []

    if req_score is None:
        unresolved_reasons.append("No specific required skills extracted from listing.")
    if pref_score is None:
        unresolved_reasons.append("No preferred skills listed.")
    if proj_exp_score is None:
        unresolved_reasons.append("No projects or work experience found in resume.")
    if practical_score is None:
        unresolved_reasons.append(
            "Practical details (mode, duration, stipend) not specified."
        )

    if total_evaluable_weight < 0.20:
        return FitScore(
            score=None,
            label="Not enough information",
            is_provisional=True,
            coverage_percentage=coverage_pct,
            breakdown=breakdown,
            unresolved_reasons=unresolved_reasons,
            confidence=_fit_confidence(
                score=None,
                is_provisional=True,
                coverage=coverage_pct,
                label="Not enough information",
                unresolved_reasons=unresolved_reasons,
            ),
        )

    # Calculate normalized weighted score
    weighted_sum = 0.0
    for key, weight in evaluable_weights.items():
        value = component_values[key]
        if value is not None:
            weighted_sum += value * weight
    normalized_score = round(weighted_sum / total_evaluable_weight)

    is_provisional = (eligibility_status == OverallEligibility.NEEDS_CONFIRMATION) or (
        coverage_pct < COVERAGE_PROVISIONAL_THRESHOLD
    )

    label = "Profile fit"
    if eligibility_status == OverallEligibility.NOT_ELIGIBLE:
        label = "Not eligible (academic/formal criteria unmet)"

    return FitScore(
        score=normalized_score,
        label=label,
        is_provisional=is_provisional,
        coverage_percentage=coverage_pct,
        breakdown=breakdown,
        unresolved_reasons=unresolved_reasons,
        confidence=_fit_confidence(
            score=normalized_score,
            is_provisional=is_provisional,
            coverage=coverage_pct,
            label=label,
            unresolved_reasons=unresolved_reasons,
        ),
    )
