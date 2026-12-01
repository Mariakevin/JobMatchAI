from __future__ import annotations

import re

from api.models import RiskIndicator, WorkMode
from api.parsing.practical_terms import extract_stipend_and_compensation
from api.parsing.skills import extract_skills_from_text
from api.parsing.work_mode import extract_work_mode
from api.parsing.conditions import (
    extract_formal_eligibility_conditions,
    DEPOSIT_BLOCK_PATTERN,
    DEPOSIT_KEYWORD_PATTERN,
    FEE_BLOCK_PATTERN,
    FEE_KEYWORD_PATTERN,
    GUARANTEE_BLOCK_PATTERN,
    GUARANTEE_KEYWORD_PATTERN,
    TRAINING_BLOCK_PATTERN,
    TRAINING_KEYWORD_PATTERN,
)
from api.parsing.text import _first_active_excerpt

MONEY_PATTERN = re.compile(
    r"(?:(?P<cur1>\$|₹|€|£|\brs\.?|\binr\b|\busd\b|\beur\b|\bgbp\b|\bpounds?\b)\s*"
    r"(?P<amt1>[0-9][0-9,]*(?:\.[0-9]+)?)"
    r"|(?P<amt2>[0-9][0-9,]*(?:\.[0-9]+)?)\s*"
    r"(?P<cur2>inr|usd|eur|rupees|gbp|pounds?))"
    r"\s*(?:(?:per|/|-)\s*(?P<period>month|mo|week|wk|hour|hr|year|yr|total|lump\s+sum)"
    r"|(?P<period_bare>total|lump\s+sum))?",
    re.IGNORECASE,
)
# A months/weeks figure is only the internship's duration when the local
# context is actually about the engagement. These patterns deliberately exclude
# figures that describe experience, notice periods, probation, or contracts.


def analyze_listing_risks(text: str) -> list[RiskIndicator]:
    indicators: list[RiskIndicator] = []

    # 1. Application / Registration Fee
    fee_excerpt = _first_active_excerpt(FEE_BLOCK_PATTERN, FEE_KEYWORD_PATTERN, text)
    if fee_excerpt:
        indicators.append(
            RiskIndicator(
                category="application_fee",
                severity="warning",
                title="Application fee requested",
                excerpt=fee_excerpt,
                explanation="Legitimate internships rarely charge an application or registration fee. Review carefully before making any payment.",
            )
        )

    # 2. Security deposit / Equipment fee
    deposit_excerpt = _first_active_excerpt(
        DEPOSIT_BLOCK_PATTERN, DEPOSIT_KEYWORD_PATTERN, text
    )
    if deposit_excerpt:
        indicators.append(
            RiskIndicator(
                category="security_deposit",
                severity="warning",
                title="Security deposit requested",
                excerpt=deposit_excerpt,
                explanation="Requiring a deposit or equipment payment prior to starting an internship is a common warning sign.",
            )
        )

    # 3. Paid training condition
    training_excerpt = _first_active_excerpt(
        TRAINING_BLOCK_PATTERN, TRAINING_KEYWORD_PATTERN, text
    )
    if training_excerpt:
        indicators.append(
            RiskIndicator(
                category="paid_training",
                severity="warning",
                title="Paid training condition",
                excerpt=training_excerpt,
                explanation="Internships that condition placement on purchasing a paid training course warrant careful scrutiny.",
            )
        )

    # 4. Guaranteed selection / 100% job placement claims (negation-aware)
    guarantee_excerpt = _first_active_excerpt(
        GUARANTEE_BLOCK_PATTERN, GUARANTEE_KEYWORD_PATTERN, text
    )
    if guarantee_excerpt:
        indicators.append(
            RiskIndicator(
                category="guaranteed_job",
                severity="review_carefully",
                title="Unconditional selection claim",
                excerpt=guarantee_excerpt,
                explanation="Claims of guaranteed job placement or selection without evaluation can be unrealistic marketing claims.",
            )
        )

    # 5. Premature sensitive data requests
    sensitive_match = re.search(
        r"([^.!?\n]*?\b(?:bank\s+account\s+details|ssn|social\s+security\s+number|passport\s+copy|aadhaar\s+card|net\s+banking)\b[^.!?\n]*)",
        text,
        re.IGNORECASE,
    )
    if sensitive_match:
        indicators.append(
            RiskIndicator(
                category="early_sensitive_data",
                severity="warning",
                title="Premature sensitive data requested",
                excerpt=sensitive_match.group(1).strip(),
                explanation="Requesting bank account details or official identity documents in the initial description is unusual before an official offer.",
            )
        )

    # 6. Vague identity or missing responsibilities. Only flag genuinely empty
    # postings; short listings that still carry extractable facts are legitimate.
    if len(text.strip()) < 100:
        required_skills, preferred_skills = extract_skills_from_text(text)
        conditions = extract_formal_eligibility_conditions(text)
        (
            stipend_amount,
            _currency,
            _period,
            _disclosed,
            is_unpaid,
            _contradictions,
        ) = extract_stipend_and_compensation(text)
        work_mode, _location = extract_work_mode(text)
        has_extractable_facts = bool(
            required_skills
            or preferred_skills
            or conditions
            or stipend_amount is not None
            or is_unpaid
            or work_mode != WorkMode.ANY
        )
        if not has_extractable_facts:
            indicators.append(
                RiskIndicator(
                    category="vague_identity",
                    severity="notice",
                    title="Brief or vague description",
                    excerpt=text[:100] + "...",
                    explanation="The listing contains very few details about duties, qualifications, or employer background.",
                )
            )

    return indicators
