// Bootstrap: wire modules together and own the render loop, overlays,
// Classic 2D mode, URL settings sync, touch controls, and accessibility.

import { CONFIG } from './config.js';
import { Input } from './input.js';
import { createDepthMap } from './depthMap.js';
import { Stereogram } from './stereogram.js';
import { Diagnostics } from './diagnostics.js';
import { ClassicRenderer } from './classicRenderer.js';
import { Controls } from './controls.js';
import { MODES, createMode } from './modes/index.js';
import { themes, applyTheme, getTheme } from '../themes.js';
import { createThemeSync } from './color/themeSync.js';
import { createDifficultySync, DEFAULT_DIFFICULTY } from './difficultySync.js';
import { applyDifficultyToConfig } from './difficultyConfig.js';
import { recordResult, formatBest } from './scores.js';
import { AudioManager } from './audio/audioManager.js';
import { createAudioSync } from './audio/audioSync.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const statusEl = document.getElementById('status');
const diagnosticsToggle = document.getElementById('diagnostics');
const diagnosticsWrap = document.getElementById('diagnostics-wrap');
const resetBtn = document.getElementById('reset');
const pauseBtn = document.getElementById('pause-btn');
const helpBtn = document.getElementById('help-btn');
const muteBtn = document.getElementById('btn-mute');
const audioDrawerBtn = document.getElementById('btn-audio-drawer');
const audioDrawer = document.getElementById('audio-drawer');
const tartletPlayer = document.getElementById('soundtrack-player');
const modeSelect = document.getElementById('mode');
const difficultySelect = document.getElementById('difficulty');
const blurbEl = document.getElementById('blurb');
const appearanceEl = document.getElementById('appearance-panel');
const gameSettingsEl = document.getElementById('game-settings');

const classicBadge = document.getElementById('classic-badge');
const classicModeToggle = document.getElementById('classic-mode-toggle');
const touchPadToggle = document.getElementById('touch-pad-toggle');
const touchControlsEl = document.getElementById('touch-controls');

// Overlays
const welcomeOverlay = document.getElementById('welcome-overlay');
const welcomeSigBtn = document.getElementById('welcome-sig-btn');
const welcomeClassicBtn = document.getElementById('welcome-classic-btn');
const welcomeModeNote = document.getElementById('welcome-mode-note');
const welcomeModeSelect = document.getElementById('welcome-mode');
const welcomeDifficultySelect = document.getElementById('welcome-difficulty');
const welcomeGameDesc = document.getElementById('welcome-game-desc');
const welcomeBest = document.getElementById('welcome-best');
const welcomePlayBtn = document.getElementById('welcome-play');
const welcomeHelpBtn = document.getElementById('welcome-help');
const welcomeAppearanceBtn = document.getElementById('welcome-appearance');

const pauseOverlay = document.getElementById('pause-overlay');
const pauseSummary = document.getElementById('pause-summary');
const pauseResumeBtn = document.getElementById('pause-resume');
const pauseRestartBtn = document.getElementById('pause-restart');
const pauseToggleClassicBtn = document.getElementById('pause-toggle-classic');
const pauseHelpBtn = document.getElementById('pause-help');
const pauseMenuBtn = document.getElementById('pause-menu');

const helpOverlay = document.getElementById('help-overlay');
const helpModeDesc = document.getElementById('help-mode-desc');
const helpCloseBtn = document.getElementById('help-close');

// --- Reduced Motion Preference ---

const reducedMotionQuery = window.matchMedia
  ? window.matchMedia('(prefers-reduced-motion: reduce)')
  : null;

if (reducedMotionQuery && reducedMotionQuery.matches) {
  CONFIG.ANIMATE = false;
}

// --- Initial URL Parameters ---

const initialParams = new URLSearchParams(window.location.search);
const stereoParam = initialParams.get('stereo');
if (stereoParam === 'sirds' || stereoParam === 'ribbon') {
  CONFIG.STEREO_MODE = stereoParam;
}
let isClassic =
  initialParams.get('classic') === '1' ||
  initialParams.get('classic') === 'true' ||
  initialParams.get('mode') === 'classic';
const shouldAutostart =
  initialParams.get('autostart') === '1' ||
  initialParams.get('autostart') === 'true' ||
  initialParams.has('room');

// --- Touch Pad Visibility ---

const coarsePointerQuery = window.matchMedia ? window.matchMedia('(pointer: coarse)') : null;
let showTouchPad = coarsePointerQuery ? coarsePointerQuery.matches : false;
if (touchPadToggle) touchPadToggle.checked = showTouchPad;

// --- Auto resolution: fits viewport comfortably unless user overrides ---

function viewportSize() {
  const padReserve = showTouchPad ? 130 : 82;
  const availW = Math.max(160, window.innerWidth - 24);
  const availH = Math.max(160, window.innerHeight - padReserve);
  return {
    w: Math.max(160, Math.round(availW * 0.96)),
    h: Math.max(140, Math.round(availH * 0.94)),
  };
}

let autoResolution = true;

{
  const { w, h } = viewportSize();
  CONFIG.WIDTH = w;
  CONFIG.HEIGHT = h;
  canvas.width = w;
  canvas.height = h;
}

let depthBuffer = createDepthMap(CONFIG.WIDTH, CONFIG.HEIGHT);
const stereogram = new Stereogram(CONFIG.WIDTH, CONFIG.HEIGHT);
const diagnostics = new Diagnostics(CONFIG.WIDTH, CONFIG.HEIGHT);
const classicRenderer = new ClassicRenderer(CONFIG.WIDTH, CONFIG.HEIGHT);

let dirty = true;
let paused = false;
let roundRecorded = false;
let lastOutlierScore = 0;
let lastFocusedEl = null;

function markDirty() {
  dirty = true;
}

function isBlockingOverlayOpen() {
  return !welcomeOverlay.hidden || !pauseOverlay.hidden || !helpOverlay.hidden;
}

// Reallocate everything that depends on canvas resolution.
function applyResolution(w, h) {
  w = Math.max(160, Math.round(w));
  h = Math.max(120, Math.round(h));
  if (w === CONFIG.WIDTH && h === CONFIG.HEIGHT) return;
  CONFIG.WIDTH = w;
  CONFIG.HEIGHT = h;
  canvas.width = w;
  canvas.height = h;
  depthBuffer = createDepthMap(w, h);
  stereogram.resize(w, h);
  diagnostics.resize(w, h);
  classicRenderer.resize(w, h);
  markDirty();
}

window.addEventListener('resize', () => {
  if (!autoResolution) return;
  const { w, h } = viewportSize();
  applyResolution(w, h);
});

// --- Tartlet Adaptive Audio & Site-Wide Audio Sync ---

const audio = new AudioManager(tartletPlayer);
audio.loadSoundtrack('./audio/soundtrack.tartlet');

function syncMuteUi() {
  if (!muteBtn) return;
  const muted = audio.muted;
  muteBtn.textContent = muted ? 'Sound: Off' : 'Sound: On';
  muteBtn.setAttribute('aria-pressed', String(muted));
}

const audioSync = createAudioSync({
  onApply(prefs) {
    audio.applyPrefs(prefs);
    syncMuteUi();
  },
});

const playtestStartAt = performance.now();
let playtestPaddleHits = 0;

function handleModeAudio(type, data) {
  if (type === 'paddle' && data?.isPlayer) {
    playtestPaddleHits += 1;
  }
  if (!audio.unlocked) return;
  switch (type) {
    case 'move':
      audio.sfx.playMove(data);
      break;
    case 'paddle':
      audio.sfx.playPaddleHit(data);
      break;
    case 'wall':
      audio.sfx.playWallBounce(data);
      break;
    case 'correct':
      audio.sfx.playCorrect(data);
      break;
    case 'wrong':
      audio.sfx.playWrong(data);
      break;
    case 'victory':
      audio.sfx.playVictory();
      break;
    case 'gameover':
      audio.sfx.playGameOver();
      break;
    case 'draw':
      audio.sfx.playDraw();
      break;
    default:
      break;
  }
}

function computeAudioTelemetry() {
  const slowMo =
    paused ||
    !welcomeOverlay.hidden ||
    !helpOverlay.hidden ||
    (!isClassic && diagnosticsToggle.checked);
  let combo = 0;
  let danger = 0.1;
  let ambientBoost = 0;

  if (mode) {
    if (currentModeId === 'pong') {
      combo = Math.max(0, (mode.speedMul - 1) * 5 + mode.scoreR * 0.8);
      danger = Math.min(0.95, Math.max(mode.scoreL / 5, (mode.speedMul - 1) * 0.7));
    } else if (currentModeId === 'memory') {
      combo = mode.correct || 0;
      const revealDur = Math.max(1, CONFIG.MEMORY_REVEAL_SEC || 5);
      danger =
        mode.phase === 'reveal'
          ? Math.min(0.75, Math.max(0, 1 - mode.timer / revealDur) * 0.7)
          : 0.15;
      ambientBoost = mode.phase === 'reveal' ? 0.45 : 0;
    } else if (currentModeId === 'outlier') {
      combo = Math.min(10, mode.score || 0);
      danger = Math.min(0.7, ((CONFIG.OUTLIER_DIFFICULTY || 1) - 1) * 0.15 + 0.1);
    } else if (currentModeId === 'maze') {
      combo = Math.min(8, (mode.moves || 0) * 0.25);
      danger = Math.min(0.85, (mode.hits || 0) * 0.28 + 0.12);
    } else if (currentModeId === 'wordsearch') {
      const foundCount = mode.found ? mode.found.size : 0;
      const totalWords = mode.words ? mode.words.length : 1;
      combo = foundCount * 1.8;
      danger = Math.min(0.6, (foundCount / Math.max(1, totalWords)) * 0.45 + 0.1);
    } else if (mode.game && Array.isArray(mode.game.board)) {
      const filled = mode.game.board.filter(Boolean).length;
      combo = filled * 0.6;
      danger = filled >= 5 ? Math.min(0.75, (filled - 4) * 0.16) : 0.08;
    }
  }

  return {
    combo,
    danger,
    slowMo,
    stereo3D: !isClassic,
    ambientBoost,
    discreteStateKey: `${currentModeId}|${isClassic ? 1 : 0}|${paused ? 1 : 0}`,
  };
}

if (muteBtn) {
  muteBtn.addEventListener('click', async () => {
    if (!audio.unlocked) {
      await audio.unlockAndStartMusic();
    }
    audioSync.toggleMute();
    if (!audio.muted) audio.sfx.playUiClick();
    muteBtn.blur();
  });
}

if (audioDrawerBtn && audioDrawer) {
  audioDrawerBtn.addEventListener('click', () => {
    const isOpen = !audioDrawer.hidden;
    audioDrawer.hidden = isOpen;
    audioDrawerBtn.setAttribute('aria-expanded', String(!isOpen));
    if (audio.unlocked && !audio.muted) audio.sfx.playUiClick();
    if (isOpen) audioDrawerBtn.blur();
  });
}

canvas.addEventListener('pointerdown', () => {
  if (!audio.unlocked) {
    audio.unlockAndStartMusic();
  }
});

// --- Mode list ---

let mode = null;
let currentModeId = MODES[0].id;

for (const M of MODES) {
  const opt = document.createElement('option');
  opt.value = M.id;
  opt.textContent = M.label;
  modeSelect.appendChild(opt);

  const wOpt = document.createElement('option');
  wOpt.value = M.id;
  wOpt.textContent = M.label;
  welcomeModeSelect.appendChild(wOpt);
}

// Pointer + keyboard routing to whichever mode is active.
const input = new Input(
  canvas,
  () => mode,
  markDirty,
  () => paused || isBlockingOverlayOpen()
);

// Appearance menu: stereogram / noise / depth / drawing / animation knobs.
// Game menu: mode picker plus only the active mode's settings.
let themeSync = null;
let difficultySync = null;
let currentDifficultyId = DEFAULT_DIFFICULTY;

const controls = new Controls({
  appearanceEl,
  gameEl: gameSettingsEl,
  onRedraw: markDirty,
  onPatternChange: () => {
    stereogram.rebuildPattern();
    syncUrl();
    markDirty();
  },
  onResize: (w, h) => {
    // Any explicit resize takes the canvas off auto-sizing.
    autoResolution = false;
    applyResolution(w, h);
  },
  getSize: () => ({ w: CONFIG.WIDTH, h: CONFIG.HEIGHT }),
  canvas,
  themes,
  onThemeSelect: (id) => {
    if (themeSync) themeSync.select(id);
  },
  onResetKnobs: () => {
    applyDifficultyToConfig(CONFIG, currentDifficultyId);
  },
});

if (reducedMotionQuery) {
  const onMotionChange = (ev) => {
    if (ev.matches) {
      CONFIG.ANIMATE = false;
      controls.syncFromConfig();
      markDirty();
    }
  };
  if (reducedMotionQuery.addEventListener) {
    reducedMotionQuery.addEventListener('change', onMotionChange);
  } else if (reducedMotionQuery.addListener) {
    reducedMotionQuery.addListener(onMotionChange);
  }
}

themeSync = createThemeSync({
  gameId: 'stereo-arcade',
  themes,
  onApply: (themeId, info) => {
    const theme = applyTheme(themeId) || getTheme(themeId);
    controls.setActiveTheme(info.choice, themeId);
    if (theme && theme.swatches) {
      diagnostics.setPalette(theme.swatches);
      stereogram.setPalette(theme.swatches);
      classicRenderer.setPalette(theme.swatches);
    }
    markDirty();
  },
});

// --- Bidirectional URL Settings Sync ---

function syncUrl() {
  const url = new URL(window.location.href);
  if (isClassic) {
    url.searchParams.set('classic', '1');
  } else {
    url.searchParams.delete('classic');
    if (url.searchParams.get('mode') === 'classic') {
      url.searchParams.delete('mode');
    }
  }
  if (CONFIG.STEREO_MODE && CONFIG.STEREO_MODE !== 'sirds') {
    url.searchParams.set('stereo', CONFIG.STEREO_MODE);
  } else {
    url.searchParams.delete('stereo');
  }
  if (currentDifficultyId && currentDifficultyId !== DEFAULT_DIFFICULTY) {
    url.searchParams.set('difficulty', currentDifficultyId);
  } else {
    url.searchParams.delete('difficulty');
    url.searchParams.delete('diff');
  }
  url.hash = `#${currentModeId}`;
  const next = `${url.pathname}${url.search}${url.hash}`;
  const cur = `${window.location.pathname}${window.location.search}${window.location.hash}`;
  if (next !== cur) {
    history.replaceState(null, '', next);
  }
}

function updateWelcomeMeta() {
  const M = MODES.find((m) => m.id === currentModeId) || MODES[0];
  welcomeModeSelect.value = M.id;
  welcomeGameDesc.textContent = M.help;
  welcomeBest.textContent = formatBest(M.id, isClassic);
  if (helpModeDesc) {
    helpModeDesc.textContent = `${M.label}: ${M.help}`;
  }
}

function setClassicMode(next, { sync = true } = {}) {
  isClassic = !!next;
  document.documentElement.dataset.classicMode = isClassic ? '1' : '0';
  if (classicBadge) classicBadge.hidden = !isClassic;
  if (classicModeToggle) classicModeToggle.checked = isClassic;
  if (diagnosticsToggle) diagnosticsToggle.disabled = isClassic;
  if (diagnosticsWrap) diagnosticsWrap.classList.toggle('is-disabled', isClassic);

  if (welcomeSigBtn) welcomeSigBtn.setAttribute('aria-pressed', String(!isClassic));
  if (welcomeClassicBtn) welcomeClassicBtn.setAttribute('aria-pressed', String(isClassic));
  if (welcomeModeNote) {
    welcomeModeNote.textContent = isClassic
      ? 'High-contrast 2D arcade rendering with stereogram static turned off.'
      : 'Classic SIRDS random-dot stereogram — relax your eyes until the two top guide dots fuse into three.';
  }
  if (pauseToggleClassicBtn) {
    pauseToggleClassicBtn.textContent = isClassic
      ? 'Switch to Signature 3D'
      : 'Switch to Classic 2D';
  }
  updateWelcomeMeta();
  if (sync) syncUrl();
  markDirty();
}

// --- On-Screen Touch Control Bar ---

let repeatTimer = null;
let repeatInterval = null;

function stopRepeat() {
  if (repeatTimer) {
    clearTimeout(repeatTimer);
    repeatTimer = null;
  }
  if (repeatInterval) {
    clearInterval(repeatInterval);
    repeatInterval = null;
  }
}

function makeHoldButton(label, ariaLabel, onDown, onUp, extraClass = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `touch-btn ${extraClass}`.trim();
  btn.textContent = label;
  btn.setAttribute('aria-label', ariaLabel);

  const release = () => {
    btn.classList.remove('is-pressed');
    if (onUp) onUp();
  };

  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try {
      btn.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    btn.classList.add('is-pressed');
    onDown();
  });
  btn.addEventListener('pointerup', release);
  btn.addEventListener('pointercancel', release);
  return btn;
}

function rebuildTouchControls() {
  stopRepeat();
  if (!touchControlsEl) return;
  touchControlsEl.textContent = '';

  if (!showTouchPad) {
    touchControlsEl.hidden = true;
    return;
  }

  touchControlsEl.hidden = false;

  if (currentModeId === 'pong') {
    const upBtn = makeHoldButton(
      '▲ Up',
      'Move paddle up',
      () => {
        if (mode && mode.setTouchDir) mode.setTouchDir('up', true);
      },
      () => {
        if (mode && mode.setTouchDir) mode.setTouchDir('up', false);
      }
    );
    const downBtn = makeHoldButton(
      '▼ Down',
      'Move paddle down',
      () => {
        if (mode && mode.setTouchDir) mode.setTouchDir('down', true);
      },
      () => {
        if (mode && mode.setTouchDir) mode.setTouchDir('down', false);
      }
    );
    touchControlsEl.appendChild(upBtn);
    touchControlsEl.appendChild(downBtn);
  } else if (currentModeId === 'maze') {
    const dpad = document.createElement('div');
    dpad.className = 'touch-dpad';
    const dirs = [
      ['▲', 'Move up', 'up', 'touch-up'],
      ['◀', 'Move left', 'left', 'touch-left'],
      ['▼', 'Move down', 'down', 'touch-down'],
      ['▶', 'Move right', 'right', 'touch-right'],
    ];
    for (const [glyph, aria, dir, cls] of dirs) {
      const step = () => {
        if (paused || isBlockingOverlayOpen()) return;
        if (mode && mode.onSwipe && mode.onSwipe(dir)) markDirty();
      };
      const btn = makeHoldButton(
        glyph,
        aria,
        () => {
          stopRepeat();
          step();
          repeatTimer = setTimeout(() => {
            repeatInterval = setInterval(step, 110);
          }, 220);
        },
        stopRepeat,
        cls
      );
      dpad.appendChild(btn);
    }
    touchControlsEl.appendChild(dpad);
  } else if (currentModeId === 'tictactoe0') {
    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'touch-btn';
    toggleBtn.textContent = '❚❚ Pause / Resume';
    toggleBtn.addEventListener('click', () => {
      if (mode && mode.onClick()) markDirty();
    });
    touchControlsEl.appendChild(toggleBtn);
  } else if (currentModeId === 'wordsearch') {
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'touch-btn';
    cancelBtn.textContent = '✕ Cancel Selection';
    cancelBtn.addEventListener('click', () => {
      if (mode && mode.sel !== null) {
        mode.sel = null;
        markDirty();
      }
    });
    const hint = document.createElement('span');
    hint.className = 'touch-hint';
    hint.textContent = 'Tap first & last letter of each word';
    touchControlsEl.appendChild(cancelBtn);
    touchControlsEl.appendChild(hint);
  } else {
    const hint = document.createElement('span');
    hint.className = 'touch-hint';
    hint.textContent = 'Tap directly on the board to play';
    touchControlsEl.appendChild(hint);
  }
}

if (touchPadToggle) {
  touchPadToggle.addEventListener('change', () => {
    showTouchPad = touchPadToggle.checked;
    rebuildTouchControls();
    if (autoResolution) {
      const { w, h } = viewportSize();
      applyResolution(w, h);
    }
  });
}

// --- Mode Switching & Reset ---

function resetMode() {
  if (!mode) return;
  mode.reset();
  roundRecorded = false;
  lastOutlierScore = 0;
  markDirty();
}

function setMode(id, { sync = true } = {}) {
  const M = MODES.find((m) => m.id === id) || MODES[0];
  currentModeId = M.id;
  mode = createMode(M.id);
  mode.onAudio = handleModeAudio;
  roundRecorded = false;
  lastOutlierScore = 0;
  modeSelect.value = M.id;
  if (blurbEl) blurbEl.textContent = M.help;
  controls.setMode(M.id);
  updateWelcomeMeta();
  rebuildTouchControls();
  if (sync) syncUrl();
  markDirty();
}

modeSelect.addEventListener('change', () => {
  setMode(modeSelect.value);
  // Drop focus so arrow keys drive the game, not the select.
  modeSelect.blur();
});

welcomeModeSelect.addEventListener('change', () => {
  setMode(welcomeModeSelect.value);
});

if (difficultySelect) {
  difficultySelect.addEventListener('change', () => {
    if (difficultySync) difficultySync.set(difficultySelect.value);
    // Drop focus so arrow keys drive the game, not the select.
    difficultySelect.blur();
  });
}

if (welcomeDifficultySelect) {
  welcomeDifficultySelect.addEventListener('change', () => {
    if (difficultySync) difficultySync.set(welcomeDifficultySelect.value);
  });
}

window.addEventListener('hashchange', () => {
  const id = location.hash.slice(1);
  if (id && id !== currentModeId) setMode(id, { sync: false });
});

// --- Dropdown menus ---

const menus = [
  {
    btn: document.getElementById('appearance-btn'),
    panel: document.getElementById('appearance-panel'),
  },
  { btn: document.getElementById('game-btn'), panel: document.getElementById('game-panel') },
];

function closeMenus(except) {
  for (const m of menus) {
    if (m === except) continue;
    m.panel.hidden = true;
    m.btn.setAttribute('aria-expanded', 'false');
  }
}

function anyMenuOpen() {
  return menus.some((m) => !m.panel.hidden);
}

for (const m of menus) {
  m.btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const willOpen = m.panel.hidden;
    closeMenus(m);
    m.panel.hidden = !willOpen;
    m.btn.setAttribute('aria-expanded', String(willOpen));
    if (!willOpen) m.btn.blur();
  });
  m.panel.addEventListener('click', (e) => e.stopPropagation());
}

document.addEventListener('click', () => closeMenus(null));

// --- Overlays: Welcome, Pause, Help ---

function openWelcome() {
  closeMenus(null);
  pauseOverlay.hidden = true;
  helpOverlay.hidden = true;
  paused = false;
  updateWelcomeMeta();
  welcomeOverlay.hidden = false;
  welcomePlayBtn.focus();
}

function startPlay() {
  welcomeOverlay.hidden = true;
  paused = false;
  audio.unlockAndStartMusic();
  markDirty();
}

function formatPauseSummary() {
  const M = MODES.find((m) => m.id === currentModeId) || MODES[0];
  const diffLabel = difficultySync ? difficultySync.getInfo().shortLabel : 'Normal';
  return `${M.label} · ${isClassic ? 'Classic 2D' : 'Signature 3D'} · ${diffLabel}`;
}

function setPaused(next) {
  if (!welcomeOverlay.hidden) return;
  paused = !!next;
  if (paused) {
    lastFocusedEl = document.activeElement;
    closeMenus(null);
    helpOverlay.hidden = true;
    pauseSummary.textContent = formatPauseSummary();
    pauseOverlay.hidden = false;
    pauseResumeBtn.focus();
  } else {
    pauseOverlay.hidden = true;
    if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
      lastFocusedEl.focus();
      lastFocusedEl = null;
    }
    markDirty();
  }
}

function openHelp() {
  lastFocusedEl = document.activeElement;
  closeMenus(null);
  updateWelcomeMeta();
  helpOverlay.hidden = false;
  helpCloseBtn.focus();
}

function closeHelp() {
  helpOverlay.hidden = true;
  if (lastFocusedEl && typeof lastFocusedEl.focus === 'function') {
    lastFocusedEl.focus();
    lastFocusedEl = null;
  }
}

welcomeSigBtn.addEventListener('click', () => setClassicMode(false));
welcomeClassicBtn.addEventListener('click', () => setClassicMode(true));
welcomePlayBtn.addEventListener('click', startPlay);
welcomeHelpBtn.addEventListener('click', openHelp);
welcomeAppearanceBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  startPlay();
  menus[0].panel.hidden = false;
  menus[0].btn.setAttribute('aria-expanded', 'true');
});

pauseBtn.addEventListener('click', () => setPaused(!paused));
pauseResumeBtn.addEventListener('click', () => setPaused(false));
pauseRestartBtn.addEventListener('click', () => {
  resetMode();
  setPaused(false);
});
pauseToggleClassicBtn.addEventListener('click', () => {
  setClassicMode(!isClassic);
  pauseSummary.textContent = formatPauseSummary();
});
pauseHelpBtn.addEventListener('click', openHelp);
pauseMenuBtn.addEventListener('click', openWelcome);

helpBtn.addEventListener('click', () => {
  if (helpOverlay.hidden) openHelp();
  else closeHelp();
});
helpCloseBtn.addEventListener('click', closeHelp);

pauseOverlay.addEventListener('click', (e) => {
  if (e.target === pauseOverlay) setPaused(false);
});
helpOverlay.addEventListener('click', (e) => {
  if (e.target === helpOverlay) closeHelp();
});

if (classicModeToggle) {
  classicModeToggle.addEventListener('change', () => {
    setClassicMode(classicModeToggle.checked);
  });
}

// Auto-pause when tab is hidden so real-time games (Pong, Memory) don't run unattended.
document.addEventListener('visibilitychange', () => {
  if (document.hidden && !paused && !isBlockingOverlayOpen()) {
    setPaused(true);
  }
});

// --- Score Tracking Hook ---

function checkRoundRecording() {
  if (!mode) return;
  if (currentModeId === 'outlier') {
    if (mode.score > lastOutlierScore) {
      lastOutlierScore = mode.score;
      recordResult(currentModeId, isClassic, mode);
    }
    return;
  }
  if (roundRecorded) return;
  const finished =
    (currentModeId === 'pong' && mode.over) ||
    (currentModeId === 'maze' && mode.solved) ||
    (currentModeId === 'memory' && mode.phase === 'done') ||
    (currentModeId === 'wordsearch' && mode._done && mode._done()) ||
    (currentModeId === 'tictactoe1' && !!mode.game?.winner);
  if (finished) {
    roundRecorded = true;
    recordResult(currentModeId, isClassic, mode);
  }
}

// --- Boot Initial State ---

difficultySync = createDifficultySync({
  onApply(info, { source }) {
    currentDifficultyId = info.id;
    applyDifficultyToConfig(CONFIG, info.id);
    if (difficultySelect) difficultySelect.value = info.id;
    if (welcomeDifficultySelect) welcomeDifficultySelect.value = info.id;
    controls.syncFromConfig();
    if (mode && source !== 'boot' && source !== 'url') {
      resetMode();
      syncUrl();
      if (paused && pauseSummary) {
        pauseSummary.textContent = formatPauseSummary();
      }
    }
  },
});

difficultySync.populateSelect(difficultySelect);
difficultySync.populateSelect(welcomeDifficultySelect);

const initialModeId = initialParams.get('game') || location.hash.slice(1) || MODES[0].id;
setMode(initialModeId, { sync: false });
setClassicMode(isClassic, { sync: true });

if (!shouldAutostart) {
  openWelcome();
} else {
  welcomeOverlay.hidden = true;
}

// --- Render loop ---
// Modes and the ribbon animator report whether anything changed;
// we only redraw when needed so a fused image stays steady.

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;

  if (!paused && !isBlockingOverlayOpen()) {
    if (mode.update(dt, now / 1000)) dirty = true;
    if (!isClassic && !diagnosticsToggle.checked && stereogram.update(now)) dirty = true;
  }

  audio.update(dt, computeAudioTelemetry());

  if (dirty) {
    mode.render(depthBuffer, CONFIG.WIDTH, CONFIG.HEIGHT);

    if (isClassic) {
      classicRenderer.renderClassic(ctx, depthBuffer);
    } else if (diagnosticsToggle.checked) {
      diagnostics.drawDepth(ctx, depthBuffer);
    } else {
      stereogram.renderStereogram(ctx, depthBuffer);
    }

    checkRoundRecording();
    statusEl.textContent = mode.statusText();
    dirty = false;
  }
  requestAnimationFrame(frame);
}

// --- Global controls & Keyboard Hygiene ---

resetBtn.addEventListener('click', () => {
  resetMode();
  resetBtn.blur();
});

diagnosticsToggle.addEventListener('change', markDirty);

function inFormField(e) {
  const t = e.target;
  if (!t) return false;
  if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return true;
  if (t.isContentEditable) return true;
  return false;
}

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!helpOverlay.hidden) {
      e.preventDefault();
      closeHelp();
      return;
    }
    if (!pauseOverlay.hidden) {
      e.preventDefault();
      setPaused(false);
      return;
    }
    if (!welcomeOverlay.hidden) {
      e.preventDefault();
      startPlay();
      return;
    }
    if (anyMenuOpen()) {
      e.preventDefault();
      closeMenus(null);
      return;
    }
    if (currentModeId === 'wordsearch' && mode && mode.sel !== null) {
      e.preventDefault();
      mode.sel = null;
      markDirty();
      return;
    }
    e.preventDefault();
    setPaused(true);
    return;
  }

  if (inFormField(e)) return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;

  if (e.key === '?' || e.key === 'F1') {
    e.preventDefault();
    if (helpOverlay.hidden) openHelp();
    else closeHelp();
    return;
  }

  if (!welcomeOverlay.hidden) {
    if (
      (e.key === 'Enter' || e.key === ' ') &&
      document.activeElement &&
      document.activeElement.tagName !== 'BUTTON'
    ) {
      e.preventDefault();
      startPlay();
    }
    return;
  }

  if (!helpOverlay.hidden) return;
  if (e.defaultPrevented) return;

  if (e.key === 'p' || e.key === 'P') {
    e.preventDefault();
    setPaused(!paused);
  } else if (e.key === 'm' || e.key === 'M') {
    e.preventDefault();
    if (!audio.unlocked) audio.unlockAndStartMusic();
    audioSync.toggleMute();
  } else if (!paused && (e.key === 'c' || e.key === 'C')) {
    e.preventDefault();
    setClassicMode(!isClassic);
    if (audio.unlocked && !audio.muted) audio.sfx.playUiClick();
  } else if (!paused && !isClassic && (e.key === 'd' || e.key === 'D')) {
    diagnosticsToggle.checked = !diagnosticsToggle.checked;
    if (audio.unlocked && !audio.muted) audio.sfx.playUiClick();
    markDirty();
  } else if (!paused && (e.key === 'r' || e.key === 'R')) {
    resetMode();
    if (audio.unlocked && !audio.muted) audio.sfx.playUiClick();
  }
});

window.__game = { audio, getMode: () => mode };

// Standardized read-only playtest observation adapter (visible state only; no cheating)
window.__cognotikPlaytest = Object.freeze({
  version: 1,
  gameId: 'stereo-arcade',
  getConfig() {
    const diffId = currentDifficultyId || DEFAULT_DIFFICULTY;
    const params = new URLSearchParams();
    if (currentModeId) params.set('game', currentModeId);
    if (diffId && diffId !== DEFAULT_DIFFICULTY) params.set('difficulty', diffId);
    if (isClassic) params.set('classic', '1');
    const seed = new URLSearchParams(window.location.search).get('seed');
    if (seed) params.set('seed', seed);
    const qs = params.toString();
    return {
      difficultyId: diffId,
      levelOrMode: isClassic ? `${currentModeId}-classic` : currentModeId,
      seed: seed || undefined,
      params: {
        pongSpeed: CONFIG.PONG_SPEED,
        pongAiSpeedFactor: CONFIG.PONG_AI_SPEED_FACTOR,
        pongPaddleScale: CONFIG.PONG_PADDLE_SCALE,
        pongSpeedRamp: CONFIG.PONG_SPEED_RAMP,
      },
      shareUrl: qs ? `../../index.html?${qs}` : '../../index.html',
    };
  },
  getPhase() {
    if (!welcomeOverlay.hidden) return 'title';
    if (paused) return 'paused';
    if (currentModeId === 'pong' && mode?.over) {
      return mode.winner === 'You' ? 'won' : 'lost';
    }
    if (currentModeId === 'maze' && mode?.solved) return 'won';
    if (currentModeId === 'memory' && mode?.phase === 'done') return 'won';
    if (currentModeId === 'tictactoe1' && mode?.game?.winner) {
      return mode.game.winner === 'X' ? 'won' : 'lost';
    }
    return 'playing';
  },
  getMetrics() {
    const elapsedMs = Math.max(0, Math.round(performance.now() - playtestStartAt));
    if (currentModeId === 'pong' && mode) {
      const scoreR = mode.scoreR ?? 0;
      const scoreL = mode.scoreL ?? 0;
      const speedMul = mode.speedMul ?? 1;
      return {
        score: scoreR * 100 + playtestPaddleHits * 15 + Math.round(Math.max(0, speedMul - 1) * 80),
        elapsedMs,
        lives: Math.max(0, 5 - scoreL),
        moves: playtestPaddleHits + scoreR + scoreL,
        progress: Math.max(0, Math.min(1, (scoreR + Math.min(2, playtestPaddleHits * 0.25)) / 5)),
        mistakes: scoreL,
        custom: {
          mode: 'pong',
          scoreR,
          scoreL,
          paddleHits: playtestPaddleHits,
          speedMul: Number(speedMul.toFixed(2)),
        },
      };
    }
    return {
      score: mode?.score ?? 0,
      elapsedMs,
      lives: 1,
      moves: mode?.moves ?? 0,
      progress: 0,
      mistakes: mode?.hits ?? 0,
      custom: { mode: currentModeId },
    };
  },
  getVisibleState() {
    const rect = canvas.getBoundingClientRect();
    const canvasRect = { x: rect.left, y: rect.top, width: rect.width, height: rect.height };
    if (currentModeId === 'pong' && mode) {
      const dims = typeof mode._dims === 'function' ? mode._dims() : { ph: 120, aiPh: 120 };
      return {
        mode: 'pong',
        width: CONFIG.WIDTH,
        height: CONFIG.HEIGHT,
        canvasRect,
        paddleY: mode.py,
        aiPaddleY: mode.ay,
        paddleH: dims.ph,
        ball: {
          x: mode.bx,
          y: mode.by,
          vx: mode.vx,
          vy: mode.vy,
          serveDelay: mode.serveDelay ?? 0,
        },
      };
    }
    return {
      mode: currentModeId,
      width: CONFIG.WIDTH,
      height: CONFIG.HEIGHT,
      canvasRect,
    };
  },
});

requestAnimationFrame(frame);
