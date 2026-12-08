// Renders the raw depth map using the active theme's perceptual ramp for inspection.

function parseHex(hex, fallback) {
  if (typeof hex !== 'string') return fallback;
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Diagnostics {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.imageData = new ImageData(width, height);
    this.farRgb = [10, 13, 20];
    this.midRgb = [37, 186, 242];
    this.nearRgb = [229, 236, 245];
  }

  setPalette(swatches) {
    if (!swatches) return;
    this.farRgb = parseHex(swatches.canvas, this.farRgb);
    this.midRgb = parseHex(swatches.brand, this.midRgb);
    this.nearRgb = parseHex(swatches.text, this.nearRgb);
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.imageData = new ImageData(width, height);
  }

  drawDepth(ctx, depthBuffer) {
    const data = this.imageData.data;
    const n = this.width * this.height;
    const [r0, g0, b0] = this.farRgb;
    const [r1, g1, b1] = this.midRgb;
    const [r2, g2, b2] = this.nearRgb;

    for (let i = 0; i < n; i++) {
      const z = Math.max(0, Math.min(1, depthBuffer[i]));
      let r;
      let g;
      let b;
      if (z <= 0.5) {
        const t = z * 2;
        r = (r0 + (r1 - r0) * t) | 0;
        g = (g0 + (g1 - g0) * t) | 0;
        b = (b0 + (b1 - b0) * t) | 0;
      } else {
        const t = (z - 0.5) * 2;
        r = (r1 + (r2 - r1) * t) | 0;
        g = (g1 + (g2 - g1) * t) | 0;
        b = (b1 + (b2 - b1) * t) | 0;
      }
      const idx = i * 4;
      data[idx] = r;
      data[idx + 1] = g;
      data[idx + 2] = b;
      data[idx + 3] = 255;
    }
    ctx.putImageData(this.imageData, 0, 0);
  }
}
