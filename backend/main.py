from contextlib import asynccontextmanager
from datetime import date,timedelta
import json, random, re, unicodedata, uuid
from fastapi import FastAPI, Header, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from db import db, init, ensure_user, stats

@asynccontextmanager
async def lifespan(app):
    init(); yield
app=FastAPI(title='ItsDuo API',version='1.0.0',lifespan=lifespan)
# Anonymous demo: no credentials or private data; restrict origins if desired.
import os
app.add_middleware(CORSMiddleware,allow_origins=os.getenv('CORS_ORIGINS','*').split(','),allow_methods=['GET','POST','PATCH'],allow_headers=['Content-Type','X-Learner-ID'])
def learner(x_learner_id: str=Header('demo-learner')):
    if not re.fullmatch(r'[A-Za-z0-9_-]{1,80}',x_learner_id): raise HTTPException(400,'Invalid learner ID')
    return x_learner_id

def fail(code, msg): raise HTTPException(code,msg)
def write(c,uid):
    c.execute('BEGIN IMMEDIATE'); return ensure_user(c,uid)
def course(c,uid):
    done={r[0] for r in c.execute('SELECT lesson_id FROM completions WHERE user_id=?',(uid,))}
    units=[]; unlocked=True
    for u in c.execute('SELECT * FROM units ORDER BY id'):
        unit=dict(u); unit['skills']=[]
        for s in c.execute('SELECT * FROM skills WHERE unit_id=? ORDER BY id',(u['id'],)):
            skill=dict(s); ls=[]
            for l in c.execute('SELECT * FROM lessons WHERE skill_id=? ORDER BY number',(s['id'],)):
                state='completed' if l['id'] in done else ('available' if unlocked else 'locked')
                ls.append({**dict(l),'state':state}); unlocked=unlocked and state=='completed'
            skill['lessons']=ls; skill['completed']=sum(l['state']=='completed' for l in ls)
            skill['state']='completed' if skill['completed']==len(ls) else ('available' if any(l['state']=='available' for l in ls) else 'locked')
            unit['skills'].append(skill)
        units.append(unit)
    return units

@app.get('/health')
def health(): return {'status':'ok'}
@app.get('/api/dashboard')
def dashboard(uid=Depends(learner)):
    with db() as c:
        write(c,uid); return {'user':stats(c,uid),'units':course(c,uid)}
@app.get('/api/leaderboard')
def leaderboard(uid=Depends(learner)):
    with db() as c:
        write(c,uid); u=stats(c,uid)
        rows=[{'name':n,'xp':x,'me':False} for n,x in [('Lena',280),('Max',230),('Sofia',190),('Noah',150),('Mia',110),('Felix',75),('Emma',40),('Leo',15)]]
        rows.append({'name':u['name'],'xp':u['xp'],'me':True}); return sorted(rows,key=lambda r:-r['xp'])
class Settings(BaseModel):
    name:str=Field(min_length=1,max_length=35); goal:int=Field(ge=10,le=100)
@app.patch('/api/profile')
def profile(body:Settings,uid=Depends(learner)):
    with db() as c:
        write(c,uid); c.execute('UPDATE users SET name=?,goal=? WHERE id=?',(body.name.strip() or 'Learner',body.goal,uid)); return stats(c,uid)
@app.post('/api/hearts/refill')
def refill(uid=Depends(learner)):
    with db() as c:
        write(c,uid); c.execute('UPDATE users SET hearts=5 WHERE id=?',(uid,)); return stats(c,uid)

def session_view(c,s):
    e=c.execute('SELECT * FROM exercises WHERE lesson_id=? AND position=?',(s['lesson_id'],s['cursor'])).fetchone()
    count=c.execute('SELECT count(*) FROM exercises WHERE lesson_id=?',(s['lesson_id'],)).fetchone()[0]
    exercise=None
    if e and s['status']=='active':
        exercise={k:e[k] for k in ('id','kind','prompt','stimulus')}; opts=json.loads(e['options'])
        if e['kind']=='match':
            left=[p[0] for p in opts]; right=[p[1] for p in opts]; random.Random(e['id']).shuffle(right); opts={'left':left,'right':right}
        else: random.Random(e['id']).shuffle(opts)
        exercise['options']=opts
    return {'id':s['id'],'cursor':s['cursor'],'revision':s['revision'],'total':count,'status':s['status'],'mistakes':s['mistakes'],'reward':s['reward'],'exercise':exercise,'user':stats(c,s['user_id'])}
class Start(BaseModel):
    lesson_id:int; mode:str='learn'
@app.post('/api/sessions')
def start(body:Start,uid=Depends(learner)):
    with db() as c:
        u=write(c,uid)
        if body.mode not in ('learn','practice'): fail(400,'Unknown mode')
        lessons=[l for unit in course(c,uid) for skill in unit['skills'] for l in skill['lessons']]
        l=next((l for l in lessons if l['id']==body.lesson_id),None)
        if not l: fail(404,'Lesson not found')
        if l['state']=='locked' or (body.mode=='practice' and l['state']!='completed'): fail(403,'Finish previous lessons first')
        if u['hearts']==0 and body.mode=='learn': fail(409,'Refill your hearts first')
        sid=uuid.uuid4().hex
        c.execute("UPDATE sessions SET status='abandoned' WHERE user_id=? AND status='active'",(uid,))
        c.execute('INSERT INTO sessions(id,user_id,lesson_id,mode) VALUES(?,?,?,?)',(sid,uid,body.lesson_id,body.mode))
        return session_view(c,c.execute('SELECT * FROM sessions WHERE id=?',(sid,)).fetchone())
class Answer(BaseModel):
    revision:int; answer:str|dict[str,str]
def norm(s):
    return ' '.join(re.sub(r'[^\w\s]','',unicodedata.normalize('NFC',s).casefold()).split())
class MatchPair(BaseModel):
    revision:int; left:str; right:str

@app.post('/api/sessions/{sid}/match')
def match_pair(sid:str,body:MatchPair,uid=Depends(learner)):
    """Grade one pair without exposing the full answer or advancing the exercise."""
    with db() as c:
        u=write(c,uid)
        s=c.execute('SELECT * FROM sessions WHERE id=? AND user_id=?',(sid,uid)).fetchone()
        if not s: fail(404,'Session not found')
        if s['status']!='active' or body.revision!=s['revision']: fail(409,'Answer already processed or session ended')
        e=c.execute('SELECT * FROM exercises WHERE lesson_id=? AND position=?',(s['lesson_id'],s['cursor'])).fetchone()
        if not e or e['kind']!='match': fail(400,'Not a matching exercise')
        expected=json.loads(e['answer'])
        if body.left not in expected or body.right not in expected.values(): fail(400,'Unknown matching word')
        correct=expected[body.left]==body.right
        if not correct:
            status='active'
            if s['mode']=='learn':
                c.execute('UPDATE users SET hearts=max(0,hearts-1) WHERE id=?',(uid,))
                if u['hearts']<=1: status='failed'
            c.execute('UPDATE sessions SET mistakes=mistakes+1,revision=revision+1,status=? WHERE id=?',(status,sid))
            s=c.execute('SELECT * FROM sessions WHERE id=?',(sid,)).fetchone()
        return {'correct':correct,'session':session_view(c,s)}

@app.post('/api/sessions/{sid}/answer')
def answer(sid:str,body:Answer,uid=Depends(learner)):
    with db() as c:
        u=write(c,uid); s=c.execute('SELECT * FROM sessions WHERE id=? AND user_id=?',(sid,uid)).fetchone()
        if not s: fail(404,'Session not found')
        if s['status']!='active' or body.revision!=s['revision']: fail(409,'Answer already processed or session ended')
        e=c.execute('SELECT * FROM exercises WHERE lesson_id=? AND position=?',(s['lesson_id'],s['cursor'])).fetchone()
        expected=json.loads(e['answer']); given=body.answer
        correct=(given==expected) if isinstance(expected,dict) else isinstance(given,str) and norm(given)==norm(expected)
        cursor=s['cursor']+int(correct); mistakes=s['mistakes']+int(not correct); status='active'; reward=0
        if not correct and s['mode']=='learn':
            c.execute('UPDATE users SET hearts=max(0,hearts-1) WHERE id=?',(uid,))
            if u['hearts']<=1: status='failed'
        total=c.execute('SELECT count(*) FROM exercises WHERE lesson_id=?',(s['lesson_id'],)).fetchone()[0]
        if cursor==total:
            status='completed'; today=date.today().isoformat(); yesterday=(date.today()-timedelta(days=1)).isoformat()
            fresh=0
            if s['mode']=='learn': fresh=c.execute('INSERT OR IGNORE INTO completions VALUES(?,?,?)',(uid,s['lesson_id'],today)).rowcount
            reward=(15+(5 if mistakes==0 else 0)) if fresh else 10
            streak=u['streak'] if u['last_active']==today else u['streak']+1 if u['last_active']==yesterday else 1
            c.execute('UPDATE users SET xp=xp+?,gems=gems+5,streak=?,last_active=?,hearts=CASE WHEN ?=\'practice\' THEN min(5,hearts+1) ELSE hearts END WHERE id=?',(reward,streak,today,s['mode'],uid))
            c.execute('INSERT INTO activity VALUES(?,?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET xp=xp+excluded.xp,lessons=lessons+1',(uid,today,reward))
        c.execute('UPDATE sessions SET cursor=?,revision=revision+1,mistakes=?,status=?,reward=? WHERE id=?',(cursor,mistakes,status,reward,sid))
        updated=c.execute('SELECT * FROM sessions WHERE id=?',(sid,)).fetchone()
        return {'correct':correct,'expected':expected,'session':session_view(c,updated)}
