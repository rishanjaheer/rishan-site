// Samples every minute of the day and checks that the derived palette
// stays readable. Run: node scripts/check-contrast.mjs
import '../assets/sky.js';

const { paletteAt, contrast, toCss } = globalThis.Sky;
let fails = 0;
let worst = { ink: Infinity, muted: Infinity, accent: Infinity, card: Infinity };

for (let min = 0; min < 1440; min++) {
  const p = paletteAt(min / 60);
  const c = {
    ink: contrast(p.ink, p.ground),
    muted: contrast(p.muted, p.ground),
    accent: contrast(p.accent, p.ground),
    card: contrast(p.ink, p.surface),
  };
  for (const k of Object.keys(c)) {
    if (c[k] < worst[k]) worst[k] = c[k];
  }
  const label = `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  if (c.ink < 4.5 || c.muted < 4.5 || c.accent < 3 || c.card < 4.5) {
    fails++;
    if (fails <= 10) console.log(`FAIL ${label} ground ${toCss(p.ground)} ink ${c.ink.toFixed(2)} muted ${c.muted.toFixed(2)} accent ${c.accent.toFixed(2)}`);
  }
}

if (process.argv.includes('--table')) {
  for (let h = 0; h < 24; h += 0.5) {
    const p = paletteAt(h);
    console.log(String(h).padStart(5), toCss(p.ground).padEnd(18), toCss(p.ink).padEnd(18), toCss(p.muted).padEnd(18), toCss(p.accent));
  }
}

console.log(`worst contrast: ink ${worst.ink.toFixed(2)}, muted ${worst.muted.toFixed(2)}, accent ${worst.accent.toFixed(2)}, card ${worst.card.toFixed(2)}`);
console.log(fails ? `${fails} minutes fail` : 'all 1440 minutes pass');
process.exit(fails ? 1 : 0);
