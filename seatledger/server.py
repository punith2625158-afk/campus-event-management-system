import hashlib
import json
import os
import re
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import ledger

DB = os.getenv('LEDGER_DB', 'seats.db')
PAGE = Path(__file__).with_name('index.html').read_bytes()


class Server(ThreadingHTTPServer):
    request_queue_size = 128


class Handler(BaseHTTPRequestHandler):
    def reply(self, status, data):
        html = isinstance(data, bytes)
        body = data if html else json.dumps(data).encode()
        self.send_response(status)
        self.send_header('Content-Type', ('text/html' if html else 'application/json') + '; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/':
            return self.reply(200, PAGE)
        self.api(False)

    def do_POST(self):
        self.api(True)

    def api(self, write):
        if self.path != ('/commands' if write else '/state'):
            return self.reply(404, {'error': 'Unknown route'})
        token = self.headers.get('Authorization', '')
        if not re.fullmatch('Bearer [a-f0-9]{32,64}', token):
            return self.reply(401, {'error': 'Missing session'})
        owner = hashlib.sha256(token.encode()).hexdigest()
        try:
            if not write:
                return self.reply(200, ledger.snapshot(DB, owner))
            key = self.headers.get('Idempotency-Key', '')
            size = int(self.headers.get('Content-Length', '0'))
            if not re.fullmatch('[a-zA-Z0-9-]{8,80}', key) or not 0 < size <= 2048:
                raise ValueError()
            cmd = json.loads(self.rfile.read(size))
            if not isinstance(cmd, dict) or set(cmd) != {'action', 'value'}:
                raise ValueError()
            self.reply(200, ledger.execute(DB, owner, key, cmd['action'], cmd['value']))
        except (ValueError, RecursionError):
            self.reply(400, {'error': 'Invalid request'})
        except ledger.Conflict as exc:
            self.reply(409, {'error': str(exc)})
        except sqlite3.OperationalError:
            self.reply(503, {'error': 'Storage unavailable. Retry with the same key.'})


if __name__ == '__main__':
    ledger.initialize(DB)
    Server((os.getenv('BIND', '127.0.0.1'), 8080), Handler).serve_forever()
