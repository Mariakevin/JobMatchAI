# Getting started

## Prerequisites
- Linux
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

Health: http://127.0.0.1:8000/api/health  
Swagger: http://127.0.0.1:8000/docs

## Frontend
In another terminal:
~~~bash
npm install
npm run dev
~~~
Open http://127.0.0.1:5173 (or http://localhost:5173). Vite proxies /api requests to the backend at http://127.0.0.1:8000. npm run build runs TypeScript checks and the production Vite build.

## Tests
~~~bash
python -m unittest discover -s tests -v
pytest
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
