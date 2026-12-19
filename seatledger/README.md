# SeatLedger

Two buyers pick the same front-row seat. One sees a confirmation, the other loses connectivity and retries. How many tickets should exist?

SeatLedger is a runnable, single-event reservation service built with Python 3.12, SQLite and browser JavaScript. Its central invariant is **one active reservation per seat**, even when an entire group books together.

## Try it locally

From the repository root on the seatledger branch, run

```sh
cd seatledger
python server.py
```

Open [localhost:8080](http://localhost:8080) in two independent browser windows, one private. Hold A1 and A2 in one window. The other map should update within a polling interval of about one second. Release the group or let 90 seconds pass, then confirm A1 in the second window. Refresh to check that the booking survives. No payment is collected.

For Docker, run these commands inside this directory.

```sh
docker build -t seatledger .
docker run --rm -p 127.0.0.1:8080:8080 -v seats:/data seatledger
```

## How the transaction works

1. Acquire the SQLite writer lock with BEGIN IMMEDIATE before reading the server clock. A waiting request cannot confirm using a timestamp collected before it waited.
2. Check the session and request key. Replays return the original success with replay=true. Changed payloads conflict. Failed attempts do not consume the key.
3. Remove expired allocations. Reads already treat past-deadline holds as free. Expiry events appear on the next successful fresh write.
4. Insert every seat under a unique primary key. Any collision rolls back the entire group. Only the holding session can confirm or release.
5. Commit the reservation, inventory, audit event and retry receipt together. Confirmation keeps the inventory rows permanently.

## HTTP contract

Supply Authorization with Bearer followed by a random 32–64 character lowercase hex session secret. Use a fresh Idempotency-Key of 8–80 letters, digits or hyphens per logical write. Preserve it across retries.

| Method | Path | Body or response |
|---|---|---|
| GET | /state | Seat map, server time, own tickets and eight recent events |
| POST | /commands | {"action":"hold","value":["A1","B1"]} |
| POST | /commands | {"action":"confirm","value":"<reservation id>"} |
| POST | /commands | {"action":"release","value":"<reservation id>"} |

Writes return id, status and replay. Read current state after replay because the original hold may have expired. Errors use 400 for validation, 401 for missing session, 409 for conflicts and 503 for storage unavailability.

## Verification

```sh
python -m unittest -v
# Optional browser test in a virtual environment
python -m pip install playwright
python -m playwright install chromium
python smoke.py
```

The contention test synchronizes 64 threads with separate database connections on one seat and checks for exactly one successful allocation and one event. The HTTP test exercises two session identities over loopback. The browser test uses desktop and mobile contexts against a disposable database.

## Design limits

This local demo serializes writes on one machine. WAL allows concurrent readers. The race test measures correctness, not throughput. A larger deployment could partition inventory by event and lock requested rows in sorted order in PostgreSQL. Keep a unique event/seat constraint as a final safeguard.

Session secrets live in sessionStorage. Closing the tab can lose access to confirmed tickets. The demo has no account recovery, payments, abuse controls or receipt retention policy. Use a production HTTP server, authenticated accounts, TLS and rate limits before exposing it publicly. For a fresh demo set LEDGER_DB to a new database path before starting.

## Group seating and recovery

Choose **Hold together** for an automatic 1–6 seat reservation, or send `{"action":"auto","value":2}` to /commands. The allocator runs inside the same write transaction as the hold. It evaluates contiguous blocks within each row and ranks them by lost capacity for future groups of that size, isolated single seats, row, distance to center and seat number. This is a local heuristic. It cannot predict the mix of future requests.

For example, on an empty eight-seat row, A4–A5 would leave two blocks of three. A3–A4 leaves two and four, making room for one more pair. A synchronized test books 24 pairs across the six rows and checks all 48 seat identities.

Each session can hold six seats at once. If another buyer takes a manually selected seat, the page keeps the conflict visible and blocks submission until resolved. On an ambiguous network failure the page keeps the command and key in session storage for an explicit retry after reload. A retry can still execute the original action if the server never received it.
