// Entrances and smooth scrolling. Everything here is optional: without it the
// page is complete and static.
(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Number the risers in reading order so they stagger.
  var risers = document.querySelectorAll('[data-rise]');
  risers.forEach(function (el, i) { el.style.setProperty('--i', Math.min(i, 12)); });

  // Start the entrances on the next frame, or after a short timer if frames
  // are being held back (a background tab, a view transition).
  var go = function () { root.classList.add('ready'); };
  requestAnimationFrame(function () { requestAnimationFrame(go); });
  setTimeout(go, 120);

  // Gliding scroll (Lenis), only when motion is welcome and a fine pointer
  // is in use; touch devices already scroll with momentum.
  if (!still && window.Lenis && window.matchMedia('(pointer: fine)').matches) {
    var lenis = new window.Lenis({ lerp: 0.085, wheelMultiplier: 0.9, anchors: true });
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }
})();
