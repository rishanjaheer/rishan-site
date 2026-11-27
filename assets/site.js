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

  function reveal() { root.classList.add('ready'); }
  function nextFrame(fn) {
    // a frame if frames are flowing, a short timer if they are held back
    var done = false;
    var once = function () { if (!done) { done = true; fn(); } };
    requestAnimationFrame(function () { requestAnimationFrame(once); });
    setTimeout(once, 120);
  }

  // ---------- splash ----------
  // The orbit draws itself (1s), the sun travels clockwise from the top to
  // the hour it is in Atlanta (ends at 1.85s), a breath, then the mark flies
  // into the logo's place in the corner as the curtain clears.
  var mark = document.querySelector('.splash-mark');
  if (root.classList.contains('splash') && mark) {
    var sun = parseFloat(getComputedStyle(root).getPropertyValue('--sun')) || 0;
    var to = ((sun % 360) + 360) % 360;
    if (to < 30) to += 360; // always a visible journey round the ring
    mark.style.setProperty('--sun-to', to + 'deg');
    nextFrame(function () {
      root.classList.add('splash-in');
      setTimeout(function () {
        var logo = document.querySelector('.logo .mark');
        if (logo) {
          var a = mark.getBoundingClientRect(), b = logo.getBoundingClientRect();
          var dx = (b.left + b.width / 2) - (a.left + a.width / 2);
          var dy = (b.top + b.height / 2) - (a.top + a.height / 2);
          mark.style.setProperty('--fly', 'translate(' + dx + 'px, ' + dy + 'px) scale(' + (b.width / a.width) + ')');
        }
        root.classList.add('splash-out');
        setTimeout(reveal, 560);
        setTimeout(function () {
          root.classList.remove('splash', 'splash-in', 'splash-out');
          if (lenis) lenis.start();
        }, 1180);
      }, 2100);
    });
  } else {
    nextFrame(reveal);
  }

  // Clicking the logo plays the splash again, as on a first visit.
  var logoLink = document.querySelector('.logo');
  if (logoLink && !still) {
    logoLink.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      try { sessionStorage.setItem('splash-next', '1'); } catch (err) { /* private mode */ }
      location.href = logoLink.href;
    });
  }

  // ---------- split-flap clock ----------
  // Each card has a static top and bottom half and two leaves: the old top
  // falls away, then the new bottom swings down onto it.
  function makeCard(wide) {
    var card = document.createElement('span');
    card.className = 'card' + (wide ? ' ampm' : '');
    card.innerHTML = '<span class="half top"><span></span></span><span class="half bottom"><span></span></span>' +
      '<span class="leaf front"><span></span></span><span class="leaf back"><span></span></span>';
    card._v = null;
    return card;
  }
  function setCard(card, v, animate) {
    if (card._v === v) return;
    var parts = card.querySelectorAll('.half > span, .leaf > span');
    var top = parts[0], bottom = parts[1], front = parts[2], back = parts[3];
    var old = card._v;
    card._v = v;
    card.hidden = v === '';
    if (!animate || old === null || still) {
      top.textContent = bottom.textContent = front.textContent = back.textContent = v;
      return;
    }
    top.textContent = v; back.textContent = v;
    bottom.textContent = old; front.textContent = old;
    card.classList.remove('flipping');
    void card.offsetWidth; // restart the animation
    card.classList.add('flipping');
    clearTimeout(card._done);
    card._done = setTimeout(function () {
      bottom.textContent = v; front.textContent = v;
      card.classList.remove('flipping');
    }, 720);
  }
  document.querySelectorAll('.flip').forEach(function (flip) {
    var cards = [makeCard(), makeCard()];
    var colon = document.createElement('span');
    colon.className = 'colon'; colon.textContent = ':';
    var mins = [makeCard(), makeCard()];
    var ampm = document.createElement('span'); ampm.className = 'ampm';
    cards.forEach(function (c) { flip.appendChild(c); });
    flip.appendChild(colon);
    mins.forEach(function (c) { flip.appendChild(c); });
    var colon2 = colon.cloneNode(true), secs = [makeCard(), makeCard()];
    flip.appendChild(colon2);
    secs.forEach(function (c) { flip.appendChild(c); });
    flip.appendChild(ampm);
    // seconds tick on the second boundary of the system clock
    function showSecs(animate) {
      var s = String(new Date().getSeconds()).padStart(2, '0');
      setCard(secs[0], s[0], animate);
      setCard(secs[1], s[1], animate);
    }
    showSecs(false);
    (function tickSecs() {
      setTimeout(function () { showSecs(true); tickSecs(); }, 1000 - (Date.now() % 1000) + 5);
    })();
    function show(text, animate) {
      var m = /^(\d{1,2}):(\d{2}) (am|pm)$/.exec(text);
      if (!m) return;
      var h = m[1].length === 1 ? ' ' + m[1] : m[1];
      setCard(cards[0], h[0] === ' ' ? '' : h[0], animate);
      setCard(cards[1], h[1], animate);
      setCard(mins[0], m[2][0], animate);
      setCard(mins[1], m[2][1], animate);
      ampm.textContent = m[3];
    }
    if (window.Sky && window.Sky.current) show(window.Sky.current.text, false);
    document.addEventListener('sky', function (e) { show(e.detail.text, true); });
  });

  // Gliding scroll (Lenis) with a heavy, settled feel, only when motion is
  // welcome and a fine pointer is in use; touch scrolling keeps its own
  // momentum.
  if (!still && window.Lenis && window.matchMedia('(pointer: fine)').matches) {
    lenis = new window.Lenis({ lerp: 0.075, wheelMultiplier: 0.85, anchors: { duration: 1.6 } });
    if (root.classList.contains('splash')) lenis.stop();
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }
})();
