'use client';
import { useEffect, useRef, useState } from 'react';
import { api, Answer, Feedback, Session } from '@/lib/api';
import { Icon, Owl } from './Art';
import { AudioControls } from './AudioControls';
import { speakGerman, stopSpeech } from '@/lib/speech';
import { unlockEffects, playEffect, stopEffects } from '@/lib/feedback-sound';
export default function LessonPlayer({ initial, onExit, onRefill, sound, effects }: {
    initial: Session;
    onExit: () => void;
    onRefill: () => Promise<void>;
    sound: boolean;
    effects: boolean;
}) {
    const [s, setS] = useState(initial), [selected, setSelected] = useState(''), [bank, setBank] = useState<number[]>([]), [left, setLeft] = useState(''), [pairs, setPairs] = useState<Record<string, string>>({}), [feedback, setFeedback] = useState<Feedback | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(''), [quit, setQuit] = useState(false);
    const pending = useRef(false), mounted = useRef(true);
    const [matchMessage, setMatchMessage] = useState('');
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; stopEffects(); }; }, []);
    const e = s.exercise, opts = Array.isArray(e?.options) ? e.options : [], match = e?.options && !Array.isArray(e.options) ? e.options : null;
    const ready = e?.kind === 'bank' ? bank.length > 0 : e?.kind === 'match' ? !!match && Object.keys(pairs).length === match.left.length : !!selected.trim();
    const clear = () => { setSelected(''); setBank([]); setLeft(''); setPairs({}); setFeedback(null); setError(''); setMatchMessage(''); };
    async function check() {
        if (!ready || pending.current || feedback || !e) return;
        void unlockEffects(effects); pending.current = true; setBusy(true); setError('');
        try {
            const answer: Answer = e.kind === 'bank' ? bank.map(i => opts[i]).join(' ') : e.kind === 'match' ? pairs : selected;
            const result = await api<Feedback>(`/sessions/${s.id}/answer`, 'POST', { revision: s.revision, answer });
            if (!mounted.current) return;
            setFeedback(result);
            stopSpeech(); playEffect(result.correct ? (result.session.status === 'completed' ? 'complete' : 'correct') : 'wrong', effects);
        } catch (err) { if (mounted.current) setError((err as Error).message); }
        finally { pending.current = false; if (mounted.current) setBusy(false); }
    }
    async function checkPair(right: string) {
        if (!left || pending.current || feedback || Object.values(pairs).includes(right)) return;
        void unlockEffects(effects); pending.current = true; setBusy(true); setError(''); setMatchMessage('');
        try {
            const result = await api<{ correct: boolean; session: Session }>(`/sessions/${s.id}/match`, 'POST', { revision: s.revision, left, right });
            if (!mounted.current) return;
            setS(result.session); stopSpeech(); playEffect(result.correct ? 'correct' : 'wrong', effects);
            if (result.correct) { setPairs(old => ({ ...old, [left]: right })); setLeft(''); setMatchMessage('Nice match!'); }
            else { setMatchMessage('Not a match. Try again!'); }
        } catch (err) { if (mounted.current) setError((err as Error).message); }
        finally { pending.current = false; if (mounted.current) setBusy(false); }
    }
    useEffect(() => { return () => stopSpeech(); }, [e?.id, s.status]);
    function next() { if (!feedback)
        return; setS(feedback.session); clear(); }
    useEffect(() => { const listener = (ev: KeyboardEvent) => { if (ev.key === 'Enter' && !quit && s.status === 'active' && !(ev.target instanceof HTMLButtonElement)) {
        ev.preventDefault();
        if (feedback)
            next();
        else
            void check();
    } }; window.addEventListener('keydown', listener); return () => window.removeEventListener('keydown', listener); });
    if (s.status !== 'active')
        return <div className="result"><div className="result-content"><Owl className="celebrate"/><h1>{s.status === 'completed' ? 'Lesson complete!' : 'Out of hearts!'}</h1><p>{s.status === 'completed' ? 'Great work! A little German goes a long way.' : 'Refill your hearts to keep learning.'}</p>{s.status === 'completed' ? <div className="result-stats"><div className="score gold"><small>TOTAL XP</small><strong><Icon name="xp"/>{s.reward}</strong></div><div className="score green"><small>ACCURACY</small><strong>{Math.round(s.total / (s.total + s.mistakes) * 100)}%</strong></div><div className="score orange"><small>STREAK</small><strong><Icon name="fire"/>{s.user.streak}</strong></div></div> : <button className="primary" disabled={busy} onClick={async () => { setBusy(true); try {
            await onRefill();
            onExit();
        }
        catch (err) {
            setError((err as Error).message);
        }
        finally {
            setBusy(false);
        } }}>REFILL HEARTS</button>}{error && <p role="alert">{error}</p>}<button className="primary wide" onClick={onExit}>{s.status === 'completed' ? 'CONTINUE' : 'BACK TO LEARN'}</button></div></div>;
    return <div className="lesson-shell"><header className="lesson-top"><button className="close" aria-label="Quit lesson" onClick={() => setQuit(true)}>×</button><div className="progress lesson-progress"><i style={{ width: `${(feedback?.session.cursor ?? s.cursor) / s.total * 100}%` }}/></div><span className="stat red"><Icon name="heart"/>{feedback?.session.user.hearts ?? s.user.hearts}</span></header>
 <main className="exercise"><h1>{e?.prompt}</h1>{e?.stimulus && <div className="prompt"><Owl /><div className="speech">{e.kind !== 'type' && <AudioControls text={e.stimulus} enabled={sound}/>} {e.stimulus}</div></div>}
 {e?.kind === 'choice' || e?.kind === 'blank' ? <div className="options">{opts.map((o, i) => <button key={i} disabled={!!feedback} className={`answer ${selected === o ? 'selected' : ''}`} onClick={() => setSelected(o)}><small>{i + 1}</small>{o}</button>)}</div> : null}
 {e?.kind === 'type' && <textarea autoFocus className="type-answer" placeholder="Type in German" value={selected} disabled={!!feedback} onChange={ev => setSelected(ev.target.value)}/>}
 {e?.kind === 'bank' && <><div className="word-target">{bank.map(i => <button key={i} disabled={!!feedback} className="word" onClick={() => setBank(bank.filter(v => v !== i))}>{opts[i]}</button>)}</div><div className="word-bank">{opts.map((o, i) => <button className={`word ${bank.includes(i) ? 'used' : ''}`} key={i} disabled={!!feedback || bank.includes(i)} onClick={() => setBank([...bank, i])}>{o}</button>)}</div></>}
 {match && <><div className="match-grid"><div>{match.left.map(o => <button key={o} className={`answer ${left === o ? 'selected' : ''} ${pairs[o] ? 'paired' : ''}`} disabled={!!feedback || busy || !!pairs[o]} onClick={() => { setLeft(o); setMatchMessage(''); if (sound) speakGerman(o, 'normal', true); }}>{o}{pairs[o] && <small>✓</small>}</button>)}</div><div>{match.right.map(o => <button key={o} className={`answer ${Object.values(pairs).includes(o) ? 'paired' : ''}`} disabled={!!feedback || busy || !left || Object.values(pairs).includes(o)} onClick={() => void checkPair(o)}>{o}</button>)}</div></div><p className={`match-message ${matchMessage.startsWith('Not') ? 'bad' : 'good'}`} role="status">{matchMessage || '\u00a0'}</p></>}

 {error && <p className="error" role="alert">{error}</p>}</main>
 <footer className={`lesson-footer ${feedback ? feedback.correct ? 'correct' : 'incorrect' : ''}`}><div className="feedback-inner">{feedback ? <div className="feedback-copy"><span className="feedback-icon">{feedback.correct ? '✓' : '×'}</span><div><h2>{feedback.correct ? 'Nicely done!' : 'Not quite right'}</h2>{!feedback.correct && <p>Correct solution: {typeof feedback.expected === 'string' ? feedback.expected : Object.entries(feedback.expected).map(([a, b]) => `${a} – ${b}`).join(', ')}</p>}{feedback.correct && <p>Keep it up!</p>}{e?.kind === 'type' && typeof feedback.expected === 'string' && <AudioControls text={feedback.expected} enabled={sound}/>}</div></div> : <button className="secondary" disabled={busy} onClick={() => { setSelected(''); setBank([]); setPairs({}); setLeft(''); setMatchMessage(''); }}>CLEAR</button>}<button className={`primary ${feedback && !feedback.correct ? 'danger' : ''}`} disabled={!feedback && (!ready || busy)} onClick={() => feedback ? next() : void check()}>{busy ? 'CHECKING…' : feedback ? 'CONTINUE' : 'CHECK'}</button></div></footer>
 {quit && <div className="overlay" role="dialog" aria-modal="true"><div className="modal"><Owl /><h2>Quit this lesson?</h2><p>Your current lesson progress will be lost. Hearts already used will not be restored.</p><button className="primary wide" onClick={() => setQuit(false)}>KEEP LEARNING</button><button className="text-button red" onClick={onExit}>QUIT LESSON</button></div></div>}</div>;
}
