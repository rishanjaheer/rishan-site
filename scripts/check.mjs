// End-to-end check with Playwright. Serves the site, drives it in Chromium,
// asserts behaviour and saves screenshots to .taste-skill/shots/.
//   node scripts/check.mjs            all checks + screenshots
//   node scripts/check.mjs --quick    checks only, no screenshot sweep
import { chromium } from 'playwright';
import http from 'node:http';
import { readFile, mkdir, rm } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, '.taste-skill/shots');
const quick = process.argv.includes('--quick');
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml' };

const server = http.createServer(async (req, res) => {
  let path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (path.endsWith('/')) path += 'index.html';
  try {
    const body = await readFile(join(ROOT, path));
    res.writeHead(200, { 'content-type': TYPES[extname(path)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}`;

const results = [];
const check = (name, ok, detail = '') => { results.push({ name, ok, detail }); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...opts });
  const page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', e => page.errors.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') page.errors.push(m.text()); });
  return { ctx, page };
}
const clockText = page => page.locator('.site-head [data-clock]').textContent();

// 1. The clock turns on the minute, with no delay.
{
  const { ctx, page } = await newPage();
  await page.clock.install({ time: new Date('2026-11-27T15:44:58.000-05:00') });
  await page.goto(`${BASE}/?splash=0`);
  const before = await clockText(page);
  await page.clock.runFor(1100);              // 15:44:59.1
  const still = await clockText(page);
  await page.clock.runFor(1000);              // 15:45:00.1
  const after = await clockText(page);
  check('clock shows the time on load', before === '3:44 pm', before);
  check('clock holds until the minute', still === '3:44 pm', still);
  check('clock turns within 0.1s of the minute', after === '3:45 pm', after);
  await page.clock.runFor(60_000);
  check('clock keeps ticking', (await clockText(page)) === '3:46 pm', await clockText(page));
  await ctx.close();
}

// 2. Splash on a fresh visit: covers, then lifts away completely.
{
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/`);
  const frames = [150, 700, 1500, 2000, 2400, 3200];
  let t0 = Date.now(), shown = false;
  for (const [i, at] of frames.entries()) {
    await sleep(Math.max(0, at - (Date.now() - t0)));
    if (i === 1) shown = await page.locator('.curtain').isVisible();
    if (!quick) await page.screenshot({ path: join(OUT, `splash-${String(at).padStart(4, '0')}ms.png`) });
  }
  const gone = !(await page.evaluate(() => document.documentElement.classList.contains('splash')));
  const splashTime = await page.locator('[data-clock-short]').textContent();
  check('splash shows on a fresh visit', shown);
  check('splash shows the real time', /^\d{1,2}:\d{2}$/.test(splashTime), splashTime);
  check('splash is gone within 3.2s', gone);
  const opacity = await page.locator('h1').evaluate(el => getComputedStyle(el).opacity);
  check('content is visible after splash', opacity === '1', opacity);

  // 3. Moving between pages does not replay the splash.
  await page.click('.site-head a[href="projects/"]');
  await page.waitForURL('**/projects/');
  const replay = await page.evaluate(() => document.documentElement.classList.contains('splash'));
  check('no splash when moving between pages', !replay);
  await sleep(1800);
  const fcp = await page.evaluate(() => performance.getEntriesByType('paint').find(e => e.name === 'first-contentful-paint')?.startTime ?? -1);
  check('next page paints quickly after a click', fcp >= 0 && fcp < 1200, `${Math.round(fcp)}ms`);
  // 4. Reload replays it.
  await page.reload();
  await sleep(300);
  const onReload = await page.evaluate(() => document.documentElement.classList.contains('splash'));
  check('splash shows on reload', onReload);
  check('no script errors', page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
}

// 5. Reduced motion: no splash, everything visible at once.
{
  const { ctx, page } = await newPage({ reducedMotion: 'reduce' });
  await page.goto(`${BASE}/`);
  await sleep(200);
  const splash = await page.evaluate(() => document.documentElement.classList.contains('splash'));
  const opacity = await page.locator('.ledger li').first().evaluate(el => getComputedStyle(el).opacity);
  check('reduced motion: no splash', !splash);
  check('reduced motion: content visible immediately', opacity === '1', opacity);
  await ctx.close();
}

// 6. Without JavaScript the page is complete.
{
  const { ctx, page } = await newPage({ javaScriptEnabled: false });
  await page.goto(`${BASE}/`);
  const splashVisible = await page.locator('.curtain').isVisible();
  const opacity = await page.locator('h1').evaluate(el => getComputedStyle(el).opacity);
  check('no-JS: splash never shows', !splashVisible);
  check('no-JS: content visible', opacity === '1');
  await ctx.close();
}

// 7. Layout at every width and several times of day.
const widths = [[1440, 900, 'desktop'], [768, 1024, 'tablet'], [390, 844, 'mobile']];
const times = quick ? ['13:00'] : ['03:40', '07:20', '13:00', '18:20', '20:10'];
for (const path of ['/', '/projects/']) {
  for (const [w, h, name] of widths) {
    const { ctx, page } = await newPage({ viewport: { width: w, height: h } });
    for (const t of times) {
      await page.goto(`${BASE}${path}?splash=0&t=${t}`);
      await sleep(1800);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (t === times[0]) check(`${path} ${name}: no sideways scroll`, overflow <= 0, `${overflow}px`);
      const headOk = await page.evaluate(() => {
        const r = [...document.querySelectorAll('.site-head > *')].map(e => e.getBoundingClientRect());
        return r.length < 2 || r[0].right <= r[1].left;
      });
      if (t === times[0]) check(`${path} ${name}: header items don't collide`, headOk);
      if (!quick) {
        const slug = `${path === '/' ? 'home' : 'projects'}-${name}-${t.replace(':', '')}`;
        await page.screenshot({ path: join(OUT, `${slug}-fold.png`) });
        if (t === '13:00') await page.screenshot({ path: join(OUT, `${slug}-full.png`), fullPage: true });
      }
    }
    check(`${path} ${name}: no script errors`, page.errors.length === 0, page.errors.join(' | '));
    await ctx.close();
  }
}

await browser.close();
server.close();

let failed = 0;
for (const r of results) {
  if (!r.ok) failed++;
  console.log(`${r.ok ? 'PASS' : 'FAIL'}  ${r.name}${r.detail ? `  (${r.detail})` : ''}`);
}
if (!quick) console.log(`\nscreenshots: ${OUT}`);
console.log(failed ? `\n${failed} FAILED` : '\nALL PASS');
process.exit(failed ? 1 : 0);
