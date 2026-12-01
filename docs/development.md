# Development guide

## Repository structure
- api/: FastAPI routes, request controls, models, parsing and matching logic.
- api/parsing/: shared text, skill, work-mode, practical, eligibility and risk extraction.
- src/: React and TypeScript workspace.
- src/components/: profile, posting, results, layout and UI components.
- src/hooks/: workspace state and analysis workflows.
- src/lib/: API client, persistence, fingerprinting, posting merge helpers and audit report export.
- src/styles/: design tokens and CSS.
- tests/: Python test suites.
- docs/: user, technical, design and research documentation.

## Local development
Start the API and frontend in separate terminals using [Getting started](getting-started.md).

## Change workflow
1. Create a focused branch.
2. Identify the owning module.
3. Update Pydantic models and TypeScript types together when contracts change.
4. Add tests for expected, unknown, conflict and error cases.
5. Run Python tests, frontend tests, build and static checks as relevant.
6. Update documentation and README navigation.
7. Review accessibility, privacy and error states.
8. Submit a pull request with scope, test evidence and known limitations.

## Coding principles
- Separate extraction from evaluation.
- Preserve source excerpts and rationale.
- Keep eligibility independent from fit scoring.
- Missing resume evidence must not be silently treated as a confirmed gap.
- Risk flags are warnings, not fraud verdicts.
- Keep the app local-first and LLM-free unless a change explicitly revises product policy and privacy requirements.
- Keep API types consistent across backend and frontend.
- Preserve request cancellation and fingerprint-based stale-result protection.

## Pull request checklist
- [ ] Focused change and clear rationale.
- [ ] Tests added/updated.
- [ ] Python tests pass.
- [ ] Frontend tests and build pass.
- [ ] API/type contract updated.
- [ ] Documentation updated.
- [ ] No secrets, personal resume data or generated local files committed.
