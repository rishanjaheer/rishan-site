// Cascade, in miniature: a small model answers, the probe gives each answer
// a risk score, and everything above the line goes to a bigger model.
// The questions and scores here are illustrative; the measured result is
// stated under the demo.
(function () {
  'use strict';
  var stage = document.querySelector('[data-demo="cascade"]');
  if (!stage) return;

  var items = [
    ['What is the chemical symbol for tungsten?', 'Tn', false, 0.83],
    ['Which planet has the most known moons?', 'Jupiter', false, 0.71],
    ['Who wrote Federalist No. 10?', 'Alexander Hamilton', false, 0.64],
    ['In what year was the Peace of Westphalia signed?', '1648', true, 0.58],
    ['Which amendment abolished slavery in the United States?', 'The 14th', false, 0.37],
    ['What is the derivative of ln(x)?', '1/x', true, 0.12],
    ['Which data structure is first in, first out?', 'A queue', true, 0.15],
    ['What is the time complexity of binary search?', 'O(log n)', true, 0.10],
    ['What is the powerhouse of the cell?', 'The mitochondria', true, 0.08],
    ['What does DNA stand for?', 'Deoxyribonucleic acid', true, 0.05]
  ];

  stage.innerHTML =
    '<div class="cc">' +
      '<div class="cc-top">' +
        '<label class="label" for="cc-t">Hand an answer to the bigger model when its risk is above <strong class="cc-tv"></strong></label>' +
        '<input id="cc-t" type="range" min="0" max="1" step="0.01" value="0.5">' +
        '<p class="cc-sum" aria-live="polite"></p>' +
      '</div>' +
      '<ol class="cc-list"></ol>' +
      '<p class="note">Sample questions with illustrative scores. Measured on 570 held-out MMLU questions: flagging 30% of answers caught about 47% of the small model’s mistakes (validation AUROC 0.762), from a logistic-regression probe on 1,536 internal features.</p>' +
    '</div>';

  var list = stage.querySelector('.cc-list');
  items.forEach(function (it) {
    var li = document.createElement('li');
    li.className = 'cc-item';
    li.innerHTML =
      '<span class="cc-q">' + it[0] + '</span>' +
      '<span class="cc-a">' + it[1] + (it[2] ? '' : ' <span class="cc-wrong">wrong</span>') + '</span>' +
      '<span class="cc-risk"><span class="cc-bar"><span style="width:' + Math.round(it[3] * 100) + '%"></span></span><span class="num">' + it[3].toFixed(2) + '</span></span>' +
      '<span class="cc-route"></span>';
    li._it = it;
    list.appendChild(li);
  });

  var slider = stage.querySelector('#cc-t');
  var tv = stage.querySelector('.cc-tv'), sum = stage.querySelector('.cc-sum');
  function update() {
    var t = +slider.value, sent = 0, mistakes = 0, caught = 0;
    tv.textContent = t.toFixed(2);
    [].forEach.call(list.children, function (li) {
      var it = li._it, up = it[3] > t;
      if (up) sent++;
      if (!it[2]) { mistakes++; if (up) caught++; }
      li.classList.toggle('up', up);
      li.querySelector('.cc-route').textContent = up ? 'Sent to the bigger model' : 'Kept';
    });
    sum.innerHTML = 'Sending <strong>' + sent + ' of ' + items.length + '</strong> answers catches <strong>' + caught + ' of ' + mistakes + '</strong> mistakes.';
  }
  slider.addEventListener('input', update);
  update();
})();
