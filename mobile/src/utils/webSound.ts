import { Platform } from 'react-native';

export function playWebChime(): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    // Rich, dense 3.2-second dual-phrase harmonic chime
    const notes = [
      // Phrase 1
      { freq: 523.25, start: 0.0, dur: 0.55 },
      { freq: 659.25, start: 0.12, dur: 0.55 },
      { freq: 783.99, start: 0.24, dur: 0.65 },
      { freq: 1046.5, start: 0.36, dur: 0.85 },
      // Phrase 2 (octave resonance)
      { freq: 523.25, start: 1.25, dur: 0.6 },
      { freq: 659.25, start: 1.38, dur: 0.6 },
      { freq: 783.99, start: 1.5, dur: 0.7 },
      { freq: 1046.5, start: 1.62, dur: 1.25 },
      { freq: 1318.51, start: 1.75, dur: 1.25 },
    ];

    for (const n of notes) {
      const startTime = ctx.currentTime + n.start;
      // Fundamental + 2nd harmonic + soft 3rd harmonic for a dense bell tone
      const harmonics = [
        { mult: 1, amp: 0.24 },
        { mult: 2, amp: 0.1 },
        { mult: 3, amp: 0.04 },
      ];

      for (const h of harmonics) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq * h.mult, startTime);

        gain.gain.setValueAtTime(0.001, startTime);
        gain.gain.exponentialRampToValueAtTime(h.amp, startTime + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + n.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + n.dur);
      }
    }
  } catch {
    // Ignore autoplay restrictions
  }
}
