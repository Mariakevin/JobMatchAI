# Architecture

## Architectural style
JobMatch AI separates the React/TypeScript browser workspace from the Python FastAPI service. The frontend manages local workspace state, review and correction, filters, comparisons and report export. The API validates requests, extracts documents and runs deterministic matching logic. No generative AI service is used in the analysis pipeline.

## Data flow
1. Resume file or pasted text is submitted to extraction.
2. The parser produces a StudentProfile that the user can review and edit.
3. Internship descriptions are submitted as text or files and parsed into InternshipDetail records.
4. The user reviews extracted criteria and corrects fields as needed.
5. Structured profile and postings are sent to the matching endpoint.
6. The orchestrator invokes eligibility evaluation, skill evidence matching, practical-fit calculation, score calculation and listing-risk analysis.
7. The response is rendered in the results workspace; users can filter, compare, correct, reanalyse and export.

## Frontend
| Path | Responsibility |
|---|---|
| src/App.tsx | Main workspace composition |
| src/hooks/ | Workspace state, analysis sequencing, profile/posting state and cancellation |
| src/components/profile/ | Resume source, profile summary, editor, preferences and skill correction |
| src/components/internships/ | Posting editor, extraction preview and condition editor |
| src/components/results/ | Eligibility, fit score, skill evidence, risks, gaps, filters and comparison |
| src/components/ui/ | Reusable interface components |
| src/lib/api.ts | API requests, timeout and cancellation |
| src/lib/persistence.ts | Versioned local workspace snapshot and analysis cache |
| src/lib/fingerprint.ts | Input fingerprinting to avoid stale cached analysis |
| src/lib/report.ts | Markdown audit report generation/download |
| src/lib/mergeInternship.ts | Merge extraction with user-edited posting fields |
| src/types.ts | Frontend contract types |

## Backend
| Module | Responsibility |
|---|---|
| api/main.py | Routes, Pydantic request schemas, middleware, CORS, validation and sanitised errors |
| api/models.py | Domain/request/response models |
| api/resume_parser.py | Document extraction and resume profile parsing |
| api/internship_parser.py | Posting extraction |
| api/parsing/ | Text, skill, work-mode, practical-term, condition and risk extraction helpers |
| api/taxonomy.py | Canonical aliases and normalisation |
| api/eligibility_engine.py | Condition evaluation and eligibility aggregation |
| api/skill_matcher.py | Skill evidence classification and gap guidance |
| api/fit_scorer.py | Practical fit and weighted profile-fit score |
| api/orchestrator.py | Coordinates analysis stages |
| api/matcher.py | Legacy matching compatibility path |

## Domain objects
StudentProfile, InternshipDetail, EligibilityCondition, ConditionEvaluation, EligibilityResult, SkillMatchItem, FitScore, PracticalFitComparison, RiskIndicator, GapReport, InternshipMatchAnalysis and MatchResponse are defined in api/models.py and represented in src/types.ts.

## Local persistence
A versioned workspace snapshot and a separate analysis cache are stored in browser localStorage. Cache reuse requires a matching input fingerprint. Invalid, future-version or unreadable storage is ignored safely. This is browser-local storage, not encrypted storage, cloud backup or server-side history.

## Runtime and API protection
The backend limits request bodies to 6 MiB, uses a per-IP in-memory sliding-window limiter for mutating API requests (default 120/minute; configurable), exempts health routes, validates upload type/content and unsafe document containers, and sanitises errors. CORS is configured for local development origins.

See [API reference](api-reference.md) and [Decision model](decision-model.md).
