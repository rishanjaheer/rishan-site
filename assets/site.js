// Splash, entrances and smooth scrolling. Everything here is optional:
// without it the page is complete and static.
(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lenis = null;

  // Number the risers in reading order so they stagger.
  document.querySelectorAll('[data-rise]').forEach(function (el, i) {
    el.style.setProperty('--i', Math.min(i, 12));
  });

  function ms(name) {
    return parseFloat(getComputedStyle(root).getPropertyValue(name)) || 0;
  }
  function reveal() { root.classList.add('ready'); }
  function nextFrame(fn) {
    // a frame if frames are flowing, a short timer if they are held back
    var done = false;
    var once = function () { if (!done) { done = true; fn(); } };
    requestAnimationFrame(function () { requestAnimationFrame(once); });
    setTimeout(once, 120);
  }

  if (root.classList.contains('splash')) {
    // The time rises, holds a breath, then the curtain lifts and the page
    // rises in underneath it.
    var rise = ms('--t-splash'), curtain = ms('--t-curtain'), hold = 350;
    nextFrame(function () {
      root.classList.add('splash-in');
      setTimeout(function () {
        root.classList.add('splash-out');
        setTimeout(reveal, 450);
        setTimeout(function () {
          root.classList.remove('splash', 'splash-in', 'splash-out');
          if (lenis) lenis.start();
        }, curtain + 400);
      }, rise + hold);
    });
  } else {
    nextFrame(reveal);
  }

  // Gliding scroll (Lenis) with a heavy, settled feel, only when motion is
  // welcome and a fine pointer is in use; touch scrolling keeps its own
  // momentum.
  if (!still && window.Lenis && window.matchMedia('(pointer: fine)').matches) {
    lenis = new window.Lenis({ lerp: 0.075, wheelMultiplier: 0.85, anchors: { duration: 1.6 } });
    if (root.classList.contains('splash')) lenis.stop();
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }
})();
