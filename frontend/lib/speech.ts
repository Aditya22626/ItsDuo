import recordings from './german-audio.json';

const clips: Record<string, string> = recordings;
export const voicePreference = 'itsduo-german-voice';
export type SpeechSpeed = 'normal' | 'slow';
let current: HTMLAudioElement | null = null;
let utterance: SpeechSynthesisUtterance | null = null;
let generation = 0;
let notify: ((message: string) => void) | undefined;

export function germanVoices(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis.getVoices().filter(v => /^de(?:[-_]|$)/i.test(v.lang))
    .sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name));
}
function score(v: SpeechSynthesisVoice) {
  return (/^de[-_]DE$/i.test(v.lang) ? 20 : 0)
    + (/neural|natural|premium|enhanced/i.test(v.name) ? 100 : 0)
    + (/google|microsoft/i.test(v.name) ? 10 : 0);
}
export function stopSpeech() {
  generation++;
  if (current) { current.pause(); current = null; }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel();
  utterance = null;
  const previous = notify; notify = undefined; previous?.('');
}
export function speakGerman(text: string, speed: SpeechSpeed, enabled: boolean, status?: (message: string) => void) {
  stopSpeech();
  if (!enabled) { status?.('German audio is turned off in Settings.'); return; }
  if (typeof window === 'undefined' || !text.trim()) return;
  const token = generation;
  notify = status;
  const preference = localStorage.getItem(voicePreference) || 'auto';
  const finish = (message = '') => {
    if (token !== generation) return;
    current = null; utterance = null; notify = undefined; status?.(message);
  };
  const native = () => {
    if (token !== generation) return;
    if (!('speechSynthesis' in window)) { finish('No German voice is available on this device.'); return; }
    const voices = germanVoices();
    const voice = voices.find(v => v.voiceURI === preference) || voices[0];
    // Never pronounce German with a known non-German system voice.
    if (!voice) { finish('Install a German system voice or enable generated audio.'); return; }
    const u = new SpeechSynthesisUtterance(text.replace(/_+/g, ' Lücke '));
    utterance = u; // Keep a reference until playback has finished.
    u.voice = voice; u.lang = voice.lang; u.rate = speed === 'slow' ? 0.65 : 0.95;
    u.pitch = 1; u.volume = 1;
    u.onend = () => finish();
    u.onerror = () => finish('Could not play this voice. Try a different German voice in Settings.');
    status?.('Playing…');
    window.speechSynthesis.speak(u);
  };
  const clip = preference === 'auto' ? clips[text] : undefined;
  if (!clip) { native(); return; }
  const audio = new Audio(clip);
  current = audio;
  audio.playbackRate = speed === 'slow' ? 0.72 : 1;
  audio.preservesPitch = true;
  let fallingBack = false;
  const fallback = () => {
    if (token !== generation || fallingBack) return;
    fallingBack = true; audio.pause(); current = null; native();
  };
  audio.onended = () => finish();
  audio.onerror = fallback;
  status?.('Playing…');
  void audio.play().catch(fallback);
}
