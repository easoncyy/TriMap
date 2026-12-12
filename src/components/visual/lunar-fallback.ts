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

const unit = (n: number) => Math.min(1, Math.max(0, n));

// Two winding streams sweep a low-resolution polar field. Blend them into
// the projected surface from the centre out, then free the polar lookup.
function coalesce(out: Uint8ClampedArray, polar: Float32Array, t: number) {
  for (let i = 0; i < out.length; i += 4) {
    const r = polar[i / 2];
    if (r > 1.44) continue;
    const az = polar[i / 2 + 1];
    const wind = Math.sin(az * 3 - r * 8 + 6 * t);
    const phase = az * 2 + r * 6 + wind * 0.53 - 11 * t;
    const stream = Math.sin(phase);
    const plume = (0.5 + 0.5 * stream) ** 3;
    const core = 1 / (1 + 45 * r * r);
    const line = core + 1 / (1 + 180 * (stream - 0.88) ** 2);
    const tint = 0.5 + 0.5 * Math.cos(phase * 0.5 - 2 * t);
    const alpha =
      unit((1.44 - r) * 2.3) * unit(0.15 + core + plume + 0.2 * line + 0.21 * wind) * unit((1 - t) * 4);
    const surface = unit(t * 3.2 - 0.75 - r * 1.15 + wind * 0.19);
    const fog = alpha * (1 - surface);
    const solid = (surface * out[i + 3]) / 255;
    const total = fog + solid;
    if (!total) {
      out[i + 3] = 0;
      continue;
    }
    const gain = (0.56 + plume * 0.59) * fog;
    out[i] = (out[i] * solid + (44 + 155 * tint) * gain + line * 119 * fog) / total;
    out[i + 1] = (out[i + 1] * solid + 89 * gain + line * 132 * fog) / total;
    out[i + 2] = (out[i + 2] * solid + (255 - 56 * tint) * gain + line * 75 * fog) / total;
    out[i + 3] = total * 255;
  }
}

export function projectMoon(canvas: HTMLCanvasElement, map: HTMLImageElement): LunarRenderer {
  const context = canvas.getContext('2d')!;
  const terrain = readFields(map);
  let pixels: ImageData;
  let rays: Float32Array;
  let polar: Float32Array | undefined;
  return {
    resize(diameter, extent) {
      diameter = Math.ceil(diameter * extent);
      canvas.width = canvas.height = diameter;
      pixels = context.createImageData(diameter, diameter);
      rays = new Float32Array(diameter * diameter * 4);
      polar = extent > 1 ? new Float32Array(diameter * diameter * 2) : undefined;
      for (let i = 0; i < pixels.data.length; i += 4) {
        const x = (((((i / 4) % diameter) + 0.5) * 2) / diameter - 1) * extent;
        const y = (((Math.floor(i / 4 / diameter) + 0.5) * 2) / diameter - 1) * extent;
        const r2 = x * x + y * y;
        if (polar) {
          polar[i / 2] = Math.sqrt(r2);
          polar[i / 2 + 1] = Math.atan2(y, x);
        }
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
    draw(angle, [sx, sy, sz], progress) {
      const shift = ((((angle / (2 * Math.PI)) % 1) + 1) % 1) * width;
      const out = pixels.data;
      if (polar) out.fill(0);
      for (let i = 0; i < out.length; i += 4) {
        const z = rays[i + 2];
        if (!z) continue;
        const x = rays[i],
          y = rays[i + 1];
        const index = rays[i + 3] | 0;
        const j = ((index & -width) + ((index - shift) & (width - 1))) * 4;
        const slope = ((terrain[j] - 128) * sx + (terrain[j + 2] - 128) * sy) / 270;
        const light = x * sx + y * sy + z * sz;
        const lum = light > -0.08 ? Math.sqrt(Math.max(0, light - slope)) * terrain[j + 1] * 1.22 : 0;
        const rim = (1 - z) ** 3;
        const glow = lum + rim * (62 + light * 65);
        out[i] = 8 + glow;
        out[i + 1] = 10 + glow;
        out[i + 2] = 21 + glow * 1.12 + rim * 39;
        out[i + 3] = 255 * Math.min(1, progress * 2 + z - 0.15, z * z * canvas.width * 0.31);
      }
      if (polar) coalesce(out, polar, progress);
      context.putImageData(pixels, 0, 0);
    },
    destroy() {
      canvas.width = 0;
    },
  };
}
