# Campus Event Management System

A full-stack campus event discovery and registration workflow using React, Express, MongoDB and JWT authentication. Students apply to events; administrators create events and approve or reject pending applications.

## Run locally

Prerequisites: Node.js 22+, npm, and a running MongoDB database.

1. Run `npm ci` at the repository root. Copy `.env.example` to `.env`. Generate a new secret with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Set the MongoDB URI.
2. Set `ADMIN_ID` and `ADMIN_PASSWORD` in the local environment and run `npm run seed` to create an admin without deleting existing records.
3. Start the API with `npm start`. In another terminal run `cd frontend`, `npm install`, `npm run dev`. Open http://localhost:5173.
4. Register a student using POST /api/auth/register (JSON: registerId, name, password); the login page uses the account created there.

## Design

```mermaid
flowchart LR
    A[React UI] --> B[Express API]
    B --> C[JWT identity and role lookup]
    C --> D[(MongoDB)]
    D --> E[Unique registration index]
```

## Security and correctness improvements

- Registration always creates a student; only local provisioning can create admins.
- Authenticated routes verify signed tokens and reload the user's current role. Old tokens must be discarded.
- Unique compound index prevents concurrent duplicate registrations. Existing duplicates must be resolved manually before startup.
- Event titles and account identity are read from the database, not trusted from client payloads.
- Invalid requests are rejected; terminal registration decisions cannot be overwritten.
- Environment secrets are no longer tracked; seed script no longer deletes records.
- Run `npm test` for input validation tests. CI also builds the React frontend.

**Security notice:** Rotate any JWT secret or database credentials previously committed or used with this repo. Removing the environment file from the current branch does not remove it from Git history.

**Limitations:** Prototype, not production ready. Seats are informational; capacity-safe approvals, transactional event deletion/registration, authentication rate limiting, secure cookie/session storage, database-backed integration tests and frontend lockfile are next steps. The browser currently stores tokens in localStorage. Do not expose this API publicly until these are addressed. Datadog workflow is manual and requires configured secrets.
