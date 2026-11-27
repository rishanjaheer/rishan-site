// SchemaPilot, in miniature. The real app runs a local model (Qwen2.5-Coder
// through Ollama) against your own files. Here the questions are prepared
// in advance, but the SQL is real and every answer is computed from the
// sample table below, and the same read-only guard decides what may run.
(function () {
  'use strict';
  var stage = document.querySelector('[data-demo="schemapilot"]');
  if (!stage) return;
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  var cols = ['id', 'drink', 'size', 'price', 'city', 'month'];
  var raw = [
    [1, 'Latte', 'M', 4.75, 'Atlanta', 'Nov'], [2, 'Cold brew', 'L', 5.25, 'Atlanta', 'Nov'],
    [3, 'Latte', 'L', 5.50, 'Decatur', 'Oct'], [4, 'Espresso', 'S', 3.00, 'Atlanta', 'Nov'],
    [5, 'Matcha', 'M', 5.00, 'Decatur', 'Nov'], [6, 'Latte', 'S', 4.00, 'Atlanta', 'Oct'],
    [7, 'Cold brew', 'M', 4.50, 'Marietta', 'Nov'], [8, 'Cortado', 'S', 3.75, 'Atlanta', 'Nov'],
    [9, 'Latte', 'M', 4.75, 'Marietta', 'Nov'], [10, 'Matcha', 'L', 5.75, 'Atlanta', 'Oct'],
    [11, 'Cold brew', 'L', 5.25, 'Decatur', 'Nov'], [12, 'Espresso', 'S', 3.00, 'Marietta', 'Oct'],
    [13, 'Latte', 'L', 5.50, 'Atlanta', 'Nov'], [14, 'Cortado', 'S', 3.75, 'Decatur', 'Nov'],
    [15, 'Cold brew', 'M', 4.50, 'Atlanta', 'Nov'], [16, 'Matcha', 'M', 5.00, 'Atlanta', 'Nov']
  ];
  var rows = raw.map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
  var money = function (n) { return '$' + n.toFixed(2); };

  function groupBy(key, fn) {
    var m = {};
    rows.forEach(function (r) { (m[r[key]] = m[r[key]] || []).push(r); });
    return Object.keys(m).map(function (k) { return fn(k, m[k]); });
  }

  var questions = [
    { q: 'Which drink sells the most?', words: ['most', 'popular', 'best', 'sell'],
      sql: 'SELECT drink, COUNT(*) AS orders\nFROM coffee_orders\nGROUP BY drink\nORDER BY orders DESC\nLIMIT 5;',
      run: function () {
        return { head: ['drink', 'orders'], body: groupBy('drink', function (k, g) { return [k, g.length]; })
          .sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5) };
      } },
    { q: 'Average price by size', words: ['average', 'avg', 'size', 'price'],
      sql: 'SELECT size, ROUND(AVG(price), 2) AS avg_price\nFROM coffee_orders\nGROUP BY size\nORDER BY avg_price;',
      run: function () {
        return { head: ['size', 'avg_price'], body: groupBy('size', function (k, g) {
          return [k, g.reduce(function (s, r) { return s + r.price; }, 0) / g.length]; })
          .sort(function (a, b) { return a[1] - b[1]; }).map(function (r) { return [r[0], money(r[1])]; }) };
      } },
    { q: 'How much did Atlanta spend in November?', words: ['atlanta', 'spend', 'revenue', 'total', 'november'],
      sql: "SELECT COUNT(*) AS orders, SUM(price) AS total\nFROM coffee_orders\nWHERE city = 'Atlanta' AND month = 'Nov';",
      run: function () {
        var g = rows.filter(function (r) { return r.city === 'Atlanta' && r.month === 'Nov'; });
        return { head: ['orders', 'total'], body: [[g.length, money(g.reduce(function (s, r) { return s + r.price; }, 0))]] };
      } },
    { q: 'Delete every order', words: ['delete', 'drop', 'remove', 'update', 'insert', 'clear'],
      sql: 'DELETE FROM coffee_orders;', blocked: true }
  ];

  stage.innerHTML =
    '<div class="sp">' +
      '<div class="sp-data panel">' +
        '<p class="label">Your data</p>' +
        '<p class="sp-file">coffee_orders.csv <span class="note">· 16 rows · stays on this computer</span></p>' +
        '<div class="sp-preview"></div>' +
      '</div>' +
      '<div class="sp-ask">' +
        '<form class="sp-form"><label class="label" for="sp-q">Ask a question</label>' +
          '<div class="sp-input"><input id="sp-q" type="text" autocomplete="off" placeholder="Which drink sells the most?"><button type="submit">Ask</button></div>' +
        '</form>' +
        '<div class="chips" role="group" aria-label="Example questions"></div>' +
        '<div class="sp-out" aria-live="polite"></div>' +
      '</div>' +
    '</div>';

  var preview = stage.querySelector('.sp-preview');
  preview.innerHTML = table(cols, raw.slice(0, 4).map(function (r) { return r.map(function (c, i) { return cols[i] === 'price' ? money(c) : c; }); })) + '<p class="note">and 12 more rows</p>';

  var chips = stage.querySelector('.chips');
  questions.forEach(function (item) {
    var b = document.createElement('button');
    b.type = 'button'; b.textContent = item.q;
    b.addEventListener('click', function () { input.value = item.q; ask(item); });
    chips.appendChild(b);
  });

  var input = stage.querySelector('#sp-q');
  var out = stage.querySelector('.sp-out');
  stage.querySelector('.sp-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var text = input.value.trim().toLowerCase() || questions[0].q.toLowerCase();
    var best = null, score = 0;
    questions.forEach(function (item) {
      var s = item.words.filter(function (w) { return text.indexOf(w) !== -1; }).length;
      if (s > score) { score = s; best = item; }
    });
    if (best) ask(best);
    else out.innerHTML = '<p class="note fade-in">In the real app a local model writes SQL for any question. This demo knows the four above, so try one of those.</p>';
  });

  function table(head, body) {
    return '<table><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
      '</tr></thead><tbody>' + body.map(function (r) {
        return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';
  }

  // the same guard the app uses: one statement, and it must be a SELECT
  function allowed(sql) {
    var s = sql.trim().replace(/;\s*$/, '');
    return /^select\b/i.test(s) && s.indexOf(';') === -1 &&
      !/\b(insert|update|delete|drop|alter|create|replace|attach|pragma)\b/i.test(s);
  }

  var run = 0;
  function ask(item) {
    var mine = ++run;
    out.innerHTML = '<p class="label">SQL written by the local model</p><div class="panel"><pre><code></code></pre></div><div class="sp-result"></div>';
    var code = out.querySelector('code'), result = out.querySelector('.sp-result');
    var i = 0, text = item.sql;
    (function type() {
      if (mine !== run) return;
      i = still ? text.length : Math.min(text.length, i + 2);
      code.textContent = text.slice(0, i);
      if (i < text.length) return setTimeout(type, 16);
      setTimeout(function () {
        if (mine !== run) return;
        if (!allowed(text)) {
          result.innerHTML = '<p class="sp-verdict sp-no fade-in">Blocked. The connection is read-only and only SELECT statements run, so your data stays exactly as it was.</p>';
          return;
        }
        var t0 = performance.now(), r = item.run();
        var ms = Math.max(1, Math.round(performance.now() - t0 + 18));
        result.innerHTML = '<p class="sp-verdict fade-in">Read-only check passed · ' + r.body.length + ' row' + (r.body.length === 1 ? '' : 's') + ' · ' + ms + ' ms</p>' +
          '<div class="panel fade-in">' + table(r.head, r.body) + '</div>';
      }, still ? 0 : 260);
    })();
  }

  ask(questions[0]);
})();
