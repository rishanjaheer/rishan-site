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
  await page.clock.install({ time: new Date('2026-11-27T15:44:30.000-05:00') });
  await page.goto(`${BASE}/?splash=0`);
  await page.clock.pauseAt(new Date('2026-11-27T15:44:58.000-05:00'));
  const before = await clockText(page);
  await page.clock.runFor(1100);              // 15:44:59.1
  const still = await clockText(page);
  await page.clock.runFor(1000);              // 15:45:00.1
  const after = await clockText(page);
  check('clock shows the time on load', before === '3:44 pm', before);
  check('clock holds until the minute', still === '3:44 pm', still);
  check('clock turns within 0.1s of the minute', after === '3:45 pm', after);
  const cards = () => page.locator('.flip .card').evaluateAll(cs => cs.filter(c => !c.hidden).map(c => ({
    top: c.querySelector('.top span').textContent, bottom: c.querySelector('.bottom span').textContent, flipping: c.classList.contains('flipping') })));
  const mid = await cards();
  check('flip clock: new digit on top, mid-flip', mid[2].top === '5' && mid[2].bottom === '4' && mid[2].flipping && mid[3].top === '0' && mid[4].top === '0', JSON.stringify(mid.slice(2, 5)));
  check('flip clock: unchanged cards stay still', !mid[0].flipping && !mid[1].flipping );
  await page.clock.runFor(800);
  const end = await cards();
  check('flip clock: settles on the new time', end.map(c => c.top).join('') + (await page.locator('.flip .ampm').textContent()) === '34500pm' && end.every(c => c.top === c.bottom && !c.flipping), end.map(c => c.top).join(''));
  await page.clock.runFor(60_000);
  check('clock keeps ticking', (await clockText(page)) === '3:46 pm', await clockText(page));
  await ctx.close();
}

// 2. Splash on a fresh visit: covers, then lifts away completely.
{
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/`);
  const frames = [300, 900, 1500, 2100, 2500, 2800, 3600];
  let t0 = Date.now(), shown = false;
  for (const [i, at] of frames.entries()) {
    await sleep(Math.max(0, at - (Date.now() - t0)));
    if (i === 1) shown = await page.locator('.curtain').isVisible();
    if (!quick) await page.screenshot({ path: join(OUT, `splash-${String(at).padStart(4, '0')}ms.png`) });
  }
  const gone = !(await page.evaluate(() => document.documentElement.classList.contains('splash')));
  check('splash shows on a fresh visit', shown);
  check('splash shows the logo', await page.locator('.curtain .splash-mark').count() === 1);
  const logoOpacity = await page.locator('.logo').evaluate(el => getComputedStyle(el).opacity);
  check('header logo is there once the splash lands', logoOpacity === '1', logoOpacity);
  check('splash is gone within 3.6s', gone);
  await sleep(900); // let the entrance finish settling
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
  // 4b. Clicking the logo plays it again, like a first visit.
  await sleep(3800);
  await page.click('.logo');
  await page.waitForURL(u => !u.pathname.includes('projects'));
  await sleep(300);
  const onLogo = await page.evaluate(() => document.documentElement.classList.contains('splash'));
  check('clicking the logo replays the splash', onLogo);
  await sleep(3800);
  await page.click('.site-head a[href="projects/"]');
  await page.waitForURL('**/projects/');
  await sleep(300);
  check('...but only that once', !(await page.evaluate(() => document.documentElement.classList.contains('splash'))));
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

// 6a. Logo, links and the glass earth.
{
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/?splash=0&t=13:00`);
  await sleep(1500);
  const sun = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--sun').trim());
  check('logo: sun sits at the hour (13:00 → 15deg)', sun === '15.00deg', sun);
  check('logo: has an accessible name', (await page.locator('.logo').getAttribute('aria-label')) === 'Rishan Jaheer, home');
  for (const path of ['/', '/projects/']) {
    await page.goto(`${BASE}${path}?splash=0`);
    const bad = await page.evaluate(() => [...document.querySelectorAll('a[href^="http"]')]
      .filter(a => a.target !== '_blank' || !/noopener/.test(a.rel)).map(a => a.href));
    check(`${path}: external links open in a new tab`, bad.length === 0, bad.join(' '));
  }
  // the globe: on, turning clockwise as you scroll down, back as you scroll up
  await page.goto(`${BASE}/projects/?splash=0&t=13:00`);
  await page.waitForFunction(() => window.__earth && document.querySelector('.globe.on.shown'), null, { timeout: 15000 });
  await sleep(1200);
  const s0 = await page.evaluate(() => ({ ...window.__earth }));
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 900);
  await sleep(2500);
  const s1 = await page.evaluate(() => ({ ...window.__earth, scroll: scrollY }));
  check('globe: scrolling down turns it clockwise', s1.angle < s0.angle - 0.3, `${s0.angle.toFixed(2)} → ${s1.angle.toFixed(2)}`);
  check('globe: it travels down as you scroll', s1.y > s0.y + 20, `${s0.y.toFixed(0)}px → ${s1.y.toFixed(0)}px`);
  if (!quick) await page.screenshot({ path: join(OUT, 'globe-scrolled.png') });
  await page.mouse.wheel(0, -900);
  await sleep(2500);
  const s2 = await page.evaluate(() => ({ ...window.__earth }));
  check('globe: scrolling up turns it counter-clockwise', s2.angle > s1.angle + 0.3, `${s1.angle.toFixed(2)} → ${s2.angle.toFixed(2)}`);
  // the magnet: bring the cursor near and the globe is drawn toward it
  const box = await page.locator('.globe canvas').boundingBox();
  const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await page.mouse.move(cx - 160, cy + 60, { steps: 8 });
  await sleep(1500);
  const pulled = await page.evaluate(() => ({ ox: window.__earth.ox, oy: window.__earth.oy }));
  check('globe: drawn toward a nearby cursor', pulled.ox < -6 && pulled.oy > 3, `${pulled.ox.toFixed(1)}, ${pulled.oy.toFixed(1)}px`);
  if (!quick) await page.screenshot({ path: join(OUT, 'globe-magnet.png') });
  await page.mouse.move(300, 450, { steps: 8 });
  await sleep(2500);
  const freed = await page.evaluate(() => Math.hypot(window.__earth.ox, window.__earth.oy));
  check('globe: lets go when the cursor leaves', freed < 1, `${freed.toFixed(2)}px`);
  check('globe: no script errors', page.errors.length === 0, page.errors.join(' | '));
  await ctx.close();
  const phone = await newPage({ viewport: { width: 390, height: 844 } });
  await phone.page.goto(`${BASE}/?splash=0`);
  await sleep(1500);
  check('globe: hidden on a phone, where there is no margin', !(await phone.page.locator('.globe').isVisible()));
  await phone.ctx.close();
}

// 6b. The demos respond.
{
  const { ctx, page } = await newPage();
  await page.goto(`${BASE}/projects/schemapilot/?splash=0`);
  const chipH = () => page.locator('.sp .chips button').first().evaluate(e => e.getBoundingClientRect().height);
  const before = await chipH();
  await page.getByRole('button', { name: 'Average price by size' }).click();
  await sleep(120);
  check('SchemaPilot: buttons keep their size while SQL types', Math.abs((await chipH()) - before) < 0.5);
  await sleep(2400);
  check('SchemaPilot: no free-text box', await page.locator('.stage input').count() === 0);
  check('SchemaPilot: answers a question', (await page.locator('.sp-result td').first().textContent()) === 'S');
  await page.getByRole('button', { name: 'Delete every order' }).click();
  const blocked = await page.waitForFunction(() => /Blocked/.test(document.querySelector('.sp-result')?.textContent || ''), null, { timeout: 5000 }).then(() => true, () => false);
  check('SchemaPilot: blocks a write', blocked);
  await page.goto(`${BASE}/projects/cascade/?splash=0`);
  await page.locator('#cc-t').fill('0.3');
  check('Cascade: slider routes answers', /5 of 10.*4 of 4/.test(await page.locator('.cc-sum').textContent()), await page.locator('.cc-sum').textContent());
  await page.goto(`${BASE}/projects/gt-rmp/?splash=0`);
  await page.locator('.stage').scrollIntoViewIfNeeded();
  await sleep(2500);
  check('GT RMP: ratings appear', await page.locator('.rmp.on').count() === 1);
  check('demos: no script errors', page.errors.length === 0, page.errors.join(' | '));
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
for (const path of ['/', '/projects/', '/projects/schemapilot/', '/projects/cascade/', '/projects/gt-rmp/']) {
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
        const slug = `${path === '/' ? 'home' : path.split('/').filter(Boolean).join('-')}-${name}-${t.replace(':', '')}`;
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
