import assert from 'node:assert/strict';
import AxeBuilder from '@axe-core/playwright';
import { chromium } from 'playwright';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
const server = spawn(process.execPath, ['server.ts'], {
  env: {
    ...process.env,
    PORT: '4372',
    VOICEPRESS_HOST: '127.0.0.1',
    NODE_ENV: 'production',
    GEMINI_API_KEY: ' ',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((resolve) => server.stdout.once('data', resolve));
const browser = await chromium.launch({ channel: 'chrome', args: [] });
try {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const page = await context.newPage();
  const fixture = await context.newPage();
  await fixture.setContent('<p>Voicepress PDF test</p>');
  const pdf = await fixture.pdf();
  await fixture.close();
  const pcm = Buffer.alloc(48044);
  pcm.write('RIFF');
  pcm.writeUInt32LE(48036, 4);
  pcm.write('WAVEfmt ', 8);
  pcm.writeUInt32LE(16, 16);
  pcm.writeUInt16LE(1, 20);
  pcm.writeUInt16LE(1, 22);
  pcm.writeUInt32LE(24000, 24);
  pcm.writeUInt32LE(48000, 28);
  pcm.writeUInt16LE(2, 32);
  pcm.writeUInt16LE(16, 34);
  pcm.write('data', 36);
  pcm.writeUInt32LE(48000, 40);
  for (let i = 0; i < 24000; i++)
    pcm.writeInt16LE(
      Math.round(
        Math.sin(i * 0.06) *
          5000 *
          (0.05 + 0.95 * Math.abs(Math.sin(i / 3000)) ** 2) *
          (0.6 + 0.4 * Math.cos(i / 1010)),
      ),
      44 + i * 2,
    );
  let failOnce = false;
  const requests = [];
  await page.route('**/api/**', (r) => {
    requests.push(r.request().postDataJSON());
    if (failOnce) {
      failOnce = false;
      return r.fulfill({ status: 429, json: { error: 'Quota test' } });
    }
    return r.fulfill({
      json: r.request().url().endsWith('/write')
        ? { text: 'Revised copy.' }
        : { audioBase64: pcm.toString('base64'), mimeType: 'audio/wav', model: 'gemini-3.8-flash-tts' },
    });
  });
  const button = (name) => page.getByRole('button', { name, exact: true }).first();
  const click = (name) => button(name).click();
  const snap = async (name) => page.screenshot({ path: dir + name + '.png', fullPage: false });
  const axe = async () =>
    assert.deepEqual(
      (await new AxeBuilder({ page }).analyze()).violations.map((x) => [
        x.id,
        x.nodes.length,
        x.nodes.map((n) => n.target).join(','),
      ]),
      [],
    );

  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !m.text().includes('429')) errors.push(m.text());
  });
  page.setDefaultTimeout(15000);
  const dir = 'output/playwright/';
  fs.mkdirSync(dir, { recursive: true });
  await page.goto('http://127.0.0.1:4372/', { waitUntil: 'domcontentloaded' });
  await page.locator('main').waitFor();

  page.setDefaultTimeout(5000);
  const editor = page.locator('#narrator-article-text');
  await editor.fill('Isang gabi, may narinig akong katok. Pagbukas ng pinto, walang tao.');
  await page.locator('#episode-title').fill('Ang huling katok');
  await page.locator('#episode-title').blur();
  await page.locator('#narrator-language').selectOption('fil');
  await page.getByLabel('Emotion · AI direction').selectOption('Storytelling');
  for (const width of [1440, 768, 360, 320]) {
    await page.setViewportSize({ width, height: 950 });
    await page.screenshot({
      path: dir + (process.argv[2] || 'studio') + width + '.png',
      fullPage: true,
      timeout: 7000,
    });
    console.log(width, await page.evaluate(() => document.body.scrollWidth));
  }
  await page.setViewportSize({ width: 1440, height: 1000 });
  await axe();
  await click('Focus mode');
  await page.keyboard.press('Escape');
  if (await button('Exit focus mode').isVisible()) await click('Exit focus mode');
  await click('Hide voice settings');
  await click('Show voice settings');

  await click('Import');
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'sample.pdf', mimeType: 'application/pdf', buffer: pdf });
  await page.getByText('Voicepress PDF test', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('Generate separate clips').click();
  await click('Generate Speech');
  await button('Timeline').waitFor();
  assert.equal(requests.length, 2);
  await click('Play audio');
  await page.waitForTimeout(250);
  await click('Pause audio');
  await click('Timeline');
  await button('Split').click();
  await click('Undo');
  await click('Redo');
  await page.getByText('Regenerate selected speech').click();
  await page.getByLabel('Replacement sentence').fill('Subukan natin.');
  await click('Regenerate clip with Gemini');
  await button('Undo').waitFor();
  await page.getByText('Regenerate selected speech').click();
  assert.equal(requests.length, 3);
  await click('Undo');
  await page.getByText('Music, levels & transitions').click();
  await page
    .locator('dialog input[type=file]')
    .setInputFiles({ name: 'music.wav', mimeType: 'audio/wav', buffer: pcm });
  await button('Remove music').waitFor();
  await page.getByText('Music, levels & transitions').click();
  await click('Preview mix');
  await button('Save mix as new take').waitFor();
  await snap('timeline');
  await click('Save mix as new take');
  await page.locator('dialog').waitFor({ state: 'hidden' });
  for (const label of ['WAV audio', 'MP3 audio', 'SRT subtitles', 'WebVTT captions']) {
    await click('Export audio and captions');
    const [d] = await Promise.all([
      page.waitForEvent('download'),
      page.getByText(label, { exact: true }).first().click(),
    ]);
    console.log(d.suggestedFilename(), fs.statSync(await d.path()).size);
  }
  await click('AI tools & templates');
  await page.locator('dialog select').first().selectOption('Horror stories');
  await snap('writing');
  await click('Generate suggestion with Gemini');
  await click('Apply to script');
  assert.equal(await editor.inputValue(), 'Revised copy.');
  await page.keyboard.press('Control+s');
  await click('Versions');
  await snap('history');
  await page.keyboard.press('Escape');
  await click('Chapters');
  await click('Auto-split script');
  failOnce = true;
  await click('Generate All');
  await page
    .getByRole('button', { name: /^Retry / })
    .first()
    .click();
  await page.getByText('Ready', { exact: true }).first().waitFor();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: /^Saved/ })
    .first()
    .click();
  await click('Manage');
  await click('Duplicate');
  await page
    .getByText(/Ang huling katok .copy./)
    .first()
    .waitFor();
  const [file] = await Promise.all([page.waitForEvent('download'), click('Back up library')]);
  await page.locator('input[type=file]').setInputFiles(await file.path());
  await page.waitForFunction(
    () => JSON.parse(localStorage.getItem('voicepress.episodes.v1')).length === 4,
  );
  await snap('library');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Ang huling katok', exact: true }).first().click();
  await button('Timeline').waitFor();
  await click('Chapters (1)');
  await page.getByText('Ready', { exact: true }).first().waitFor();
  await page.keyboard.press('Escape');
  await page
    .getByRole('button', { name: /^Saved/ })
    .first()
    .click();
  await click('Voice Guide');
  await click('Favorite Kore');
  await click('Compare');
  await snap('voices');
  await click('Studio');
  await page.locator('#studio-mode-tab-podcast').click();
  await click('+ Add speaker');
  await page.getByLabel('Speaker for line 1').selectOption('C');
  await page.locator('#host-name-C').fill('Andrea');
  await page.getByLabel(/Dialogue line 1/).fill('Hello there.');
  await page.getByLabel(/Dialogue line 2/).fill('Good morning.');
  await page.getByText('Add turn', { exact: true }).click();
  await page.getByLabel(/Dialogue line 3/).fill('Welcome!');
  await page.getByLabel('Speaker for line 3').selectOption('A');
  await click('Generate Dialogue Audio');
  await page.waitForTimeout(500);
  assert.deepEqual(
    requests.slice(-3).map((r) => r.voice),
    ['Charon', 'Puck', 'Kore'],
  );
  console.log('three voices verified');
  await snap('dialogue');
  await click('Studio settings');
  await click('dark');
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.scrollTo(0, 0));
  await snap('dark');
  await axe();
  for (const width of [320, 360, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(120);
    assert.equal(await page.evaluate(() => document.body.scrollWidth), width);
    if (width === 360) await snap('dialogue-mobile');
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  await click('Studio settings');
  await click('light');
  await page.keyboard.press('Escape');
  for (const path of [
    '/',
    '/dialogue',
    '/voices',
    '/saved',
    '/sitemap',
    '/robots.txt',
    '/sitemap.xml',
  ]) {
    const res = await page.goto('http://127.0.0.1:4372' + path, { waitUntil: 'domcontentloaded' });
    assert.equal(res.status(), 200);
    if (path.includes('.')) continue;
    await page.locator('main').waitFor();
    for (const width of [320, 360, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 850 });
      const extra = await page.evaluate(() => document.body.scrollWidth - innerWidth);
      assert.ok(extra <= 0, path + ' overflow at ' + width);
    }
  }
  console.log('routes checked');
  const pwa = await browser.newContext();
  const offline = await pwa.newPage();
  await offline.goto('http://127.0.0.1:4372/', { waitUntil: 'domcontentloaded' });
  await offline.evaluate(() =>
    Promise.race([
      navigator.serviceWorker.ready.then(() => true),
      new Promise((_, fail) => setTimeout(() => fail(Error('Service worker did not start')), 12000)),
    ]),
  );
  const legacy = await page.evaluate(() => {
    const project = JSON.parse(localStorage.getItem('voicepress.episodes.v1')).find(
      (x) => x.hosts.length === 2,
    );
    delete project.narrator.emotion;
    project.narrator.language = 'en-US';
    return { ...project, title: 'Legacy pair', id: 'ep-legacy-1', hasAudio: false, mode: 'podcast' };
  });
  await offline.evaluate(
    (project) => localStorage.setItem('voicepress.episodes.v1', JSON.stringify([project])),
    legacy,
  );
  await pwa.setOffline(true);
  await offline.reload({ waitUntil: 'domcontentloaded' });
  await offline.locator('main').waitFor();
  await offline
    .getByRole('button', { name: /^Saved/ })
    .first()
    .click();
  await offline.getByRole('button', { name: 'Legacy pair', exact: true }).click();
  await offline.locator('#host-name-A').waitFor();
  assert.equal(await offline.locator('#host-name-B').inputValue(), legacy.hosts[1].name);
  console.log('PWA offline shell and legacy pair verified');
  assert.deepEqual(errors, []);
} finally {
  server.kill();
  await browser.close();
}
