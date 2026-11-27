/*
  sky.js: the page's colour follows the time in Atlanta.

  The day is described by a few keyframes (hour, ground colour in OKLCH,
  accent hue). For any minute, the ground is interpolated between the two
  nearest keyframes. Ink, muted and accent are derived from the ground and
  pushed until they pass contrast, so every minute of the day is readable.

  Loaded as a classic script in <head> so colours are set before first paint.
  Also importable from Node (scripts/check-contrast.mjs) via globalThis.Sky.
*/
(function () {
  'use strict';

  var TZ = 'America/New_York';

  // [hour, L, C, h, accentHue]. The accent hue applies on light grounds;
  // on dark grounds the accent is a lamp gold (DARK_ACCENT).
  var KEYS = [
    [0.0,   0.215, 0.020, 258, 240], // night
    [4.5,   0.200, 0.018, 255, 240], // deep night
    [5.75,  0.300, 0.040, 262, 240], // blue hour
    [6.5,   0.700, 0.045, 30,  255], // first light
    [7.25,  0.860, 0.050, 55,  250], // sunrise
    [9.5,   0.950, 0.010, 75,  240], // morning
    [13.0,  0.965, 0.010, 100, 236], // midday
    [16.5,  0.945, 0.020, 74,  244], // afternoon
    [18.25, 0.865, 0.070, 70,  252], // golden hour
    [19.25, 0.740, 0.065, 38,  258], // sunset
    [20.0,  0.420, 0.045, 262, 240], // dusk
    [21.0,  0.255, 0.030, 258, 240]  // night
  ];
  var NAMES = ['night', 'night', 'blue hour', 'first light', 'sunrise', 'morning',
    'midday', 'afternoon', 'golden hour', 'sunset', 'dusk', 'night'];
  var DARK_ACCENT = [0.82, 0.095, 78];

  var TEXT_MIN = 4.6;   // body text, with a little headroom over 4.5
  var ACCENT_MIN = 3.0; // underlines and focus rings (non-text)

  // ---------- colour maths ----------
  function oklchToLinear(L, C, h) {
    var hr = h * Math.PI / 180;
    var a = C * Math.cos(hr), b = C * Math.sin(hr);
    var l = Math.pow(L + 0.3963377774 * a + 0.2158037573 * b, 3);
    var m = Math.pow(L - 0.1055613458 * a - 0.0638541728 * b, 3);
    var s = Math.pow(L - 0.0894841775 * a - 1.2914855480 * b, 3);
    return [
      clamp01( 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s),
      clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s),
      clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s)
    ];
  }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function luminance(c) {
    var r = oklchToLinear(c[0], c[1], c[2]);
    return 0.2126 * r[0] + 0.7152 * r[1] + 0.0722 * r[2];
  }
  function contrast(c1, c2) {
    var a = luminance(c1), b = luminance(c2);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }
  function toCss(c) {
    var r = oklchToLinear(c[0], c[1], c[2]);
    var out = r.map(function (v) {
      var g = v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
      return Math.round(g * 255);
    });
    return 'rgb(' + out.join(' ') + ')';
  }
  function mixHue(a, b, t) {
    var d = ((b - a + 540) % 360) - 180; // shortest way round
    return (a + d * t + 360) % 360;
  }
  function smooth(t) { return t * t * (3 - 2 * t); }

  // ---------- the palette for a moment ----------
  function groundAt(hour) {
    var n = KEYS.length, i = n - 1;
    for (var k = 0; k < n; k++) { if (KEYS[k][0] <= hour) i = k; }
    var A = KEYS[i], B = KEYS[(i + 1) % n];
    var end = B[0] <= A[0] ? B[0] + 24 : B[0];
    var t = smooth((hour - A[0]) / (end - A[0]));
    return {
      ground: [A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t, mixHue(A[3], B[3], t)],
      accentHue: mixHue(A[4], B[4], t),
      // name the moment after whichever keyframe is closer
      name: NAMES[t < 0.5 ? i : (i + 1) % n]
    };
  }

  // Between light and dark there is a narrow band of grounds where neither a
  // dark nor a light ink reaches 4.5:1. Step the ground out of it.
  function bestInkContrast(g) {
    return Math.max(contrast(g, [0.13, 0.01, g[2]]), contrast(g, [0.99, 0.005, g[2]]));
  }
  function escapeBand(g) {
    if (bestInkContrast(g) >= TEXT_MIN + 0.2) return g;
    var up = g.slice(), down = g.slice();
    for (var s = 0; s < 40; s++) {
      up[0] += 0.005; down[0] -= 0.005;
      if (bestInkContrast(up) >= TEXT_MIN + 0.2) return up;
      if (bestInkContrast(down) >= TEXT_MIN + 0.2) return down;
    }
    return g;
  }

  function push(c, ground, min, dir, limit) {
    var x = c.slice();
    while (contrast(x, ground) < min && (dir < 0 ? x[0] > limit : x[0] < limit)) {
      x[0] += dir * 0.005;
    }
    return x;
  }

  function paletteAt(hour) {
    var p = groundAt(hour);
    var g = escapeBand(p.ground);
    var dark = luminance(g) < 0.2;          // a dark ground takes light ink
    var h = g[2];

    var ink = dark ? [0.935, 0.016, h] : [0.265, 0.024, h];
    ink = push(ink, g, 7, dark ? 1 : -1, dark ? 0.99 : 0.13);
    if (contrast(ink, g) < TEXT_MIN) ink = push(ink, g, TEXT_MIN, dark ? 1 : -1, dark ? 0.995 : 0.1);

    // muted: part of the way from ink to ground, as far as contrast allows
    var muted = ink;
    for (var t = 0.5; t > 0; t -= 0.02) {
      var m = [ink[0] + (g[0] - ink[0]) * t, ink[1] + (g[1] - ink[1]) * t, h];
      if (contrast(m, g) >= TEXT_MIN) { muted = m; break; }
    }

    var accent = dark ? DARK_ACCENT.slice() : [0.52, 0.10, p.accentHue];
    accent = push(accent, g, ACCENT_MIN, dark ? 1 : -1, dark ? 0.98 : 0.2);

    // a card surface one small tone step off the ground (flip clock)
    var step = dark ? 0.065 : -0.045;
    var surface = [g[0] + step, g[1], g[2]];
    if (contrast(ink, surface) < TEXT_MIN) surface = [g[0] - step, g[1], g[2]];

    return { ground: g, surface: surface, ink: ink, muted: muted, accent: accent, dark: dark, name: p.name };
  }

  // ---------- time ----------
  function atlantaNow(date) {
    var parts = new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, hour: 'numeric', minute: '2-digit', hourCycle: 'h23'
    }).formatToParts(date || new Date());
    var hh = 0, mm = 0;
    parts.forEach(function (x) {
      if (x.type === 'hour') hh = +x.value % 24;
      if (x.type === 'minute') mm = +x.value;
    });
    return { h: hh, m: mm };
  }
  function overrideTime() {
    if (typeof location === 'undefined') return null;
    var q = new URLSearchParams(location.search).get('t');
    var match = q && /^(\d{1,2}):?(\d{2})$/.exec(q);
    if (!match) return null;
    return { h: Math.min(23, +match[1]), m: Math.min(59, +match[2]) };
  }
  function label(t) {
    var h12 = t.h % 12 === 0 ? 12 : t.h % 12;
    return h12 + ':' + String(t.m).padStart(2, '0') + ' ' + (t.h < 12 ? 'am' : 'pm');
  }

  // ---------- apply to the page ----------
  function apply() {
    var t = overrideTime() || atlantaNow();
    var p = paletteAt(t.h + t.m / 60);
    var root = document.documentElement;
    root.style.setProperty('--ground', toCss(p.ground));
    root.style.setProperty('--ink', toCss(p.ink));
    root.style.setProperty('--muted', toCss(p.muted));
    root.style.setProperty('--accent', toCss(p.accent));
    root.style.setProperty('--surface', toCss(p.surface));
    // the sun's place on a 24-hour dial: noon at the top, midnight below
    root.style.setProperty('--sun', ((t.h + t.m / 60 - 12) / 24 * 360).toFixed(2) + 'deg');
    root.style.colorScheme = p.dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', toCss(p.ground));
    var text = label(t);
    var clocks = document.querySelectorAll('[data-clock]');
    for (var i = 0; i < clocks.length; i++) {
      if (clocks[i].textContent !== text) clocks[i].textContent = text;
    }
    var hm = text.split(' ')[0];
    var shorts = document.querySelectorAll('[data-clock-short]');
    for (var j = 0; j < shorts.length; j++) shorts[j].textContent = hm;
    root.setAttribute('data-sky', p.dark ? 'dark' : 'light');
    api.current = { time: t, text: text, palette: p, css: {
      ground: toCss(p.ground), surface: toCss(p.surface), ink: toCss(p.ink), muted: toCss(p.muted), accent: toCss(p.accent)
    } };
    document.dispatchEvent(new CustomEvent('sky', { detail: api.current }));
  }

  // Tick exactly on the minute: wait until the next whole minute of the
  // system clock (time zones are whole minutes apart, so Atlanta's minute
  // turns at the same instant), then repeat.
  var timer = null;
  function tick() {
    clearTimeout(timer);
    apply();
    timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 5);
  }

  // Show the splash on a fresh visit or a reload, never when moving between
  // pages of the site. ?splash=1 / ?splash=0 force it for testing.
  function wantsSplash() {
    var q = new URLSearchParams(location.search).get('splash');
    if (q === '1') return true;
    if (q === '0') return false;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try {
      if (sessionStorage.getItem('splash-next')) { sessionStorage.removeItem('splash-next'); return true; }
    } catch (e) { /* storage unavailable */ }
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    var type = nav ? nav.type : 'navigate';
    if (type === 'reload') return true;
    if (type === 'back_forward') return false;
    try {
      return !document.referrer || new URL(document.referrer).origin !== location.origin;
    } catch (e) { return true; }
  }

  var api = {
    KEYS: KEYS, paletteAt: paletteAt, contrast: contrast,
    toCss: toCss, label: label, apply: apply
  };
  globalThis.Sky = api;

  if (typeof document !== 'undefined') {
    var root = document.documentElement;
    root.classList.add('js');
    if (wantsSplash()) root.classList.add('splash');
    apply();
    // Colours cross-fade only once the page is up, so a first visit at night
    // never flashes the fallback palette.
    setTimeout(function () { root.classList.add('ticking'); }, 400);
    document.addEventListener('DOMContentLoaded', tick);
    // Background tabs throttle timers; re-sync the moment the tab is seen.
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') tick();
    });
    window.addEventListener('pageshow', tick);
  }
})();
