# MediGate-Backend — Minor Issues Backlog (9 Issues)

Sized strictly as **100 pts (Trivial / Good First Issue)** in Drips Wave criteria.

---

## #1: Add OpenAPI documentation annotations to HL7 FHIR patient transformation endpoints

- **Labels**: `complexity:trivial, backend, documentation, good first issue`

- **Complexity**: `100 pts` (Trivial)


### Summary
Document FHIR R4 Patient and Observation conversion endpoints in FastAPI / NestJS Swagger docs.

### Requirements
- Add summaries, descriptions, and FHIR resource schemas to `/api/v1/fhir/patient` and `/api/v1/fhir/observation`.
- Provide example FHIR JSON payloads in documentation decorators.
- Verify Swagger UI generates compliant documentation.

---

## #2: Enhance health check endpoint to report database connectivity status and service latency

- **Labels**: `complexity:trivial, backend, code-hygiene`

- **Complexity**: `100 pts` (Trivial)


### Summary
Expand `/api/health` to perform a lightweight ping check to verify database and cache responsiveness.

### Requirements
- Return JSON with `{ status: "healthy", db: "connected", latency_ms: 4, timestamp: "..." }`.
- Ensure health check times out within 2 seconds if database is unreachable.
- Add automated test verifying health check response format.

---

## #3: Document encryption key, database URL, and port settings in .env.example

- **Labels**: `complexity:trivial, backend, documentation, good first issue`

- **Complexity**: `100 pts` (Trivial)


### Summary
Provide clear documentation and dummy secret configurations for all healthcare backend environment variables.

### Requirements
- Document `DATABASE_URL`, `HIPAA_ENCRYPTION_KEY`, `SOROBAN_RPC_URL`, and `LOG_LEVEL`.
- Include instructions on generating secure 256-bit AES keys for local development.
- Verify backend crashes safely with helpful message if keys are omitted.

---

## #4: Standardize exception handlers to return consistent RFC-7807 problem details

- **Labels**: `complexity:trivial, backend, code-hygiene`

- **Complexity**: `100 pts` (Trivial)


### Summary
Standardize HTTP error responses according to the RFC-7807 Problem Details specification.

### Requirements
- Format errors with `{ type: string, title: string, status: number, detail: string, instance: string }`.
- Implement global exception filter for validation and database errors.
- Add unit test verifying error payload format on 404 and 400 errors.

---

## #5: Add request correlation ID header (x-correlation-id) to all incoming log records

- **Labels**: `complexity:trivial, backend, code-hygiene`

- **Complexity**: `100 pts` (Trivial)


### Summary
Improve audit log tracing across distributed healthcare microservices by tagging each request with a correlation ID.

### Requirements
- Read or generate `x-correlation-id` header in request middleware.
- Attach correlation ID to all application log statements.
- Return `x-correlation-id` in HTTP response headers.

---

## #6: Add unit test verifying 422 Unprocessable Entity on invalid FHIR payload

- **Labels**: `complexity:trivial, backend, testing, good first issue`

- **Complexity**: `100 pts` (Trivial)


### Summary
Ensure the FHIR parser rejects malformed JSON bodies that lack required FHIR resource fields.

### Requirements
- Write test in `tests/fhir_validation_test.py` submitting a Patient payload missing `resourceType`.
- Assert response code is HTTP 422 with validation explanation.
- Verify test suite passes with `pytest`.

---

## #7: Add pip-audit / npm audit security check to continuous integration scripts

- **Labels**: `complexity:trivial, backend, ci, security`

- **Complexity**: `100 pts` (Trivial)


### Summary
Configure automated dependency vulnerability scanning in CI workflow to prevent known CVE regressions.

### Requirements
- Add vulnerability audit step to `.github/workflows/ci.yml`.
- Add local audit command in package / Makefile scripts.
- Verify command runs cleanly with zero high-severity vulnerabilities.

---

## #8: Document data retention policy and cryptographic hashing scheme in SECURITY.md

- **Labels**: `complexity:trivial, backend, documentation`

- **Complexity**: `100 pts` (Trivial)


### Summary
Document healthcare record privacy guarantees, on-chain hash storage, and data retention windows in `SECURITY.md`.

### Requirements
- Detail how patient PII is stored off-chain while only cryptographic SHA-256 hashes reside on Soroban.
- Describe emergency break-glass audit trail retention (90 days on-chain, 7 years off-chain).
- Add security contact email for vulnerability disclosures.

---

## #9: Add API endpoint summary table and quickstart setup guide to README.md

- **Labels**: `complexity:trivial, backend, documentation`

- **Complexity**: `100 pts` (Trivial)


### Summary
Enhance `README.md` with complete developer onboarding steps and a table of REST endpoints.

### Requirements
- Document local environment setup with Docker Compose.
- Tabulate endpoints under `/api/v1/patients`, `/api/v1/emergency`, and `/api/v1/audit`.
- Provide curl examples for authenticating and creating emergency requests.

---
