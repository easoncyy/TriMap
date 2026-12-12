import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orbitFrame, orbitOffset, projectStation } from '../src/lib/orbit-projection.ts';
import { needsWorkbench } from '../src/lib/map-link.ts';

test('course links use the continuous orbit, precise optical views and other owners keep their canvas', () => {
  for (const query of ['', 'atlas=g65&lens=ecology&focus=lerobot', 'journey=cup&step=2', 'study=lab']) {
    assert.equal(needsWorkbench(new URLSearchParams(query)), false);
  }
  for (const query of [
    'view=graph',
    'atlas=official',
    'atlas=private',
    'edge=e',
    'root=task',
    'all=1',
    'mode=refraction',
  ]) {
    assert.equal(needsWorkbench(new URLSearchParams(query)), true);
  }
});

test('rotating past either end takes the shortest path, including repeated turns', () => {
  assert.equal(orbitOffset(49, 50), -1);
  assert.equal(orbitOffset(-49, 50), 1);
  assert.equal(orbitOffset(-115, 39), 2);
  assert.equal(orbitOffset(2, 1), 0);
});

test('inclined orbit has perspective, keeps card centres in bounds and hides the wrap seam', () => {
  for (const [width, height] of [
    [320, 340],
    [390, 610],
    [768, 800],
    [1270, 575],
    [1920, 820],
  ]) {
    const f = orbitFrame(width, height, 50);
    assert.ok(f.slots <= 8);
    assert.equal(projectStation(f, f.slots / 2).opacity, 0);
    assert.equal(projectStation(f, -f.slots / 2).opacity, 0);
    assert.ok(projectStation(f, 0).scale > projectStation(f, 1).scale);
    for (let phi = -4; phi <= 4; phi += 0.05) {
      const { x, y } = projectStation(f, phi);
      assert.ok(x > 0 && y > 0 && x < width && y < height);
    }
  }
});
