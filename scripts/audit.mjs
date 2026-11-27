// Layout audit: flags misaligned project rows, overflowing text and anything
// outside the frame, on every page at three widths. Needs the local server
// (python3 -m http.server 4321). Screenshots go to .taste-skill/audit/.
import { chromium } from 'playwright';
const b = await chromium.launch();
const pages = ['', 'projects/', 'projects/schemapilot/', 'projects/cascade/', 'projects/gt-rmp/'];
for (const [w,h,n] of [[1440,900,'d'],[768,1024,'t'],[390,844,'m']]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  for (const path of pages) {
    await p.goto(`http://localhost:4321/${path}?splash=0&t=13:00`); await p.waitForTimeout(1600);
    await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 400) { scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } scrollTo(0, 0); });
    await p.waitForTimeout(1600);
    const r = await p.evaluate(() => {
      const out = [];
      const frame = document.querySelector('main').getBoundingClientRect();
      // text that overflows its box
      document.querySelectorAll('main *').forEach(e => { if (e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).overflowX === 'visible' && e.clientWidth > 0 && e.children.length === 0) out.push('overflow: ' + e.className + ' "' + e.textContent.slice(0, 30) + '"'); });
      // project entries: line column x
      const xs = [...document.querySelectorAll('.entry-line')].map(e => Math.round(e.getBoundingClientRect().left));
      if (xs.length && new Set(xs).size > 1) out.push('entry-line x differ: ' + xs);
      // anything sticking out of the frame
      document.querySelectorAll('main *').forEach(e => { const q = e.getBoundingClientRect(); if (q.width && (q.left < frame.left - 1 || q.right > frame.right + 1) && !e.closest('.stage table, .rmp-table')) out.push('outside frame: ' + (e.className || e.tagName) + ' ' + Math.round(q.left) + '-' + Math.round(q.right)); });
      return [...new Set(out)].slice(0, 12);
    });
    if (r.length) console.log(n, '/' + path, r);
    await p.screenshot({ path: `.taste-skill/audit/${n}-${path.replace(/\//g, '_') || 'home'}.png`, fullPage: true });
  }
  await p.close();
}
await b.close();
