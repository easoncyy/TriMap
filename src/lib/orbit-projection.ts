/** Phase is measured in stations, including complete laps. */
export function orbitOffset(value: number, count: number) {
  return value - count * Math.floor(value / count + 0.5);
}

export function orbitFrame(width: number, height: number, count: number) {
  const compact = width < 650;
  const slots = Math.min(count, compact ? 4 : width < 960 || height < 425 ? 6 : 8);
  return {
    slots,
    step: (2 * Math.PI) / Math.max(slots, 1),
    cx: width / 2,
    cy: height * 0.47,
    rx: width * (compact ? 0.31 : width < 960 ? 0.36 : 0.374),
    ry: height * (compact ? 0.34 : 0.318),
    tilt: compact ? 0.095 : 0.066,
  };
}

// Perspective projection of an inclined circle. Recycle stations only behind
// the sphere. No font measurement or text layout is needed during a gesture.
export function projectStation(frame: ReturnType<typeof orbitFrame>, offset: number) {
  const angle = offset * frame.step;
  const depth = Math.cos(angle);
  const perspective = 1 / (1 - 0.11 * depth);
  const x = Math.sin(angle) * frame.rx * perspective;
  const y = depth * frame.ry * perspective - x * frame.tilt;
  const edge = frame.slots / 2 - Math.abs(offset);
  return {
    x: frame.cx + x,
    y: frame.cy + y,
    depth,
    opacity: Math.min(1, Math.max(0, edge * 1.7)) * (0.84 + 0.16 * depth),
    scale: 0.91 + 0.09 * depth,
  };
}
