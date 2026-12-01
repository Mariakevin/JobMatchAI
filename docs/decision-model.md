# Decision model

JobMatch AI keeps eligibility, skill evidence, practical fit, profile fit and listing-risk indicators as separate outputs. A score never overrides a mandatory eligibility failure. Risk indicators are heuristics, not fraud verdicts.

## Formal eligibility
Each extracted condition is evaluated as PASS, FAIL, UNKNOWN or CONFLICT with a reason. Mandatory conditions are grouped by logic_group:
- Within a group: OR — any passing condition passes the group; all failures fail it; otherwise it remains unresolved.
- Across mandatory groups: AND — any failed group makes the overall result NOT_ELIGIBLE.
- If no group fails but one or more groups are unresolved, the result is NEEDS_CONFIRMATION.
- If every mandatory group passes, the result is ELIGIBLE.
- If no formal criteria or contradiction was extracted, the result is NO_FORMAL_CRITERIA.

Supported conditions include degree, level, discipline, marks/CGPA, semester, year, graduation date, enrolment and other structured criteria. Extraction can miss or misread text; review the original posting.

## Skill evidence
| State | Meaning |
|---|---|
| DEMONSTRATED | Evidence is supported by projects, experience, coursework, certifications or relevant profile detail. |
| SELF_REPORTED | Skill is listed but no supporting evidence was found. |
| NOT_FOUND_IN_RESUME | Skill is not found in supplied resume/profile; it is not proof of inability. |
| CONFIRMED_GAP | Student explicitly confirms not having the skill. |
| UNKNOWN | Evidence state could not be resolved confidently. |

Required and preferred skills are evaluated separately. Skill aliases are normalised; distinct names such as Java and JavaScript are kept distinct.

## Profile-fit score
Default weights:
| Component | Weight |
|---|---:|
| Required skills | 30% |
| Preferred skills | 15% |
| Project/experience evidence | 25% |
| Education relevance | 15% |
| Practical preferences | 15% |

The weighted mean is renormalised across components with available evidence. Coverage is the sum of evaluable component weights. If evaluable weight is below 20%, the system reports “Not enough information”. The score is provisional when eligibility is NEEDS_CONFIRMATION or coverage is below 70%. A NOT_ELIGIBLE outcome remains clearly labelled, regardless of numeric fit.

Required and preferred skill components grant full credit to DEMONSTRATED and 75% to SELF_REPORTED; absent and confirmed-gap evidence receive no points. Other component formulas are implemented in api/fit_scorer.py and should be treated as code-authoritative.

## Practical fit
When data permits, compares work mode, location/relocation, duration, weekly hours, stipend and start-date preference window. Unpaid preference is tri-state: acceptable, unacceptable, or unspecified. Unspecified unpaid preference is not scored. Stipend comparisons require compatible currencies and normalisable periods; no FX conversion is performed.

## Listing-risk indicators
Text-pattern checks can flag application fees, security/equipment deposits, paid training conditions, guaranteed-selection claims, early sensitive-data requests and unusually brief/vague postings. Some rules account for negation. Each indicator includes a source excerpt and explanation. These signals are not verification of employer identity, legality or fraud.

## Uncertainty and limitations
Parsing is heuristic and language-pattern based. OCR is not available for scanned documents. Users should verify extracted facts and formal requirements against the source listing. The score is not calibrated against hiring outcomes and must not be described as selection probability.
