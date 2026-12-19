from http.client import HTTPConnection
import json
import tempfile
import threading
import unittest

import server


class ApiTest(unittest.TestCase):
    def test_http_checkout(self):
        with tempfile.TemporaryDirectory() as tmp:
            server.DB = tmp + '/test.db'
            server.ledger.initialize(server.DB)
            with server.Server(('127.0.0.1', 0), server.Handler) as http:
                threading.Thread(target=http.serve_forever, daemon=True).start()

                def call(status, token='', action=None, value=None, key='request1'):
                    client = HTTPConnection(*http.server_address, timeout=5)
                    headers = {'Authorization': 'Bearer ' + token, 'Idempotency-Key': key}
                    if action:
                        body = json.dumps(dict(action=action, value=value))
                        client.request('POST', '/commands', body, headers)
                    else:
                        client.request('GET', '/state', headers=headers)
                    response = client.getresponse()
                    data = json.load(response)
                    client.close()
                    self.assertEqual(response.status, status)
                    return data

                try:
                    a, b = 'a'*32, 'b'*32
                    call(401)
                    call(400, a, 'hold', [])
                    first = call(200, a, 'hold', ['B1'])
                    call(409, b, 'hold', ['B1'])
                    self.assertFalse(call(200, b)['mine'])
                    call(409, b, 'release', first['id'])
                    for replay in [False, True]:
                        result = call(200, a, 'confirm', first['id'], 'request2')
                        self.assertEqual(result['replay'], replay)
                    self.assertEqual(call(200, b)['seats']['B1'], 'confirmed')
                finally:
                    http.shutdown()
