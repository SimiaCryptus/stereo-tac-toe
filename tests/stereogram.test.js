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
