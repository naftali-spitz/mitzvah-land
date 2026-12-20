/**
 * Sound effects made in code with the Web Audio API, so they need no files and work offline.
 * Each recipe schedules its notes from `at` (seconds on the context clock) into `out`.
 */

export type SynthName =
  | "coin"
  | "purchase"
  | "passStart"
  | "traffic"
  | "bid"
  | "gavel"
  | "simcha"
  | "shabbat"
  | "tzedakah"
  | "jackpot"
  | "bankrupt"
  | "victory"
  | "yourTurn"
  | "tradeOffer"
  | "mortgage";

type Ctx = BaseAudioContext;

interface ToneOptions {
  freq: number;
  start: number;
  dur: number;
  gain?: number;
  type?: OscillatorType;
  attack?: number;
  /** Glide to this frequency over the note. */
  freqEnd?: number;
  /** Low-pass cutoff in Hz, to soften bright waves. */
  lowpass?: number;
  /** Vibrato depth in cents. */
  vibrato?: number;
}

function tone(ctx: Ctx, out: AudioNode, o: ToneOptions) {
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = o.type ?? "sine";
  osc.frequency.setValueAtTime(o.freq, o.start);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(o.freqEnd, o.start + o.dur);
  const peak = o.gain ?? 0.3;
  const attack = o.attack ?? 0.005;
  amp.gain.setValueAtTime(0.0001, o.start);
  amp.gain.exponentialRampToValueAtTime(peak, o.start + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, o.start + o.dur);
  let node: AudioNode = osc;
  if (o.lowpass) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = o.lowpass;
    osc.connect(filter);
    node = filter;
  }
  if (o.vibrato) {
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 5.5;
    depth.gain.value = o.vibrato;
    lfo.connect(depth).connect(osc.detune);
    lfo.start(o.start);
    lfo.stop(o.start + o.dur + 0.05);
  }
  node.connect(amp).connect(out);
  osc.start(o.start);
  osc.stop(o.start + o.dur + 0.05);
}

let noiseBuffer: AudioBuffer | undefined;
function noise(ctx: Ctx, out: AudioNode, start: number, dur: number, gain: number, filterType: BiquadFilterType, freq: number) {
  if (!noiseBuffer || noiseBuffer.sampleRate !== ctx.sampleRate) {
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(gain, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(filter).connect(amp).connect(out);
  src.start(start);
  src.stop(start + dur + 0.02);
}

/** A struck bell: a fundamental plus a quieter inharmonic partial, long decay. */
function bell(ctx: Ctx, out: AudioNode, freq: number, start: number, dur: number, gain: number) {
  tone(ctx, out, { freq, start, dur, gain, attack: 0.003 });
  tone(ctx, out, { freq: freq * 2.76, start, dur: dur * 0.45, gain: gain * 0.25, attack: 0.002 });
}

function coinPing(ctx: Ctx, out: AudioNode, start: number, gain = 0.22, pitch = 1) {
  tone(ctx, out, { freq: 988 * pitch, start, dur: 0.07, gain, type: "square", lowpass: 4000 });
  tone(ctx, out, { freq: 1319 * pitch, start: start + 0.06, dur: 0.32, gain, type: "square", lowpass: 4000 });
}

/** Clarinet-like voice: square wave, softened, with a little vibrato. */
function reed(ctx: Ctx, out: AudioNode, freq: number, start: number, dur: number, gain = 0.16) {
  tone(ctx, out, { freq, start, dur, gain, type: "square", lowpass: 2200, attack: 0.02, vibrato: 12 });
}

/** Brass-like voice for fanfares. */
function brass(ctx: Ctx, out: AudioNode, freq: number, start: number, dur: number, gain = 0.14) {
  tone(ctx, out, { freq, start, dur, gain, type: "sawtooth", lowpass: 2400, attack: 0.03, vibrato: 6 });
}

const N = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

export const SYNTH_RECIPES: Record<SynthName, (ctx: Ctx, out: AudioNode, at: number) => number> = {
  /** Rent changing hands: a two-note coin. */
  coin: (ctx, out, at) => {
    coinPing(ctx, out, at);
    return 0.45;
  },
  /** Buying a lot: register click, then "ka-ching". */
  purchase: (ctx, out, at) => {
    noise(ctx, out, at, 0.04, 0.35, "highpass", 2500);
    noise(ctx, out, at + 0.05, 0.03, 0.25, "highpass", 3500);
    bell(ctx, out, 2093, at + 0.09, 0.7, 0.16);
    bell(ctx, out, 2637, at + 0.13, 0.6, 0.12);
    return 0.85;
  },
  /** Passing Start: a rising arpeggio. */
  passStart: (ctx, out, at) => {
    [72, 76, 79, 84].forEach((m, i) =>
      tone(ctx, out, { freq: N(m), start: at + i * 0.075, dur: 0.32, gain: 0.18, type: "triangle" }));
    return 0.6;
  },
  /** Sent to Traffic: two friendly car-horn honks. */
  traffic: (ctx, out, at) => {
    for (const [start, dur] of [[0, 0.16], [0.22, 0.34]] as const) {
      tone(ctx, out, { freq: 349, start: at + start, dur, gain: 0.12, type: "sawtooth", lowpass: 1600, attack: 0.01 });
      tone(ctx, out, { freq: 440, start: at + start, dur, gain: 0.12, type: "sawtooth", lowpass: 1600, attack: 0.01 });
    }
    return 0.65;
  },
  /** An auction bid: a woodblock tick. */
  bid: (ctx, out, at) => {
    tone(ctx, out, { freq: 1250, freqEnd: 820, start: at, dur: 0.07, gain: 0.25 });
    noise(ctx, out, at, 0.02, 0.15, "bandpass", 2500);
    return 0.12;
  },
  /** Auction won: gavel knock, then a "sold" bell. */
  gavel: (ctx, out, at) => {
    tone(ctx, out, { freq: 170, freqEnd: 60, start: at, dur: 0.2, gain: 0.45 });
    noise(ctx, out, at, 0.05, 0.3, "lowpass", 900);
    bell(ctx, out, 1568, at + 0.16, 0.6, 0.14);
    return 0.8;
  },
  /** Simcha: a quick freilach run on clarinet over an oom-pah bass. */
  simcha: (ctx, out, at) => {
    // Freygish on D: D Eb F# G A Bb C.
    const tune: [number, number][] = [
      [62, 0.12], [66, 0.12], [69, 0.12], [74, 0.24], [72, 0.12], [70, 0.12],
      [69, 0.12], [67, 0.12], [66, 0.12], [63, 0.12], [62, 0.36],
    ];
    let t = at;
    for (const [m, d] of tune) {
      reed(ctx, out, N(m + 12), t, d * 0.95, 0.13);
      t += d;
    }
    for (let i = 0; i < 8; i++) {
      const bass = i % 2 === 0 ? N(38) : N(45);
      tone(ctx, out, { freq: bass, start: at + i * 0.2, dur: 0.16, gain: 0.2, type: "triangle" });
      noise(ctx, out, at + i * 0.2 + 0.1, 0.05, i % 2 ? 0.08 : 0.05, "highpass", 6000);
    }
    return t - at + 0.25;
  },
  /** Shabbat Shopping: soft bells, like candles being lit. */
  shabbat: (ctx, out, at) => {
    [67, 71, 74, 79].forEach((m, i) => bell(ctx, out, N(m + 12), at + i * 0.11, 1.4, 0.09));
    return 1.6;
  },
  /** Tzedakah: a coin dropping into the box and settling. */
  tzedakah: (ctx, out, at) => {
    tone(ctx, out, { freq: 1480, start: at, dur: 0.25, gain: 0.16, type: "triangle" });
    let t = at + 0.12;
    let gap = 0.09;
    for (let i = 0; i < 4; i++) {
      tone(ctx, out, { freq: 2200 - i * 120, start: t, dur: 0.08, gain: 0.1 - i * 0.02, type: "triangle" });
      t += gap;
      gap *= 0.7;
    }
    tone(ctx, out, { freq: 220, freqEnd: 140, start: t, dur: 0.18, gain: 0.25 });
    bell(ctx, out, N(79), t + 0.05, 0.9, 0.08);
    return t - at + 1;
  },
  /** Free Parking jackpot: a cascade of coins and a chord. */
  jackpot: (ctx, out, at) => {
    for (let i = 0; i < 9; i++) coinPing(ctx, out, at + i * 0.07, 0.12, 0.9 + ((i * 37) % 7) / 20);
    [72, 76, 79, 84].forEach((m) => tone(ctx, out, { freq: N(m), start: at + 0.7, dur: 0.9, gain: 0.08, type: "triangle" }));
    return 1.65;
  },
  /** Going bankrupt: a sad descending trombone. */
  bankrupt: (ctx, out, at) => {
    const notes = [67, 66, 65];
    notes.forEach((m, i) => brass(ctx, out, N(m - 12), at + i * 0.32, 0.3, 0.15));
    tone(ctx, out, { freq: N(52), start: at + 0.96, dur: 0.9, gain: 0.15, type: "sawtooth", lowpass: 1400, attack: 0.03, vibrato: 35 });
    return 1.95;
  },
  /** Winning: a "Mazal tov!" fanfare. */
  victory: (ctx, out, at) => {
    brass(ctx, out, N(67), at, 0.11);
    brass(ctx, out, N(67), at + 0.13, 0.11);
    brass(ctx, out, N(67), at + 0.26, 0.11);
    brass(ctx, out, N(72), at + 0.4, 0.5);
    brass(ctx, out, N(71), at + 0.92, 0.14);
    brass(ctx, out, N(72), at + 1.08, 0.14);
    for (const m of [72, 76, 79, 84]) brass(ctx, out, N(m), at + 1.24, 1.1, 0.09);
    tone(ctx, out, { freq: N(48), start: at + 1.24, dur: 1.1, gain: 0.2, type: "triangle" });
    noise(ctx, out, at + 1.24, 0.9, 0.06, "highpass", 7000);
    return 2.45;
  },
  /** A human player's turn: a gentle two-note chime. */
  yourTurn: (ctx, out, at) => {
    bell(ctx, out, N(79), at, 0.5, 0.11);
    bell(ctx, out, N(84), at + 0.12, 0.7, 0.11);
    return 0.85;
  },
  /** A trade offer arrived. */
  tradeOffer: (ctx, out, at) => {
    tone(ctx, out, { freq: N(76), start: at, dur: 0.18, gain: 0.15, type: "triangle" });
    tone(ctx, out, { freq: N(83), start: at + 0.13, dur: 0.32, gain: 0.15, type: "triangle" });
    return 0.5;
  },
  /** Mortgaging: a rubber stamp. */
  mortgage: (ctx, out, at) => {
    tone(ctx, out, { freq: 110, freqEnd: 55, start: at, dur: 0.16, gain: 0.4 });
    noise(ctx, out, at, 0.08, 0.3, "lowpass", 600);
    return 0.25;
  },
};
