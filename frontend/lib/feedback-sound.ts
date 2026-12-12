// Original short synthesized cues; no external audio assets or services.
export type FeedbackSound = 'correct' | 'wrong' | 'complete';
let context: AudioContext | undefined;
let active: OscillatorNode[] = [];
export const effectsPreference = 'itsduo-effects';

// Call from a click/keypress BEFORE awaiting the API (browser autoplay policy).
export async function unlockEffects(enabled: boolean) {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioClass = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioClass) return;
    context ??= new AudioClass();
    if (context.state === 'suspended') await context.resume().catch(() => {});
  } catch { /* Audio is optional; gameplay must still work. */ }
}
export function stopEffects() {
  for (const node of active) { try { node.stop(); } catch {} }
  active = [];
}
export function playEffect(kind: FeedbackSound, enabled: boolean) {
  if (!enabled || !context || context.state !== 'running') return;
  const ctx = context;
  stopEffects();
  const notes = kind === 'correct' ? [ [659.25, 0, .12], [987.77, .085, .22] ]
    : kind === 'wrong' ? [ [293.66, 0, .15], [207.65, .12, .25] ]
    : [ [523.25, 0, .15], [659.25, .10, .15], [783.99, .20, .15], [1046.5, .32, .34] ];
  const start = ctx.currentTime + .015;
  try {
    for (const [frequency, offset, length] of notes) {
      const oscillator = ctx.createOscillator(), gain = ctx.createGain();
      const t = start + offset;
      oscillator.type = kind === 'wrong' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(frequency, t);
      gain.gain.setValueAtTime(.001, t);
      gain.gain.exponentialRampToValueAtTime(kind === 'wrong' ? .14 : .19, t + .012);
      gain.gain.exponentialRampToValueAtTime(.001, t + length);
      oscillator.connect(gain); gain.connect(ctx.destination);
      active.push(oscillator);
      oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); active = active.filter(n => n !== oscillator); };
      oscillator.start(t); oscillator.stop(t + length + .01);
    }
  } catch { stopEffects(); }
}
