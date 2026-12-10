// Simple, deterministic procedural texture generators for the stereogram
// noise field. Every sampler maps world-space (x, y) to [0, 1].

export const TEXTURES = Object.freeze([
  { id: 'none', label: 'None (Pure Noise)' },
  { id: 'stripes', label: 'Stripes' },
  { id: 'waves', label: 'Waves' },
  { id: 'checker', label: 'Checkerboard' },
  { id: 'dots', label: 'Polka Dots' },
  { id: 'rings', label: 'Concentric Rings' },
  { id: 'bricks', label: 'Bricks' },
  { id: 'hex', label: 'Honeycomb' },
  { id: 'plasma', label: 'Plasma' },
  { id: 'marble', label: 'Marble' },
  { id: 'wood', label: 'Wood Grain' },
  { id: 'voronoi', label: 'Voronoi Cells' },
  { id: 'truchet', label: 'Truchet Arcs' },
]);

// Fast 2D integer hash -> [0, 1).
function hash2(ix, iy, seed) {
  let h = (ix * 374761393 + iy * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smooth(t) {
  return t * t * (3 - 2 * t);
}

function clamp01(v) {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function valueNoise(x, y, invScale, seed) {
  const gx = x * invScale;
  const gy = y * invScale;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const fx = smooth(gx - x0);
  const fy = smooth(gy - y0);
  const v00 = hash2(x0, y0, seed);
  const v10 = hash2(x0 + 1, y0, seed);
  const v01 = hash2(x0, y0 + 1, seed);
  const v11 = hash2(x0 + 1, y0 + 1, seed);
  const a = v00 + (v10 - v00) * fx;
  const b = v01 + (v11 - v01) * fx;
  return a + (b - a) * fy;
}

// Positive modulo for wrapping drifting coordinates.
function wrap(v, m) {
  return ((v % m) + m) % m;
}

/**
 * Create a fast per-pixel sampler `(x, y) => 0..1` for the chosen procedural
 * texture, or `null` when `texture === 'none'`.
 */
export function createTextureSampler(texture, scale, seed) {
  const s = Math.max(1, scale || 16);
  const invS = 1 / s;
  const tau = Math.PI * 2;

  switch (texture) {
    case 'stripes': {
      const k = tau * invS;
      return (x) => 0.5 + 0.5 * Math.sin(x * k);
    }

    case 'waves': {
      const k = tau * invS;
      return (x, y) => 0.5 + 0.5 * Math.sin(y * k + 1.4 * Math.sin(x * k));
    }

    case 'checker':
      return (x, y) => ((Math.floor(x * invS) + Math.floor(y * invS)) & 1 ? 1 : 0);

    case 'dots': {
      const half = s * 0.5;
      const rThresh = half * 0.55;
      const rThresh2 = rThresh * rThresh;
      return (x, y) => {
        const cx = wrap(x, s) - half;
        const cy = wrap(y, s) - half;
        return cx * cx + cy * cy < rThresh2 ? 1 : 0;
      };
    }

    case 'rings': {
      const cell = s * 2;
      const k = Math.PI * 4 * invS;
      return (x, y) => {
        const cx = wrap(x, cell) - s;
        const cy = wrap(y, cell) - s;
        return 0.5 + 0.5 * Math.cos(Math.hypot(cx, cy) * k);
      };
    }

    case 'bricks': {
      const brickH = Math.max(4, s * 0.65);
      const brickW = brickH * 2;
      const invH = 1 / brickH;
      const invW = 1 / brickW;
      return (x, y) => {
        const row = Math.floor(y * invH);
        const sx = row & 1 ? x + brickW * 0.5 : x;
        const bx = wrap(sx, brickW) * invW;
        const by = wrap(y, brickH) * invH;
        if (bx < 0.08 || by < 0.14) return 0.1;
        const col = Math.floor(sx * invW);
        return 0.55 + 0.45 * hash2(col, row, seed);
      };
    }

    case 'hex': {
      const d = Math.max(4, s);
      const sy = d * 1.7320508075688772; // d * sqrt(3)
      const halfD = d * 0.5;
      const halfSy = sy * 0.5;
      const invHalfD = 1 / halfD;
      return (x, y) => {
        const gx1 = wrap(x, d) - halfD;
        const gy1 = wrap(y, sy) - halfSy;
        const gx2 = wrap(x + halfD, d) - halfD;
        const gy2 = wrap(y + halfSy, sy) - halfSy;
        const d1 = Math.hypot(gx1, gy1);
        const d2 = Math.hypot(gx2, gy2);
        const edge = Math.abs(d1 - d2) * invHalfD;
        return clamp01(edge * 1.35);
      };
    }

    case 'plasma': {
      const invS2 = invS * 0.5;
      return (x, y) =>
        clamp01(
          0.5 * valueNoise(x, y, invS, seed) + 0.5 * valueNoise(x, y, invS2, seed + 101)
        );
    }

    case 'marble': {
      const invS2 = invS * 2;
      const k = Math.PI * invS;
      return (x, y) => {
        const turb =
          0.65 * valueNoise(x, y, invS, seed) + 0.35 * valueNoise(x, y, invS2, seed + 53);
        return 0.5 + 0.5 * Math.sin((x + y * 0.6) * k + turb * 5.0);
      };
    }

    case 'wood': {
      const invNoise = invS / 1.5;
      const invRing = invS / 0.6;
      return (x, y) => {
        const n = valueNoise(x, y * 0.25, invNoise, seed);
        const ring = x * invRing + n * 4.5;
        const f = ring - Math.floor(ring);
        return Math.sin(f * Math.PI);
      };
    }

    case 'voronoi':
      return (x, y) => {
        const gx = x * invS;
        const gy = y * invS;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        let f1 = 9;
        let f2 = 9;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const cx = ix + dx;
            const cy = iy + dy;
            const ddx = cx + hash2(cx, cy, seed) - gx;
            const ddy = cy + hash2(cx, cy, seed + 37) - gy;
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 < f1) {
              f2 = f1;
              f1 = d2;
            } else if (d2 < f2) {
              f2 = d2;
            }
          }
        }
        return clamp01((Math.sqrt(f2) - Math.sqrt(f1)) * 1.4);
      };

    case 'truchet':
      return (x, y) => {
        const ix = Math.floor(x * invS);
        const iy = Math.floor(y * invS);
        const fx = wrap(x, s) * invS;
        const fy = wrap(y, s) * invS;
        const u = hash2(ix, iy, seed) >= 0.5 ? 1 - fx : fx;
        const d1 = Math.abs(Math.hypot(u, fy) - 0.5);
        const d2 = Math.abs(Math.hypot(1 - u, 1 - fy) - 0.5);
        return clamp01(1 - Math.min(d1, d2) * 5.0);
      };

    default:
      return null;
  }
}
