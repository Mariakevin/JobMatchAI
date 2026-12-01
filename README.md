<div align="center">

# 🎓 JobMatch AI

### Intelligent Internship Matching & Evidence-Backed Eligibility Assistant

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com)
[![React](https://img.shields.io/badge/Frontend-React_18_%2B_TypeScript-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev)
[![Vite](https://img.shields.io/badge/Bundler-Vite_6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev)
[![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![Tests](https://img.shields.io/badge/Tests-214_test_cases_in_source-4caf50?style=flat-square)](#-automated-testing--scenario-matrix)
[![Deterministic Engine](https://img.shields.io/badge/Engine-Deterministic_Rules-orange?style=flat-square)](#-deterministic-hard-eligibility-engine)
[![WCAG 2.2 AA](https://img.shields.io/badge/Accessibility-WCAG_2.2_AA-1F4FD8?style=flat-square)](#-design-system)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

<p align="center">
  <b>A student-side decision-support tool.</b><br/>
  Evaluate explicit academic eligibility, audit skill evidence, align practical constraints, and inspect listing warnings — with transparent rationales, never an opaque percentage.
</p>

[**Quickstart**](#-quickstart) · [**Why JobMatch AI?**](#-why-jobmatch-ai) · [**Architecture**](#-architecture--workflow) · [**Scoring**](#-explainable-fit-scoring-model) · [**Tests**](#-automated-testing--scenario-matrix) · [**API**](#-api-reference) · [**Design**](#-design-system) · [**Documentation**](docs/index.md)

</div>

---

> [!NOTE]
> **Product Positioning & Philosophy**  
> JobMatch AI helps students decide which internships are genuinely worth pursuing and what they should clarify or improve before applying. It does **not** predict selection probability, guarantee an interview, verify an employer's legal status, or make hiring decisions. It is designed to empower students with auditable evidence and total control over their data.

---

## 💡 Why JobMatch AI?

Traditional ATS tools and resume matchers treat candidates as a bag of keywords and produce opaque, uninterpretable percentages. JobMatch AI redesigns this from the **student's perspective**:

| Dimension | Generic ATS / Keyword Scrapers | JobMatch AI (Student-Side Assistant) |
|---|---|---|
| **Academic Eligibility** | Conflates skill similarity with hard eligibility conditions. | **Independent Deterministic Engine:** Evaluates degrees, semesters, GPA thresholds, and graduation windows under strict boolean `AND`/`OR` logic. |
| **Missing Keywords** | Assumes absence of keyword = student lacks the skill. | **Evidence Provenance:** Distinguishes `DEMONSTRATED`, `SELF_REPORTED`, `NOT_FOUND_IN_RESUME`, and `CONFIRMED_GAP`. |
| **Match Score Meaning** | Black-box "88% probability of hire" (false precision). | **Explainable 5-Component Score:** Weighted, inspectable components; cannot override ineligibility; marked `Provisional` if unverified. |
| **Practical Constraints** | Ignores student timetable, stipend needs, and commute. | **First-Class Constraints:** Compares remote/hybrid/on-site mode, hours/week, duration, and minimum stipend. |
| **Listing Safety** | Displays scam and fraudulent postings indiscriminately. | **Warning Indicators:** Quotes exact triggering excerpts for application fees, security deposits, paid training, or early sensitive data. |
| **Student Control** | Read-only; cannot correct parsing errors. | **Interactive Corrections:** Students can edit extracted facts, confirm/dispute skills, and trigger instant re-analysis. |

---

## 🎨 Design system

The frontend uses an **"Instrument"** design system: warm paper `#F8F7F3`, ink text, a single blue accent `#1F4FD8`, IBM Plex Sans/Mono/Serif, 1px rules, 2px section rules, 4px radius, and hard offset shadows only on the hero specimen card and the analyze CTA. Status is never colour-only — every verdict ships an icon and a word. Neumorphism and glassmorphism are rejected for content surfaces on WCAG 2.2 AA grounds; neo-brutalist signals are used as accents. Full rationale, tokens, component patterns, and sources live in [`docs/design-research.md`](docs/design-research.md).

---

## 🔄 Architecture & Workflow

JobMatch AI follows a hybrid architecture: document parsing and heuristic entity extraction produce structured constraints, while **deterministic application code** evaluates eligibility rules and calculates fit scores.

```mermaid
flowchart TD
    subgraph S1["1. Ingestion & Profile Parsing"]
        A["Resume File (PDF, DOCX, TXT)"] --> B["File Extraction & Prompt Injection Defense"]
        B --> C["Structured Student Profile<br/>(Degree, Discipline, GPA, Skills, Projects, Constraints)"]
    end
    subgraph S2["2. Internship Extraction"]
        D["Internship Description(s)"] --> E["Structured Extraction & Contradiction Detection"]
        E --> F["Internship Requirements<br/>(Conditions, Skills, Work Mode, Stipend, Duration)"]
    end
    subgraph S3["3. Deterministic Decision Pipeline"]
        C & F --> G["Deterministic Eligibility Engine<br/>(PASS / FAIL / UNKNOWN / CONFLICT)"]
        C & F --> H["Skill Provenance & Matcher<br/>(DEMONSTRATED / SELF_REPORTED / NOT_FOUND / GAP)"]
        C & F --> I["Practical Constraints Alignment<br/>(Work Mode, Hours, Duration, Stipend)"]
        C & F --> J["Listing Risk Analyzer<br/>(Fees, Deposits, Paid Training, Early Data)"]
    end
    subgraph S4["4. Explainable Output & Interaction"]
        G & H & I --> K["5-Component Fit Scorer<br/>(Auditable Profile Fit % · Provisional Flag)"]
        G & H & I & J & K --> L["Interactive Results Board"]
        L --> M["Student Gap Guidance & Clarification Questions"]
        L --> N["Side-by-Side Comparison View"]
        L -->|Student Confirms / Edits| C
    end
    classDef primary fill:#edf4ed,stroke:#245846,stroke-width:1.5px,color:#183d31;
    classDef engine fill:#fef6ec,stroke:#c88454,stroke-width:1.5px,color:#7a431d;
    classDef action fill:#f2f6fa,stroke:#3b6998,stroke-width:1.5px,color:#1e3e60;
    class A,D,C,F primary;
    class G,H,I,J,K engine;
    class L,M,N action;
```

---

## ✨ Core Features

### 1. Document Extraction & Entity Normalization
- Supports text-based **PDF**, **DOCX**, and **UTF-8 TXT** documents up to 5 MB.
- Treats resume and job-posting text strictly as untrusted data (no prompt injection execution).
- Normalizes degrees (`B.Tech`, `BCA`, `B.Sc`, `M.Tech`, `MCA`, `MBA`, `Diploma`) and academic disciplines.
- Normalizes technical skills using a canonical alias taxonomy (`JS` → `JavaScript`, while strictly ensuring `Java` ≠ `JavaScript`).
- Keeps role **duration**, required prior **experience**, **notice** period, and **probation** terms as distinct parsing facts rather than collapsing them into one field.

### 2. Internship Posting Extraction
- Accepts an internship posting as raw text (`POST /api/internship/extract`) or as a file upload (`POST /api/internship/extract-file`, `.txt` / `.pdf` / `.docx`, up to 5 MB).
- Produces a structured `InternshipDetail`: formal eligibility conditions, required vs. preferred skills, tools/tech, work mode, location, duration, weekly hours, stipend, start/end dates, and contradiction flags.

### 3. Deterministic Hard Eligibility Engine
Evaluates explicit mandatory conditions independently from skills:
- **Condition Types:** `degree`, `level`, `discipline`, `marks` (CGPA/percentage), `semester`, `year`, `graduation_date`, `enrolment`.
- **Condition States:** `PASS`, `FAIL`, `UNKNOWN` (never silently converted), `CONFLICT`.
- **Overall Outcomes:** `ELIGIBLE`, `NOT_ELIGIBLE`, `NEEDS_CONFIRMATION`, `NO_FORMAL_CRITERIA`.

### 4. Evidence-Backed Skill Provenance
- `DEMONSTRATED`: Substantiated by a project, work experience, certification, or coursework excerpt.
- `SELF_REPORTED`: Listed by the student without concrete project evidence.
- `NOT_FOUND_IN_RESUME`: Not mentioned; highlights room to add truthful documentation.
- `CONFIRMED_GAP`: Student explicitly verified they do not know the skill.

### 5. Listing Risk Indicators
Quotes exact triggering excerpts for: application/registration fees, security/equipment deposits, paid training as a condition, unconditional/guaranteed selection claims, premature sensitive-data requests, vague organization/missing responsibilities.

### 6. Side-by-Side Comparison
Compare selected internships in a **native `<dialog>`** element (`src/components/results/ComparisonDialog.tsx`, `showModal()`); no third-party modal library.

---

## 📊 Explainable Fit Scoring Model

The fit score is a configurable whole number from **0 to 100** labeled **Profile Fit** (never "probability of acceptance"):

$$\text{Profile Fit Score} = \text{round}\left( \frac{\sum_{i \in \text{Evaluable}} \text{Score}_i \times \text{Weight}_i}{\sum_{i \in \text{Evaluable}} \text{Weight}_i} \right)$$

| Component | Default Weight | Measurement & Evidence Source |
|---|:---:|---|
| **Required-Skill Evidence** | **30%** | Overlap of explicitly required skills; `DEMONSTRATED` (100% credit) vs `SELF_REPORTED` (75% credit). |
| **Preferred-Skill Relevance** | **15%** | Alignment with nice-to-have / bonus skills. Missing preferred skills do not affect hard eligibility. |
| **Project & Experience Evidence** | **25%** | Evidence that the candidate applied technologies in projects, coursework, or prior internships. |
| **Education Relevance** | **15%** | Alignment of degree and discipline with role domain (excluding hard conditions already checked). |
| **Practical Preference Fit** | **15%** | Alignment of work mode, location, weekly hours, duration, and minimum acceptable stipend. |

**Unpaid preference is tri-state.** `unpaid_acceptable` can be *not specified*, *acceptable*, or *paid-only*. Leaving it unspecified means the unpaid-stipend aspect is **not scored** — it neither rewards nor penalizes an unpaid listing. It is only scored when the student states an explicit preference.

> [!IMPORTANT]
> **Scoring Safeguards**
> 1. **Cannot Override Ineligibility:** A `NOT_ELIGIBLE` candidate keeps that label regardless of a high skill score.
> 2. **Provisional Status:** When mandatory conditions remain `NEEDS_CONFIRMATION` or evaluable coverage is under 70%, the score is tagged **Provisional**.
> 3. **Non-Silent Coverage:** Components that cannot be evaluated display as *Not enough information* rather than silently defaulting to zero.

---

## 🚀 Quickstart

### Prerequisites

- **Python 3.10+**
- **Node.js 20+** and **npm**

### 1. Clone & Set Up the Backend

```bash
git clone https://github.com/Mariakevin/JobMatchAI.git
cd JobMatchAI

python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt

uvicorn api.main:app --reload --port 8000
```

> API runs at `http://localhost:8000`; interactive Swagger docs at `http://localhost:8000/docs`.

### 2. Set Up the React Frontend

```bash
npm install
npm run dev
```

> Open `http://localhost:5173`. The Vite dev server proxies `/api` calls to the Python API on port 8000.

---

## 🧪 Automated Testing & Scenario Matrix

```bash
source .venv/bin/activate
python -m unittest discover -s tests
```

The suite covers unit tests, direct in-process API tests (`tests/test_api.py` calls the endpoint functions; no live HTTP server), HTTP-level hardening tests (`tests/test_hardening.py`), parser edge cases (`tests/test_parser_edges.py`), end-to-end workflow tests, regression tests, and all **16 mandatory test scenarios** (`tests/test_scenarios.py`):

| # | Scenario | Key Assertion | Status |
|:---:|---|---|:---:|
| 1 | Straightforward Eligible Student | `ELIGIBLE`, 0 unresolved | ✅ |
| 2 | Degree Mismatch | `NOT_ELIGIBLE` with exact reason | ✅ |
| 3 | Alternative Degrees | `ELIGIBLE`; degree condition passes | ✅ |
| 4 | Unknown Marks | `NEEDS_CONFIRMATION` (never `NOT_ELIGIBLE`) | ✅ |
| 5 | Resume Omission | Skill status `NOT_FOUND_IN_RESUME` | ✅ |
| 6 | Student-Confirmed Gap | Skill status `CONFIRMED_GAP` + guidance | ✅ |
| 7 | Alias Match | `JS` ↔ `JavaScript`; `Java` ≠ `JavaScript` | ✅ |
| 8 | Required vs Preferred | Affects preferred component only | ✅ |
| 9 | Compound Eligibility | Boolean `AND`/`OR` groups correct | ✅ |
| 10 | Graduation Window | Boundaries pass; outside years fail | ✅ |
| 11 | Contradictory Posting | `CONFLICT` + review warning | ✅ |
| 12 | Practical Mismatch | Work-mode mismatch; academic stays `ELIGIBLE` | ✅ |
| 13 | Unpaid Internship | Transparent unpaid status, no fraud claims | ✅ |
| 14 | Fee Request | Risk warning with exact quoted excerpt | ✅ |
| 15 | Prompt Injection | Treated as untrusted text; scoring uncompromised | ✅ |
| 16 | Low-Quality Scan | Clean HTTP 400/422 with guidance | ✅ |

```
Ran ~180 tests
OK
```

---

## 🔌 API Reference

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Healthcheck and service version. |
| `POST` | `/api/resume/extract` | Upload `.pdf`/`.docx`/`.txt` (up to 5 MB); returns text + parsed `StudentProfile`. |
| `POST` | `/api/resume/parse-text` | Parse raw resume text into structured `StudentProfile`. |
| `POST` | `/api/internship/extract` | Parse raw posting into structured `InternshipDetail` with formal conditions. |
| `POST` | `/api/internship/extract-file` | Upload posting `.pdf`/`.docx`/`.txt` (up to 5 MB); returns structured `InternshipDetail` plus extracted text. |
| `POST` | `/api/match` | Execute full deterministic matching for a profile and postings. |
| `POST` | `/api/reanalyze` | Recalculate matches after profile edits or skill confirmations. |

### Sample Match Request Payload

```json
{
  "profile": {
    "education": [{ "degree": "B.Tech", "discipline": "Computer Science", "current_semester": 6, "cgpa": 8.5, "cgpa_scale": 10.0, "graduation_date": "2025" }],
    "skills": [{ "name": "Python", "normalized_name": "python", "source": "resume_demonstrated", "is_confirmed_gap": false }],
    "preferences": { "preferred_work_modes": ["remote"], "minimum_stipend": 1000.0, "unpaid_acceptable": false }
  },
  "internships": [
    {
      "id": "role_1", "title": "Backend Engineering Intern", "company": "CloudScale",
      "work_mode": "remote", "duration_months": 3, "stipend_amount": 1500.0,
      "required_skills": ["python", "fastapi"],
      "eligibility_conditions": [
        { "condition_id": "c1", "condition_type": "degree", "operator": "==", "value": "b.tech", "logic_group": "degree_req", "is_mandatory": true, "original_text": "B.Tech in Computer Science" }
      ]
    }
  ]
}
```

### Sample: Extract Internship from an Uploaded File

`POST /api/internship/extract-file` accepts a multipart form upload (`.txt` / `.pdf` / `.docx`) and returns the structured internship plus the extracted text:

```bash
curl -X POST http://localhost:8000/api/internship/extract-file \
  -F "file=@internship_posting.pdf;type=application/pdf" \
  -F "title=Backend Engineering Intern"
```

---

## 📁 Repository Structure

```
JobMatchAI/
├── api/                  # FastAPI backend (parsing, eligibility, scoring, risks)
├── src/                  # React frontend
│   ├── App.tsx           # Page composition + hook wiring
│   ├── main.tsx          # React entrypoint
│   ├── types.ts          # Shared TS API types
│   ├── styles.css        # @import entrypoint for styles/*.css
│   ├── styles/           # tokens, base, layout, forms, cards, results, modal
│   ├── lib/              # api client, defaults, formatting, match filters, internship merge, report
│   ├── hooks/            # useWorkspace (state, sequencing, abort, debounce)
│   └── components/       # layout, ui, profile, internships, results + AnalyzeBar
├── tests/                # 214 test definitions (184 Python + 30 frontend; unit, API, scenarios, e2e, hardening, parser edges, regression)
├── docs/                 # Design research & system documentation
└── ...
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18, TypeScript 5.7, Vite 6 |
| Styling | Plain CSS (design tokens, no Tailwind, no component library) |
| Icons | lucide-react |
| Backend | FastAPI, Pydantic v2, Uvicorn, python-multipart |
| Document parsing | pypdf, python-docx |
| Testing | unittest (184 Python test methods; pytest-compatible) + Vitest (30 frontend cases) |

---

## 🔒 Security, Privacy & Responsible AI

- **No Data Harvesting or Auto-Submissions:** Runs on the student's device / private backend instance. Never auto-applies or sends data to third parties.
- **Untrusted Document Boundaries:** All uploaded text is parsed as data, not system instructions (prompt-injection safe).
- **Zero Hallucination of Credentials:** Missing information results in `UNKNOWN` with clear questions to ask the employer.
- **Local-first privacy:** Analysis does not call external AI services or send documents to third parties by design. The browser stores workspace snapshots and cached analysis in localStorage; this storage is not encrypted and may persist until cleared.
- **API Hardening:** Request bodies are capped at 6 MB; mutating `/api/*` endpoints are rate limited per IP (sliding window, default 120 requests/minute, `/api/health` exempt, overridable via `JOBMATCH_RATE_LIMIT_PER_MIN`); uploads are checked for magic bytes and unsafe ZIP structures; extracted text and model outputs are length-capped; errors are sanitized without leaking internals.

---

## 🛠️ Development

### Backend

```bash
python3 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt -r requirements-dev.txt
```

Run the backend test suite (184 Python test methods in source; no live server needed):

```bash
source .venv/bin/activate
python -m unittest discover -s tests
# or
.venv/bin/python -m pytest
```

> Note: a bare `pytest` found on `PATH` may run under a different Python
> interpreter than `.venv`. Use `.venv/bin/python -m pytest`, or activate the
> virtualenv first, so tests run against the same interpreter and packages.

Lint (Ruff `E4/E7/E9/F`; config in `ruff.toml`):

```bash
.venv/bin/ruff check api tests
```

Type-check (mypy; config in `mypy.ini`):

```bash
.venv/bin/mypy api
```

> The current codebase passes both checks clean: `ruff check api tests` and `mypy api`.

### Frontend

```bash
npm install
npm run build    # tsc -b && vite build
npm run dev      # http://localhost:5173; proxies /api to http://localhost:8000
```

---

## 🤝 Contributing

Contributions are welcome. Please:
1. Fork the repository and create a feature branch.
2. Keep changes focused and add tests for new behavior.
3. Ensure `npm run build` passes and `python -m unittest discover -s tests` is green.
4. Open a pull request with a clear description.

---

## 📚 Documentation

The detailed project documentation is maintained in [`docs/`](docs/index.md). Start with the [documentation index](docs/index.md), or open the [project overview](docs/project-overview.md), [getting started guide](docs/getting-started.md), [user guide](docs/user-guide.md), [architecture](docs/architecture.md), [decision model](docs/decision-model.md), [API reference](docs/api-reference.md), [testing and security notes](docs/testing-security.md), the [development guide](docs/development.md), and the [references](docs/references.md) page.

## 📄 License

Released under the [MIT License](LICENSE). Copyright (c) 2026 JobMatch AI contributors — see the file for the full text.

<div align="center">
<sub>Built with care for students navigating their early career opportunities.</sub>
</div>
