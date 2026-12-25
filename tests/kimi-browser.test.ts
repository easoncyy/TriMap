import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';

if (process.env.TRIMAP_KIMI_BROWSER === '1')
  test('Kimi entry, shared quota and graph navigation', async (t) => {
    const { chromium } = await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE_PATH!).href);
    const browser = await chromium.launch({ executablePath: process.env.STUDY_BROWSER || undefined });
    t.after(() => browser.close());
    const origin = process.env.TRIMAP_STUDY_ORIGIN || 'http://127.0.0.1:3148';
    const page = await browser.newPage({ reducedMotion: 'reduce', hasTouch: true });
    page.setDefaultTimeout(5000);
    const errors: string[] = [];
    page.on('pageerror', (e: Error) => errors.push(e.message));
    const button = (name: RegExp) => page.getByRole('button', { name }).first();
    let requests = 0;
    const quota = () => ({ used: 49 + requests, limit: 50, remaining: 1 - requests });
    // No provider traffic or quota consumption in browser regression tests.
    await page.route('**/api/kimi*', async (route: any) => {
      if (route.request().method() === 'GET')
        return route.fulfill({ json: { configured: true, quota: quota() } });
      requests++;
      return route.fulfill({
        json: {
          quota: quota(),
          answer: {
            answer: '阅读测试',
            boundary: '证据不足',
            test: '对照试验',
            sources: [{ kind: 'node', id: 'vision', title: '视觉感知', text: '对照资料' }],
          },
        },
      });
    });
    for (const width of [1440, 1024, 820, 768, 390, 320]) {
      await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
      await page.goto(origin + '/map/?atlas=g65&lens=domain&focus=task');
      await page.locator('[data-station="task"][aria-current]').tap();
      await button(/^问 Kimi/).press('Enter');
      await page.getByText('全站剩余 1 / 50 次').waitFor();
      const input = page.getByRole('textbox', { name: '想核对什么？' });
      await input.fill('   ');
      assert.ok(await button(/^提问/).isDisabled());
      await input.fill('如何排查？');
      const form = input.locator('..');
      assert.ok(await form.evaluate((el: HTMLElement) => el.scrollWidth <= el.clientWidth + 1));
      if (process.env.STUDY_SHOTS)
        await page.screenshot({ path: process.env.STUDY_SHOTS + '/kimi-' + width + '.png' });
    }
    await button(/^提问/).tap();
    await page.getByText('AI 生成 · 待作者复核').waitFor();
    await page.getByText('全站剩余 0 / 50 次').waitFor();
    assert.ok(await button(/^提问/).isDisabled());
    await page.locator('summary').filter({ hasText: '视觉感知' }).tap();
    await button(/^查看节点/).tap();
    await page.getByRole('dialog', { name: '视觉感知' }).waitFor();
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(origin);
    await page.getByRole('link', { name: '探索知识星图' }).click();
    const canvas = page.locator('.celestial-dome canvas');
    await canvas.waitFor();
    const select = async (name: RegExp) => {
      const item = page.locator('.sky-access').getByRole('button', { name }).first();
      await item.focus();
      await item.press('Enter');
      await button(/^问 Kimi/).click();
      await page.getByText('全站剩余 0 / 50 次').waitFor();
      assert.ok(await button(/^提问/).isDisabled());
    };
    await select(/^桌面抓放$/);
    await page.keyboard.press('Escape');
    await select(/^关系：/);
    await page.locator('[data-reading-section="为什么相关"]').waitFor();
    await page.keyboard.press('Escape');
    for (const mode of ['折射', '色散', '星图全景']) {
      const action = page.locator('.workbench-action').filter({ hasText: mode });
      if (await action.isVisible()) await action.click();
      else {
        await page.locator('.workspace-tools summary').click();
        await page.locator('.workspace-tool-menu button').filter({ hasText: mode }).first().click();
      }
    }
    const box = await canvas.boundingBox();
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 95, y + 50, { steps: 12 });
    await page.mouse.up();
    assert.equal(requests, 1);
    assert.deepEqual(errors, []);
  });
