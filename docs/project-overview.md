# Project overview

## Abstract
JobMatch AI is a local-first internship decision-support application for students and career advisors. It turns resume information and internship postings into a structured, reviewable analysis of formal eligibility, skill evidence, profile fit, practical constraints, and listing-risk indicators. Its matching pipeline is deterministic and LLM-free. It does not predict hiring or submit applications.

## Problem definition
Manual resume-to-internship comparison is time-consuming and can conflate mandatory conditions with preferred skills. Keyword-only scores often hide their rationale and can treat a missing resume keyword as proof of a skill gap. Listings may also contain incomplete or contradictory details. JobMatch AI makes the evidence and uncertainty visible.

## Objectives
- Extract resume and internship text from supported formats or pasted text.
- Normalise degree, discipline, skills and stipend terminology.
- Evaluate mandatory criteria using PASS, FAIL, UNKNOWN and CONFLICT.
- Preserve skill evidence provenance.
- Produce a weighted, inspectable fit score with coverage and provisional state.
- Compare practical preferences including work mode, location, hours, duration, stipend and start-date window.
- Flag selected listing-risk language with the triggering excerpt.
- Allow edits, comparison, local persistence and audit export.

## Current scope
**Implemented:** resume and posting upload (PDF, DOCX, TXT) and paste; extraction preview and corrections; structured analysis of up to 20 postings; eligibility and skill evidence; practical fit; risk indicators; filters and side-by-side comparison; browser localStorage snapshot and analysis cache; Markdown audit report export.

**Not implemented:** OCR for scanned documents; live job discovery; employer verification; cloud accounts or shared database; cross-device sync; application submission; predictive selection probability; third-party AI calls. Currency conversion is not performed.

## Functional requirements
| ID | Requirement |
|---|---|
| FR-01 | Extract supported resume files or pasted text into a structured profile. |
| FR-02 | Extract posting details from pasted text or supported files. |
| FR-03 | Analyse 1–20 postings in one request. |
| FR-04 | Evaluate mandatory eligibility conditions and expose reasons. |
| FR-05 | Match skills with evidence states and source excerpts. |
| FR-06 | Calculate profile-fit score, breakdown, coverage and confidence/provisional state. |
| FR-07 | Compare supported practical constraints and listing warnings. |
| FR-08 | Edit extracted profile and posting criteria and reanalyse. |
| FR-09 | Filter and compare result cards. |
| FR-10 | Save and restore the workspace locally when browser storage is available. |
| FR-11 | Export a Markdown audit report. |

## Non-functional requirements
Explainability, local-first privacy, input validation, reliability, maintainability and accessibility are design goals. WCAG 2.2 AA is a target, not a certified conformance claim.

## Environment
| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript 5.7, Vite 6 |
| Styling | Plain CSS and project design tokens |
| Icons | lucide-react |
| Backend | Python 3.10+, FastAPI, Pydantic v2, Uvicorn |
| Document extraction | pypdf, python-docx |
| Tests | Python unittest / pytest-compatible; Vitest |
| Persistence | Versioned browser localStorage snapshot and analysis cache |

For setup, see [Getting started](getting-started.md). For the workflow, see [User guide](user-guide.md).
