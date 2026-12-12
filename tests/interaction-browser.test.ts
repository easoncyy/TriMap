import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { example } from '../docs/trimap-v2/example.ts';

const modulePath = process.env.PLAYWRIGHT_MODULE_PATH;
if (process.env.TRIMAP_STUDY_BROWSER === '1')
  test('Atlas, Guided Journey, knowledge reading and research', async () => {
    assert.ok(modulePath, 'Set PLAYWRIGHT_MODULE_PATH to playwright/index.mjs');
    const { chromium } = await import(pathToFileURL(modulePath).href);
    const browser = await chromium.launch({ executablePath: process.env.STUDY_BROWSER || undefined });
    const base = process.env.TRIMAP_STUDY_ORIGIN || 'http://127.0.0.1:3215';
    const orbit = base + '/map/?atlas=g65';
    const origin = orbit + '&view=graph';
    const errors: string[] = [];
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(7000);
    page.on('pageerror', (e: Error) => errors.push(e.message));
    const click = (name: string) => page.getByRole('button', { name, exact: true }).first().click();
    const wait = (css: string) => page.locator(css).first().waitFor();
    const shot = async (name: string) => {
      if (process.env.STUDY_SHOTS)
        await page.screenshot({ path: process.env.STUDY_SHOTS + '/' + name + '.png' });
    };
    const key = (k: string) => page.keyboard.press(k);
    const lookup = async (query: string) => {
      await key('Control+k');
      await page.locator('#study-search').fill(query);
      await key('Enter');
    };
    const node = (id: string) => page.locator('.react-flow__node[data-id="' + id + '"]');
    const selected = async (id: string) => wait('[data-id="' + id + '"].selected');
    const position = () =>
      page
        .locator('.react-flow__viewport')
        .first()
        .evaluate((el: HTMLElement) => el.style.transform);
    try {
      await page.goto(base);
      await page.getByText('为什么机器人看得见杯子，却依然可能抓不稳它？', { exact: true }).waitFor();
      const published = await (await page.request.get(base + '/api/atlas?id=g65')).json();
      await page.waitForFunction((count: number) => document.querySelector('dd')?.textContent === String(count), published.nodes.length);
      await page.evaluate(() => document.fonts.ready);
      await shot('nebula-home');
      assert.ok(await page.getByRole('button', { name: '已开启减少动态' }).first().isDisabled());
      await page.getByRole('link', { name: '向下探索三张地图' }).click();
      await wait('#lenses:focus');
      await key('Tab');
      await wait('a[data-lens="domain"]:focus');
      await key('Tab');
      await wait('a[data-lens="ecology"][data-active="true"]');
      const latency = page.getByRole('slider', { name: '推理延迟' });
      const estimate = page.locator('output[for="inference"]');
      assert.equal(await estimate.textContent(), '20');
      await latency.press('End');
      assert.equal(await estimate.textContent(), '66');
      await latency.press('Home');
      assert.equal(await estimate.textContent(), '6');
      await page.getByRole('link', { name: '返回顶部' }).click();
      await wait('#top:focus');
      const clusters = page.locator('a[data-lens]');
      assert.deepEqual(await clusters.evaluateAll((els: HTMLAnchorElement[]) => els.map(a => {
        const q = new URL(a.href).searchParams;
        return [q.get('atlas'), q.get('lens'), q.get('focus')];
      })), [['g65', 'domain', 'task'], ['g65', 'ecology', 'lerobot'], ['g65', 'cognition', 'question']]);
      await page.setViewportSize({ width: 320, height: 720 });
      assert.ok(await clusters.locator('strong').evaluateAll((els: HTMLElement[]) => els.length === 3 &&
        els.every(el => el.offsetHeight < parseFloat(getComputedStyle(el).lineHeight) * 1.5 &&
          el.getBoundingClientRect().right <= innerWidth)));
      await shot('nebula-compact');
      await click('打开导航');
      await wait('#obs-nav');
      await key('Escape');
      assert.ok(await page.locator('#obs-nav').isHidden());
      assert.ok(await page.getByRole('button', {name: '打开导航'}).evaluate((el: HTMLElement) => el === document.activeElement));
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('link', { name: '探索知识星图' }).click();
      await page.waitForURL(/atlas=g65.*focus=task/);
      await wait('[data-station="task"][aria-current]');
      await shot('orbit-domain');
      await page.getByRole('button', {name:/生态地图/}).click();
      await wait('[data-station="lerobot"][aria-current]');
      await page.getByRole('button', {name:/认知地图/}).click();
      await wait('[data-station="question"][aria-current]');
      await page.getByRole('button', {name:/领域地图/}).click();
      const stage = page.locator('#atlas [role="group"]').first();
      await stage.focus();
      await key('ArrowRight');
      await wait('[data-station="vision"][aria-current]');
      await page.locator('[data-station="vision"]').click();
      await wait('dialog[open] h2:has-text("视觉感知")');
      await key('Escape');
      const sphere = await page.locator('[data-lunar=map]').boundingBox();
      const x = sphere.x + sphere.width / 2, y = sphere.y + sphere.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 265, y, {steps: 12});
      await page.mouse.up();
      await page.waitForURL(/focus=latency/);
      assert.equal(await page.locator('dialog[open]').count(),0);
      await page.reload();
      await wait('[data-station="latency"][aria-current]');
      await page.mouse.wheel(0,620);
      await page.waitForFunction(() => document.getElementById('atlas')!.getBoundingClientRect().top < -300);
      await page.mouse.wheel(0,-1100);
      await page.waitForFunction(() => document.getElementById('atlas')!.getBoundingClientRect().top > 100);
      await page.goto(orbit + '&journey=cup&step=2');
      await wait('[data-station="vision"][aria-current]');
      await click('退出路线');
      await page.goto(orbit + '&lens=domain&focus=task');
      await wait('[data-station="task"][aria-current]');
      await page.getByRole('link', {name:'关系图谱',exact:true}).click();
      console.log('lunar orbit, reader, deep links and continuous scrolling passed');
      await selected('task');
      await page.waitForTimeout(650);
      await shot('nebula-map');
      assert.ok(await page.locator('.graph-host').evaluate((host: HTMLElement) => {
        const layer = getComputedStyle(host, '::after');
        const boxes = Array.from(host.querySelectorAll('.graph-label[data-placed=true]'), el => el.getBoundingClientRect());
        return layer.backgroundImage.includes('veil.webp') && Number(layer.opacity) > .5 &&
          layer.animationName === 'none' && boxes.length > 1 &&
          boxes.every((r, i) => boxes.slice(i+1).every(s =>
            r.right <= s.left || r.left >= s.right || r.bottom <= s.top || r.top >= s.bottom));
      }), 'reduced motion keeps a static nebula and non-overlapping overview labels');
      const management = page.getByRole('button', { name: '图谱管理与分享' });
      await management.focus();
      await key('Enter');
      await wait('#atlas-options button:focus');
      await key('Escape');
      assert.ok(await management.evaluate((el: HTMLElement) => el === document.activeElement));
      const before = await position();
      await click('学习路线');
      await click('重新开始');
      await wait('[data-journey="journey-cup"]');
      await click('下一站');
      await selected('vision');
      await click('上一站');
      await selected('task');
      await click('退出路线');
      await selected('task');
      await page.waitForTimeout(500);
      assert.equal(await position(), before);
      await click('学习路线');
      await click('继续第 1 站');
      await click('下一站');
      await click('下一站');
      await selected('vision-object-detection');
      await shot('guided');
      await page.reload();
      await wait('[data-step="3"]');
      await selected('vision-object-detection');
      await click('下一站');
      await selected('app-evaluation');
      await wait('.lens-tab.active:has-text("认知地图")');
      await click('完成学习');
      await page.getByText('学习总结', { exact: true }).waitFor();
      await click('返回自由探索');
      await selected('task');
      console.log('journey and camera passed');
      await key('Meta+k');
      await page.locator('#study-search').fill('视觉');
      await key('ArrowDown');
      assert.equal(await page.locator('#study-search').getAttribute('aria-activedescendant'), 'result-1');
      await key('ArrowUp');
      await key('Escape');
      await page.locator('dialog[open]').waitFor({ state: 'hidden' });
      await lookup('目标检测');
      await selected('vision-object-detection');
      await wait('[data-reading-section="输入与输出"]');
      await click('全屏阅读');
      await wait('dialog[aria-label="全屏阅读"]');
      await shot('desktop');
      await key('Escape');
      await click('加入比较');
      await page.getByRole('combobox', { name: '对象 2' }).selectOption('vision-instance-segmentation');
      await wait('[data-compare] h3:has-text("共同关联节点")');
      await page.getByRole('combobox', { name: '对象 2' }).selectOption('vision');
      await click('移除对象 1');
      assert.equal(await page.getByRole('combobox', { name: '对象 1' }).inputValue(), '');
      await key('Escape');
      await key('Control+k');
      await wait('[data-study-result=node]');
      await key('Escape');
      console.log('keyboard, reading, comparison passed');
      for (const width of [1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 844 });
        await page.waitForTimeout(250);
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        const gear = await page.getByRole('button', { name: '图谱管理与分享' }).boundingBox();
        const search = await page.locator('[data-study-entry=search]').boundingBox();
        assert.ok(search && gear && search.x + search.width <= gear.x, 'search overlaps tools at ' + width);
        await shot('w' + width);
      }
      await page.setViewportSize({ width: 390, height: 844 });
      await click('展开全文与依据');
      await wait('.reading-full');
      const scroll = page.locator('.reading-full .detail-scroll');
      await page.waitForTimeout(250);
      await scroll.evaluate((el: HTMLElement) => (el.scrollTop = 330));
      await page.waitForTimeout(200);
      await shot('mobile');
      await click('返回摘要');
      await click('展开全文与依据');
      await page.waitForTimeout(250);
      assert.ok((await scroll.evaluate((el: HTMLElement) => el.scrollTop)) > 300);
      await click('返回摘要');
      await click('关闭详情');
      await selected('vision-object-detection');
      console.log('mobile passed');
      await page.goto(origin + '&journey=missing&step=40');
      await wait('[data-study-view=journeys]');
      await key('Escape');
      await page.goto(origin + '&journey=cup&step=2');
      await wait('[data-step="2"]');
      await click('退出路线');
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(origin + '&focus=task');
      await selected('task');
      await click('折射');
      await wait('[data-id="lerobot"]');
      await click('色散');
      await click('自动布局');
      await page.waitForTimeout(750);
      const drag = async (id: string) => {
        const n = node(id),
          box = await n.locator('.prism-shape,.mirror-shape').first().boundingBox();
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        assert.equal(await page.evaluate(([x, y]: number[]) =>
          document.elementFromPoint(x, y)?.closest('[data-id]')?.getAttribute('data-id'), [x, y]), id,
          'each visible object must receive drag events at its own center');
        const prior = await n.getAttribute('style');
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 42, y + 20, { steps: 12 });
        await page.mouse.up();
        await page.waitForTimeout(450);
        assert.notEqual(await n.getAttribute('style'), prior);
      };
      await drag('vision');
      const mirror = page.locator('.react-flow__node-mirror[data-id^="mirror:"]').first();
      const mirrorId = await mirror.getAttribute('data-id');
      const anchor = await node('vision').evaluate((el: HTMLElement) => el.style.transform);
      await drag(mirrorId);
      assert.equal(await node('vision').evaluate((el: HTMLElement) => el.style.transform), anchor);
      await mirror.locator('.mirror-shape').first().click({ force: true });
      await wait('[data-reading-section="为什么相关"]');
      console.log('canvas passed');
      const payload = await (await page.request.get(base + '/api/atlas?id=g65')).json();
      if (payload.research?.comparisons?.length) {
        await page.goto(origin + '&study=compare');
        const dialog = page.locator('dialog[open]');
        for (const pair of payload.research.comparisons) {
          await dialog.getByRole('button', { name: pair.title, exact: true }).click();
          assert.deepEqual(
            await dialog.locator('select').evaluateAll((els: HTMLSelectElement[]) => els.map((e) => e.value)),
            pair.nodeIds,
          );
        }
        await shot('six-pairs');
        await dialog.getByRole('button', { name: '研究中心' }).click();
        assert.equal(await dialog.locator('[data-research-record]').count(), payload.research.history.length);
        await dialog.locator('summary').filter({ hasText: '论文导读' }).click();
        assert.equal(await dialog.getByRole('button', { name: '阅读卡片', exact: true }).count(), 8);
        await dialog.locator('summary').filter({ hasText: '技术时间轴' }).click();
        assert.equal(await dialog.locator('details:has(summary:text("技术时间轴")) time').count(), 25);
        assert.equal(await dialog.getByRole('button', { name: '查看关系镜' }).count(), 10);
        await dialog.getByRole('button', { name: '实验室' }).click();
        await wait('[aria-label="光谱实验室"]');
        await page.waitForURL(/study=lab/);
        await page.reload();
        await wait('[aria-label="光谱实验室"]');
        await shot('laboratory');
        await key('Escape');
        console.log(
          'research packs passed',
          payload.research.comparisons.length,
          payload.research.history.length,
        );
      }
      const phone = await browser.newPage({
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'reduce',
      });
      phone.setDefaultTimeout(7000);
      phone.on('pageerror', (e: Error) => errors.push(e.message));
      // Begin on a child card to exercise implicit touch capture transfer.
      await phone.goto(orbit + '&lens=domain&focus=task');
      const card = await phone.locator('[data-station="vision"]').boundingBox();
      const finger = await phone.context().newCDPSession(phone);
      for (let step = 0; step <= 12; step++) {
        await finger.send('Input.dispatchTouchEvent', {
          type: step ? 'touchMove' : 'touchStart',
          touchPoints: [{ x: card.x + card.width / 2 - step * 10, y: card.y + card.height / 2 }],
        });
      }
      await finger.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await finger.detach();
      await phone.waitForURL(/focus=vision/);
      assert.equal(await phone.locator('dialog[open]').count(), 0);
      assert.ok(Math.abs((await phone.locator('#atlas').boundingBox()).y) < 2);
      for (const journey of payload.research.journeys) {
        await phone.goto(origin + '&journey=' + encodeURIComponent(journey.id));
        for (const [i, station] of journey.steps.entries()) {
          await phone.locator('[data-journey][data-step="' + (i + 1) + '"]').waitFor();
          await phone
            .locator('.selected[data-id="' + station.nodeId + '"]')
            .first()
            .waitFor();
          const name = i === journey.steps.length - 1 ? '完成学习' : '下一站';
          await phone.locator('[data-journey]').getByRole('button', { name, exact: true }).tap();
        }
        await phone.getByText('学习总结', { exact: true }).waitFor();
        await phone.getByText('返回自由探索', { exact: true }).tap();
      }
      await phone.goto(origin + '&journey=journey-pixels&step=3');
      await phone.locator('[data-step="3"]').waitFor();
      await phone.context().grantPermissions(['clipboard-read', 'clipboard-write']);
      await phone.getByRole('button', { name: '图谱管理与分享' }).tap();
      await phone.getByRole('button', { name: '复制链接', exact: true }).first().tap();
      await phone.waitForFunction(async () =>
        (await navigator.clipboard.readText()).includes('journey-pixels'),
      );
      const url = new URL(await phone.evaluate(() => navigator.clipboard.readText()));
      assert.equal(url.origin, new URL(origin).origin);
      assert.equal(url.searchParams.get('step'), '3');
      await page.goto(url.href);
      await wait('[data-journey="journey-pixels"][data-step="3"]');
      await phone.close();
      console.log('touch journeys and sharing passed');
      // Extend the intercepted response in this private browser only. No write to the service.
      await page.route(
        '**/api/atlas?*',
        async (route: { fetch: () => Promise<Response>; fulfill: (o: unknown) => Promise<void> }) => {
          const response = await route.fetch(),
            json = await response.json();
          const { extensions, ...research } = example;
          Object.assign(json.research, research);
          json.nodes.find((n: { id: string }) => n.id === 'task').extension = extensions![0].extension;
          json.research.history = [
            {
              id: 'rev-test',
              date: '2026-01-01',
              nodeIds: ['task', 'vision'],
              reason: '测试记录',
              reflection: '测试变化',
              next: '测试计划',
              review: '待作者复核',
              evidenceIds: ['ev-example'],
            },
          ];
          await route.fulfill({ response, json });
        },
      );
      await page.goto(origin + '&study=research');
      await wait('[data-research-record]');
      await page.getByLabel('按研究问题筛选').selectOption('rq-example');
      await page.locator('[data-research-record] button').filter({ hasText: '桌面抓放' }).click();
      await wait('button:has-text("取消高亮")');
      await selected('task');
      await click('取消高亮');
      await lookup('抓放任务');
      await wait('[data-reading-section="技术原理"]');
      await lookup('分阶段记录示例');
      await wait('[data-study-view=lab]');
      await key('Escape');
      await page.unrouteAll();
      await page.route(
        '**/api/atlas?*',
        async (route: { fetch: () => Promise<Response>; fulfill: (o: unknown) => Promise<void> }) => {
          const response = await route.fetch(),
            json = await response.json();
          await route.fulfill({ response, json: { ...json, nodes: [], relations: [], research: undefined } });
        },
      );
      await page.goto(origin + '&study=journeys');
      await wait('p:has-text("没有完整的学习路线")');
      assert.deepEqual(errors, []);
    } finally {
      await browser.close();
    }
  });

if (process.env.TRIMAP_STUDY_BROWSER === '1')
  test('Moon responds to horizontal mouse travel without a press and respects reduced motion', async () => {
    assert.ok(modulePath, 'Set PLAYWRIGHT_MODULE_PATH to playwright/index.mjs');
    const { chromium } = await import(pathToFileURL(modulePath).href);
    const browser = await chromium.launch({ executablePath: process.env.STUDY_BROWSER || undefined });
    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
      page.setDefaultTimeout(7000);
      await page.goto(process.env.TRIMAP_STUDY_ORIGIN || 'http://127.0.0.1:3215');
      const moon = page.locator('[data-lunar=hero][data-ready]');
      await moon.locator('canvas').waitFor();
      await page.locator('section[aria-labelledby=home-heading] > div[aria-hidden=true][hidden]').waitFor({
        state: 'attached',
      });
      const box = await moon.boundingBox();
      assert.ok(box);
      const move = (fraction: number, steps = 1) =>
        page.mouse.move(box.x + fraction * box.width, box.y + box.height / 2, { steps });
      const angle = async () => Number(await moon.getAttribute('aria-valuenow'));
      const expectAngle = (target: number) =>
        page.waitForFunction((expected: number) => {
          const value = Number(document.querySelector('[data-lunar=hero]')?.getAttribute('aria-valuenow'));
          return Math.abs(((value - expected + 540) % 360) - 180) < 4;
        }, target);
      await move(0.25);
      const initial = await angle();
      await move(0.75, 10);
      await expectAngle(initial + 92);
      await move(0.25, 10);
      await expectAngle(initial);

      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.getByRole('button', { name: '已开启减少动态' }).first().waitFor();
      const frozen = await angle();
      await move(0.75, 12);
      assert.equal(await angle(), frozen);
      await moon.press('Home');
      await expectAngle(0);
      await moon.press('ArrowRight');
      await expectAngle(15);
    } finally {
      await browser.close();
    }
  });
