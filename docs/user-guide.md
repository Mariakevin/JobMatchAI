# User guide

## 1. Start a workspace
Open the web application. Choose a resume file (PDF, DOCX or TXT) or paste resume text. Uploads are text-extracted; scanned/image-only PDFs are not OCR processed. Review the parsed profile and edit incorrect education, skills, project, experience and preference details.

## 2. Add internship postings
Add postings as pasted descriptions or upload PDF/DOCX/TXT. The parser extracts supported attributes, skills and eligibility conditions. Up to 20 postings can be analysed at once. Review and correct extracted fields before running analysis.

## 3. Analyse
Run matching. Results separate:
- Formal eligibility condition ledger (PASS, FAIL, UNKNOWN, CONFLICT) and overall status.
- Required/preferred skill evidence with source context.
- Profile-fit score, coverage, provisional status and component breakdown.
- Practical preferences including mode, location, duration, hours, stipend and start-date windows when data permits.
- Listing-risk indicators with quoted source text.
- Gap guidance and questions for employers.

## 4. Interpret eligibility
Mandatory conditions are OR within a logic group and AND across groups. A failed mandatory group yields NOT_ELIGIBLE. Unresolved conditions yield NEEDS_CONFIRMATION unless a mandatory failure already determines the outcome. NO_FORMAL_CRITERIA means the parser extracted no formal criteria; it does not mean the employer has no requirements.

## 5. Interpret skill evidence
DEMONSTRATED means supporting evidence was found; SELF_REPORTED means listed without evidence; NOT_FOUND_IN_RESUME means not found in supplied text; CONFIRMED_GAP is student-confirmed; UNKNOWN means unresolved. Missing from the resume is not proof of inability. Use correction controls to update and reanalyse.

## 6. Practical fit and risk
Practical comparisons are scored only when data is available and comparable. Unspecified unpaid preference is not scored. Currency exchange is not performed. Risk indicators quote phrases that deserve independent verification and are not proof of fraud.

## 7. Compare and export
Filter result cards and use the comparison view to compare selected postings. Export a Markdown audit report with profile details, eligibility, fit breakdown, skill evidence, practical fit, risk excerpts and gaps.

## 8. Persistence and privacy
The workspace and analysis cache are stored locally in the browser using versioned localStorage keys. Cache reuse depends on the input fingerprint. Browser storage may be unavailable, cleared or accessible to other users of the same browser profile; it is not encrypted. Avoid storing sensitive resume details on shared devices.

## Safe workflow
1. Verify parsed profile facts against the resume.
2. Check extracted requirements against the original listing.
3. Treat UNKNOWN or CONFLICT as questions to resolve.
4. Verify employer identity and terms independently.
5. Make the application decision yourself; the app does not apply for you.
