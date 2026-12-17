import type { TurretId } from "./types.ts";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let bus: GainNode | null = null;
let volume = 0.85;
let hooked = false;

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor = window.AudioContext;
    ctx = new Ctor({ latencyHint: "interactive" });
    master = ctx.createGain();
    bus = ctx.createGain();
    bus.connect(master);
    master.connect(ctx.destination);
    master.gain.value = volume * volume;
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
  if (!ctx || !bus) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  const f = freq * (0.94 + Math.random() * 0.12);
  o.type = type;
  o.frequency.setValueAtTime(f, ctx.currentTime);
  if (slide !== 0) o.frequency.exponentialRampToValueAtTime(Math.max(48, f + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g);
  g.connect(bus);
  o.start();
  o.stop(ctx.currentTime + dur + 0.03);
  o.onended = () => {
    o.disconnect();
    g.disconnect();
  };
}

function noise(dur: number, gain: number) {
  if (!ctx || !bus) return;
  const n = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource();
  const g = ctx.createGain();
  src.buffer = buffer;
  g.gain.value = gain;
  src.connect(g);
  g.connect(bus);
  src.start();
  src.onended = () => {
    src.disconnect();
    g.disconnect();
  };
}

export const audio = {
  unlock() {
    const c = ensure();
    if (!c || hooked || typeof document === "undefined") return;
    hooked = true;
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && ctx?.state === "suspended") void ctx.resume();
    });
  },
  setVolume(v: number) {
    volume = Math.max(0, Math.min(1, v));
    if (master && ctx) master.gain.setTargetAtTime(volume * volume, ctx.currentTime, 0.02);
  },
  ui() {
    ensure();
    tone(520, 0.05, "square", 0.04);
  },
  shoot(kind: TurretId) {
    ensure();
    if (kind === "agulha") {
      noise(0.04, 0.12);
      tone(920, 0.05, "square", 0.05);
    } else if (kind === "uivo") {
      noise(0.09, 0.2);
      tone(210, 0.14, "sawtooth", 0.07, -120);
    } else if (kind === "estilhaco") {
      noise(0.1, 0.22);
      tone(160, 0.08, "square", 0.05);
    } else {
      tone(1280, 0.06, "sine", 0.05);
      tone(180, 0.12, "triangle", 0.08, -60);
    }
  },
  hit() {
    ensure();
    noise(0.06, 0.16);
    tone(240, 0.07, "square", 0.05, -80);
  },
  boom() {
    ensure();
    noise(0.22, 0.28);
    tone(90, 0.28, "sine", 0.1, -40);
  },
  pickup() {
    ensure();
    tone(660, 0.06, "sine", 0.05);
    tone(880, 0.08, "sine", 0.04);
  },
  heal() {
    ensure();
    tone(480, 0.08, "sine", 0.05);
    tone(720, 0.1, "sine", 0.04);
  },
};
