from __future__ import annotations

import json
import math
from enum import Enum
from typing import Annotated, Any, Optional
from pydantic import (
    BaseModel,
    Field,
    FiniteFloat,
    StringConstraints,
    field_validator,
)


class WorkMode(str, Enum):
    REMOTE = "remote"
    HYBRID = "hybrid"
    ONSITE = "on-site"
    ANY = "any"


class ConditionStatus(str, Enum):
    PASS = "PASS"
    FAIL = "FAIL"
    UNKNOWN = "UNKNOWN"
    CONFLICT = "CONFLICT"


class OverallEligibility(str, Enum):
    ELIGIBLE = "ELIGIBLE"
    NOT_ELIGIBLE = "NOT_ELIGIBLE"
    NEEDS_CONFIRMATION = "NEEDS_CONFIRMATION"
    NO_FORMAL_CRITERIA = "NO_FORMAL_CRITERIA"


class SkillEvidenceState(str, Enum):
    DEMONSTRATED = "DEMONSTRATED"
    SELF_REPORTED = "SELF_REPORTED"
    NOT_FOUND_IN_RESUME = "NOT_FOUND_IN_RESUME"
    CONFIRMED_GAP = "CONFIRMED_GAP"
    UNKNOWN = "UNKNOWN"


class StudentPreferences(BaseModel):
    preferred_work_modes: list[WorkMode] = Field(
        default_factory=list,
        max_length=3,
    )
    preferred_locations: list[Annotated[str, StringConstraints(max_length=500)]] = (
        Field(default_factory=list, max_length=50)
    )
    willing_to_relocate: bool = False
    earliest_start_date: Optional[str] = Field(default=None, max_length=100)
    latest_start_date: Optional[str] = Field(default=None, max_length=100)
    available_hours_per_week: Optional[int] = None
    preferred_duration_months: Optional[int] = None
    minimum_stipend: Optional[Annotated[FiniteFloat, Field(ge=0)]] = None
    stipend_currency: str = Field(default="USD", max_length=50)
    stipend_period: str = Field(
        default="monthly", max_length=50
    )  # monthly, weekly, total, hourly
    unpaid_acceptable: Optional[bool] = None  # None = not specified


class EducationItem(BaseModel):
    level: str = Field(
        default="", max_length=100
    )  # undergraduate, postgraduate, diploma, doctorate
    degree: str = Field(
        default="", max_length=200
    )  # B.Tech, BCA, BS, M.Tech, MCA, etc.
    discipline: str = Field(default="", max_length=200)  # Computer Science, IT, etc.
    institution: str = Field(default="", max_length=500)
    current_year: Optional[int] = None
    current_semester: Optional[int] = None
    enrolment_status: str = Field(
        default="enrolled", max_length=50
    )  # enrolled, completed, graduated
    graduation_date: Optional[str] = Field(
        default=None, max_length=100
    )  # YYYY-MM or YYYY
    cgpa: Optional[FiniteFloat] = None
    cgpa_scale: Optional[Annotated[FiniteFloat, Field(gt=0)]] = None


class SkillProvenance(BaseModel):
    name: str = Field(max_length=200)
    normalized_name: str = Field(max_length=200)
    source: str = Field(
        default="resume", max_length=100
    )  # resume, student_confirmed, manual
    evidence_refs: list[str] = Field(default_factory=list, max_length=50)
    student_confirmed: bool = False
    is_confirmed_gap: bool = False
    confidence: Annotated[FiniteFloat, Field(ge=0, le=1)] = 1.0


class ProjectItem(BaseModel):
    title: str = Field(max_length=500)
    description: str = Field(default="", max_length=20000)
    technologies: list[str] = Field(default_factory=list, max_length=100)


class ExperienceItem(BaseModel):
    role: str = Field(max_length=500)
    organization: str = Field(default="", max_length=500)
    description: str = Field(default="", max_length=20000)
    technologies: list[str] = Field(default_factory=list, max_length=100)


class StudentProfile(BaseModel):
    id: str = Field(default="default_student", max_length=200)
    education: list[EducationItem] = Field(default_factory=list, max_length=50)
    skills: list[SkillProvenance] = Field(default_factory=list, max_length=500)
    projects: list[ProjectItem] = Field(default_factory=list, max_length=200)
    experience: list[ExperienceItem] = Field(default_factory=list, max_length=200)
    certifications: list[Annotated[str, StringConstraints(max_length=500)]] = Field(
        default_factory=list, max_length=200
    )
    coursework: list[Annotated[str, StringConstraints(max_length=500)]] = Field(
        default_factory=list, max_length=200
    )
    preferences: StudentPreferences = Field(default_factory=StudentPreferences)
    raw_text: str = Field(default="", max_length=60000)


MAX_CONDITION_VALUE_JSON = 8000


def _reject_non_finite_numbers(value: Any) -> None:
    """Raise ValueError if anything nested in value is NaN or infinite."""
    pending = [value]
    while pending:
        current = pending.pop()
        if isinstance(current, float) and not math.isfinite(current):
            raise ValueError(
                "condition value contains a non-finite number "
                "(NaN or infinity is not allowed)"
            )
        if isinstance(current, dict):
            pending.extend(current.keys())
            pending.extend(current.values())
        elif isinstance(current, (list, tuple, set)):
            pending.extend(current)


class EligibilityCondition(BaseModel):
    condition_id: str = Field(max_length=200)
    condition_type: str = Field(
        max_length=100
    )  # degree, discipline, year, semester, enrolment, graduation_date, marks, location, citizenship, other
    operator: str = Field(max_length=50)  # ==, in, >=, <=, between
    value: Any = Field(default=None)  # string, list of strings, number, or tuple/range
    logic_group: str = Field(
        default="default", max_length=200
    )  # Group name or boolean logic ID: conditions in same group are OR, between groups AND
    is_mandatory: bool = True
    original_text: str = Field(default="", max_length=4000)
    source_reference: str = Field(default="", max_length=4000)
    extraction_confidence: Annotated[FiniteFloat, Field(ge=0, le=1)] = 1.0

    @field_validator("value")
    @classmethod
    def validate_value(cls, value: Any) -> Any:
        """Reject non-finite numbers and unreasonably large condition values."""
        _reject_non_finite_numbers(value)
        if isinstance(value, str):
            if len(value) > MAX_CONDITION_VALUE_JSON:
                raise ValueError(
                    f"condition value string exceeds {MAX_CONDITION_VALUE_JSON} characters"
                )
            return value
        if isinstance(value, (list, tuple, set)):
            if len(value) > 1000:
                raise ValueError("condition value list has too many entries")
            items = list(value)
            for item in items:
                if isinstance(item, str) and len(item) > MAX_CONDITION_VALUE_JSON:
                    raise ValueError(
                        f"condition value entry exceeds {MAX_CONDITION_VALUE_JSON} characters"
                    )
            serialized = json.dumps(items, default=str)
            if len(serialized) > MAX_CONDITION_VALUE_JSON:
                raise ValueError(
                    f"condition value exceeds {MAX_CONDITION_VALUE_JSON} characters when serialized"
                )
            return value
        if isinstance(value, dict):
            serialized = json.dumps(value, default=str)
            if len(serialized) > MAX_CONDITION_VALUE_JSON:
                raise ValueError(
                    f"condition value exceeds {MAX_CONDITION_VALUE_JSON} characters when serialized"
                )
            if len(value) > 1000:
                raise ValueError("condition value mapping has too many entries")
            return value
        return value


class InternshipDetail(BaseModel):
    id: str = Field(default="0", max_length=200)
    title: str = Field(min_length=1, max_length=200)
    company: str = Field(default="", max_length=200)
    source_url: Optional[str] = Field(default=None, max_length=2000)
    description: str = Field(min_length=1, max_length=20000)
    domain: str = Field(default="", max_length=200)
    responsibilities: list[str] = Field(default_factory=list, max_length=200)
    work_mode: WorkMode = WorkMode.ANY
    location: str = Field(default="", max_length=500)
    duration_months: Optional[int] = None
    start_date: Optional[str] = Field(default=None, max_length=100)
    end_date: Optional[str] = Field(default=None, max_length=100)
    weekly_hours: Optional[int] = None
    stipend_amount: Optional[Annotated[FiniteFloat, Field(ge=0)]] = None
    stipend_currency: str = Field(default="USD", max_length=50)
    stipend_period: str = Field(default="monthly", max_length=50)
    stipend_disclosed: bool = True
    is_unpaid: bool = False
    application_deadline: Optional[str] = Field(default=None, max_length=100)
    eligibility_conditions: list[EligibilityCondition] = Field(
        default_factory=list, max_length=100
    )
    required_skills: list[str] = Field(default_factory=list, max_length=100)
    preferred_skills: list[str] = Field(default_factory=list, max_length=100)
    tools_and_tech: list[str] = Field(default_factory=list, max_length=100)
    has_contradictions: bool = False
    contradiction_details: list[str] = Field(default_factory=list, max_length=100)


class ConditionEvaluation(BaseModel):
    condition_id: str
    condition_type: str
    is_mandatory: bool
    status: ConditionStatus  # PASS, FAIL, UNKNOWN, CONFLICT
    original_text: str
    expected: Any
    actual: Any
    reason: str
    logic_group: str


class EligibilityResult(BaseModel):
    status: OverallEligibility
    summary: str
    unresolved_mandatory_count: int = 0
    conditions: list[ConditionEvaluation] = Field(default_factory=list)


class SkillMatchItem(BaseModel):
    internship_skill: str
    normalized_skill: str
    status: SkillEvidenceState  # DEMONSTRATED, SELF_REPORTED, NOT_FOUND_IN_RESUME, CONFIRMED_GAP, UNKNOWN
    is_required: bool = True
    matched_student_skill: Optional[str] = None
    evidence_source: str = ""  # projects, experience, coursework, self_report, none
    supporting_excerpt: str = ""
    confidence: float = 1.0


class ScoreBreakdown(BaseModel):
    required_skills: Optional[float] = None
    preferred_skills: Optional[float] = None
    project_experience: Optional[float] = None
    education_relevance: Optional[float] = None
    practical_preferences: Optional[float] = None


class FitConfidence(BaseModel):
    state: str  # NOT_SCORED | NOT_ENOUGH_EVIDENCE | PROVISIONAL | SCORED
    display_score: Optional[int] = None
    band: str = ""
    tone: str = "unknown"
    coverage: float = 0.0
    provisional_total: Optional[int] = None
    reason: Optional[str] = None
    is_provisional: bool = False


class FitScore(BaseModel):
    score: Optional[int] = None  # 0-100 whole number or None if not enough info
    label: str = "Profile fit"
    is_provisional: bool = False
    coverage_percentage: float = 100.0
    formula_description: str = (
        "Weighted score: Required skills (30%), Preferred skills (15%), "
        "Projects/Experience (25%), Education relevance (15%), Practical preferences (15%)."
    )
    breakdown: ScoreBreakdown = Field(default_factory=ScoreBreakdown)
    unresolved_reasons: list[str] = Field(default_factory=list)
    confidence: Optional[FitConfidence] = None


class PracticalFitComparison(BaseModel):
    work_mode_match: Optional[bool] = None
    location_match: Optional[bool] = None
    duration_match: Optional[bool] = None
    hours_match: Optional[bool] = None
    stipend_match: Optional[bool] = None
    start_date_match: Optional[bool] = None
    details: list[str] = Field(default_factory=list)


class RiskIndicator(BaseModel):
    category: str  # application_fee, security_deposit, paid_training, guaranteed_job, early_sensitive_data, vague_identity, unpaid_warning
    severity: str  # warning, notice, review_carefully
    title: str
    excerpt: str
    explanation: str


class GapItem(BaseModel):
    skill_or_requirement: str
    category: str  # missing_required, missing_preferred, confirmed_gap, missing_proof
    guidance: str  # e.g., "Learn this skill" vs "If you have used this in a project, document it"
    priority: str  # high, medium, low


class GapReport(BaseModel):
    gaps: list[GapItem] = Field(default_factory=list)
    questions_for_employer: list[str] = Field(default_factory=list)


class InternshipMatchAnalysis(BaseModel):
    internship_id: str
    title: str
    company: str
    eligibility: EligibilityResult
    fit_score: FitScore
    skill_matches: list[SkillMatchItem] = Field(default_factory=list)
    practical_fit: PracticalFitComparison = Field(
        default_factory=PracticalFitComparison
    )
    risk_indicators: list[RiskIndicator] = Field(default_factory=list)
    gap_report: GapReport = Field(default_factory=GapReport)
    internship_detail: InternshipDetail


MATCH_RESPONSE_CONTRACT_VERSION = 1


class MatchResponse(BaseModel):
    contract_version: int = MATCH_RESPONSE_CONTRACT_VERSION
    profile: StudentProfile
    matches: list[InternshipMatchAnalysis]
    scoring_weights: dict[str, float] = Field(
        default_factory=lambda: {
            "required_skills": 0.30,
            "preferred_skills": 0.15,
            "project_experience": 0.25,
            "education_relevance": 0.15,
            "practical_preferences": 0.15,
        }
    )
