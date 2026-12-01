# Getting started

## Prerequisites
- Python 3.10 or newer
- Node.js 20 or newer and npm
- Git

## Clone
~~~bash
git clone https://github.com/Mariakevin/JobMatchAI.git
cd JobMatchAI
~~~

## Backend
~~~bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn api.main:app --reload --port 8000
~~~
Windows PowerShell activation: .venv\\Scripts\\Activate.ps1.

Health: http://localhost:8000/api/health  
Swagger: http://localhost:8000/docs

## Frontend
In another terminal:
~~~bash
npm install
npm run dev
~~~
Open http://localhost:5173. Vite proxies /api requests to the backend at port 8000. npm run build runs TypeScript checks and the production Vite build.

## Tests
~~~bash
python -m unittest discover -s tests -v
npm test
npm run build
~~~

## Configuration and limits
- VITE_API_BASE_URL can override the frontend API prefix.
- JOBMATCH_RATE_LIMIT_PER_MIN configures the in-memory API rate limit (default 120 mutating requests/minute per IP).
- Upload limit is 5 MiB; extracted text is capped at 60,000 characters.
- Total HTTP request body cap is 6 MiB.
- Supported document types are PDF, DOCX and TXT; scanned files require selectable text.

## Troubleshooting
- If matching fails, check the backend health endpoint and ensure both processes are running.
- If a document extracts no text, it may be scanned or unsupported/corrupt.
- CORS is configured for the default local frontend ports. Adjust deliberately for other development origins.
- If browser persistence is unavailable, the workspace still operates in memory but cannot reliably restore saved state.
