import type { LunarRenderer } from './lunar-light';

// On devices without WebGL, cache the projection and shift only the
// longitude and illumination on each frame. Use the same terrain maps.
const fields = new WeakMap<HTMLImageElement, Uint8ClampedArray>();
const width = 1024;
function readFields(map: HTMLImageElement) {
  let pixels = fields.get(map);
  if (!pixels) {
    const sample = document.createElement('canvas');
    sample.width = width;
    sample.height = width / 2;
    const context = sample.getContext('2d')!;
    context.drawImage(map, 0, 0, width, width / 2);
    pixels = context.getImageData(0, 0, width, width / 2).data;
    fields.set(map, pixels);
  }
  return pixels;
}

export function projectMoon(canvas: HTMLCanvasElement, map: HTMLImageElement): LunarRenderer {
  const context = canvas.getContext('2d')!;
  const terrain = readFields(map);
  let pixels: ImageData;
  let rays: Float32Array;
  return {
    resize(diameter) {
      diameter = Math.ceil(diameter);
      canvas.width = canvas.height = diameter;
      pixels = context.createImageData(diameter, diameter);
      rays = new Float32Array(diameter * diameter * 4);
      for (let i = 0; i < pixels.data.length; i += 4) {
        const x = ((((i / 4) % diameter) + 0.5) * 2) / diameter - 1;
        const y = ((Math.floor(i / 4 / diameter) + 0.5) * 2) / diameter - 1;
        const r2 = x * x + y * y;
        if (r2 >= 1) continue;
        const z = Math.sqrt(1 - r2);
        rays[i] = x;
        rays[i + 1] = y;
        rays[i + 2] = z;
        const lon = 0.536 + Math.atan2(x, z) / (2 * Math.PI);
        const lat = 0.5 + Math.asin(y) / Math.PI;
        rays[i + 3] = (Math.floor((lat * width) / 2) + lon) * width;
      }
    },
    draw(angle, [sx, sy, sz]) {
      const shift = ((((angle / (2 * Math.PI)) % 1) + 1) % 1) * width;
      const out = pixels.data;
      for (let i = 0; i < out.length; i += 4) {
        const z = rays[i + 2];
        if (!z) continue;
        const x = rays[i],
          y = rays[i + 1];
        const index = rays[i + 3] | 0;
        const j = ((index & -width) + ((index - shift) & (width - 1))) * 4;
        const slope = ((terrain[j] - 128) * sx + (terrain[j + 2] - 128) * sy) / 270;
        const light = x * sx + y * sy + z * sz;
        const lum = light > -0.08 ? Math.sqrt(Math.max(0, light - slope)) * terrain[j + 1] * 1.12 : 0;
        const rim = (1 - z) ** 3;
        const glow = lum + rim * (62 + light * 65);
        out[i] = 8 + glow;
        out[i + 1] = 10 + glow;
        out[i + 2] = 21 + glow * 1.12 + rim * 23;
        out[i + 3] = 255 * Math.min(1, z * z * canvas.width * 0.31);
      }
      context.putImageData(pixels, 0, 0);
    },
    destroy() {
      canvas.width = 0;
    },
  };
}
