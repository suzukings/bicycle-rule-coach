// Run from the project with Node + Playwright. BRC_CHROMIUM can specify a
// browser. BRC_MODEL_DIR can supply the original model/JS/WASM, as in ride-browser.
// For a first-two-chapter render only, set BRC_TEST_CLIP to that file path.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const root = path.resolve(__dirname, '..');
const clip = process.env.BRC_TEST_CLIP;
const prefix = '/bicycle-rule-coach/';
const mime = { '.js':'text/javascript', '.mjs':'text/javascript', '.html':'text/html; charset=utf-8',
  '.css':'text/css', '.json':'application/json', '.wasm':'application/wasm', '.svg':'image/svg+xml',
  '.mp4':'video/mp4', '.jpg':'image/jpeg', '.webmanifest':'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname;
  const file = path.resolve(root, name.slice(prefix.length));
  if (!name.startsWith(prefix) || !file.startsWith(root + path.sep)) return res.writeHead(403).end();
  const src = clip && name.endsWith('Bicycle_Rule_Coach_3D.mp4') ? clip : file;
  try {
    const { size } = await fs.promises.stat(src);
    const headers = { 'Content-Type': mime[path.extname(src)] || 'application/octet-stream', 'Accept-Ranges': 'bytes' };
    const range = req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
    const start = range ? Number(range[1]) : 0;
    const end = Math.min(size - 1, Number(range?.[2] || size - 1));
    if (start > end) return res.writeHead(416).end();
    if (range) headers['Content-Range'] = 'bytes ' + start + '-' + end + '/' + size;
    headers['Content-Length'] = end - start + 1;
    res.writeHead(range ? 206 : 200, headers);
    const stream = fs.createReadStream(src, { start, end });
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch { res.writeHead(404).end(); }
});
async function seek(video, time) {
  await video.evaluate((v, t) => new Promise(resolve => {
    v.pause();
    v.addEventListener('seeked', () => resolve(), {once:true});
    v.currentTime = t;
  }), time);
}
async function exercise(browser, base, width, height, lang) {
  const page = await browser.newPage({ viewport: {width, height}, hasTouch:true, serviceWorkers:'block' });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let block = false;
  const network = [];
  page.on('request', req => network.push(req.url()));
  for (const pattern of ['https://cdn.jsdelivr.net/**', 'https://storage.googleapis.com/**']) {
    await page.route(pattern, async route => {
      if (block) return route.abort();
      if (!process.env.BRC_MODEL_DIR) return route.continue();
      const name = path.basename(new URL(route.request().url()).pathname);
      await route.fulfill({ contentType: mime[path.extname(name)] || 'application/octet-stream',
        headers: { 'access-control-allow-origin':'*' },
        body: await fs.promises.readFile(path.join(process.env.BRC_MODEL_DIR, name)) });
    });
  }
  const home = lang === 'ja' ? 'index.html' : 'en.html';
  await page.goto(base + home);
  await page.locator('#film-link').click();
  await page.locator('#chapters button').first().waitFor();
  const video = page.locator('video');
  const review = page.locator('#review');
  const results = page.locator('#status[data-elapsed-ms]');
  const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  assert.ok(await fits());
  assert.equal(await page.locator('html').getAttribute('lang'), lang);
  assert.equal(await page.locator('#chapters button').count(), 6);
  assert.equal(await review.isDisabled(), true);
  assert.equal(await video.evaluate(v => v.paused), true);
  assert.ok(!network.some(url => /tf\.min\.js|model\.json|\.blend$/.test(url)));
  if (process.env.BRC_SHOTS) await page.screenshot({path:path.join(process.env.BRC_SHOTS, 'training-' + width + '.png'), fullPage:true});
  // Jump from zero metadata to the second chapter and check every chapter link.
  const startSecs = [0, 9, 24, 33, 41, 48];
  for (const i of clip ? [1, 0] : [1, 2, 3, 4, 5, 0]) {
    await page.locator('#chapters button').nth(i).click();
    await page.waitForFunction(n => {
      const v = document.querySelector('video');
      return !v.paused && !v.seeking && v.currentTime >= n && v.currentTime < n + 3 && v.readyState >= 2;
    }, startSecs[i]);
    await page.locator('#play').click();
    assert.equal(await video.evaluate(v => v.paused), true);
    assert.equal(await page.locator('#chapters button').nth(i).getAttribute('aria-current'), 'true');
    assert.ok(await fits());
  }
  if (!clip) {
    assert.ok(Math.abs(await video.evaluate(v => v.duration) - 60) < 0.1);
    await seek(video, 58);
    assert.ok(await review.isDisabled());
    assert.equal(await page.locator('#chapters [aria-current]').count(), 0);
  }
  await seek(video, 4.05);
  assert.ok(!network.some(url => /tf\.min\.js|model\.json/.test(url)));
  if (width === 320) {
    block = true;
    await review.click();
    await page.waitForFunction(() => /解析できません|unavailable/.test(document.querySelector('#status').textContent));
    assert.ok(await results.count() === 0);
    block = false;
  }
  await review.click();
  await results.waitFor({timeout:60000});
  assert.ok(Number(await results.getAttribute('data-elapsed-ms')) > 0);
  assert.ok(await video.evaluate(v => v.paused));
  assert.match(await results.textContent(), /4\.05/);
  assert.ok(await page.locator('#findings li').count() >= 1);
  assert.ok(await page.locator('#boxes').isVisible());
  if (process.env.BRC_SHOTS) await page.screenshot({path:path.join(process.env.BRC_SHOTS, 'training-result-' + width + '.png'), fullPage:true});
  await page.locator('#language').click();
  assert.equal(await page.locator('html').getAttribute('lang'), lang === 'ja' ? 'en' : 'ja');
  assert.match(await results.textContent(), /4\.05/);
  assert.ok(await fits());
  await page.locator('#language').click();
  await page.locator('#play').click();
  await page.waitForFunction(() => !document.querySelector('video').paused);
  assert.equal(await results.count(), 0);
  assert.ok(await page.locator('#boxes').isHidden());
  await seek(video, 16.05);
  await review.click();
  await results.waitFor();
  const second = await page.locator('#findings').textContent();
  await seek(video, 20.05);
  assert.equal(await results.count(), 0);
  await page.locator('#play').click();
  await page.waitForFunction(() => !document.querySelector('video').paused);
  await review.click();
  await results.waitFor();
  assert.ok(await video.evaluate(v => v.paused));
  assert.ok(await fits());
  const third = await page.locator('#findings').textContent();
  assert.equal(await video.evaluate(v => v.controls), false);
  await review.click();
  assert.equal(await video.evaluate(v => v.controls), true);
  assert.equal(await results.count(), 0);
  // Seek while a run is pending. Old boxes cannot be shown on a new frame.
  await page.evaluate(() => {
    document.querySelector('#review').click();
    document.querySelector('video').currentTime = 5;
  });
  await page.waitForFunction(() => !document.querySelector('#review').disabled);
  assert.equal(await results.count(), 0);
  assert.ok(await page.locator('#boxes').isHidden());
  await page.locator('#transcript summary').click();
  await page.locator('#lines button').first().waitFor();
  assert.equal(await page.locator('#lines button').count(), 14);
  assert.match(await page.locator('#lines button').first().textContent(), lang === 'ja' ? /歩行者/ : /walking/);
  await page.locator('#lines button').nth(2).click();
  await page.waitForFunction(() => {
    const video = document.querySelector('video');
    return !video.paused && !video.seeking && video.currentTime >= 9 && video.currentTime < 13;
  });
  assert.ok(await fits());
  assert.deepEqual(errors, []);
  assert.ok(!network.some(url => /\.blend$/.test(url)));
  console.log(JSON.stringify({lang, width, height, clip:clip ? 'first-two' : 'full', second, third, ui:'pass'}));
  await page.close();
}
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port + prefix;
  let browser;
  try {
    browser = await chromium.launch({executablePath:process.env.BRC_CHROMIUM, args:['--disable-gpu']});
    for (const [width, height, lang] of [[320,568,'ja'],[375,667,'en'],[667,375,'ja'],[1280,800,'en']]) {
      await exercise(browser, base, width, height, lang);
    }
  } finally { await browser?.close(); server.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
