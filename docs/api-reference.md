# API reference

FastAPI application: api/main.py. Local base URL: http://127.0.0.1:8000. Swagger UI: /docs. OpenAPI JSON: /openapi.json.

## Routes
| Method | Path | Purpose |
|---|---|---|
| GET | /api/health | Health and version |
| GET | /health | Health alias |
| POST | /api/resume/extract | Upload PDF/DOCX/TXT and return text plus structured profile |
| POST | /api/resume/parse-text | Parse pasted resume text |
| POST | /api/internship/extract | Extract posting details from text |
| POST | /api/internship/extract-file | Upload posting file and return structured posting plus text |
| POST | /api/match | Structured matching request or legacy resume-text request |
| POST | /api/reanalyze | Re-run structured analysis |

## Upload and validation limits
- Resume and posting uploads: 5 MiB limit, supported extensions PDF, DOCX, TXT.
- Extracted/pasted text: maximum 60,000 characters.
- Internship description: 1–20,000 characters.
- Title: 1–200 characters; company up to 200.
- Matching requests: 1–20 internship records.
- HTTP request body: 6 MiB maximum.

Document extraction is text-based; scanned/image-only PDFs are not OCR processed. Upload validation checks file types/content and unsafe document-container structures.

## Request forms
POST /api/match accepts either:
1. Structured request with profile: StudentProfile and internships: InternshipDetail[] (recommended).
2. Legacy request with resume_text and simplified internship input objects.

POST /api/reanalyze accepts the structured form. Field-level schemas are defined in api/models.py and served by OpenAPI.

## Example: text parsing
~~~json
{
  "text": "Education: MCA\nSkills: Python, SQL\nProjects: Internship matching application"
}
~~~

## Example: internship extraction
~~~json
{
  "title": "Software Intern",
  "company": "Example",
  "description": "MCA students. Python required. Hybrid, 3 months.",
  "source_url": null
}
~~~

## Example: posting file upload
~~~bash
curl -X POST http://localhost:8000/api/internship/extract-file \
  -F "file=@posting.pdf;type=application/pdf" \
  -F "title=Software Intern"
~~~

## Service controls
- Request body cap: 6 MiB.
- Mutating API requests are rate-limited by IP with a 60-second sliding window. Default 120 requests/minute, configurable using JOBMATCH_RATE_LIMIT_PER_MIN.
- Health endpoints are exempt from rate limiting.
- CORS defaults to localhost:5173 and 127.0.0.1:5173.
- Errors are sanitised; unexpected details are logged server-side.

## Frontend client
src/lib/api.ts applies a request timeout and forwards AbortSignal cancellation. VITE_API_BASE_URL may override the default relative /api prefix.

## Version
Health currently reports 0.2.0. No formal compatibility policy is defined; check the generated OpenAPI schema and Pydantic models when integrating.
