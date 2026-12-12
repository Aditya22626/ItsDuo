'use client';
import { useEffect, useState } from 'react';
import { germanVoices, speakGerman, stopSpeech, voicePreference } from '@/lib/speech';
import type { SpeechSpeed } from '@/lib/speech';
import recordings from '@/lib/german-audio.json';

function Speaker({ slow = false }: { slow?: boolean }) {
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M3 9h4l5-4v14l-5-4H3z" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"/><path d="M16 9a5 5 0 0 1 0 6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>{!slow && <path d="M19 5a10 10 0 0 1 0 14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"/>}</svg>;
}
export function AudioControls({ text, enabled }: { text: string; enabled: boolean }) {
  const [status, setStatus] = useState('');
  const play = (speed: SpeechSpeed) => speakGerman(text, speed, enabled, setStatus);
  return <span className="speech-controls"><span className="audio-buttons"><button type="button" className="audio-tile" aria-label="Listen in German at normal speed" title="Normal speed" disabled={!enabled} onClick={() => play('normal')}><Speaker/></button><button type="button" className="audio-tile slow-audio" aria-label="Listen in German slowly" title="Slow speed" disabled={!enabled} onClick={() => play('slow')}><Speaker slow/><small>0.7×</small></button></span><span role="status" className={status === 'Playing…' ? 'audio-status playing' : 'audio-status'}>{status}</span></span>;
}
export function VoiceSettings({ enabled }: { enabled: boolean }) {
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selected, setSelected] = useState('auto');
  const [status, setStatus] = useState('');
  useEffect(() => {
    setSelected(localStorage.getItem(voicePreference) || 'auto');
    const update = () => setVoices(germanVoices());
    update();
    if ('speechSynthesis' in window) window.speechSynthesis.addEventListener('voiceschanged', update);
    return () => { if ('speechSynthesis' in window) window.speechSynthesis.removeEventListener('voiceschanged', update); stopSpeech(); };
  }, []);
  const available = voices.some(v => v.voiceURI === selected) ? selected : 'auto';
  return <div className="voice-settings"><label>German voice<select value={available} onChange={e => { stopSpeech(); setSelected(e.target.value); localStorage.setItem(voicePreference, e.target.value); }}><option value="auto">Automatic (best available)</option>{voices.map(v => <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>)}</select></label><p>{Object.keys(recordings).length ? 'Recorded German audio is used first in Automatic mode.' : 'Choose a high-quality German voice installed on your device.'}</p><button type="button" className="secondary" disabled={!enabled} onClick={() => speakGerman('Guten Morgen', 'normal', enabled, setStatus)}>PREVIEW VOICE</button><p role="status" className="audio-status">{status}</p></div>;
}
