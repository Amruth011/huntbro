// Distinct short tones per notification kind — synthesized with Web Audio API
// so no audio files are needed. Each pattern is a small sequence of notes.
type Note = { freq: number; dur: number; delay?: number; type?: OscillatorType };

const PATTERNS: Record<string, Note[]> = {
  chime: [
    { freq: 880, dur: 0.14 },
    { freq: 1320, dur: 0.22, delay: 0.14 },
  ],
  ping: [{ freq: 1500, dur: 0.12, type: "sine" }],
  knock: [
    { freq: 320, dur: 0.08, type: "square" },
    { freq: 320, dur: 0.08, delay: 0.12, type: "square" },
  ],
  cheer: [
    { freq: 660, dur: 0.1 },
    { freq: 880, dur: 0.1, delay: 0.1 },
    { freq: 1320, dur: 0.2, delay: 0.2 },
  ],
  thud: [{ freq: 120, dur: 0.35, type: "sawtooth" }],
  rise: [
    { freq: 440, dur: 0.12 },
    { freq: 660, dur: 0.12, delay: 0.12 },
    { freq: 880, dur: 0.18, delay: 0.24 },
  ],
  alert: [
    { freq: 1000, dur: 0.15, type: "square" },
    { freq: 700, dur: 0.15, delay: 0.18, type: "square" },
    { freq: 1000, dur: 0.15, delay: 0.36, type: "square" },
  ],
  nudge: [
    { freq: 660, dur: 0.1 },
    { freq: 990, dur: 0.14, delay: 0.11 },
  ],
};

let ctx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

export function playNotificationSound(sound: string) {
  const ac = getCtx();
  if (!ac) return;
  if (ac.state === "suspended") ac.resume().catch(() => {});
  const notes = PATTERNS[sound] ?? PATTERNS.chime;
  const now = ac.currentTime;
  for (const n of notes) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = n.type ?? "sine";
    osc.frequency.value = n.freq;
    const start = now + (n.delay ?? 0);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + n.dur);
    osc.connect(gain).connect(ac.destination);
    osc.start(start);
    osc.stop(start + n.dur + 0.02);
  }
}
