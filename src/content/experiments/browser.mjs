import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { series, turning } from './simulation.ts';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const dir = 'src/content/experiments/local/check';
mkdirSync(dir, { recursive: true });
try {
  const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.goto(process.env.LAB_URL || 'http://127.0.0.1:3214/', { waitUntil: 'networkidle' });
  const button = (name) => page.getByRole('button', { name, exact: true });
  for (const width of [1440, 1024, 820, 768, 390, 320]) {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    // Avoid stale compositor tiles on high-DPI Mac hosts after a viewport resize.
    await page.screenshot({ path: dir + '/' + width + '.png' });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
  }
  assert.equal(await page.locator('dd').first().innerText(), '49');
  const download = page.waitForEvent('download');
  await button('导出 JSON').tap();
  const data = JSON.parse(readFileSync(await (await download).path(), 'utf8'));
  assert.deepEqual(data.config, turning);
  const expected = series(turning, 49);
  assert.equal(data.rows.length, expected.length);
  for (const [i, r] of data.rows.entries()) {
    assert.ok(Math.abs(expected[i].error - r.error) < 1e-9);
    assert.equal(expected[i].within, r.within);
  }
  await button('重置').tap();
  await button('单步').tap();
  assert.equal(await page.locator('dd').first().innerText(), '2');
  await button('播放').click();
  await page.waitForTimeout(230);
  await button('暂停').click();
  assert.ok(Number(await page.locator('dd').first().innerText()) > 2);
  await page.locator('select').first().selectOption({ label: '匀速公式验证' });
  await page.locator('summary').click();
  await page.getByText(/本帧理论值 20.0 mm/).waitFor();
  await page.getByRole('slider', { name: '推理延迟' }).press('ArrowRight');
  await page.getByText(/本帧理论值 21.0 mm/).waitFor();
  await page.locator('select').last().selectOption('velocity');
  assert.equal(await page.locator('dd').nth(1).innerText(), '0.0');
  for (const name of [/杯子检测/, /分辨率/]) {
    await page.getByRole('button', { name }).tap();
    await page.getByText('等待真实拍摄数据').waitFor();
    assert.equal(await page.locator('table').count(), 0);
  }
  await page
    .locator('input[type=file]')
    .setInputFiles('src/content/experiments/runs/fixture-cpu/summary.json');
  await page.getByText(/这是流程测试样本/).waitFor();
  await page
    .locator('input[type=file]')
    .setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await page.getByText(/无法读取/).waitFor();
  assert.equal(await page.locator('table').count(), 0);
  assert.deepEqual(errors, []);
  console.log('6 widths, reduced motion, touch, playback, keyboard, export and parity passed');
} finally {
  await browser.close();
}
