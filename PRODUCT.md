# Product

<!-- impeccable:product-schema 1 -->

## Platform

Linux desktop web application

## Users

Primary users are career-center advisors who review internship postings and student profiles on behalf of students. They use the product to audit eligibility and fit, spot risk, and compare opportunities before advising a student.

The interface is also directly usable by students (it presents a personal profile, postings, and results), but advisors are the confirmed primary audience.

## Product Purpose

JobMatchAI is a deterministic, local-first decision-support tool for internship opportunities. It turns a student profile and one or more internship postings into an auditable record of formal eligibility, explainable fit, practical constraints, and listing risks.

Success means an advisor can open a posting and a student profile and answer, with evidence: is the student formally eligible; how well do they fit and why; what practical constraints apply; does the listing look exploitative; and how do the options compare.

## Positioning

The product is deterministic and LLM-free. Eligibility is evaluated by explicit rules into PASS / FAIL / UNKNOWN / CONFLICT states, and fit is explained through weighted, evidence-backed components rather than a black-box score. It is explicitly not a probability of acceptance and never submits applications on the user's behalf.

## Operating Context

Advisors work from resumes (PDF, DOCX, or pasted text) and internship postings (pasted text or uploaded files). They review extracted education, skills, conditions, and preferences; correct mistakes; run analysis; inspect per-condition reasons and evidence; compare up to 20 postings; and export a Markdown audit report to share with a student or colleague. Processing is local-first, with no third-party data sharing.

## Capabilities and Constraints

- Deterministic eligibility engine over explicit conditions: degree, level, discipline, marks/CGPA, graduation date, year, semester, enrolment, and other structured criteria, with PASS / FAIL / UNKNOWN / CONFLICT outcomes and per-condition reasons.
- Explainable fit scoring with component weights, coverage/provisional states, and an explicit "not enough information" result instead of a fabricated score.
- Practical-fit checks: work mode, location/relocation, duration, weekly hours, stipend (currency/period-aware), start-date window, and a tri-state unpaid preference.
- Listing risk indicators: fees, deposits, paid training as a condition, guaranteed selection, premature sensitive-data requests, and vague organizations, with quoted evidence and negation handling.
- Evidence provenance for skills (demonstrated / self-reported / not found / confirmed gap) and contradiction detection across postings.
- Resume and posting extraction (PDF/DOCX/TXT and pasted text), editable extracted conditions and skills, and stale-data protection when descriptions change.
- Side-by-side comparison and Markdown audit-report export.
- Up to 20 postings per analysis; local-first processing; no auto-submission.
- Constraints: no LLM or black-box scoring; deterministic rules only; not an acceptance-probability predictor; no third-party data sharing; MIT-licensed and open source.

## Brand Commitments

The product name is JobMatchAI. Its voice is plain, evidence-backed, and honest about uncertainty: outcomes are framed as decision support, never as a guarantee or probability of acceptance. The repository is MIT-licensed and intended to remain open source.

## Evidence on Hand

- Working FastAPI backend and React 18 + TypeScript frontend in this repository.
- A 214-test suite (184 Python tests and 30 frontend tests) covering the engine, parsers, API, scenarios, hardening, regressions, and client utilities.
- README and docs describing the scoring model, condition states, provenance, and security posture.
- No real customer testimonials, benchmarks, pricing, or partner claims exist; future work must not fabricate them.

## Product Principles

1. Determinism over prediction: the same profile and posting must produce the same auditable result.
2. Show evidence, not verdicts: every status and score should point back to the condition, excerpt, or preference that produced it.
3. Be honest about uncertainty: prefer UNKNOWN, CONFLICT, or "not enough information" over a false PASS or FAIL.
4. Respect the user's privacy and agency: local-first processing, and never submit or act on the user's behalf.
5. Keep the human in the loop: extracted data stays editable, and corrections trigger re-analysis.

## Accessibility & Inclusion

Targets WCAG 2.2 AA: keyboard operability, visible focus, semantic structure, labelled controls, reduced-motion support, and dialog semantics for comparison.
