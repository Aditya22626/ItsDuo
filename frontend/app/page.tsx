'use client';
import { useEffect, useState, useCallback } from 'react';
import type { CSSProperties } from 'react';
import { api, Dashboard, Rank, Session, Skill, Unit, User } from '@/lib/api';
import { Icon, Owl } from '@/components/Art';
import LessonPlayer from '@/components/LessonPlayer';
import { VoiceSettings } from '@/components/AudioControls';
import { stopSpeech } from '@/lib/speech';
import { effectsPreference, stopEffects, unlockEffects, playEffect } from '@/lib/feedback-sound';
const nav = [['learn', 'Learn'], ['practice', 'Practice'], ['league', 'Leaderboards'], ['quests', 'Quests'], ['shop', 'Shop'], ['profile', 'Profile'], ['more', 'More']] as const;
type Page = typeof nav[number][0];
function Bar({ value, max }: {
    value: number;
    max: number;
}) { return <div className="progress"><i style={{ width: `${Math.min(100, value / max * 100)}%` }}/></div>; }
function Quests({ u }: {
    u: User;
}) { return <><div className="quest"><Icon name="xp" size={38}/><div><b>Earn {u.goal} XP</b><Bar value={u.today_xp} max={u.goal}/><small>{Math.min(u.today_xp, u.goal)} / {u.goal}</small></div></div><div className="quest"><Icon name="quests" size={38}/><div><b>Complete 2 lessons</b><Bar value={u.today_lessons} max={2}/><small>{Math.min(u.today_lessons, 2)} / 2</small></div></div></>; }
function Stats({ u, onShop }: {
    u: User;
    onShop: () => void;
}) { return <div className="topstats"><span title="German"><Icon name="flag" size={34}/></span><span className="stat orange" title="Day streak"><Icon name="fire"/>{u.streak}</span><span className="stat gold" title="Total XP"><Icon name="xp"/>{u.xp}</span><span className="stat blue" title="Gems"><Icon name="gem"/>{u.gems}</span><button className="stat red" title="Hearts" onClick={onShop}><Icon name="heart"/>{u.hearts}</button></div>; }
export default function Home() {
    const [data, setData] = useState<Dashboard | null>(null), [page, setPage] = useState<Page>('learn'), [session, setSession] = useState<Session | null>(null), [pop, setPop] = useState<number | null>(null), [guide, setGuide] = useState<Unit | null>(null), [ranks, setRanks] = useState<Rank[]>([]), [dark, setDark] = useState(false), [sound, setSound] = useState(true), [effects, setEffects] = useState(true), [name, setName] = useState(''), [goal, setGoal] = useState(30), [busy, setBusy] = useState(false), [error, setError] = useState(''), [toast, setToast] = useState('');
    const refresh = useCallback(async () => { try {
        const d = await api<Dashboard>('/dashboard');
        setData(d);
        setName(d.user.name);
        setGoal(d.user.goal);
        setError('');
    }
    catch (e) {
        setError((e as Error).message);
    } }, []);
    useEffect(() => { void refresh(); setDark(localStorage.getItem('itsduo-theme') === 'dark'); setSound(localStorage.getItem('itsduo-sound') !== 'off'); setEffects(localStorage.getItem(effectsPreference) !== 'off'); }, [refresh]);
    useEffect(() => { document.documentElement.dataset.theme = dark ? 'dark' : 'light'; localStorage.setItem('itsduo-theme', dark ? 'dark' : 'light'); }, [dark]);
    useEffect(() => { if (page === 'league')
        api<Rank[]>('/leaderboard').then(setRanks).catch(e => setError(e.message)); }, [page]);
    useEffect(() => { if (!toast)
        return; const t = setTimeout(() => setToast(''), 3000); return () => clearTimeout(t); }, [toast]);
    function navigate(p: Page) { setPage(p); setPop(null); setError(''); window.scrollTo(0, 0); }
    async function start(id: number, mode = 'learn') { if (busy)
        return; setBusy(true); setError(''); try {
        setSession(await api<Session>('/sessions', 'POST', { lesson_id: id, mode }));
        setPop(null);
        window.scrollTo(0, 0);
    }
    catch (e) {
        setError((e as Error).message);
        setToast((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    async function refill() { await api('/hearts/refill', 'POST'); await refresh(); setToast('Your hearts are full!'); }
    async function save() { setBusy(true); try {
        await api('/profile', 'PATCH', { name, goal });
        await refresh();
        setToast('Settings saved!');
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }
    if (session)
        return <LessonPlayer key={session.id} initial={session} sound={sound} effects={effects} onRefill={refill} onExit={() => { setSession(null); void refresh(); navigate('learn'); }}/>;
    if (!data)
        return <div className="loading"><Owl /><h1>{error ? 'Could not connect' : 'Getting your lessons ready…'}</h1>{error && <><p>{error}</p><p>Check that the FastAPI backend is running.</p><button className="primary" onClick={refresh}>TRY AGAIN</button></>}</div>;
    const u = data.user, all = data.units.flatMap(unit => unit.skills.flatMap(skill => skill.lessons)), practice = all.filter(l => l.state === 'completed').at(-1), total = all.length;
    function node(skill: Skill, unit: Unit, i: number) {
        const available = skill.state === 'available', completed = skill.state === 'completed', locked = skill.state === 'locked', next = skill.lessons.find(l => l.state === 'available') || skill.lessons[0];
        return <div key={skill.id} className={`path-row ${available ? 'active-row' : ''}`} style={{ '--shift': `${[0, -63, -87, -30][i % 4]}px`, '--unit': unit.color } as CSSProperties}>
 <div className="node-wrap">{available && pop !== skill.id && <div className="start-label">START</div>}<div className={`ring ${available ? 'active-ring' : ''}`} style={{ '--ring': `${skill.completed / skill.lessons.length * 100}%` } as CSSProperties}><button aria-label={`${skill.title}: ${skill.state}, ${skill.completed} of ${skill.lessons.length} lessons`} className={`node ${completed ? 'done' : available ? 'available' : 'locked'}`} onClick={() => locked ? setToast('Complete the previous skill to unlock this one!') : setPop(pop === skill.id ? null : skill.id)}><Icon name={completed ? 'check' : i === 3 ? 'trophy' : 'star'} size={37}/></button></div>{pop === skill.id && <div className="skill-pop"><h3>{skill.title}</h3><p>{completed ? 'Review this skill' : `Lesson ${next.number} of ${skill.lessons.length}`}</p><button disabled={busy} className="primary white-btn" onClick={() => start(next.id, completed ? 'practice' : 'learn')}>{completed ? 'PRACTICE' : 'START'} +{completed ? 10 : 15} XP</button></div>}</div>
 {i === 1 && <Owl className="path-owl"/>}{i === 2 && <div className="path-decoration"><Icon name="quests" size={57}/></div>}</div>;
    }
    return <><aside className="sidebar"><button className="brand" onClick={() => navigate('learn')}>itsduo</button><nav>{nav.map(([key, title]) => <button key={key} aria-label={title} title={title} className={`nav-item ${page === key ? 'active' : ''}`} onClick={() => navigate(key)}><Icon name={key}/><span>{title}</span></button>)}</nav></aside>
 <div className="mobile-top"><Stats u={u} onShop={() => navigate('shop')}/></div><div className="dashboard"><main className="main-col">
 {page === 'learn' && <><div className="section-title"><span>SECTION 1</span><b>German foundations</b></div>{data.units.map(unit => <section key={unit.id} className="unit" style={{ '--unit': unit.color } as CSSProperties}><div className="unit-banner"><div><small>SECTION 1, UNIT {unit.id}</small><h2>{unit.title}</h2></div><button className="guide" aria-label="Open guidebook" onClick={() => setGuide(unit)}><Icon name="book" size={30}/></button></div><div className="path">{unit.skills.map((skill, i) => node(skill, unit, i))}</div><div className="unit-end"><span /><Icon name="trophy" size={38}/><span /></div></section>)}</>}
 {page === 'practice' && <><div className="page-hero purple"><Owl /><h1>Practice Hub</h1><p>Strengthen your German and earn a heart.</p></div><div className="panel"><h2>Today's review</h2><p>Revisit words from your completed lessons without losing hearts.</p><button className="primary wide" disabled={busy || !practice} onClick={() => practice && start(practice.id, 'practice')}>START PRACTICE</button></div></>}
 {page === 'league' && <><div className="league-hero"><Icon name="league" size={110}/><h1>Bronze League</h1><p>Compete with your fellow learners!</p><small>Demo leaderboard · all-time XP</small></div><div className="leader-list">{ranks.map((r, i) => <div key={`${r.name}-${i}`} className={`rank ${r.me ? 'me' : ''}`}><b className={i < 3 ? 'gold' : ''}>{i + 1}</b><div className="avatar">{r.name[0]}</div><strong>{r.name}{r.me ? ' (you)' : ''}</strong><span>{r.xp} XP</span></div>)}</div></>}
 {page === 'quests' && <><div className="page-hero yellow"><Icon name="quests" size={90}/><h1>Daily Quests</h1><p>Learn every day and reach your goals.</p></div><div className="panel"><h2>Today's quests</h2><Quests u={u}/></div></>}
 {page === 'shop' && <><h1>Shop</h1><div className="panel shop-card"><Icon name="heart" size={72}/><div><h2>Refill hearts</h2><p>Restore all five hearts. Free in this demo.</p><button className="primary" disabled={u.hearts === 5 || busy} onClick={async () => { setBusy(true); try {
        await refill();
    }
    catch (e) {
        setError((e as Error).message);
    }
    finally {
        setBusy(false);
    } }}>{u.hearts === 5 ? 'HEARTS FULL' : 'REFILL FOR FREE'}</button></div></div><div className="panel shop-card"><Icon name="gem" size={65}/><div><h2>Super ItsDuo</h2><p>Coming soon · no purchases in this demo.</p></div></div></>}
 {page === 'profile' && <><div className="profile-hero"><div className="big-avatar">{u.name[0].toUpperCase()}</div><div><h1>{u.name}</h1><p>German learner · ItsDuo</p><Icon name="flag"/></div><button className="secondary" onClick={() => navigate('more')}>EDIT PROFILE</button></div><h2>Statistics</h2><div className="stat-grid">{[['fire', u.streak, 'Day streak'], ['xp', u.xp, 'Total XP'], ['league', 'Bronze', 'Current league'], ['book', `${u.completed}/${total}`, 'Lessons completed']].map(([icon, val, label]) => <div className="panel profile-stat" key={label}><Icon name={String(icon)}/><div><strong>{val}</strong><p>{label}</p></div></div>)}</div><h2>Achievements</h2><div className="panel">{[['fire', 'Wildfire', u.streak, 3], ['xp', 'Scholar', u.xp, 100], ['trophy', 'Champion', u.completed, 10]].map(([icon, label, val, max]) => <div className="quest" key={label}><Icon name={String(icon)} size={48}/><div><b>{label} {Number(val) >= Number(max) ? '✓' : ''}</b><Bar value={Number(val)} max={Number(max)}/><small>{Math.min(Number(val), Number(max))} / {max}</small></div></div>)}</div></>}
 {page === 'more' && <><h1>Settings</h1><div className="panel settings"><h2>Account</h2><label>Display name<input maxLength={35} value={name} onChange={e => setName(e.target.value)}/></label><label>Daily XP goal<select value={goal} onChange={e => setGoal(Number(e.target.value))}>{[10, 20, 30, 50, 100].map(g => <option key={g} value={g}>{g} XP</option>)}</select></label><button className="primary" disabled={busy || !name.trim()} onClick={save}>SAVE CHANGES</button></div><div className="panel settings"><h2>Preferences</h2><label className="toggle-row">Dark mode<input type="checkbox" checked={dark} onChange={e => setDark(e.target.checked)}/></label><label className="toggle-row">German audio<input type="checkbox" checked={sound} onChange={e => { setSound(e.target.checked); if (!e.target.checked) stopSpeech(); localStorage.setItem('itsduo-sound', e.target.checked ? 'on' : 'off'); }}/></label><VoiceSettings enabled={sound}/><label className="toggle-row">Sound effects<input type="checkbox" checked={effects} onChange={e => { setEffects(e.target.checked); localStorage.setItem(effectsPreference, e.target.checked ? 'on' : 'off'); if (!e.target.checked) stopEffects(); }}/></label><div className="effect-preview"><button className="secondary" disabled={!effects} onClick={() => { void unlockEffects(effects).then(() => playEffect('correct', localStorage.getItem(effectsPreference) !== 'off')); }}>PREVIEW CORRECT</button><button className="secondary" disabled={!effects} onClick={() => { void unlockEffects(effects).then(() => playEffect('wrong', localStorage.getItem(effectsPreference) !== 'off')); }}>PREVIEW WRONG</button></div></div><div className="panel"><h2>About ItsDuo</h2><p>An independent educational demo. Friends, additional languages and subscriptions are coming soon.</p></div></>}
 {error && <p className="error" role="alert">{error}</p>}</main>
 <aside className="right-col"><Stats u={u} onShop={() => navigate('shop')}/><div className="panel"><div className="panel-head"><h3>Bronze League</h3><button className="text-button" onClick={() => navigate('league')}>VIEW LEAGUE</button></div><div className="rail-row"><Icon name="league" size={66}/><p>Keep learning to climb the leaderboard!</p></div></div><div className="panel"><div className="panel-head"><h3>Daily Quests</h3><button className="text-button" onClick={() => navigate('quests')}>VIEW ALL</button></div><Quests u={u}/></div><div className="panel"><h3>Your daily goal</h3><div className="rail-row"><Owl /><div><b>{u.today_xp} / {u.goal} XP</b><Bar value={u.today_xp} max={u.goal}/><p>{u.today_xp >= u.goal ? 'Goal complete!' : 'You can do it!'}</p></div></div></div><div className="rail-footer">ABOUT · HELP · PRIVACY<br />ItsDuo · Independent learning demo</div></aside></div>
 {guide && <div className="overlay" role="dialog" aria-modal="true"><div className="modal"><Icon name="book" size={54}/><h2>Unit {guide.id} guidebook</h2><h3>{guide.title}</h3><p>{guide.guide}</p><button className="primary wide" onClick={() => setGuide(null)}>GOT IT</button></div></div>}{toast && <div className="toast" role="status">{toast}</div>}</>;
}
