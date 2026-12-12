import os, sqlite3, json
from contextlib import contextmanager
from pathlib import Path
from datetime import date, timedelta
from seed import UNITS, exercises
DB_PATH = os.environ.get('DATABASE_PATH', str(Path(__file__).parent/'data'/'itsduo.sqlite3'))
SCHEMA = '''
CREATE TABLE IF NOT EXISTS units(id INTEGER PRIMARY KEY, title TEXT, color TEXT, guide TEXT);
CREATE TABLE IF NOT EXISTS skills(id INTEGER PRIMARY KEY, unit_id INTEGER REFERENCES units(id), title TEXT);
CREATE TABLE IF NOT EXISTS lessons(id INTEGER PRIMARY KEY, skill_id INTEGER REFERENCES skills(id), number INTEGER);
CREATE TABLE IF NOT EXISTS exercises(id INTEGER PRIMARY KEY, lesson_id INTEGER REFERENCES lessons(id), position INTEGER, kind TEXT, prompt TEXT, stimulus TEXT, options TEXT, answer TEXT);
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT NOT NULL, xp INTEGER DEFAULT 30, streak INTEGER DEFAULT 1, last_active TEXT, hearts INTEGER DEFAULT 5 CHECK(hearts BETWEEN 0 AND 5), gems INTEGER DEFAULT 450, goal INTEGER DEFAULT 30);
CREATE TABLE IF NOT EXISTS completions(user_id TEXT REFERENCES users(id), lesson_id INTEGER REFERENCES lessons(id), completed_at TEXT, PRIMARY KEY(user_id,lesson_id));
CREATE TABLE IF NOT EXISTS activity(user_id TEXT REFERENCES users(id), day TEXT, xp INTEGER DEFAULT 0, lessons INTEGER DEFAULT 0, PRIMARY KEY(user_id,day));
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, user_id TEXT REFERENCES users(id), lesson_id INTEGER REFERENCES lessons(id), mode TEXT DEFAULT 'learn', cursor INTEGER DEFAULT 0, revision INTEGER DEFAULT 0, mistakes INTEGER DEFAULT 0, status TEXT DEFAULT 'active', reward INTEGER DEFAULT 0);
'''
@contextmanager
def db():
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    conn=sqlite3.connect(DB_PATH, timeout=15)
    conn.row_factory=sqlite3.Row
    conn.execute('PRAGMA foreign_keys=ON')
    try:
        yield conn
        conn.commit()
    except BaseException:
        conn.rollback(); raise
    finally: conn.close()

def init():
    with db() as c:
        c.execute('PRAGMA journal_mode=WAL')
        c.executescript(SCHEMA)
        c.execute('BEGIN IMMEDIATE')
        if c.execute('SELECT count(*) FROM units').fetchone()[0]: return
        sid=lid=0
        for uid,(title,color,guide,skills) in enumerate(UNITS,1):
            c.execute('INSERT INTO units VALUES(?,?,?,?)',(uid,title,color,guide))
            for skill,words in skills:
                sid+=1; c.execute('INSERT INTO skills VALUES(?,?,?)',(sid,uid,skill))
                for n in (1,2):
                    lid+=1; c.execute('INSERT INTO lessons VALUES(?,?,?)',(lid,sid,n))
                    for pos,(kind,prompt,stimulus,opts,answer) in enumerate(exercises(words,n-1)):
                        c.execute('INSERT INTO exercises(lesson_id,position,kind,prompt,stimulus,options,answer) VALUES(?,?,?,?,?,?,?)',(lid,pos,kind,prompt,stimulus,json.dumps(opts,ensure_ascii=False),json.dumps(answer,ensure_ascii=False)))

def ensure_user(c, uid):
    yesterday=(date.today()-timedelta(days=1)).isoformat()
    new=c.execute('INSERT OR IGNORE INTO users(id,name,last_active) VALUES(?,?,?)',(uid,'Aditya',yesterday)).rowcount
    if new:
        c.execute('INSERT INTO completions VALUES(?,?,?)',(uid,1,yesterday))
        c.execute('INSERT INTO activity VALUES(?,?,?,?)',(uid,yesterday,30,1))
    u=c.execute('SELECT * FROM users WHERE id=?',(uid,)).fetchone()
    if u['last_active'] and date.fromisoformat(u['last_active']) < date.today()-timedelta(days=1):
        c.execute('UPDATE users SET streak=0 WHERE id=?',(uid,))
    return dict(c.execute('SELECT * FROM users WHERE id=?',(uid,)).fetchone())

def stats(c,uid):
    u=ensure_user(c,uid)
    a=c.execute('SELECT xp,lessons FROM activity WHERE user_id=? AND day=?',(uid,date.today().isoformat())).fetchone()
    u['today_xp']=a['xp'] if a else 0; u['today_lessons']=a['lessons'] if a else 0
    u['completed']=c.execute('SELECT count(*) FROM completions WHERE user_id=?',(uid,)).fetchone()[0]
    return u
