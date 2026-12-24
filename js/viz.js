/* CodeLand — viz.js : visualizer (sorting / pathfinding / binary search / stack & queue) */
(function () {
  'use strict';

  function CL() { return window.CL || null; }
  function esc(s) {
    if (CL() && typeof CL().esc === 'function') return CL().esc(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(m) { if (CL() && CL().toast) CL().toast(m); }
  function tools() { return window.CLTools || {}; }
  var fa = function (n) { return Number(n).toLocaleString('fa-IR'); };

  function injectStyle() {
    if (document.getElementById('cl-viz-style')) return;
    var st = document.createElement('style');
    st.id = 'cl-viz-style';
    st.textContent = [
      '.cl-viz{direction:rtl}',
      '.cl-bars{display:flex;align-items:flex-end;gap:2px;height:300px;direction:ltr;background:var(--bg,#0d1117);border:1px solid var(--border,#30363d);border-radius:10px;padding:10px}',
      '.cl-bar{flex:1;min-width:2px;background:#58a6ff;border-radius:3px 3px 0 0;transition:height .08s,background .08s}',
      '.cl-bar.cmp{background:#d29922}.cl-bar.swp{background:#f85149}.cl-bar.done{background:#3fb950}',
      '.cl-legend{display:flex;flex-wrap:wrap;gap:14px;font-size:13px}',
      '.cl-dot{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin-inline-end:5px}',
      '.cl-grid{display:grid;gap:1px;direction:ltr;background:var(--border,#30363d);border:1px solid var(--border,#30363d);border-radius:8px;overflow:hidden;touch-action:none;user-select:none}',
      '.cl-cell{aspect-ratio:1;background:var(--surface,#161b22);cursor:pointer;min-width:0}',
      '.cl-cell.wall{background:#484f58}.cl-cell.start{background:#238636}.cl-cell.end{background:#da3633}',
      '.cl-cell.visited{background:rgba(88,166,255,.45)}.cl-cell.path{background:#d29922}',
      '.cl-boxes{display:flex;flex-wrap:wrap;gap:6px;direction:ltr}',
      '.cl-box{min-width:44px;padding:10px 4px;text-align:center;border:1px solid var(--border,#30363d);border-radius:8px;background:var(--surface,#161b22);font-family:ui-monospace,Menlo,Consolas,monospace;transition:all .15s}',
      '.cl-box.in-range{border-color:#58a6ff}.cl-box.out{opacity:.3}.cl-box.mid{background:#d29922;color:#111;font-weight:800;transform:scale(1.12)}',
      '.cl-box.found{background:#238636;color:#fff;font-weight:800;transform:scale(1.15)}',
      '.cl-box small{display:block;font-size:10px;opacity:.7}',
      '.cl-stack{display:flex;flex-direction:column-reverse;gap:5px;min-height:220px;justify-content:flex-start;border-inline:2px solid var(--border,#30363d);border-bottom:2px solid var(--border,#30363d);padding:8px;border-radius:0 0 10px 10px}',
      '.cl-stack-item{background:#1f6feb;color:#fff;text-align:center;padding:9px;border-radius:7px;font-family:ui-monospace,Menlo,Consolas,monospace;animation:cl-pop .2s}',
      '.cl-stack-item.top{background:#238636;font-weight:800}',
      '.cl-queue{display:flex;gap:5px;min-height:64px;align-items:center;overflow-x:auto;padding:8px;border:2px dashed var(--border,#30363d);border-radius:10px;direction:ltr}',
      '.cl-queue-item{background:#8957e5;color:#fff;text-align:center;padding:12px 16px;border-radius:7px;font-family:ui-monospace,Menlo,Consolas,monospace;animation:cl-pop .2s;white-space:nowrap}',
      '.cl-queue-item.front{background:#238636;font-weight:800}',
      '@keyframes cl-pop{from{transform:scale(.7);opacity:0}to{transform:scale(1);opacity:1}}',
      '.cl-viz input[type=range]{accent-color:#238636}',
      '.cl-flexwrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* fallback sorting steps if CLTools is unavailable */
  function fallbackSteps(arr) {
    var a = arr.slice(), steps = [{ array: a.slice(), comparing: [], swapping: [] }], cmp = 0, swp = 0;
    for (var i = 0; i < a.length; i++) for (var j = 0; j < a.length - i - 1; j++) {
      cmp++; steps.push({ array: a.slice(), comparing: [j, j + 1], swapping: [] });
      if (a[j] > a[j + 1]) { var t = a[j]; a[j] = a[j + 1]; a[j + 1] = t; swp++; steps.push({ array: a.slice(), comparing: [], swapping: [j, j + 1] }); }
    }
    return { sorted: a, comparisons: cmp, swaps: swp, steps: steps };
  }

  /* ================= SORTING ================= */
  var ALGOS = {
    bubble: { fa: 'حبابـی (Bubble)', fn: 'bubbleSortSteps', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)',
      desc: 'هر دو عنصر مجاور را مقایسه می‌کند و اگر ترتیبشان غلط بود جابه‌جا می‌کند؛ بزرگ‌ترین عنصر مثل حباب به انتها می‌رود. ساده ولی برای دادهٔ بزرگ کند است.' },
    insertion: { fa: 'درجی (Insertion)', fn: 'insertionSortSteps', best: 'O(n)', avg: 'O(n²)', worst: 'O(n²)', space: 'O(1)',
      desc: 'مثل مرتب‌کردن کارت‌های دست: هر عنصر را برمی‌دارد و در جای درستِ بخش مرتب‌شده درج می‌کند. برای آرایه‌های تقریباً مرتب خیلی سریع است.' },
    merge: { fa: 'ادغامی (Merge)', fn: 'mergeSortSteps', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n log n)', space: 'O(n)',
      desc: 'آرایه را نصف می‌کند، هر نیمه را مرتب می‌کند و بعد ادغامشان می‌کند (تقسیم و غلبه). همیشه سریع و پایدار است، ولی حافظهٔ اضافه می‌خواهد.' },
    quick: { fa: 'سریع (Quick)', fn: 'quickSortSteps', best: 'O(n log n)', avg: 'O(n log n)', worst: 'O(n²)', space: 'O(log n)',
      desc: 'یک محور (Pivot) انتخاب می‌کند، کوچک‌ترها را چپ و بزرگ‌ترها را راست می‌گذارد و بازگشتی ادامه می‌دهد. در عمل معمولاً سریع‌ترین است.' }
  };

  function buildSorting(root, registerCleanup) {
    var size = 40, speed = 50, original = [], result = null, stepIdx = 0, timer = null, playing = false;
    root.innerHTML =
      '<div class="toolbar cl-flexwrap">' +
      ' <select class="select" data-r="algo">' + Object.keys(ALGOS).map(function (k) {
          return '<option value="' + k + '">' + esc(ALGOS[k].fa) + '</option>'; }).join('') + '</select>' +
      ' <label>اندازه: <b data-r="size-label"></b><br><input type="range" data-r="size" min="10" max="80" value="40"></label>' +
      ' <label>سرعت<br><input type="range" data-r="speed" min="1" max="100" value="50"></label>' +
      ' <button class="btn" data-r="shuffle">🔀 درهم‌ریختن</button>' +
      ' <button class="btn btn-primary" data-r="play">▶ پخش</button>' +
      ' <button class="btn" data-r="step">⏭ گام بعدی</button>' +
      ' <button class="btn btn-ghost" data-r="reset">↺ بازنشانی</button></div>' +
      '<div class="cl-flexwrap mt"><span class="badge">مقایسه‌ها: <b data-r="cmp">۰</b></span>' +
      ' <span class="badge">جابه‌جایی‌ها: <b data-r="swp">۰</b></span>' +
      ' <span class="badge">گام: <b data-r="step-label">۰</b></span>' +
      ' <span class="muted" data-r="status"></span></div>' +
      '<div class="cl-bars mt" data-r="bars"></div>' +
      '<div class="cl-legend mt"><span><span class="cl-dot" style="background:#58a6ff"></span>معمولی</span>' +
      '<span><span class="cl-dot" style="background:#d29922"></span>در حال مقایسه</span>' +
      '<span><span class="cl-dot" style="background:#f85149"></span>در حال جابه‌جایی</span>' +
      '<span><span class="cl-dot" style="background:#3fb950"></span>مرتب‌شده</span></div>' +
      '<div class="card mt" data-r="info"></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };

    function compute() {
      var fn = tools()[ALGOS[q('algo').value].fn];
      try { result = typeof fn === 'function' ? fn(original.slice()) : fallbackSteps(original); }
      catch (e) { result = fallbackSteps(original); }
      if (!result || !Array.isArray(result.steps) || !result.steps.length)
        result = { sorted: original.slice().sort(function (a, b) { return a - b; }), comparisons: 0, swaps: 0, steps: [{ array: original.slice(), comparing: [], swapping: [] }] };
      stepIdx = 0;
    }
    function shuffle() {
      original = Array.from({ length: size }, function () { return 5 + Math.floor(Math.random() * 96); });
      stop(); compute(); draw(); info();
    }
    function info() {
      var a = ALGOS[q('algo').value];
      q('info').innerHTML = '<strong>مرتب‌سازی ' + esc(a.fa) + '</strong><p class="muted mt">' + esc(a.desc) + '</p>' +
        '<div class="cl-flexwrap mt"><span class="badge">بهترین: <span dir="ltr">' + a.best + '</span></span>' +
        '<span class="badge">میانگین: <span dir="ltr">' + a.avg + '</span></span>' +
        '<span class="badge">بدترین: <span dir="ltr">' + a.worst + '</span></span>' +
        '<span class="badge">حافظه: <span dir="ltr">' + a.space + '</span></span></div>';
    }
    function draw() {
      var step = result.steps[Math.min(stepIdx, result.steps.length - 1)] || { array: original, comparing: [], swapping: [] };
      var arr = step.array || original;
      var max = Math.max.apply(null, arr.concat([1]));
      var done = stepIdx >= result.steps.length - 1;
      q('bars').innerHTML = arr.map(function (v, i) {
        var cls = 'cl-bar' + (done ? ' done'
          : (step.swapping || []).indexOf(i) >= 0 ? ' swp'
          : (step.comparing || []).indexOf(i) >= 0 ? ' cmp' : '');
        return '<div class="' + cls + '" style="height:' + Math.max(2, v / max * 100) + '%" title="' + v + '"></div>';
      }).join('');
      var cmp = 0, swp = 0;
      for (var i = 0; i <= stepIdx && i < result.steps.length; i++) {
        if ((result.steps[i].comparing || []).length) cmp++;
        if ((result.steps[i].swapping || []).length) swp++;
      }
      q('cmp').textContent = fa(done && result.comparisons != null ? result.comparisons : cmp);
      q('swp').textContent = fa(done && result.swaps != null ? result.swaps : swp);
      q('step-label').textContent = fa(Math.min(stepIdx + 1, result.steps.length)) + ' از ' + fa(result.steps.length);
      q('status').textContent = done ? '✅ مرتب شد!' : playing ? 'در حال اجرا…' : '';
      q('size-label').textContent = fa(size);
    }
    function delay() { return Math.max(4, 320 - speed * 3.1); }
    function tick() {
      if (!playing) return;
      if (stepIdx >= result.steps.length - 1) { stop(); draw(); return; }
      stepIdx++; draw();
      timer = setTimeout(tick, delay());
    }
    function stop() {
      playing = false; clearTimeout(timer); timer = null;
      q('play').textContent = '▶ پخش';
    }
    q('play').addEventListener('click', function () {
      if (playing) { stop(); draw(); return; }
      if (stepIdx >= result.steps.length - 1) { stepIdx = 0; }
      playing = true; this.textContent = '⏸ توقف';
      tick();
    });
    q('step').addEventListener('click', function () {
      stop();
      if (stepIdx < result.steps.length - 1) stepIdx++;
      draw();
    });
    q('reset').addEventListener('click', function () { stop(); stepIdx = 0; draw(); });
    q('shuffle').addEventListener('click', shuffle);
    q('algo').addEventListener('change', function () { stop(); compute(); draw(); info(); });
    q('size').addEventListener('input', function () { size = Number(this.value); shuffle(); });
    q('speed').addEventListener('input', function () { speed = Number(this.value); });
    shuffle();
    registerCleanup(stop);
  }

  /* ================= PATHFINDING ================= */
  function normCell(c) {
    if (!c) return null;
    if (Array.isArray(c)) return { row: c[0], col: c[1] };
    if (typeof c.row === 'number') return { row: c.row, col: c.col };
    if (typeof c.r === 'number') return { row: c.r, col: c.c };
    if (typeof c.y === 'number') return { row: c.y, col: c.x };
    return null;
  }
  function callFindPath(grid, start, end, algo) {
    var fn = tools().findPath;
    if (typeof fn !== 'function') return null;
    var attempts = [
      [grid, { row: start.row, col: start.col }, { row: end.row, col: end.col }, algo],
      [grid, [start.row, start.col], [end.row, end.col], algo],
      [grid, { r: start.row, c: start.col }, { r: end.row, c: end.col }, algo],
      [grid, { row: start.row, col: start.col }, { row: end.row, col: end.col },
        algo === 'astar' ? 'A*' : algo.toUpperCase()]
    ];
    for (var i = 0; i < attempts.length; i++) {
      try {
        var r = fn.apply(null, attempts[i]);
        if (r && (Array.isArray(r.path) || Array.isArray(r.visited))) return r;
      } catch (e) { /* try next signature */ }
    }
    return null;
  }

  function buildPath(root, registerCleanup) {
    var ROWS = 15, COLS = 25;
    var walls = new Set(), start = { row: 7, col: 2 }, end = { row: 7, col: 22 };
    var mode = 'wall', dragging = false, timer = null, visitedSet = new Set(), pathSet = new Set();
    var key = function (r, c) { return r + ',' + c; };

    root.innerHTML =
      '<p class="muted">با موس روی خانه‌ها بکش تا دیوار بسازی. نقطهٔ شروع 🟩 و پایان 🟥 را هم می‌توانی جابه‌جا کنی.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <select class="select" data-r="algo"><option value="bfs">BFS — جستجوی سطحی</option>' +
      '<option value="dijkstra">Dijkstra — دایکسترا</option><option value="astar">A* — ای‌استار</option></select>' +
      ' <button class="btn btn-primary" data-r="run">▶ پیدا کردن مسیر</button>' +
      ' <button class="btn" data-r="maze">🧩 ساخت هزارتو</button>' +
      ' <button class="btn" data-r="clear-walls">پاک کردن دیوارها</button>' +
      ' <button class="btn btn-ghost" data-r="clear-path">پاک کردن مسیر</button></div>' +
      '<div class="cl-flexwrap mt"><span class="muted">حالت کلیک:</span>' +
      ' <button class="btn" data-mode="wall">🧱 دیوار</button>' +
      ' <button class="btn btn-ghost" data-mode="erase">🧽 پاک‌کن</button>' +
      ' <button class="btn btn-ghost" data-mode="start">🟩 شروع</button>' +
      ' <button class="btn btn-ghost" data-mode="end">🟥 پایان</button>' +
      ' <span class="badge" data-r="status"></span></div>' +
      '<div class="cl-grid mt" data-r="grid" style="grid-template-columns:repeat(' + COLS + ',1fr)"></div>' +
      '<div class="card mt"><strong>تفاوت الگوریتم‌ها</strong><p class="muted mt">' +
      '<b>BFS</b> موج‌وار در همهٔ جهت‌ها پخش می‌شود و کوتاه‌ترین مسیر را پیدا می‌کند. ' +
      '<b>Dijkstra</b> شبیه BFS است ولی برای گراف‌های وزن‌دار طراحی شده. ' +
      '<b>A*</b> با تخمین فاصله تا هدف (هیوریستیک) هوشمندانه‌تر حرکت می‌کند و معمولاً خانه‌های کمتری را بررسی می‌کند.</p></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };
    var gridEl = q('grid'), cells = [];

    for (var r = 0; r < ROWS; r++) for (var c = 0; c < COLS; c++) {
      var cell = document.createElement('div');
      cell.className = 'cl-cell';
      cell.dataset.row = r; cell.dataset.col = c;
      gridEl.appendChild(cell); cells.push(cell);
    }
    function draw() {
      cells.forEach(function (cell) {
        var rr = Number(cell.dataset.row), cc = Number(cell.dataset.col), k = key(rr, cc);
        cell.className = 'cl-cell' +
          (rr === start.row && cc === start.col ? ' start'
          : rr === end.row && cc === end.col ? ' end'
          : walls.has(k) ? ' wall'
          : pathSet.has(k) ? ' path'
          : visitedSet.has(k) ? ' visited' : '');
      });
    }
    function apply(cell) {
      var rr = Number(cell.dataset.row), cc = Number(cell.dataset.col), k = key(rr, cc);
      var isStart = rr === start.row && cc === start.col, isEnd = rr === end.row && cc === end.col;
      if (mode === 'start' && !isEnd) { start = { row: rr, col: cc }; walls.delete(k); }
      else if (mode === 'end' && !isStart) { end = { row: rr, col: cc }; walls.delete(k); }
      else if (mode === 'wall' && !isStart && !isEnd) walls.add(k);
      else if (mode === 'erase') walls.delete(k);
      visitedSet.clear(); pathSet.clear();
      draw();
    }
    gridEl.addEventListener('pointerdown', function (e) {
      if (!e.target.classList.contains('cl-cell')) return;
      e.preventDefault(); dragging = true; apply(e.target);
    });
    gridEl.addEventListener('pointerover', function (e) {
      if (dragging && e.target.classList.contains('cl-cell') && (mode === 'wall' || mode === 'erase')) apply(e.target);
    });
    function onUp() { dragging = false; }
    window.addEventListener('pointerup', onUp);
    root.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        mode = b.getAttribute('data-mode');
        root.querySelectorAll('[data-mode]').forEach(function (x) {
          x.classList.toggle('btn-ghost', x !== b);
        });
      });
    });
    function stopAnim() { clearTimeout(timer); timer = null; }
    q('clear-walls').addEventListener('click', function () {
      stopAnim(); walls.clear(); visitedSet.clear(); pathSet.clear(); q('status').textContent = ''; draw();
    });
    q('clear-path').addEventListener('click', function () {
      stopAnim(); visitedSet.clear(); pathSet.clear(); q('status').textContent = ''; draw();
    });
    q('maze').addEventListener('click', function () {
      stopAnim(); walls.clear(); visitedSet.clear(); pathSet.clear();
      for (var rr = 0; rr < ROWS; rr++) for (var cc = 0; cc < COLS; cc++) {
        if ((rr === start.row && cc === start.col) || (rr === end.row && cc === end.col)) continue;
        if (Math.random() < 0.27) walls.add(key(rr, cc));
      }
      q('status').textContent = ''; draw();
    });
    q('run').addEventListener('click', function () {
      stopAnim(); visitedSet.clear(); pathSet.clear(); draw();
      var grid = [];
      for (var rr = 0; rr < ROWS; rr++) {
        var row = [];
        for (var cc = 0; cc < COLS; cc++) row.push(walls.has(key(rr, cc)) ? 1 : 0);
        grid.push(row);
      }
      var res = callFindPath(grid, start, end, q('algo').value);
      if (!res) { toast('تابع مسیریابی در دسترس نیست'); return; }
      var visited = (res.visited || []).map(normCell).filter(Boolean);
      var path = (res.path || []).map(normCell).filter(Boolean);
      var found = res.found != null ? !!res.found : path.length > 0;
      q('status').textContent = 'در حال جستجو…';
      var i = 0, batch = Math.max(1, Math.ceil(visited.length / 90));
      (function stepVisited() {
        for (var n = 0; n < batch && i < visited.length; n++, i++)
          visitedSet.add(key(visited[i].row, visited[i].col));
        draw();
        if (i < visited.length) { timer = setTimeout(stepVisited, 16); return; }
        var j = 0;
        (function stepPath() {
          if (j < path.length) { pathSet.add(key(path[j].row, path[j].col)); j++; draw(); timer = setTimeout(stepPath, 28); return; }
          q('status').textContent = found
            ? '✅ مسیر پیدا شد — طول: ' + fa(path.length) + ' خانه، بررسی‌شده: ' + fa(visited.length)
            : '⛔ مسیری وجود ندارد (بررسی‌شده: ' + fa(visited.length) + ' خانه)';
        })();
      })();
    });
    draw();
    registerCleanup(function () { stopAnim(); window.removeEventListener('pointerup', onUp); });
  }

  /* ================= BINARY SEARCH ================= */
  function buildBinary(root, registerCleanup) {
    var arr = [], steps = [], idx = -1, foundIndex = -1, timer = null, playing = false;
    root.innerHTML =
      '<p class="muted">جستجوی دودویی روی آرایهٔ <b>مرتب</b> کار می‌کند: هر بار وسط بازه را چک می‌کند و نصف داده را کنار می‌گذارد — پیچیدگی <span dir="ltr">O(log n)</span>.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <label>عدد مورد جستجو: <input class="input" data-r="target" type="number" dir="ltr" style="width:110px"></label>' +
      ' <button class="btn btn-primary" data-r="run">▶ جستجو</button>' +
      ' <button class="btn" data-r="step">⏭ گام بعدی</button>' +
      ' <button class="btn" data-r="new">🎲 آرایهٔ جدید</button>' +
      ' <button class="btn btn-ghost" data-r="reset">↺ بازنشانی</button>' +
      ' <span class="badge" data-r="status"></span></div>' +
      '<div class="cl-boxes mt" data-r="boxes"></div>' +
      '<div class="cl-legend mt"><span><span class="cl-dot" style="background:#d29922"></span>وسط (mid)</span>' +
      '<span style="opacity:.55">کم‌رنگ = خارج از بازهٔ جستجو</span>' +
      '<span><span class="cl-dot" style="background:#238636"></span>پیدا شد</span></div>' +
      '<div class="output mt" data-r="log" dir="rtl"></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };

    function newArray() {
      var set = new Set();
      while (set.size < 20) set.add(1 + Math.floor(Math.random() * 99));
      arr = Array.from(set).sort(function (a, b) { return a - b; });
      q('target').value = arr[Math.floor(Math.random() * arr.length)];
      reset();
    }
    function compute() {
      var target = Number(q('target').value);
      var fn = tools().binarySearchSteps;
      if (typeof fn === 'function') {
        try {
          var r = fn(arr.slice(), target);
          steps = (r && r.steps) || []; foundIndex = r && typeof r.index === 'number' ? r.index : -1;
          return;
        } catch (e) { /* fall through */ }
      }
      steps = []; foundIndex = -1;
      var lo = 0, hi = arr.length - 1;
      while (lo <= hi) {
        var mid = (lo + hi) >> 1;
        steps.push({ lo: lo, hi: hi, mid: mid });
        if (arr[mid] === target) { foundIndex = mid; break; }
        if (arr[mid] < target) lo = mid + 1; else hi = mid - 1;
      }
    }
    function draw() {
      var s = idx >= 0 ? steps[idx] : null;
      var finished = idx >= steps.length - 1 && steps.length > 0;
      q('boxes').innerHTML = arr.map(function (v, i) {
        var cls = 'cl-box';
        if (finished && foundIndex === i) cls += ' found';
        else if (s && i === s.mid) cls += ' mid';
        else if (s && (i < s.lo || i > s.hi)) cls += ' out';
        else if (s) cls += ' in-range';
        var label = s && i === s.lo ? 'lo' : s && i === s.hi ? 'hi' : s && i === s.mid ? 'mid' : '';
        return '<div class="' + cls + '">' + fa(v) + '<small>' + (label || ('[' + i + ']')) + '</small></div>';
      }).join('');
      if (!s) { q('log').textContent = 'عدد را انتخاب کن و «جستجو» را بزن.'; q('status').textContent = ''; return; }
      var target = Number(q('target').value);
      var msg = 'گام ' + fa(idx + 1) + ' از ' + fa(steps.length) + ': بازه [' + fa(s.lo) + ' … ' + fa(s.hi) +
        ']، وسط = ' + fa(arr[s.mid]);
      if (arr[s.mid] === target) msg += ' → برابر با هدف است! 🎯';
      else if (arr[s.mid] < target) msg += ' → کوچک‌تر از هدف است، نیمهٔ چپ حذف می‌شود.';
      else msg += ' → بزرگ‌تر از هدف است، نیمهٔ راست حذف می‌شود.';
      q('log').textContent = msg;
      q('status').textContent = finished
        ? (foundIndex >= 0 ? '✅ در اندیس ' + fa(foundIndex) + ' پیدا شد (' + fa(steps.length) + ' مقایسه)'
                           : '⛔ پیدا نشد (' + fa(steps.length) + ' مقایسه)')
        : '';
    }
    function stop() { playing = false; clearTimeout(timer); timer = null; }
    function advance() {
      if (idx < steps.length - 1) { idx++; draw(); return true; }
      return false;
    }
    function reset() { stop(); compute(); idx = -1; draw(); }
    q('run').addEventListener('click', function () {
      stop(); compute(); idx = -1; draw();
      if (!steps.length) { q('status').textContent = '⛔ پیدا نشد'; return; }
      playing = true;
      (function tick() {
        if (!playing) return;
        if (advance()) timer = setTimeout(tick, 750);
        else playing = false;
      })();
    });
    q('step').addEventListener('click', function () {
      stop();
      if (idx >= steps.length - 1) { compute(); idx = -1; }
      advance();
    });
    q('new').addEventListener('click', newArray);
    q('reset').addEventListener('click', reset);
    q('target').addEventListener('change', reset);
    newArray();
    registerCleanup(stop);
  }

  /* ================= STACK & QUEUE ================= */
  function buildStackQueue(root, registerCleanup) {
    var stack = [10, 20, 30], queue = ['A', 'B', 'C'];
    root.innerHTML =
      '<div class="cl-split" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px">' +
      '<section class="panel"><h3>🥞 پشته (Stack) — LIFO</h3>' +
      '<p class="muted mt">مثل بشقاب‌های روی هم: آخرین چیزی که گذاشتی، اولین چیزی است که برمی‌داری. ' +
      '<span dir="ltr">push</span> اضافه می‌کند، <span dir="ltr">pop</span> از بالا برمی‌دارد، <span dir="ltr">peek</span> فقط نگاه می‌کند.</p>' +
      '<div class="cl-flexwrap mt"><input class="input" data-r="s-input" dir="ltr" style="width:110px" placeholder="مقدار">' +
      '<button class="btn btn-primary" data-r="push">push ⬇</button>' +
      '<button class="btn" data-r="pop">pop ⬆</button>' +
      '<button class="btn btn-ghost" data-r="peek">peek 👀</button>' +
      '<button class="btn btn-ghost" data-r="s-clear">خالی کن</button></div>' +
      '<div class="mt"><span class="badge">اندازه: <b data-r="s-size"></b></span> <span class="muted" data-r="s-msg"></span></div>' +
      '<div class="cl-stack mt" data-r="stack"></div><p class="muted mt">⬆ بالای پشته (top)</p></section>' +
      '<section class="panel"><h3>🚶 صف (Queue) — FIFO</h3>' +
      '<p class="muted mt">مثل صف نانوایی: اولین نفر، اولین نفر است که کارش انجام می‌شود. ' +
      '<span dir="ltr">enqueue</span> به انتها اضافه می‌کند و <span dir="ltr">dequeue</span> از جلو برمی‌دارد.</p>' +
      '<div class="cl-flexwrap mt"><input class="input" data-r="q-input" dir="ltr" style="width:110px" placeholder="مقدار">' +
      '<button class="btn btn-primary" data-r="enqueue">enqueue ➕</button>' +
      '<button class="btn" data-r="dequeue">dequeue ➖</button>' +
      '<button class="btn btn-ghost" data-r="front">front 👀</button>' +
      '<button class="btn btn-ghost" data-r="q-clear">خالی کن</button></div>' +
      '<div class="mt"><span class="badge">اندازه: <b data-r="q-size"></b></span> <span class="muted" data-r="q-msg"></span></div>' +
      '<div class="cl-queue mt" data-r="queue"></div>' +
      '<p class="muted mt">جلو (front) ⬅ … ⬅ عقب (rear) — خروج از جلو، ورود از عقب</p></section></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };
    var MAX = 12;

    function draw() {
      q('stack').innerHTML = stack.length
        ? stack.map(function (v, i) {
            return '<div class="cl-stack-item' + (i === stack.length - 1 ? ' top' : '') + '">' + esc(v) +
              (i === stack.length - 1 ? ' ← top' : '') + '</div>';
          }).join('')
        : '<div class="empty-state">پشته خالی است</div>';
      q('s-size').textContent = fa(stack.length);
      q('queue').innerHTML = queue.length
        ? queue.map(function (v, i) {
            return '<div class="cl-queue-item' + (i === 0 ? ' front' : '') + '">' + esc(v) +
              (i === 0 ? '<br><small>front</small>' : i === queue.length - 1 ? '<br><small>rear</small>' : '') + '</div>';
          }).join('')
        : '<div class="empty-state">صف خالی است</div>';
      q('q-size').textContent = fa(queue.length);
    }
    function val(input, fallback) {
      var v = input.value.trim();
      input.value = ''; input.focus();
      return v || fallback;
    }
    q('push').addEventListener('click', function () {
      if (stack.length >= MAX) { q('s-msg').textContent = 'پشته پر است! (حداکثر ' + fa(MAX) + ')'; return; }
      var v = val(q('s-input'), Math.floor(Math.random() * 90) + 10);
      stack.push(v); q('s-msg').textContent = '«' + v + '» روی پشته گذاشته شد.'; draw();
    });
    q('pop').addEventListener('click', function () {
      q('s-msg').textContent = stack.length ? '«' + stack.pop() + '» از بالای پشته برداشته شد.' : 'پشته خالی است؛ چیزی برای برداشتن نیست ⛔';
      draw();
    });
    q('peek').addEventListener('click', function () {
      q('s-msg').textContent = stack.length ? 'بالای پشته: «' + stack[stack.length - 1] + '» (حذف نشد)' : 'پشته خالی است.';
    });
    q('s-clear').addEventListener('click', function () { stack = []; q('s-msg').textContent = 'پشته خالی شد.'; draw(); });
    q('enqueue').addEventListener('click', function () {
      if (queue.length >= MAX) { q('q-msg').textContent = 'صف پر است! (حداکثر ' + fa(MAX) + ')'; return; }
      var v = val(q('q-input'), String.fromCharCode(65 + Math.floor(Math.random() * 26)));
      queue.push(v); q('q-msg').textContent = '«' + v + '» به انتهای صف اضافه شد.'; draw();
    });
    q('dequeue').addEventListener('click', function () {
      q('q-msg').textContent = queue.length ? '«' + queue.shift() + '» از جلوی صف خارج شد.' : 'صف خالی است؛ کسی در صف نیست ⛔';
      draw();
    });
    q('front').addEventListener('click', function () {
      q('q-msg').textContent = queue.length ? 'جلوی صف: «' + queue[0] + '» (حذف نشد)' : 'صف خالی است.';
    });
    q('q-clear').addEventListener('click', function () { queue = []; q('q-msg').textContent = 'صف خالی شد.'; draw(); });
    q('s-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('push').click(); });
    q('q-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('enqueue').click(); });
    draw();
    registerCleanup(function () {});
  }

  /* ================= MAIN VIEW ================= */
  function renderVisualizer(container) {
    injectStyle();
    var cleanups = [];
    var registerCleanup = function (fn) { if (typeof fn === 'function') cleanups.push(fn); };
    var tabs = [
      { id: 'sorting', label: '📊 مرتب‌سازی', build: buildSorting },
      { id: 'path', label: '🗺 مسیریابی', build: buildPath },
      { id: 'binary', label: '🔍 جستجوی دودویی', build: buildBinary },
      { id: 'stackqueue', label: '🥞 پشته و صف', build: buildStackQueue }
    ];
    container.innerHTML =
      '<div class="cl-viz"><h2 class="section-title">🎬 مصورساز الگوریتم‌ها</h2>' +
      '<div class="tabs" data-r="tabs" style="flex-wrap:wrap">' +
      tabs.map(function (t, i) {
        return '<button class="tab' + (i === 0 ? ' active' : '') + '" data-tab="' + t.id + '">' + t.label + '</button>';
      }).join('') + '</div><div class="mt" data-r="body"></div></div>';
    var body = container.querySelector('[data-r="body"]');
    var tabCleanups = [];
    function show(tab) {
      tabCleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      tabCleanups = [];
      body.innerHTML = '';
      tab.build(body, function (fn) { tabCleanups.push(fn); registerCleanup(fn); });
    }
    container.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        container.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        show(tabs.filter(function (t) { return t.id === btn.getAttribute('data-tab'); })[0]);
      });
    });
    show(tabs[0]);
    return function cleanup() {
      tabCleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      cleanups.forEach(function (fn) { try { fn(); } catch (e) {} });
      tabCleanups = []; cleanups = [];
    };
  }

  function register() {
    if (!CL() || typeof CL().registerView !== 'function') return false;
    CL().registerView('visualizer', renderVisualizer);
    return true;
  }
  if (!register()) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { register(); });
    } else {
      var tries = 0;
      var iv = setInterval(function () { if (register() || ++tries > 50) clearInterval(iv); }, 100);
    }
  }
})();
