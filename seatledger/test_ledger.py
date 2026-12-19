import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import ledger


class LedgerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.db = temp.name + '/test.db'
        ledger.initialize(self.db)
        self.now = 100

    def cmd(self, value, action='hold', owner='a', key='first'):
        return ledger.execute(self.db, owner, key, action, value, lambda: self.now)

    def state(self):
        return ledger.snapshot(self.db, 'a', lambda: self.now)

    def test_race(self):
        gate = Barrier(64)

        def buyer(i):
            gate.wait(timeout=15)
            try:
                self.cmd(['A1'], owner=str(i))
                return 1
            except ledger.Conflict:
                return 0

        with ThreadPoolExecutor(64) as pool:
            self.assertEqual(sum(pool.map(buyer, range(64))), 1)
        self.assertEqual(len(self.state()['events']), 1)

    def test_atomic_group(self):
        self.cmd(['A2'])
        with self.assertRaises(ledger.Conflict):
            self.cmd(['A1', 'A2'], owner='b')
        self.cmd(['A1'], owner='b')
        self.assertEqual(len(self.state()['events']), 2)

    def test_expiry_boundary(self):
        old = self.cmd(['A1'])
        self.now += ledger.TTL
        self.assertEqual(self.state()['seats']['A1'], 'open')
        with self.assertRaises(ledger.Conflict):
            self.cmd(old['id'], 'confirm', key='next')
        self.cmd(['A1'], owner='b')
        self.assertEqual(self.state()['events'][1]['action'], 'expired')

    def test_retry_after_restart(self):
        first = self.cmd(['A1', 'B1'])
        ledger.initialize(self.db)
        replay = self.cmd(['B1', 'A1'])
        self.assertTrue(replay['replay'])
        self.assertEqual(first['id'], replay['id'])
        with self.assertRaises(ledger.Conflict):
            self.cmd(['C1'])

    def test_ownership(self):
        bid = self.cmd(['A1'])['id']
        for action in ['confirm', 'release']:
            with self.assertRaises(ledger.Conflict):
                self.cmd(bid, action, owner='b')

    def test_confirm(self):
        bid = self.cmd(['A1'])['id']
        self.cmd(bid, 'confirm', key='buy')
        self.now += 1000
        self.assertTrue(self.cmd(bid, 'confirm', key='buy')['replay'])
        with self.assertRaises(ledger.Conflict):
            self.cmd(['A1'], owner='b')
        self.assertEqual(len(self.state()['events']), 2)

    def test_release(self):
        bid = self.cmd(['F8'])['id']
        self.cmd(bid, 'release', key='release')
        self.cmd(['F8'], owner='b')
        self.assertFalse(self.state()['mine'])

    def test_validation(self):
        for seats in [[], ['A1']*2, ['Z1'], 'A1', list(ledger.SEATS[:7])]:
            with self.assertRaises(ValueError):
                self.cmd(seats)
