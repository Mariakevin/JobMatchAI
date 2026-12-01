# Testing and security

## Test inventory
Static source inspection of the current repository found:
- 184 Python test methods across API, end-to-end, hardening, matcher, non-finite input, parser-edge, regression and scenario suites.
- 30 frontend test cases across merge, fingerprint, persistence and internship-list utilities.
- 214 total test definitions counted in source. This is not a test-run result.

## Test areas
| Suite | Coverage |
|---|---|
| test_api.py | Endpoint validation and behaviour |
| test_e2e_workflow.py | Matching workflow |
| test_hardening.py | Request and file-input hardening |
| test_matcher.py | Legacy compatibility |
| test_nonfinite.py | Non-finite numeric and JSON handling |
| test_parser_edges.py | Extraction edge cases |
| test_regression_bugfixes.py | Regressions |
| test_scenarios.py | 16 core eligibility/evidence/practical/risk scenarios |
| Frontend Vitest | Posting merges, fingerprinting, local persistence and list operations |

Run backend tests:
~~~bash
python -m unittest discover -s tests -v
# or
python -m pytest
~~~

Run frontend tests and build:
~~~bash
npm test
npm run build
~~~

Static checks:
~~~bash
ruff check api tests
mypy api
~~~

These commands are documented; this page does not claim they were run during this documentation update.

## Input security
The API enforces a 6 MiB request-body cap and rate limits mutating requests by IP using an in-memory sliding window (default 120/minute; JOBMATCH_RATE_LIMIT_PER_MIN changes the limit). Health endpoints are exempt. Uploads are validated by supported extension/content and document-container checks. Extracted text and request fields have length constraints. Errors are sanitised.

## Privacy boundary
The current project is local-first. Workspace snapshots and cached analysis are stored in browser localStorage. The backend does not include an account system or database-backed saved history. localStorage is not encrypted and should not be treated as secure storage on a shared device. Clear workspace/cache from the application or browser storage when appropriate.

## LLM and prompt-injection boundary
The analysis pipeline is deterministic and does not call an external generative AI model. Uploaded text is treated as data. Future AI integration would require explicit privacy review, instruction/data separation and structured-output validation.

## Responsible interpretation
Risk indicators are heuristics; they do not prove fraud. Profile-fit weights are not calibrated to hiring outcomes. Missing resume evidence is not necessarily a confirmed skill gap. Users should verify requirements and employers independently.

## Accessibility
The design targets WCAG 2.2 AA-oriented patterns such as semantic labels, keyboard operation, focus visibility, reduced motion and accessible dialogs. This is a design target, not a formal accessibility audit or conformance claim.
