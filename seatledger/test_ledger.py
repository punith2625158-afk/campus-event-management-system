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

    def test_adjacent_race(self):
        gate = Barrier(24)

        def pair(i):
            gate.wait(timeout=15)
            self.cmd(2, 'auto', owner=str(i))
            ticket = ledger.snapshot(self.db, str(i), lambda: self.now)['mine'][0]
            return ticket['seats'].split(',')

        with ThreadPoolExecutor(24) as pool:
            pairs = list(pool.map(pair, range(24)))
        self.assertEqual({s for pair in pairs for s in pair}, set(ledger.SEATS))
        for left, right in pairs:
            self.assertEqual(left[0], right[0])
            self.assertEqual(int(left[1])+1, int(right[1]))

    def test_auto_replay(self):
        first = self.cmd(2, 'auto')
        self.assertEqual(self.state()['mine'][0]['seats'], 'A3,A4')
        self.assertEqual(first['id'], self.cmd(2, 'auto')['id'])
        self.assertEqual(len(self.state()['events']), 1)

    def test_fragmentation(self):
        occupied = {s for s in ledger.SEATS if int(s[1]) % 2}
        with self.assertRaises(ledger.Conflict):
            ledger.best_block(occupied, 2)
        self.assertEqual(ledger.best_block(set(), 6), list(ledger.SEATS[:6]))

    def test_active_limit_and_expiry(self):
        self.cmd(5, 'auto')
        with self.assertRaises(ledger.Conflict):
            self.cmd(2, 'auto', key='second')
        self.now += ledger.TTL
        self.cmd(2, 'auto', key='second')
        self.assertEqual(len(self.state()['mine']), 1)

    def test_group_input(self):
        for value in [True, False, 0, 7, '2', 1.0, None]:
            with self.assertRaises(ValueError):
                self.cmd(value, 'auto')

    def test_confirm_vs_release(self):
        bid = self.cmd(['C3'])['id']
        gate = Barrier(2)

        def attempt(action):
            gate.wait(timeout=5)
            try:
                return self.cmd(bid, action, key=action)['status']
            except ledger.Conflict:
                return None

        with ThreadPoolExecutor(2) as pool:
            results = list(pool.map(attempt, ['confirm', 'release']))
        self.assertEqual(results.count(None), 1)
        expected = 'confirmed' if 'confirmed' in results else 'open'
        self.assertEqual(self.state()['seats']['C3'], expected)
        self.assertEqual(len(self.state()['events']), 2)
