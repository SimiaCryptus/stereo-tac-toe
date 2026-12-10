// High-contrast 2D Classic Mode renderer.
// Renders all 8 mini-games directly from the shared depth buffer without
// autostereogram static, mapping each depth layer to crisp, theme-aware
// arcade colors with subtle edge outlines so every shape, paddle, wall,
// letter, and depth-outlier is immediately legible.

import { CONFIG } from './config.js';

function parseHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixRgb(a, b, t) {
  const k = Math.max(0, Math.min(1, t));
  return [
    (a[0] + (b[0] - a[0]) * k) | 0,
    (a[1] + (b[1] - a[1]) * k) | 0,
    (a[2] + (b[2] - a[2]) * k) | 0,
  ];
}

export class ClassicRenderer {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.imageData = new ImageData(width, height);
    this.palette = {
      canvas: [10, 13, 20],
      surface: [28, 36, 52],
      border: [72, 92, 120],
      brand: [37, 186, 242],
      accent: [246, 131, 142],
      text: [235, 242, 250],
    };
  }

  setPalette(swatches) {
    if (!swatches) return;
    this.palette = {
      canvas: parseHex(swatches.canvas, this.palette.canvas),
      surface: parseHex(swatches.surface, this.palette.surface),
      border: parseHex(swatches.border, this.palette.border),
      brand: parseHex(swatches.brand, this.palette.brand),
      accent: parseHex(swatches.accent, this.palette.accent),
      text: parseHex(swatches.text, this.palette.text),
    };
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.imageData = new ImageData(width, height);
  }

  renderClassic(ctx, depthBuffer) {
    const { width, height, palette } = this;
    const data = this.imageData.data;
    const D = CONFIG.DEPTH_LEVELS;

    // Reference layer depths (guard against zero contrast).
    const zBg = D.BACKGROUND;
    const zGrid = Math.max(zBg + 0.05, D.GRID);
    const zMark = Math.max(zGrid + 0.05, D.MARK);
    const zCursor = Math.max(zMark + 0.05, D.CURSOR);

    // Distinct high-contrast colors for each logical arcade layer.
    const bgCol = palette.canvas;
    const gridCol = mixRgb(palette.surface, palette.text, 0.32);
    const markLowCol = mixRgb(palette.brand, palette.canvas, 0.42);
    const markCol = palette.brand;
    const markHighCol = mixRgb(palette.brand, palette.text, 0.58);
    const cursorCol = palette.accent;
    const edgeCol = palette.text;

    const bgCut = zBg + (zGrid - zBg) * 0.35;
    const gridCut = (zGrid + zMark) * 0.5;
    const cursorCut = (zMark + zCursor) * 0.52;

    for (let y = 0; y < height; y++) {
      const rowOff = y * width;
      const hasUp = y > 0;
      const hasDn = y < height - 1;
      for (let x = 0; x < width; x++) {
        const i = rowOff + x;
        const z = depthBuffer[i];
        const idx = i * 4;

        if (z <= bgCut) {
          data[idx] = bgCol[0];
          data[idx + 1] = bgCol[1];
          data[idx + 2] = bgCol[2];
          data[idx + 3] = 255;
          continue;
        }

        // Subtle 1px crisp outline where a foreground shape meets background.
        let isEdge = false;
        if (z >= gridCut) {
          if (
            (x > 0 && depthBuffer[i - 1] <= bgCut) ||
            (x < width - 1 && depthBuffer[i + 1] <= bgCut) ||
            (hasUp && depthBuffer[i - width] <= bgCut) ||
            (hasDn && depthBuffer[i + width] <= bgCut)
          ) {
            isEdge = true;
          }
        }

        let col;
        if (z < gridCut) {
          // Grid lines, maze walls, found-word stripes, hover frames.
          col = gridCol;
        } else if (z >= cursorCut) {
          // Cursor, Pong ball, Maze player disc, Memory prompt, feedback rings.
          col = isEdge ? edgeCol : cursorCol;
        } else {
          // Marks, paddles, letters, shapes. Preserve subtle depth deltas
          // (used by Spot the Outlier's depth-difference rounds) as clear
          // luminance shifts so every puzzle remains 100% solvable in 2D.
          const delta = z - zMark;
          if (delta < -0.025) {
            const t = Math.min(1, (-delta) / 0.25);
            col = mixRgb(markCol, markLowCol, 0.45 + 0.55 * t);
          } else if (delta > 0.025) {
            const t = Math.min(1, delta / 0.25);
            col = mixRgb(markCol, markHighCol, 0.45 + 0.55 * t);
          } else {
            col = markCol;
          }
          if (isEdge) {
            col = mixRgb(col, edgeCol, 0.35);
          }
        }

        data[idx] = col[0];
        data[idx + 1] = col[1];
        data[idx + 2] = col[2];
        data[idx + 3] = 255;
      }
    }

    ctx.putImageData(this.imageData, 0, 0);
  }
}
