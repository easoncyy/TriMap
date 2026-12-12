import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

if (process.env.TRIMAP_STUDY_BROWSER === '1') {
  for (const policy of ['no-user-gesture-required', 'user-gesture-required']) {
    test('Soundtrack playback with ' + policy, async () => {
      const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;
      assert.ok(modulePath, 'Set PLAYWRIGHT_MODULE_PATH to playwright/index.mjs');
      const { chromium } = await import(pathToFileURL(modulePath).href);
      const browser = await chromium.launch({
        executablePath: process.env.STUDY_BROWSER || undefined,
        // Silence the browser output without muting the track and bypassing autoplay policy.
        args: ['--mute-audio', '--autoplay-policy=' + policy],
      });
      try {
        const context = await browser.newContext({ reducedMotion: 'reduce' });
        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        const control = (state: string) => page.locator('header [data-music="' + state + '"]:visible').first();
        const audio = page.locator('audio');
        const playing = async () => {
          await control('playing').waitFor();
          assert.equal(await audio.count(), 1);
          const start = await audio.evaluate((a: HTMLAudioElement) => a.currentTime);
          await page.waitForFunction((from: number) => {
            const a = document.querySelector('audio');
            return a && a.loop && !a.paused && !a.muted && a.volume > 0 && a.currentTime > from + 0.1;
          }, start);
        };
        await page.goto(process.env.TRIMAP_STUDY_ORIGIN || 'http://127.0.0.1:3215');
        if (policy === 'user-gesture-required') {
          await control('blocked').waitFor();
          await page.locator('#home-heading').click();
        }
        await playing();
        await page.locator('[data-station][aria-current]').waitFor();
        const player = await audio.elementHandle();
        if (policy === 'user-gesture-required') {
          await page.setViewportSize({ width: 390, height: 844 });
          await page.getByRole('button', { name: '打开导航' }).click();
        }
        await page.locator('#obs-nav').getByRole('link', { name: '实验室' }).click();
        await page.locator('dialog[open] [data-music=playing]').first().waitFor();
        await page.getByRole('link', { name: '返回首页' }).click();
        await page.locator('#top:focus').waitFor();
        assert.ok(await player.evaluate((a: HTMLAudioElement) => a === document.querySelector('audio') && !a.paused));
        await control('playing').click();
        await control('off').waitFor();
        await page.waitForFunction(() => document.querySelector('audio')?.paused);
        await page.reload();
        await control('off').waitFor();
        await page.locator('#home-heading').click();
        assert.ok(await audio.evaluate((a: HTMLAudioElement) => a.paused));
        // Muting this visit must not disable music on a fresh visit in the same browser.
        const fresh = await context.newPage();
        fresh.setDefaultTimeout(8000);
        await fresh.goto(page.url());
        if (policy === 'user-gesture-required') {
          await fresh.locator('#top > header [data-music=blocked]').waitFor();
          await fresh.locator('#home-heading').click();
        }
        await fresh.locator('#top > header [data-music=playing]').waitFor();
        await fresh.waitForFunction(() => (document.querySelector('audio')?.currentTime ?? 0) > 0.1);
        await fresh.close();
        await page.bringToFront();
        assert.ok(await audio.evaluate((a: HTMLAudioElement) => a.paused));
        await control('off').click();
        await playing();
      } finally {
        await browser.close();
      }
    });
  }
}
