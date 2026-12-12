"""Integration tests using isolated temporary SQLite databases (no demo data touched)."""
import json, tempfile, unittest
from pathlib import Path
from datetime import date,timedelta
from fastapi.testclient import TestClient
import db
from main import app

class ApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory(); self.original=db.DB_PATH; db.DB_PATH=str(Path(self.tmp.name)/'test.sqlite3')
        self.client=TestClient(app); self.client.__enter__(); self.h={'X-Learner-ID':'test-user'}
    def tearDown(self):
        self.client.__exit__(None,None,None); db.DB_PATH=self.original; self.tmp.cleanup()
    def dashboard(self): return self.client.get('/api/dashboard',headers=self.h).json()
    def start(self,lesson=2,mode='learn'):
        r=self.client.post('/api/sessions',headers=self.h,json={'lesson_id':lesson,'mode':mode}); self.assertEqual(r.status_code,200,r.text); return r.json()
    def answer(self,s,a): return self.client.post(f"/api/sessions/{s['id']}/answer",headers=self.h,json={'revision':s['revision'],'answer':a})
    def solve(self,s):
        kinds=[]
        while s['status']=='active':
            e=s['exercise']; kinds.append(e['kind']); self.assertNotIn('answer',e)
            with db.db() as c: expected=json.loads(c.execute('SELECT answer FROM exercises WHERE id=?',(e['id'],)).fetchone()[0])
            r=self.answer(s,expected); self.assertEqual(r.status_code,200,r.text); self.assertTrue(r.json()['correct']); s=r.json()['session']
        self.assertEqual(kinds,['choice','bank','match','blank','type']); return s
    def test_seed_and_lock(self):
        d=self.dashboard(); self.assertEqual(len(d['units']),3); self.assertEqual(sum(len(s['lessons']) for u in d['units'] for s in u['skills']),24)
        self.assertEqual(d['user']['completed'],1); self.assertEqual(d['units'][0]['skills'][0]['state'],'available'); self.assertEqual(self.client.post('/api/sessions',headers=self.h,json={'lesson_id':3}).status_code,403)
    def test_complete_reward_unlock_and_streak(self):
        s=self.solve(self.start()); self.assertEqual(s['status'],'completed'); self.assertEqual(s['reward'],20)
        u=self.dashboard()['user']; self.assertEqual((u['xp'],u['streak'],u['completed'],u['today_xp']),(50,2,2,20))
        self.assertEqual(self.dashboard()['units'][0]['skills'][1]['state'],'available')
        s2=self.solve(self.start(3)); self.assertEqual(s2['user']['streak'],2)
        self.assertEqual(self.dashboard()['user']['today_lessons'],2)
    def test_wrong_answers_fail_refill_and_practice(self):
        s=self.start()
        for i in range(5):
            r=self.answer(s,'wrong'); self.assertEqual(r.status_code,200); self.assertFalse(r.json()['correct']); s=r.json()['session']; self.assertEqual(s['user']['hearts'],4-i)
        self.assertEqual(s['status'],'failed'); self.assertEqual(s['user']['xp'],30)
        self.assertEqual(self.client.post('/api/sessions',headers=self.h,json={'lesson_id':2}).status_code,409)
        p=self.solve(self.start(1,'practice')); self.assertEqual(p['user']['hearts'],1)
        self.assertEqual(self.client.post('/api/hearts/refill',headers=self.h).json()['hearts'],5)
    def test_revision_replay_and_isolation(self):
        s=self.start(); r=self.answer(s,'wrong'); self.assertEqual(r.status_code,200); self.assertEqual(self.answer(s,'wrong').status_code,409)
        self.assertEqual(self.dashboard()['user']['hearts'],4)
        other=self.client.get('/api/dashboard',headers={'X-Learner-ID':'other'}).json(); self.assertEqual(other['user']['hearts'],5)
        self.assertEqual(self.client.post(f"/api/sessions/{s['id']}/answer",headers={'X-Learner-ID':'other'},json={'revision':1,'answer':'wrong'}).status_code,404)
    def test_settings_rank_and_database_reopen(self):
        self.dashboard(); r=self.client.patch('/api/profile',headers=self.h,json={'name':'Ada','goal':50}); self.assertEqual(r.json()['name'],'Ada'); self.assertEqual(self.dashboard()['user']['goal'],50)
        self.assertTrue(any(x['me'] and x['name']=='Ada' for x in self.client.get('/api/leaderboard',headers=self.h).json()))
        with db.db() as c: c.execute('UPDATE users SET last_active=?,streak=8 WHERE id=?',((date.today()-timedelta(days=3)).isoformat(),'test-user'))
        self.assertEqual(self.dashboard()['user']['streak'],0)
        self.assertEqual(self.solve(self.start())['user']['streak'],1)
    def test_all_course_lessons(self):
        for lesson in range(2,25): self.solve(self.start(lesson))
        d=self.dashboard(); self.assertEqual(d['user']['completed'],24); self.assertTrue(all(s['state']=='completed' for u in d['units'] for s in u['skills']))
    def test_instant_match_feedback(self):
        s=self.start()
        for _ in range(2):
            with db.db() as c: expected=json.loads(c.execute('SELECT answer FROM exercises WHERE id=?',(s['exercise']['id'],)).fetchone()[0])
            s=self.answer(s,expected).json()['session']
        self.assertEqual(s['exercise']['kind'],'match')
        with db.db() as c: expected=json.loads(c.execute('SELECT answer FROM exercises WHERE id=?',(s['exercise']['id'],)).fetchone()[0])
        a,b=list(expected)[:2]; path=f"/api/sessions/{s['id']}/match"
        def pair(session,left,right,headers=self.h): return self.client.post(path,headers=headers,json={'revision':session['revision'],'left':left,'right':right})
        r=pair(s,a,expected[a]); self.assertEqual(r.status_code,200); self.assertTrue(r.json()['correct']); self.assertEqual(r.json()['session']['cursor'],s['cursor']); self.assertEqual(r.json()['session']['user']['hearts'],5)
        self.assertEqual(pair(s,a,expected[b],{'X-Learner-ID':'other'}).status_code,404)
        self.assertEqual(pair(s,'not-a-word',expected[b]).status_code,400)
        r=pair(s,a,expected[b]); self.assertFalse(r.json()['correct']); updated=r.json()['session']; self.assertEqual(updated['user']['hearts'],4); self.assertEqual(updated['mistakes'],1); self.assertEqual(pair(s,a,expected[b]).status_code,409)
        for _ in range(4): updated=pair(updated,a,expected[b]).json()['session']
        self.assertEqual(updated['status'],'failed'); self.assertEqual(updated['user']['hearts'],0)
        self.assertEqual(pair(updated,a,expected[a]).status_code,409)
    def test_match_practice_no_heart_loss(self):
        s=self.start(1,'practice')
        for _ in range(2):
            with db.db() as c: expected=json.loads(c.execute('SELECT answer FROM exercises WHERE id=?',(s['exercise']['id'],)).fetchone()[0])
            s=self.answer(s,expected).json()['session']
        with db.db() as c: expected=json.loads(c.execute('SELECT answer FROM exercises WHERE id=?',(s['exercise']['id'],)).fetchone()[0])
        a,b=list(expected)[:2]; r=self.client.post(f"/api/sessions/{s['id']}/match",headers=self.h,json={'revision':s['revision'],'left':a,'right':expected[b]}); self.assertFalse(r.json()['correct']); self.assertEqual(r.json()['session']['user']['hearts'],5)
        r=self.answer(r.json()['session'],expected); self.assertTrue(r.json()['correct']); self.assertEqual(r.json()['session']['cursor'],3)
if __name__=='__main__': unittest.main(verbosity=2)
