// Builds the two settings menus and wires them to live CONFIG:
//   * Appearance — stereogram, noise, depth, drawing, animation, resolution
//   * Game       — only the knobs that belong to the active mode
// Also handles the fullscreen button and drag-to-resize handle.

import { CONFIG, resetConfig, effectivePatternWidth } from './config.js';
import { TEXTURES } from './textures.js';

// Declarative spec for appearance controls. `pattern: true` controls
// trigger a stereogram noise-ribbon rebuild; all controls trigger a redraw.
const APPEARANCE = [
  {
    group: 'Stereogram',
    items: [
      {
        key: 'STEREO_MODE',
        label: 'Stereogram mode',
        type: 'select',
        pattern: true,
        options: [
          ['sirds', 'Classic SIRDS'],
          ['ribbon', 'Textured Ribbon'],
        ],
      },
      { key: 'GUIDE_DOTS', label: 'Fusion guide dots', type: 'checkbox' },
      {
        key: 'EYE_SEPARATION_PX',
        label: 'Eye separation',
        min: 120,
        max: 500,
        step: 1,
        pattern: true,
      },
      { key: 'AUTO_PATTERN_WIDTH', label: 'Auto ribbon width', type: 'checkbox', pattern: true },
      { key: 'PATTERN_WIDTH', label: 'Pattern width', min: 24, max: 240, step: 1, pattern: true },
      { key: 'MU', label: 'Depth factor (µ)', min: 0.05, max: 0.9, step: 0.01 },
    ],
  },
  {
    group: 'Noise',
    items: [
      {
        key: 'NOISE_MODE',
        label: 'Noise mode',
        type: 'select',
        pattern: true,
        options: [
          ['bw', 'Black & White'],
          ['grayscale', 'Grayscale'],
          ['rgb', 'RGB'],
          ['theme', 'Theme'],
        ],
      },
      {
        key: 'NOISE_DENSITY',
        label: 'B/W density',
        min: 0.05,
        max: 0.95,
        step: 0.01,
        pattern: true,
      },
      {
        key: 'NOISE_CONTRAST',
        label: 'Noise contrast',
        min: 0.1,
        max: 1,
        step: 0.01,
        pattern: true,
      },
      { key: 'NOISE_SEED', label: 'Noise seed', min: 1, max: 9999, step: 1, pattern: true },
    ],
  },
  {
    group: 'Texture',
    items: [
      {
        key: 'NOISE_TEXTURE',
        label: 'Generator',
        type: 'select',
        pattern: true,
        options: TEXTURES.map((t) => [t.id, t.label]),
      },
      {
        key: 'NOISE_TEXTURE_SCALE',
        label: 'Texture scale',
        min: 4,
        max: 96,
        step: 1,
        pattern: true,
      },
      {
        key: 'NOISE_TEXTURE_STRENGTH',
        label: 'Texture strength',
        min: 0,
        max: 1,
        step: 0.05,
        pattern: true,
      },
    ],
  },
  {
    group: 'Depth',
    items: [
      { key: 'DEPTH_CONTRAST', label: 'Depth contrast', min: 0.2, max: 1, step: 0.01 },
      { key: 'DEPTH_GRID', label: 'Grid depth', min: 0, max: 1, step: 0.01 },
      { key: 'DEPTH_MARK', label: 'Mark depth', min: 0, max: 1, step: 0.01 },
      { key: 'DEPTH_CURSOR', label: 'Cursor depth', min: 0, max: 1, step: 0.01 },
    ],
  },
  {
    group: 'Drawing',
    items: [
      { key: 'GRID_MARGIN', label: 'Board margin', min: 0, max: 160, step: 1 },
      { key: 'LINE_THICKNESS', label: 'Grid line width', min: 4, max: 80, step: 1 },
      { key: 'MARK_THICKNESS', label: 'Mark stroke width', min: 4, max: 96, step: 1 },
      { key: 'MARK_INSET', label: 'Mark inset', min: 0, max: 80, step: 1 },
    ],
  },
  {
    group: 'Animation',
    items: [
      { key: 'ANIMATE', label: 'Animate ribbon', type: 'checkbox', pattern: true },
      { key: 'NOISE_REGEN_HZ', label: 'Noise regen (Hz)', min: 0, max: 30, step: 0.5 },
      { key: 'TEXTURE_DRIFT_X', label: 'Texture drift X', min: -120, max: 120, step: 2 },
      { key: 'TEXTURE_DRIFT_Y', label: 'Texture drift Y', min: -120, max: 120, step: 2 },
      { key: 'TEXTURE_PULSE_HZ', label: 'Texture pulse (Hz)', min: 0, max: 4, step: 0.1 },
    ],
  },
];

// Per-mode game settings, keyed by mode id.
const GAME_SETTINGS = {
  tictactoe: [],
  tictactoe1: [
    {
      key: 'SOLO_AI_SIDE',
      label: 'Computer plays (New Game)',
      type: 'select',
      options: [
        ['O', 'O (you go first)'],
        ['X', 'X (computer first)'],
      ],
    },
  ],
  tictactoe0: [{ key: 'AUTO_MOVE_SEC', label: 'Move delay (s)', min: 0.2, max: 5, step: 0.1 }],
  memory: [{ key: 'MEMORY_REVEAL_SEC', label: 'Reveal time (s)', min: 1, max: 20, step: 0.5 }],
  outlier: [{ key: 'OUTLIER_DIFFICULTY', label: 'Outlier subtlety', min: 1, max: 5, step: 1 }],
  maze: [{ key: 'MAZE_SIZE', label: 'Maze size (New Game)', min: 3, max: 10, step: 1 }],
  pong: [{ key: 'PONG_SPEED', label: 'Ball speed', min: 60, max: 500, step: 10 }],
  wordsearch: [{ key: 'WORDSEARCH_SIZE', label: 'Grid size (New Game)', min: 3, max: 8, step: 1 }],
};

export class Controls {
  // appearanceEl: container for the appearance menu contents.
  // gameEl: container for the active mode's settings.
  // onRedraw(): mark dirty. onPatternChange(): rebuild noise ribbon.
  // onResize(w,h): change canvas resolution. getSize(): current {w,h}.
  constructor({
    appearanceEl,
    gameEl,
    onRedraw,
    onPatternChange,
    onResize,
    getSize,
    canvas,
    themes = [],
    onThemeSelect = null,
    onResetKnobs = null,
  }) {
    this.appearanceEl = appearanceEl;
    this.gameEl = gameEl;
    this.onRedraw = onRedraw;
    this.onPatternChange = onPatternChange;
    this.onResize = onResize;
    this.getSize = getSize;
    this.canvas = canvas;
    this.themes = themes;
    this.onThemeSelect = onThemeSelect;
    this.onResetKnobs = onResetKnobs;
    this.themeButtons = new Map();
    this.inputs = new Map();
    this.gameKeys = [];
    this._buildAppearance();
    this._buildResizeHandle();
    this._reflectAutoPattern();
  }

  // Rebuild the game menu so it only shows the active mode's knobs.
  setMode(id) {
    for (const key of this.gameKeys) this.inputs.delete(key);
    this.gameKeys = [];
    this.gameEl.textContent = '';

    const items = GAME_SETTINGS[id] || [];
    if (!items.length) {
      const note = document.createElement('p');
      note.className = 'menu-note';
      note.textContent = 'This mode has no settings.';
      this.gameEl.appendChild(note);
      return;
    }
    for (const item of items) {
      this.gameEl.appendChild(this._buildItem(item));
      this.gameKeys.push(item.key);
    }
  }

  _buildAppearance() {
    const panel = document.createElement('div');
    panel.className = 'panel';

    for (const { group, items } of APPEARANCE) {
      const section = document.createElement('fieldset');
      section.className = 'knob-group';
      const legend = document.createElement('legend');
      legend.textContent = group;
      section.appendChild(legend);

      for (const item of items) {
        section.appendChild(this._buildItem(item));
      }
      panel.appendChild(section);
    }

    // Resolution controls.
    const resSection = document.createElement('fieldset');
    resSection.className = 'knob-group';
    const resLegend = document.createElement('legend');
    resLegend.textContent = 'Resolution';
    resSection.appendChild(resLegend);
    resSection.appendChild(this._buildResolutionRow());
    panel.appendChild(resSection);

    // Theme swatch picker (built dynamically from themes.js manifest).
    if (this.themes.length > 0 && this.onThemeSelect) {
      const themeSection = document.createElement('fieldset');
      themeSection.className = 'knob-group knob-group--wide';
      const themeLegend = document.createElement('legend');
      themeLegend.textContent = 'Theme';
      themeSection.appendChild(themeLegend);
      themeSection.appendChild(this._buildThemeSwatches());
      panel.appendChild(themeSection);
    }

    // Action buttons row.
    const actions = document.createElement('div');
    actions.className = 'panel-actions';

    const resetKnobs = document.createElement('button');
    resetKnobs.type = 'button';
    resetKnobs.textContent = 'Reset knobs';
    resetKnobs.addEventListener('click', () => {
      resetConfig();
      if (this.onResetKnobs) this.onResetKnobs();
      this.syncFromConfig();
      this._reflectAutoPattern();
      this.onPatternChange();
      this.onRedraw();
    });

    const fullscreen = document.createElement('button');
    fullscreen.type = 'button';
    fullscreen.textContent = 'Fullscreen ⤢';
    fullscreen.addEventListener('click', () => this._toggleFullscreen());

    actions.appendChild(resetKnobs);
    actions.appendChild(fullscreen);
    panel.appendChild(actions);

    this.appearanceEl.appendChild(panel);
  }

  _buildThemeSwatches() {
    const wrap = document.createElement('div');
    wrap.className = 'theme-swatches';
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', 'Color theme');

    const makeChip = (id, label, dots) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'theme-chip';
      btn.dataset.themeId = id;
      btn.setAttribute('aria-pressed', 'false');

      if (dots && dots.length) {
        const dotWrap = document.createElement('span');
        dotWrap.className = 'theme-dots';
        dotWrap.setAttribute('aria-hidden', 'true');
        for (const color of dots) {
          const dot = document.createElement('span');
          dot.className = 'theme-dot';
          dot.style.background = color;
          dotWrap.appendChild(dot);
        }
        btn.appendChild(dotWrap);
      }

      const text = document.createElement('span');
      text.textContent = label;
      btn.appendChild(text);

      btn.addEventListener('click', () => {
        this.onThemeSelect(id);
      });

      this.themeButtons.set(id, btn);
      return btn;
    };

    wrap.appendChild(makeChip('auto', 'Auto', null));
    for (const t of this.themes) {
      const s = t.swatches || {};
      const dots = [s.canvas, s.brand, s.accent].filter(Boolean);
      wrap.appendChild(makeChip(t.id, t.label || t.id, dots));
    }
    return wrap;
  }

  setActiveTheme(choice, resolvedId) {
    const activeKey = choice === 'auto' ? 'auto' : resolvedId;
    for (const [id, btn] of this.themeButtons) {
      btn.setAttribute('aria-pressed', String(id === activeKey));
    }
  }

  _buildResolutionRow() {
    const wrap = document.createElement('div');
    wrap.className = 'res-row';

    const { w, h } = this.getSize();

    const wIn = document.createElement('input');
    wIn.type = 'number';
    wIn.min = 160;
    wIn.max = 2048;
    wIn.step = 1;
    wIn.value = w;
    wIn.className = 'res-input';

    const hIn = document.createElement('input');
    hIn.type = 'number';
    hIn.min = 120;
    hIn.max = 2048;
    hIn.step = 1;
    hIn.value = h;
    hIn.className = 'res-input';

    const apply = document.createElement('button');
    apply.type = 'button';
    apply.textContent = 'Apply';
    apply.addEventListener('click', () => {
      this.onResize(Number(wIn.value), Number(hIn.value));
      this._reflectAutoPattern();
    });

    const times = document.createElement('span');
    times.textContent = '×';

    wrap.appendChild(wIn);
    wrap.appendChild(times);
    wrap.appendChild(hIn);
    wrap.appendChild(apply);

    this.resWidthInput = wIn;
    this.resHeightInput = hIn;
    return wrap;
  }

  _buildItem(item) {
    const wrap = document.createElement('label');
    wrap.className = 'knob';

    const name = document.createElement('span');
    name.className = 'knob-label';
    name.textContent = item.label;

    let input;
    let valueOut = null;

    if (item.type === 'select') {
      input = document.createElement('select');
      for (const [val, text] of item.options) {
        const opt = document.createElement('option');
        opt.value = val;
        opt.textContent = text;
        input.appendChild(opt);
      }
      input.value = CONFIG[item.key];
    } else if (item.type === 'checkbox') {
      input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = !!CONFIG[item.key];
    } else {
      input = document.createElement('input');
      input.type = 'range';
      input.min = item.min;
      input.max = item.max;
      input.step = item.step;
      input.value = CONFIG[item.key];

      valueOut = document.createElement('output');
      valueOut.className = 'knob-value';
      valueOut.textContent = this._fmt(CONFIG[item.key]);
    }

    input.dataset.configKey = item.key;

    input.addEventListener('input', () => {
      let v;
      if (item.type === 'select') v = input.value;
      else if (item.type === 'checkbox') v = input.checked;
      else v = Number(input.value);
      CONFIG[item.key] = v;
      if (valueOut) valueOut.textContent = this._fmt(v);
      if (
        item.key === 'STEREO_MODE' ||
        item.key === 'AUTO_PATTERN_WIDTH' ||
        item.key === 'NOISE_MODE' ||
        item.key === 'NOISE_TEXTURE' ||
        item.key === 'ANIMATE'
      ) {
        this._reflectAutoPattern();
      }
      if (item.pattern) this.onPatternChange();
      this.onRedraw();
      // Auto width depends on eye separation; keep its readout current.
      if (item.key === 'EYE_SEPARATION_PX') this._reflectAutoPattern();
    });

    this.inputs.set(item.key, { input, valueOut, item });

    wrap.appendChild(name);
    wrap.appendChild(input);
    if (valueOut) wrap.appendChild(valueOut);
    return wrap;
  }

  // Disable controls whose parent toggle/mode makes them inactive, and keep
  // derived readouts (like auto ribbon width) current.
  _reflectAutoPattern() {
    const isSirds = CONFIG.STEREO_MODE !== 'ribbon';

    const autoEntry = this.inputs.get('AUTO_PATTERN_WIDTH');
    if (autoEntry) autoEntry.input.disabled = isSirds;

    const pw = this.inputs.get('PATTERN_WIDTH');
    const auto = !!CONFIG.AUTO_PATTERN_WIDTH;
    if (pw) {
      pw.input.disabled = isSirds || auto;
      if (isSirds) {
        if (pw.valueOut) pw.valueOut.textContent = 'full (SIRDS)';
      } else if (auto) {
        const eff = effectivePatternWidth();
        if (pw.valueOut) pw.valueOut.textContent = `${eff} (auto)`;
      } else if (pw.valueOut) {
        pw.valueOut.textContent = this._fmt(CONFIG.PATTERN_WIDTH);
      }
    }

    const density = this.inputs.get('NOISE_DENSITY');
    if (density) density.input.disabled = CONFIG.NOISE_MODE !== 'bw';

    const texSelect = this.inputs.get('NOISE_TEXTURE');
    if (texSelect) texSelect.input.disabled = isSirds;

    const hasTexture = !isSirds && (CONFIG.NOISE_TEXTURE || 'none') !== 'none';
    for (const key of ['NOISE_TEXTURE_SCALE', 'NOISE_TEXTURE_STRENGTH']) {
      const entry = this.inputs.get(key);
      if (entry) entry.input.disabled = !hasTexture;
    }

    const regen = this.inputs.get('NOISE_REGEN_HZ');
    if (regen) regen.input.disabled = !CONFIG.ANIMATE;

    const animTex = hasTexture && !!CONFIG.ANIMATE;
    for (const key of ['TEXTURE_DRIFT_X', 'TEXTURE_DRIFT_Y', 'TEXTURE_PULSE_HZ']) {
      const entry = this.inputs.get(key);
      if (entry) entry.input.disabled = !animTex;
    }
  }

  // A small handle at the canvas's bottom-right corner to drag-resize
  // the *resolution* (not just CSS scale).
  _buildResizeHandle() {
    const canvas = this.canvas;
    const parent = canvas.parentElement;
    // Ensure a positioned wrapper so the handle can be absolutely placed.
    const wrapper = document.createElement('div');
    wrapper.className = 'canvas-wrap';
    parent.insertBefore(wrapper, canvas);
    wrapper.appendChild(canvas);

    const handle = document.createElement('div');
    handle.className = 'resize-handle';
    handle.title = 'Drag to resize resolution';
    wrapper.appendChild(handle);

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let startW = 0;
    let startH = 0;
    let cssScaleX = 1;
    let cssScaleY = 1;

    const onDown = (e) => {
      dragging = true;
      const rect = canvas.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startW = canvas.width;
      startH = canvas.height;
      // Ratio of backing-store px to CSS px, so drag distance maps to
      // resolution change 1:1 with the pointer.
      cssScaleX = canvas.width / rect.width;
      cssScaleY = canvas.height / rect.height;
      e.preventDefault();
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    const onMove = (e) => {
      if (!dragging) return;
      const dw = (e.clientX - startX) * cssScaleX;
      const dh = (e.clientY - startY) * cssScaleY;
      const w = Math.round(startW + dw);
      const h = Math.round(startH + dh);
      this.onResize(w, h);
      this.resWidthInput.value = CONFIG.WIDTH;
      this.resHeightInput.value = CONFIG.HEIGHT;
      this._reflectAutoPattern();
    };

    const onUp = () => {
      dragging = false;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };

    handle.addEventListener('mousedown', onDown);
  }

  _fmt(v) {
    if (typeof v === 'boolean') return v ? 'on' : 'off';
    return typeof v === 'number' && !Number.isInteger(v) ? v.toFixed(2) : String(v);
  }

  // Push current CONFIG values back into the inputs (after a reset).
  syncFromConfig() {
    for (const [key, { input, valueOut, item }] of this.inputs) {
      if (item && item.type === 'checkbox') {
        input.checked = !!CONFIG[key];
      } else {
        input.value = CONFIG[key];
      }
      if (valueOut) valueOut.textContent = this._fmt(CONFIG[key]);
    }
    const { w, h } = this.getSize();
    if (this.resWidthInput) this.resWidthInput.value = w;
    if (this.resHeightInput) this.resHeightInput.value = h;
  }

  _toggleFullscreen() {
    const el = this.canvas;
    if (!document.fullscreenElement) {
      (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
    }
  }
}
