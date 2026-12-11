# Campus Event Management System

![CI](https://github.com/punith2625158-afk/campus-event-management-system/actions/workflows/ci.yml/badge.svg)
![Stack](https://img.shields.io/badge/stack-React%20%7C%20Express%20%7C%20MongoDB-2563eb)

A full-stack student event portal with role-aware authentication, registration workflows, capacity-safe approvals and audit metadata. The interesting engineering problem is not just displaying events: concurrent administrators must never approve more students than available seats.

## Design prototype

[Between Bells](design/between-bells/) is a standalone campus wayfinding case study with a downloadable offline prototype. It does not modify the event portal.

## Features

| Student | Administrator | Reliability |
|---|---|---|
| Account creation and sign-in | Create and delete events | Transactional capacity enforcement |
| Search events and see remaining seats | Approve or reject applications | Unique registration index |
| Apply and track decisions | View registration history | Decision actor and timestamp |
| In-memory browser token | Capacity conflicts surfaced in UI | Bounded authentication throttling |

## Attendance and audit trail (v1.3)

Administrators can check in an approved registration directly from the registration table. An atomic conditional update records the first check-in timestamp and administrator; repeated or simultaneous requests preserve the original audit record. Pending and rejected registrations cannot check in. The student sees attendance confirmation, and the admin dashboard counts checked-in registrations. This is manual staff-recorded attendance, not proof of physical presence or QR validation.

The MongoDB integration test now covers concurrent duplicate check-ins, rejection of unapproved check-ins and preservation of audit metadata.

## Architecture

~~~mermaid
flowchart LR
  UI[React / Vite] --> API[Express REST API]
  API --> Auth[JWT + live role lookup]
  Auth --> Service[Registration service]
  Service --> TX[MongoDB transaction]
  TX --> E[(Events)]
  TX --> R[(Registrations)]
~~~

### Why the transaction works

Every registration, approval and deletion takes a write lock on the same event document by incrementing its revision inside a transaction. Approvals count existing approved registrations before changing a pending record. Competing transactions conflict and retry using a fresh snapshot. The unique index on student and event prevents duplicate applications. A rejected/full transaction rolls back its writes. This serializes mutations per event; unrelated events can proceed independently. Remaining-seat displays are advisory snapshots, not reservations.

## Run locally

Requirements: Node.js 22+, MongoDB replica set (including Atlas), npm. For a disposable local database:

~~~bash
docker run -d --name campus-mongo -p 127.0.0.1:27017:27017 mongo:8 --replSet rs0 --bind_ip_all
docker exec campus-mongo mongosh --eval 'rs.initiate({_id:"rs0",members:[{_id:0,host:"localhost:27017"}]})'
npm ci
~~~

Copy .env.example to .env and generate a fresh secret:

~~~bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
~~~

Set JWT_SECRET, ADMIN_ID and ADMIN_PASSWORD locally. Wait until MongoDB elects its primary, then run npm run seed and npm start. In a second terminal:

~~~bash
cd frontend
npm install
npm run dev
~~~

Open http://localhost:5173. Create a student account through the login page or sign in using the locally provisioned administrator. No demo credentials are embedded. The admin seed never deletes records or silently promotes an existing student.

## API reference

| Method | Endpoint | Access |
|---|---|---|
| GET | /health | Public |
| POST | /api/auth/register | Public, student only |
| POST | /api/auth/login | Public |
| GET / POST | /api/events | Signed in / admin |
| DELETE | /api/events/:id | Admin |
| POST | /api/registrations | Student |
| GET | /api/registrations/my | Signed in |
| GET | /api/registrations/all | Admin |
| PATCH | /api/registrations/:id | Admin |
| POST | /api/registrations/:id/check-in | Admin; approved only, idempotent |

A full event or repeated decision returns HTTP 409; invalid input returns 400. Clients send a Bearer token for protected routes.

## Verification

Run npm test for validation and rate-limiter tests. To include the real MongoDB transaction test, set TEST_MONGO_URI to a disposable replica set; the test creates and deletes its own database. CI provisions a replica set and builds the frontend. Check the CI badge for actual results.

## Security and boundaries

- Previously committed secrets must be rotated; removing .env from HEAD does not erase history.
- Tokens are held in browser memory, not localStorage; refreshing signs the user out.
- Authentication throttling is per-process, IP-based and fixed-window; distributed deployment needs a shared limiter and trusted proxy configuration.
- Existing registrations with missing events or already over-capacity counts are not automatically repaired. Existing duplicate records must be resolved before index creation. The app prevents additional approvals once capacity is reached.
- Replica-set transactions are required; standalone MongoDB is no longer supported. Keep the local API private; production still needs HTTPS, monitoring, privacy controls, backups and end-to-end testing.
- Public registration does not verify institutional identity. This is a prototype, not an official university system.
