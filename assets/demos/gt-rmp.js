// GT RMP, in miniature: a registration table like OSCAR's, and the
// extension's switch. Everything in the table is a placeholder.
(function () {
  'use strict';
  var stage = document.querySelector('[data-demo="gt-rmp"]');
  if (!stage) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var rows = [
    ['20817', 'CS 1332', 'A', 'Data Structures & Algorithms', 'Professor V', 'MWF 9:30', 4.6, 212, 3.1],
    ['20818', 'CS 1332', 'B', 'Data Structures & Algorithms', 'Professor W', 'TR 11:00', 3.2, 87, 3.9],
    ['20819', 'CS 1332', 'C', 'Data Structures & Algorithms', 'Professor X', 'MWF 14:00', 4.1, 154, 3.5],
    ['31402', 'CS 2110', 'A', 'Computer Organization', 'Professor Y', 'TR 9:30', 4.8, 301, 3.3],
    ['31403', 'CS 2110', 'B', 'Computer Organization', 'Professor Z', 'MW 16:30', 2.7, 46, 4.2]
  ];

  stage.innerHTML =
    '<div class="rmp">' +
      '<div class="rmp-bar">' +
        '<div><p class="label">Course registration, Spring</p><p class="rmp-title">Select a section</p></div>' +
        '<button type="button" class="rmp-switch" aria-pressed="false"><span class="rmp-knob" aria-hidden="true"></span><span class="rmp-sw-label">Extension off</span></button>' +
      '</div>' +
      '<div class="rmp-table panel"><table>' +
        '<thead><tr><th>CRN</th><th>Course</th><th>Sec</th><th class="rmp-hide">Title</th><th>Instructor</th><th class="rmp-hide">Time</th></tr></thead>' +
        '<tbody></tbody></table></div>' +
      '<p class="note">Placeholder sections, professors and ratings. None of it is real data.</p>' +
    '</div>';

  var body = stage.querySelector('tbody');
  rows.forEach(function (r, i) {
    var tr = document.createElement('tr');
    tr.innerHTML = '<td class="num">' + r[0] + '</td><td>' + r[1] + '</td><td>' + r[2] + '</td><td class="rmp-hide">' + r[3] + '</td>' +
      '<td><span class="rmp-name">' + r[4] + '</span><span class="rmp-pill" style="--d:' + (i * 90) + 'ms">' +
      '<strong class="num">' + r[6].toFixed(1) + '</strong> rating · ' + r[8].toFixed(1) + ' difficulty · <span class="num">' + r[7] + '</span> reviews</span></td>' +
      '<td class="rmp-hide">' + r[5] + '</td>';
    if (r[6] < 3.5) tr.querySelector('.rmp-pill').classList.add('low');
    body.appendChild(tr);
  });

  var sw = stage.querySelector('.rmp-switch'), lab = sw.querySelector('.rmp-sw-label');
  function set(on) {
    sw.setAttribute('aria-pressed', String(on));
    lab.textContent = on ? 'Extension on' : 'Extension off';
    stage.querySelector('.rmp').classList.toggle('on', on);
  }
  sw.addEventListener('click', function () { set(sw.getAttribute('aria-pressed') !== 'true'); });
  // switch itself on once the demo scrolls into view, to show what it does
  var io = new IntersectionObserver(function (es) {
    if (es[0].isIntersecting) { io.disconnect(); setTimeout(function () { set(true); }, still ? 0 : 700); }
  }, { threshold: 0.5 });
  io.observe(stage);
})();
