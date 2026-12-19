"""Transactional seat inventory. Each operation owns its connection."""
import sqlite3
import time
import uuid
from contextlib import closing
from itertools import takewhile

SEATS = tuple(f"{row}{i}" for row in "ABCDEF" for i in range(1, 9))
TTL = 90


class Conflict(Exception):
    pass


def initialize(path):
    with closing(sqlite3.connect(path)) as db:
        db.executescript("""
        PRAGMA journal_mode=WAL;
        CREATE TABLE IF NOT EXISTS reservations(
          id TEXT PRIMARY KEY, owner TEXT NOT NULL, seats TEXT NOT NULL,
          deadline INTEGER NOT NULL, status TEXT NOT NULL
          CHECK(status IN ('held','confirmed','released','expired')));
        CREATE INDEX IF NOT EXISTS due ON reservations(status, deadline);
        CREATE TABLE IF NOT EXISTS inventory(
          seat TEXT PRIMARY KEY, booking TEXT NOT NULL REFERENCES reservations(id));
        CREATE TABLE IF NOT EXISTS events(
          seq INTEGER PRIMARY KEY, booking TEXT REFERENCES reservations(id),
          action TEXT, at INTEGER);
        CREATE TABLE IF NOT EXISTS requests(
          owner TEXT, key TEXT, payload TEXT, booking TEXT, result TEXT,
          PRIMARY KEY(owner,key));
        """)


def transition(db, booking, status, now):
    db.execute("UPDATE reservations SET status=? WHERE id=?", (status, booking))
    if status in ('released', 'expired'):
        db.execute("DELETE FROM inventory WHERE booking=?", (booking,))
    db.execute("INSERT INTO events(booking,action,at) VALUES(?,?,?)",
               (booking, status, now))


def best_block(occupied, count):
    """Preserve room for same-size parties, then avoid singles and rank by view."""
    choices = []
    for row in "ABCDEF":
        seats = [s for s in SEATS if s.startswith(row)]
        free = [s not in occupied for s in seats]
        for start in range(len(seats) - count + 1):
            end = start + count
            if not all(free[start:end]):
                continue
            left = sum(takewhile(bool, reversed(free[:start])))
            right = sum(takewhile(bool, free[end:]))
            lost = (left + right) // count - left // count - right // count
            singles = int(left == 1) + int(right == 1)
            rank = (lost, singles, row, abs(start + end - len(seats)), start)
            choices.append((rank, seats[start:end]))
    if not choices:
        raise Conflict("No adjacent block available. Try fewer seats or choose manually.")
    return min(choices)[1]


def execute(path, owner, key, action, value, clock=time.time):
    if action == 'hold':
        if (not isinstance(value, list) or not 1 <= len(value) <= 6
                or any(s not in SEATS for s in value) or len(set(value)) != len(value)):
            raise ValueError("Choose 1–6 distinct seats")
        value = ','.join(sorted(value))
    elif action == 'auto':
        if type(value) is not int or not 1 <= value <= 6:
            raise ValueError("Group size must be 1–6")
    elif action not in ('confirm', 'release') or not isinstance(value, str) or len(value) != 32:
        raise ValueError("Invalid command")
    payload = action + ':' + str(value)
    with closing(sqlite3.connect(path, timeout=8)) as db, db:
        db.execute("PRAGMA foreign_keys=ON")
        db.execute("BEGIN IMMEDIATE")
        now = int(clock())
        prior = db.execute("SELECT payload,booking,result FROM requests WHERE owner=? AND key=?",
                           (owner, key)).fetchone()
        if prior:
            if prior[0] != payload:
                raise Conflict("Request key already used")
            return dict(id=prior[1], status=prior[2], replay=True)

        due = db.execute("SELECT id FROM reservations WHERE status='held' AND deadline<=?",
                         (now,)).fetchall()
        for (booking,) in due:
            transition(db, booking, 'expired', now)

        if action in ('hold', 'auto'):
            if action == 'auto':
                taken = {r[0] for r in db.execute("SELECT seat FROM inventory")}
                value = ','.join(best_block(taken, value))
            held = db.execute('''SELECT count(*) FROM inventory i
                JOIN reservations r ON i.booking=r.id
                WHERE r.owner=? AND r.status='held' ''', (owner,)).fetchone()[0]
            if held + len(value.split(',')) > 6:
                raise Conflict("Limit of six active seats. Confirm or release a hold first.")
            booking = uuid.uuid4().hex
            status = 'held'
            db.execute("INSERT INTO reservations VALUES(?,?,?,?,?)",
                       (booking, owner, value, now + TTL, status))
            try:
                db.executemany("INSERT INTO inventory VALUES(?,?)",
                               [(seat, booking) for seat in value.split(',')])
            except sqlite3.IntegrityError as exc:
                raise Conflict("A seat is unavailable. Choose again.") from exc
        else:
            booking = value
            if not db.execute("SELECT 1 FROM reservations WHERE id=? AND owner=? AND status='held'",
                              (booking, owner)).fetchone():
                raise Conflict("No active hold for this session")
            status = 'confirmed' if action == 'confirm' else 'released'
        transition(db, booking, status, now)
        db.execute("INSERT INTO requests VALUES(?,?,?,?,?)",
                   (owner, key, payload, booking, status))
        return dict(id=booking, status=status, replay=False)


def snapshot(path, owner, clock=time.time):
    with closing(sqlite3.connect(path)) as db, db:
        db.row_factory = sqlite3.Row
        db.execute("BEGIN")
        now = int(clock())
        rows = db.execute("""SELECT id,owner,seats,status,deadline FROM reservations
            WHERE status='confirmed' OR (status='held' AND deadline>?)""", (now,))
        seats, mine = dict.fromkeys(SEATS, 'open'), []
        for row in rows:
            for seat in row['seats'].split(','):
                seats[seat] = row['status']
            if row['owner'] == owner:
                mine.append({k: row[k] for k in row.keys() if k != 'owner'})
        history = db.execute("""SELECT seq,seats,action,at FROM events
            JOIN reservations ON booking=id ORDER BY seq DESC LIMIT 8""")
        return dict(now=now, seats=seats, mine=mine, events=list(map(dict, history)))
