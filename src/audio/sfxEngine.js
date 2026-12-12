import {
  check,
  compile,
  locator,
  rat,
  eq,
  sub,
  toNumber,
  AudioEngine,
} from '../../vendor/tartlet-player.mjs';

/**
 * Zero-asset procedural Tartlet SFX Engine for Stereo Arcade.
 *
 * Three synthesis modes:
 *  1. Direct voice synthesis via `AudioEngine.play(...)` (low-latency moves, bounces, hits)
 *  2. Cached Tartlet pattern stingers via `check()` + `compile()` (victory, game over, draw)
 *  3. Sustained continuous voices via `<tartlet-player>` `noteOn()` / `updateVoice()` / `noteOff()`
 */

const OPTS = { documentId: 'stereo-arcade-sfx', blobIndex: '0' };
// D minor pentatonic / natural minor MIDI notes (harmonizes with audio/soundtrack.tartlet)
const SCALE_NOTES = [50, 53, 55, 57, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81];

const CATEGORY_COOLDOWNS_MS = {
  move: 35,
  paddle: 36,
  wall: 42,
  correct: 40,
  wrong: 60,
  ui: 45,
};

const VOICE_WINDOW_MS = 250;
const MAX_VOICES_PER_WINDOW = 10;

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

export class SfxEngine {
  constructor(player = null) {
    this.player = player;
    this.engine = null;
    this.muted = false;
    this.volume = 0.85;
    this._cache = new Map();
    this._lastCategoryMs = new Map();
    this._voiceTimestamps = [];
    this._sustainedVoices = new Set();
  }

  /**
   * Must be invoked inside a user gesture (click / pointerdown / keydown).
   */
  async unlock() {
    if (!this.engine) {
      this.engine = await AudioEngine.create();
    }
    if (this.engine?.ctx && this.engine.ctx.state === 'suspended') {
      await this.engine.ctx.resume();
    }
    return this.engine;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopAllSustainedVoices();
    }
  }

  setVolume(vol) {
    this.volume = clamp01(vol);
  }

  _nowMs() {
    return typeof performance !== 'undefined' ? performance.now() : Date.now();
  }

  _pruneVoiceWindow(nowMs) {
    const cutoff = nowMs - VOICE_WINDOW_MS;
    while (this._voiceTimestamps.length > 0 && this._voiceTimestamps[0] < cutoff) {
      this._voiceTimestamps.shift();
    }
  }

  _canPlayCategory(category, priority = false) {
    const nowMs = this._nowMs();
    const cooldown = CATEGORY_COOLDOWNS_MS[category] ?? 0;
    if (cooldown > 0) {
      const prev = this._lastCategoryMs.get(category) ?? -Infinity;
      if (nowMs - prev < cooldown) return false;
    }

    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) {
      return false;
    }

    if (cooldown > 0) {
      this._lastCategoryMs.set(category, nowMs);
    }
    return true;
  }

  /**
   * Trigger a single synthesized voice directly through Tartlet's AudioEngine.
   * Normalizes numeric MIDI notes to `{ kind: 'midi', value }`.
   */
  _triggerVoice(controls, dur = 0.16, delayOffset = 0, priority = false) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    const nowMs = this._nowMs();
    this._pruneVoiceWindow(nowMs);
    if (!priority && this._voiceTimestamps.length >= MAX_VOICES_PER_WINDOW) return;

    this._voiceTimestamps.push(nowMs);
    const now = this.engine.ctx.currentTime + 0.006 + delayOffset;
    const gain = Math.min(0.65, (controls.gain ?? 0.25) * this.volume);
    const normalized = { ...controls, gain };
    if (typeof normalized.note === 'number') {
      normalized.note = { kind: 'midi', value: normalized.note };
    }
    this.engine.play(normalized, now, dur);
  }

  /**
   * Compile once, cache, and play a short Tartlet pattern stinger over cycle [0, 1].
   */
  _playPattern(source, gainScale = 1) {
    if (this.muted || !this.engine || this.volume <= 0.01) return;
    let compiled = this._cache.get(source);
    if (!compiled) {
      const r = check(source, OPTS);
      if (!r.program) return;
      const program = compile(r.program, { locate: locator(source), ...OPTS });
      const cps = toNumber(r.program.settings.cps);
      compiled = { program, cps };
      this._cache.set(source, compiled);
    }

    const now = this.engine.ctx.currentTime + 0.01;
    const { program, cps } = compiled;
    const events = program.query({ begin: rat(0), end: rat(1) }, { provenance: false }).events;
    for (const ev of events) {
      if (!ev.whole || !eq(ev.whole.begin, ev.part.begin)) continue;
      const at = now + toNumber(ev.whole.begin) / cps;
      const dur = toNumber(sub(ev.whole.end, ev.whole.begin)) / cps;
      const val = {
        ...ev.value,
        gain: Math.min(0.65, (ev.value.gain ?? 0.28) * this.volume * gainScale),
      };
      this.engine.play(val, at, dur);
    }
  }

  // --- Stereo Arcade Gameplay & UI SFX ---

  /**
   * Tactile woody/marimba blip for Tic-Tac-Toe marks, Maze steps, or Word Search selection.
   */
  playMove({ xNorm = 0.5, step = 0 } = {}) {
    if (!this._canPlayCategory('move')) return;
    const idx = Math.abs(Math.floor(step)) % 7;
    const midi = SCALE_NOTES[3 + idx];
    const pan = 0.18 + clamp01(xNorm) * 0.64;
    this._triggerVoice(
      {
        note: midi,
        s: 'sine',
        fm: 0.7,
        fmh: 4,
        peak: 5,
        peakfreq: 980,
        peakq: 2.2,
        lpf: 2400,
        attack: 0.002,
        decay: 0.09,
        sustain: 0.03,
        release: 0.09,
        pan,
        room: 0.18,
        gain: 0.24,
      },
      0.11
    );
  }

  /**
   * Crisp retro-arcade Pong paddle bounce.
   */
  playPaddleHit({ yNorm = 0.5, speedMul = 1, isPlayer = true } = {}) {
    if (!this._canPlayCategory('paddle')) return;
    const baseIdx = isPlayer ? 6 : 3;
    const pitchLift = Math.min(4, Math.floor((speedMul - 1) * 4));
    const midi = SCALE_NOTES[Math.min(SCALE_NOTES.length - 1, baseIdx + pitchLift)];
    const pan = isPlayer ? 0.78 : 0.22;
    this._triggerVoice(
      {
        note: midi,
        s: 'square',
        pw: isPlayer ? 0.24 : 0.38,
        peak: 4,
        peakfreq: 1200 + (1 - clamp01(yNorm)) * 500,
        peakq: 2.0,
        lpf: Math.min(4400, 1800 + speedMul * 750),
        attack: 0.002,
        decay: 0.08,
        sustain: 0.02,
        release: 0.08,
        pan,
        room: 0.16,
        gain: 0.24,
      },
      0.1
    );
  }

  /**
   * Soft percussive tick for Pong wall bounce or Maze wall bump.
   */
  playWallBounce({ xNorm = 0.5 } = {}) {
    if (!this._canPlayCategory('wall')) return;
    const pan = 0.2 + clamp01(xNorm) * 0.6;
    this._triggerVoice(
      {
        note: 50,
        s: 'triangle',
        penv: 12,
        pdecay: 0.04,
        lpf: 1200,
        attack: 0.002,
        decay: 0.06,
        sustain: 0,
        release: 0.05,
        pan,
        room: 0.12,
        gain: 0.2,
      },
      0.07
    );
  }

  /**
   * Ascending glass harmonic chime for correct answers, found words, or player points.
   */
  playCorrect({ streak = 1, xNorm = 0.5 } = {}) {
    if (!this._canPlayCategory('correct', true)) return;
    const idx = Math.min(SCALE_NOTES.length - 2, 4 + Math.max(0, (streak - 1) % 7));
    const pan = 0.2 + clamp01(xNorm) * 0.6;
    this._triggerVoice(
      {
        note: SCALE_NOTES[idx],
        s: 'triangle',
        timbre: 'glass',
        fm: 1.2,
        fmh: 3,
        lpf: 3600,
        attack: 0.003,
        decay: 0.14,
        sustain: 0.06,
        release: 0.18,
        pan,
        room: 0.28,
        gain: 0.26,
      },
      0.16,
      0,
      true
    );
    this._triggerVoice(
      {
        note: SCALE_NOTES[Math.min(SCALE_NOTES.length - 1, idx + 2)],
        s: 'triangle',
        timbre: 'glass',
        lpf: 4000,
        attack: 0.003,
        decay: 0.16,
        sustain: 0.05,
        release: 0.22,
        pan,
        room: 0.34,
        gain: 0.24,
      },
      0.2,
      0.065,
      true
    );
  }

  /**
   * Gentle low muted buzz for wrong picks, hazard hits, or AI scoring.
   */
  playWrong({ xNorm = 0.5 } = {}) {
    if (!this._canPlayCategory('wrong', true)) return;
    const pan = 0.2 + clamp01(xNorm) * 0.6;
    this._triggerVoice(
      {
        note: 45,
        s: 'sawtooth',
        penv: -6,
        pdecay: 0.12,
        lpf: 780,
        attack: 0.004,
        decay: 0.14,
        sustain: 0.04,
        release: 0.12,
        pan,
        room: 0.2,
        gain: 0.22,
      },
      0.16,
      0,
      true
    );
  }

  playUiClick() {
    if (!this._canPlayCategory('ui')) return;
    this._triggerVoice(
      {
        s: 'click',
        hpf: 2500,
        decay: 0.03,
        sustain: 0,
        gain: 0.26,
      },
      0.04
    );
  }

  playVictory() {
    this._playPattern(
      'setcpm(180/4); $: note("d4 f4 a4 d5 f5 a5").s("triangle").timbre("glass").lpf(3600).attack(0.006).release(0.32).room(0.45).gain(0.28);'
    );
  }

  playGameOver() {
    this._playPattern(
      'setcpm(118/4); $: note("a3 f3 d3 a2").s("sawtooth").lpf(920).release(0.34).room(0.46).gain(0.28);'
    );
  }

  playDraw() {
    this._playPattern(
      'setcpm(150/4); $: note("a4 f4 g4").s("triangle").timbre("soft").lpf(2200).release(0.26).room(0.36).gain(0.24);'
    );
  }

  // --- Sustained Continuous Voices ---

  updateSustainedVoice(id, controls, glideSec = 0.1) {
    if (this.muted || !this.player || this.volume <= 0.01) {
      this.stopSustainedVoice(id);
      return;
    }
    const scaled = {
      ...controls,
      gain: Math.min(0.4, (controls.gain ?? 0.2) * this.volume),
    };
    if (!this._sustainedVoices.has(id)) {
      if (typeof this.player.noteOn === 'function') {
        this._sustainedVoices.add(id);
        this.player.noteOn(id, scaled).catch(() => {
          this._sustainedVoices.delete(id);
        });
      }
    } else if (typeof this.player.updateVoice === 'function') {
      this.player.updateVoice(id, scaled, glideSec);
    }
  }

  stopSustainedVoice(id) {
    if (this._sustainedVoices.has(id) && this.player && typeof this.player.noteOff === 'function') {
      this.player.noteOff(id);
    }
    this._sustainedVoices.delete(id);
  }

  stopAllSustainedVoices() {
    for (const id of Array.from(this._sustainedVoices)) {
      this.stopSustainedVoice(id);
    }
  }
}
