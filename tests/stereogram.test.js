import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIG,
  DEFAULTS,
  resetConfig,
  boardGeometry,
  backgroundSeparation,
  effectivePatternWidth,
} from '../src/config.js';
import {
  createDepthMap,
  fillRect,
  drawLine,
  drawRing,
  fillCircle,
  fillConvexPolygon,
  renderDepthMap,
} from '../src/depthMap.js';
import { TEXTURES, createTextureSampler } from '../src/textures.js';
import { Stereogram } from '../src/stereogram.js';
import { Game } from '../src/game.js';

describe('config helpers', () => {
  it('resets mutated config back to DEFAULTS', () => {
    CONFIG.EYE_SEPARATION_PX = 200;
    CONFIG.DEPTH_CONTRAST = 0.5;
    resetConfig();
    assert.equal(CONFIG.EYE_SEPARATION_PX, DEFAULTS.EYE_SEPARATION_PX);
    assert.equal(CONFIG.DEPTH_CONTRAST, DEFAULTS.DEPTH_CONTRAST);
  });

  it('computes board geometry and separation consistently', () => {
    resetConfig();
    const geom = boardGeometry();
    assert.equal(geom.boardSize, Math.min(CONFIG.WIDTH, CONFIG.HEIGHT) - CONFIG.GRID_MARGIN * 2);
    assert.equal(geom.cellSize, geom.boardSize / 3);
    assert.equal(backgroundSeparation(), Math.round(CONFIG.EYE_SEPARATION_PX / 2));
    assert.ok(effectivePatternWidth() >= 24 && effectivePatternWidth() <= 240);
  });

  it('scales DEPTH_LEVELS by DEPTH_CONTRAST and clamps to [0, 1]', () => {
    resetConfig();
    CONFIG.DEPTH_CONTRAST = 10;
    assert.equal(CONFIG.DEPTH_LEVELS.MARK, 1);
    CONFIG.DEPTH_CONTRAST = 0;
    assert.equal(CONFIG.DEPTH_LEVELS.MARK, 0);
    resetConfig();
  });
});

describe('depthMap software rasterizer', () => {
  it('rasterizes rectangles, lines, rings, circles, and polygons', () => {
    const w = 40;
    const h = 40;
    const buf = createDepthMap(w, h);
    assert.equal(buf.length, w * h);

    fillRect(buf, w, h, 2, 2, 6, 6, 0.5);
    assert.equal(buf[3 * w + 3], 0.5);
    assert.equal(buf[0], 0);

    drawLine(buf, w, h, 10, 10, 20, 10, 2, 0.75);
    assert.equal(buf[10 * w + 15], 0.75);

    fillCircle(buf, w, h, 30, 30, 4, 0.9);
    assert.ok(Math.abs(buf[30 * w + 30] - 0.9) < 1e-6);

    drawRing(buf, w, h, 20, 25, 5, 2, 0.6);
    assert.ok(Math.abs(buf[25 * w + 25] - 0.6) < 1e-6);

    fillConvexPolygon(
      buf,
      w,
      h,
      [
        [10, 2],
        [18, 2],
        [14, 8],
      ],
      0.8
    );
    assert.ok(Math.abs(buf[4 * w + 14] - 0.8) < 1e-6);
  });

  it('composites a Tic-Tac-Toe game state into a depth buffer', () => {
    resetConfig();
    const buf = createDepthMap(CONFIG.WIDTH, CONFIG.HEIGHT);
    const game = new Game();
    game.move(0); // X
    game.move(4); // O
    game.setCursor(8);
    renderDepthMap(buf, game);

    let nonZero = 0;
    for (let i = 0; i < buf.length; i++) {
      if (buf[i] > 0) nonZero++;
    }
    assert.ok(nonZero > 0, 'rendered board should contain raised depth pixels');
  });
});

describe('procedural textures', () => {
  it('returns null for "none" and deterministic [0, 1] values for every texture', () => {
    assert.equal(createTextureSampler('none', 16, 1), null);
    for (const tex of TEXTURES) {
      if (tex.id === 'none') continue;
      const s1 = createTextureSampler(tex.id, 16, 42);
      const s2 = createTextureSampler(tex.id, 16, 42);
      assert.equal(typeof s1, 'function');
      const v1 = s1(13.5, 27.25);
      const v2 = s2(13.5, 27.25);
      assert.equal(v1, v2, `texture ${tex.id} should be deterministic`);
      assert.ok(v1 >= 0 && v1 <= 1, `texture ${tex.id} value ${v1} out of [0, 1]`);
    }
  });
});

describe('Classic SIRDS & Ribbon stereogram renderer', () => {
  const mockCtx = () => ({
    lastImageData: null,
    putImageData(img) {
      this.lastImageData = img;
    },
  });

  it('defaults to Classic SIRDS with static black-and-white random dots and guide dots', () => {
    resetConfig();
    assert.equal(DEFAULTS.STEREO_MODE, 'sirds');
    assert.equal(DEFAULTS.NOISE_MODE, 'bw');
    assert.equal(DEFAULTS.NOISE_TEXTURE, 'none');
    assert.equal(DEFAULTS.ANIMATE, false);
    assert.equal(DEFAULTS.GUIDE_DOTS, true);
  });

  it('renders pure binary B&W dots with full-width field and stereo constraints in Classic SIRDS mode', () => {
    resetConfig();
    CONFIG.EYE_SEPARATION_PX = 80; // sep(0) = 40
    CONFIG.GUIDE_DOTS = false;

    const w = 160;
    const h = 40;
    const stereo = new Stereogram(w, h);
    assert.equal(stereo.stereoMode, 'sirds');
    assert.equal(stereo.patternWidth, w);

    const depth = createDepthMap(w, h);
    // Flat background everywhere -> sep(0) = 40 across the whole row.
    const ctx = mockCtx();
    stereo.renderStereogram(ctx, depth);

    const data = ctx.lastImageData.data;
    assert.equal(data.length, w * h * 4);

    // Every pixel should be pure black (0) or pure white (255).
    for (let i = 0; i < data.length; i += 4) {
      assert.ok(data[i] === 0 || data[i] === 255, `expected binary dot, got ${data[i]}`);
      assert.equal(data[i], data[i + 1]);
      assert.equal(data[i], data[i + 2]);
      assert.equal(data[i + 3], 255);
    }

    // Background stereo constraint: pixel x and pixel x + 40 must match.
    const sep0 = backgroundSeparation();
    const row = 20 * w;
    for (let x = 0; x < w - sep0; x++) {
      assert.equal(data[(row + x) * 4], data[(row + x + sep0) * 4]);
    }

    // Raised foreground strip in the center should satisfy foreground separation.
    fillRect(depth, w, h, 50, 15, 110, 25, 0.8);
    stereo.renderStereogram(ctx, depth);
    const sepFg = stereo._separation(0.8);
    assert.ok(sepFg < sep0, 'raised surface should have smaller separation than background');
    const cx = 80;
    const left = cx - (sepFg >> 1);
    const right = left + sepFg;
    assert.equal(data[(row + left) * 4], data[(row + right) * 4]);

    resetConfig();
  });

  it('draws fusion guide dots spaced by background separation when GUIDE_DOTS is enabled', () => {
    resetConfig();
    CONFIG.EYE_SEPARATION_PX = 80; // sep(0) = 40
    CONFIG.GUIDE_DOTS = true;

    const w = 160;
    const h = 80;
    const stereo = new Stereogram(w, h);
    const depth = createDepthMap(w, h);
    const ctx = mockCtx();
    stereo.renderStereogram(ctx, depth);

    const data = ctx.lastImageData.data;
    const sep0 = backgroundSeparation();
    const center = w >> 1;
    const lx = center - (sep0 >> 1);
    const rx = lx + sep0;
    const cy = Math.min(16, Math.max(8, (h * 0.03) | 0));

    // Both guide dot centers should have the palette accent color (non-grayscale).
    const lIdx = (cy * w + lx) * 4;
    const rIdx = (cy * w + rx) * 4;
    assert.equal(data[lIdx], stereo.palette.accent[0]);
    assert.equal(data[lIdx + 1], stereo.palette.accent[1]);
    assert.equal(data[lIdx + 2], stereo.palette.accent[2]);
    assert.equal(data[rIdx], stereo.palette.accent[0]);
    assert.equal(data[rIdx + 1], stereo.palette.accent[1]);
    assert.equal(data[rIdx + 2], stereo.palette.accent[2]);

    resetConfig();
  });

  it('switches cleanly between Classic SIRDS and Textured Ribbon modes', () => {
    resetConfig();
    CONFIG.EYE_SEPARATION_PX = 80;
    const w = 160;
    const h = 40;
    const stereo = new Stereogram(w, h);
    const depth = createDepthMap(w, h);
    const ctx = mockCtx();

    assert.equal(stereo.patternWidth, w);

    CONFIG.STEREO_MODE = 'ribbon';
    CONFIG.NOISE_TEXTURE = 'voronoi';
    stereo.renderStereogram(ctx, depth);
    assert.equal(stereo.stereoMode, 'ribbon');
    assert.equal(stereo.patternWidth, effectivePatternWidth());

    CONFIG.STEREO_MODE = 'sirds';
    stereo.renderStereogram(ctx, depth);
    assert.equal(stereo.stereoMode, 'sirds');
    assert.equal(stereo.patternWidth, w);

    resetConfig();
  });
});
