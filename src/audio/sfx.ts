import { SYNTH_RECIPES, type SynthName } from "./synth";

/** Recorded effects shipped as files in public/sfx. */
export type FileSfxName =
  | "diceRoll"
  | "pieceMove"
  | "pieceLand"
  | "cardDraw"
  | "cardReveal"
  | "buildHouse";

export type SfxName = FileSfxName | SynthName;

/** Loudness of the recorded files at the default volume (kept from the original mix). */
export const SFX_VOLUME = 0.28;
export const DEFAULT_VOLUME = 0.8;

const SFX_FILES: Record<FileSfxName, string> = {
  diceRoll: "/sfx/dice-roll.mp3",
  pieceMove: "/sfx/piece-move.mp3",
  pieceLand: "/sfx/piece-land.mp3",
  cardDraw: "/sfx/card-draw.mp3",
  cardReveal: "/sfx/card-reveal.mp3",
  buildHouse: "/sfx/build-house.mp3",
};
const isFile = (name: SfxName): name is FileSfxName => name in SFX_FILES;

const REPLAY_GUARD_MS = 80;
const lastPlayedAt = new Map<SfxName, number>();
let audioUnlocked = false;
let volume = DEFAULT_VOLUME;

// ---- Web Audio path: effects overlap freely and share one volume control.
type Graph = { master: GainNode; files: GainNode; synth: GainNode };
let ctx: AudioContext | undefined;
let graph: Graph | undefined;
const buffers = new Map<FileSfxName, AudioBuffer>();
let decoding = false;

function audioContextClass(): typeof AudioContext | undefined {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext };
  return w.AudioContext ?? w.webkitAudioContext;
}

function buildGraph(context: AudioContext): Graph {
  // A gentle limiter keeps several effects at once from clipping.
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.ratio.value = 8;
  limiter.connect(context.destination);
  const master = context.createGain();
  master.gain.value = volume;
  master.connect(limiter);
  const files = context.createGain();
  files.gain.value = SFX_VOLUME / DEFAULT_VOLUME;
  files.connect(master);
  const synth = context.createGain();
  synth.gain.value = 0.75;
  synth.connect(master);
  return { master, files, synth };
}

function getContext(): AudioContext | undefined {
  if (ctx) return ctx;
  const AC = audioContextClass();
  if (!AC) return undefined;
  try {
    ctx = new AC();
    graph = buildGraph(ctx);
  } catch {
    ctx = undefined;
  }
  return ctx;
}

async function decodeFiles(context: AudioContext) {
  if (decoding) return;
  decoding = true;
  await Promise.all(
    (Object.keys(SFX_FILES) as FileSfxName[]).map(async (name) => {
      try {
        const data = await (await fetch(SFX_FILES[name])).arrayBuffer();
        buffers.set(name, await context.decodeAudioData(data));
      } catch {
        // The HTML audio fallback below still covers this effect.
      }
    }),
  );
}

// ---- HTML audio fallback (older browsers, tests, or before files are decoded).
const audioCache = new Map<FileSfxName, HTMLAudioElement>();
function getAudio(name: FileSfxName): HTMLAudioElement | undefined {
  if (typeof Audio === "undefined") return undefined;
  let audio = audioCache.get(name);
  if (!audio) {
    try {
      audio = new Audio(SFX_FILES[name]);
      audio.preload = "auto";
      audio.volume = Math.min(1, SFX_VOLUME * (volume / DEFAULT_VOLUME));
      audioCache.set(name, audio);
    } catch {
      return undefined;
    }
  }
  return audio;
}

/** Load the recorded effects without starting playback. */
export function preloadSfx(): void {
  const context = getContext();
  if (context) void decodeFiles(context);
  else if (typeof Audio !== "undefined")
    for (const name of Object.keys(SFX_FILES) as FileSfxName[]) getAudio(name);
}

/** Mark that a genuine game interaction has occurred before effects may play. */
export function unlockSfx(): void {
  audioUnlocked = true;
  if (ctx?.state === "suspended") void ctx.resume().catch(() => undefined);
}

/** Browsers only allow sound after the first click or key press; unlock on that first gesture. */
export function installAudioUnlock(): void {
  if (typeof window === "undefined") return;
  const unlock = () => {
    getContext();
    unlockSfx();
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock);
  window.addEventListener("keydown", unlock);
}

/** Set the volume for every effect, from 0 (silent) to 1. */
export function setSfxVolume(value: number): void {
  volume = Math.max(0, Math.min(1, value));
  if (graph) graph.master.gain.value = volume;
  for (const audio of audioCache.values()) audio.volume = Math.min(1, SFX_VOLUME * (volume / DEFAULT_VOLUME));
}

/** Play one effect; playback failures are intentionally non-fatal. */
export function playSfx(name: SfxName, enabled = true): void {
  if (!enabled || !audioUnlocked || volume === 0) return;

  const now = typeof performance === "undefined" ? Date.now() : performance.now();
  if (now - (lastPlayedAt.get(name) ?? -Infinity) < REPLAY_GUARD_MS) return;
  lastPlayedAt.set(name, now);

  try {
    const context = ctx;
    if (context && graph && context.state !== "closed") {
      if (!isFile(name)) {
        SYNTH_RECIPES[name](context, graph.synth, context.currentTime + 0.01);
        return;
      }
      const buffer = buffers.get(name);
      if (buffer) {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.connect(graph.files);
        source.start();
        return;
      }
    }
    if (!isFile(name)) return;
    const audio = getAudio(name);
    if (!audio) return;
    audio.currentTime = 0;
    const playback = audio.play();
    if (playback && typeof playback.catch === "function") void playback.catch(() => undefined);
  } catch {
    // Audio is optional; unsupported or blocked playback must not affect the game.
  }
}

/** Stop active effects immediately when the user mutes the game. */
export function stopSfx(): void {
  for (const audio of audioCache.values()) {
    try {
      audio.pause();
      audio.currentTime = 0;
    } catch {
      // Ignore browser-specific media element failures.
    }
  }
  if (ctx && graph) {
    // Cutting the old chain silences notes already scheduled; new effects use a fresh chain.
    graph.master.disconnect();
    graph = buildGraph(ctx);
  }
}
