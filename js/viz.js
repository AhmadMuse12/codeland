/* CodeLand — viz.js : visualizer (sorting / pathfinding / binary search / stack & queue / BST / linked list) */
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
      '.cl-flexwrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.cl-bst-wrap{overflow-x:auto;direction:ltr;background:var(--bg,#0d1117);border:1px solid var(--border,#30363d);border-radius:10px;padding:10px;min-height:120px}',
      '.cl-bst-svg{display:block;margin:0 auto}',
      '.cl-bst-edge{stroke:#484f58;stroke-width:2}',
      '.cl-bst-node circle{fill:var(--surface,#161b22);stroke:#58a6ff;stroke-width:2;transition:fill .25s,stroke .25s}',
      '.cl-bst-node text{fill:var(--text,#e6edf3);font-size:14px;font-weight:700;text-anchor:middle;dominant-baseline:central;font-family:ui-monospace,Menlo,Consolas,monospace}',
      '.cl-bst-node.path circle{fill:#d29922;stroke:#d29922}.cl-bst-node.path text{fill:#111}',
      '.cl-bst-node.visit circle{fill:#8957e5;stroke:#8957e5}.cl-bst-node.visit text{fill:#fff}',
      '.cl-bst-node.done circle{fill:#1f6feb;stroke:#1f6feb}.cl-bst-node.done text{fill:#fff}',
      '.cl-bst-node.found circle,.cl-bst-node.new circle{fill:#238636;stroke:#3fb950;stroke-width:3}',
      '.cl-bst-node.found text,.cl-bst-node.new text{fill:#fff}',
      '.cl-bst-node.danger circle{fill:#f85149;stroke:#f85149}.cl-bst-node.danger text{fill:#fff}',
      '.cl-trav{display:flex;flex-wrap:wrap;gap:6px;direction:ltr;align-items:center;min-height:38px}',
      '.cl-trav-chip{min-width:40px;padding:7px 6px;text-align:center;border:1px solid #1f6feb;border-radius:8px;background:var(--surface,#161b22);font-family:ui-monospace,Menlo,Consolas,monospace;animation:cl-pop .2s}',
      '.cl-trav-arrow{opacity:.55}',
      '.cl-ll{display:flex;align-items:flex-start;gap:6px;direction:ltr;overflow-x:auto;padding:12px 8px;border:2px dashed var(--border,#30363d);border-radius:10px;min-height:104px}',
      '.cl-ll-wrap{display:flex;flex-direction:column;align-items:center;gap:4px;flex:0 0 auto}',
      '.cl-ll-tag{height:18px;font-size:11px;font-weight:800;color:#3fb950;white-space:nowrap}',
      '.cl-ll-tag.is-tail{color:#c297ff}',
      '.cl-ll-node{min-width:58px;padding:10px 8px;text-align:center;border:2px solid #58a6ff;border-radius:10px;background:var(--surface,#161b22);font-family:ui-monospace,Menlo,Consolas,monospace;transition:all .15s;animation:cl-pop .2s;white-space:nowrap}',
      '.cl-ll-node.is-head{border-color:#238636}.cl-ll-node.is-tail{border-color:#8957e5}',
      '.cl-ll-node small{display:block;font-size:10px;opacity:.7;margin-top:3px}',
      '.cl-ll-node.hl{background:#d29922;color:#111;font-weight:800;transform:scale(1.1)}',
      '.cl-ll-node.found,.cl-ll-node.new{background:#238636;color:#fff;font-weight:800;transform:scale(1.1)}',
      '.cl-ll-node.danger{background:#f85149;color:#fff;font-weight:800}',
      '.cl-ll-arrow{font-size:20px;opacity:.7;padding-top:34px;flex:0 0 auto}',
      '.cl-ll-null{padding:10px 12px;text-align:center;border:2px dashed var(--border,#30363d);border-radius:10px;opacity:.65;font-family:ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}'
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

  /* === PURE-LOGIC-START (BST + linked list; DOM-less, testable) === */
  /* ---- Binary search tree: node = { value, left, right }, values unique ---- */
  function bstNode(value) { return { value: value, left: null, right: null }; }
  function bstInsert(root, value) {
    if (!root) return { root: bstNode(value), path: [], inserted: true, duplicate: false };
    var path = [], cur = root;
    for (;;) {
      path.push(cur.value);
      if (value === cur.value) return { root: root, path: path, inserted: false, duplicate: true };
      if (value < cur.value) {
        if (!cur.left) { cur.left = bstNode(value); break; }
        cur = cur.left;
      } else {
        if (!cur.right) { cur.right = bstNode(value); break; }
        cur = cur.right;
      }
    }
    return { root: root, path: path, inserted: true, duplicate: false };
  }
  function bstSearch(root, value) {
    var path = [], cur = root;
    while (cur) {
      path.push(cur.value);
      if (value === cur.value) return { found: true, path: path };
      cur = value < cur.value ? cur.left : cur.right;
    }
    return { found: false, path: path };
  }
  /* kind: 'leaf' | 'one' (one child) | 'two' (two children -> inorder successor) */
  function bstDelete(root, value) {
    var path = [], cur = root, parent = null;
    while (cur && cur.value !== value) {
      path.push(cur.value); parent = cur;
      cur = value < cur.value ? cur.left : cur.right;
    }
    if (!cur) return { root: root, deleted: false, path: path, kind: null, successor: null };
    path.push(cur.value);
    if (cur.left && cur.right) {
      var succ = cur.right, succParent = cur;
      while (succ.left) { succParent = succ; succ = succ.left; }
      var successor = succ.value;
      cur.value = successor;
      if (succParent === cur) succParent.right = succ.right; else succParent.left = succ.right;
      return { root: root, deleted: true, path: path, kind: 'two', successor: successor };
    }
    var kind = (!cur.left && !cur.right) ? 'leaf' : 'one';
    var child = cur.left || cur.right;
    if (!parent) root = child;
    else if (parent.left === cur) parent.left = child;
    else parent.right = child;
    return { root: root, deleted: true, path: path, kind: kind, successor: null };
  }
  function bstTraverse(root, order) {
    var out = [];
    (function walk(n) {
      if (!n) return;
      if (order === 'preorder') out.push(n.value);
      walk(n.left);
      if (order === 'inorder') out.push(n.value);
      walk(n.right);
      if (order === 'postorder') out.push(n.value);
    })(root);
    return out;
  }
  function bstHeight(root) { /* in levels: empty = 0, single node = 1 */
    return root ? 1 + Math.max(bstHeight(root.left), bstHeight(root.right)) : 0;
  }
  function bstCount(root) { return root ? 1 + bstCount(root.left) + bstCount(root.right) : 0; }
  /* layout: x by inorder index (so subtrees never overlap), y by depth */
  function bstLayout(root) {
    var nodes = [], counter = 0;
    (function walk(n, depth, parent) {
      if (!n) return;
      walk(n.left, depth + 1, n.value);
      nodes.push({ value: n.value, depth: depth, order: counter++, parent: parent });
      walk(n.right, depth + 1, n.value);
    })(root, 0, null);
    return nodes;
  }

  /* ---- Singly linked list: node = { value, next } ---- */
  function llNode(value) { return { value: value, next: null }; }
  function llFromArray(values) {
    var head = null;
    for (var i = values.length - 1; i >= 0; i--) { var n = llNode(values[i]); n.next = head; head = n; }
    return head;
  }
  function llToArray(head) {
    var out = [];
    for (var cur = head; cur; cur = cur.next) out.push(cur.value);
    return out;
  }
  function llLength(head) {
    var n = 0;
    for (var cur = head; cur; cur = cur.next) n++;
    return n;
  }
  function llAppend(head, value) {
    if (!head) return llNode(value);
    var cur = head;
    while (cur.next) cur = cur.next;
    cur.next = llNode(value);
    return head;
  }
  function llPrepend(head, value) {
    var n = llNode(value); n.next = head;
    return n;
  }
  function llInsertAt(head, index, value) {
    var len = llLength(head);
    if (index < 0 || index > len) return { head: head, ok: false };
    if (index === 0) return { head: llPrepend(head, value), ok: true };
    var cur = head;
    for (var i = 0; i < index - 1; i++) cur = cur.next;
    var n = llNode(value); n.next = cur.next; cur.next = n;
    return { head: head, ok: true };
  }
  function llDeleteValue(head, value) {
    var cur = head, prev = null, index = 0;
    while (cur) {
      if (String(cur.value) === String(value)) {
        if (prev) prev.next = cur.next; else head = cur.next;
        return { head: head, deleted: true, index: index };
      }
      prev = cur; cur = cur.next; index++;
    }
    return { head: head, deleted: false, index: -1 };
  }
  function llDeleteIndex(head, index) {
    var len = llLength(head);
    if (index < 0 || index >= len) return { head: head, deleted: false, value: null };
    if (index === 0) return { head: head.next, deleted: true, value: head.value };
    var cur = head;
    for (var i = 0; i < index - 1; i++) cur = cur.next;
    var removed = cur.next;
    cur.next = removed.next;
    return { head: head, deleted: true, value: removed.value };
  }
  function llSearch(head, value) {
    var index = 0;
    for (var cur = head; cur; cur = cur.next, index++)
      if (String(cur.value) === String(value)) return index;
    return -1;
  }
  function llReverse(head) {
    var prev = null, cur = head;
    while (cur) { var next = cur.next; cur.next = prev; prev = cur; cur = next; }
    return prev;
  }
  /* === PURE-LOGIC-END === */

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

  /* ================= BST ================= */
  function buildBST(root, registerCleanup) {
    var MAX = 31, tree = null, timers = [];
    [50, 30, 70, 20, 40, 60, 80].forEach(function (v) { tree = bstInsert(tree, v).root; });
    root.innerHTML =
      '<p class="muted">در <b>درخت جست‌وجوی دودویی</b> هر گره یک قانون دارد: همهٔ گره‌های زیردرخت <b>چپ</b> کوچک‌تر و همهٔ گره‌های زیردرخت <b>راست</b> بزرگ‌تر از خودش‌اند. ' +
      'برای همین جستجو در هر گام نصف درخت را کنار می‌گذارد.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <label>مقدار: <input class="input" data-r="value" type="number" dir="ltr" style="width:110px" placeholder="مثلاً 45"></label>' +
      ' <button class="btn btn-primary" data-r="insert">➕ درج</button>' +
      ' <button class="btn" data-r="search">🔍 جستجو</button>' +
      ' <button class="btn" data-r="delete">🗑 حذف</button>' +
      ' <button class="btn" data-r="random">🎲 درخت تصادفی</button>' +
      ' <button class="btn btn-ghost" data-r="clear">پاک کردن</button></div>' +
      '<div class="cl-flexwrap mt"><span class="badge">تعداد گره‌ها: <b data-r="count"></b></span>' +
      ' <span class="badge">ارتفاع (سطح): <b data-r="height"></b></span>' +
      ' <span class="badge">ریشه: <b data-r="root-val"></b></span>' +
      ' <span class="badge">کمینه – بیشینه: <b data-r="minmax"></b></span></div>' +
      '<div class="cl-bst-wrap mt" data-r="tree"></div>' +
      '<div class="cl-flexwrap mt"><span class="muted">پیمایش:</span>' +
      ' <button class="btn" data-r="trav-inorder">میان‌ترتیب (Inorder)</button>' +
      ' <button class="btn" data-r="trav-preorder">پیش‌ترتیب (Preorder)</button>' +
      ' <button class="btn" data-r="trav-postorder">پس‌ترتیب (Postorder)</button></div>' +
      '<div class="cl-trav mt" data-r="trav"></div>' +
      '<div class="output mt" data-r="log" dir="rtl"></div>' +
      '<div class="card mt"><strong>پیچیدگی و نکته‌ها</strong><p class="muted mt">' +
      'جستجو، درج و حذف همگی <span dir="ltr">O(h)</span> هستند (h = ارتفاع). اگر درخت متعادل بماند <span dir="ltr">h ≈ log n</span> و خیلی سریع است؛ ' +
      'ولی اگر مقادیر را مرتب درج کنی، درخت به یک خط راست (شبیه لیست) تبدیل می‌شود و <span dir="ltr">O(n)</span> می‌شود — خودت امتحان کن! ' +
      'پیمایش <b>میان‌ترتیب</b> همیشه مقادیر را مرتب‌شده تحویل می‌دهد. حذف گرهٔ دوفرزندی با «جانشین» انجام می‌شود: کوچک‌ترین گرهٔ زیردرخت راست.</p></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };

    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function log(msg) { q('log').textContent = msg; }
    function pathText(path) { return path.map(function (v) { return fa(v); }).join(' ← '); }

    function draw(highlights) {
      highlights = highlights || {};
      var count = bstCount(tree), sorted = bstTraverse(tree, 'inorder');
      q('count').textContent = fa(count);
      q('height').textContent = fa(bstHeight(tree));
      q('root-val').textContent = tree ? fa(tree.value) : '—';
      q('minmax').textContent = count ? fa(sorted[0]) + ' – ' + fa(sorted[count - 1]) : '—';
      if (!tree) {
        q('tree').innerHTML = '<div class="empty-state">درخت خالی است؛ یک مقدار درج کن یا «درخت تصادفی» را بزن 🌳</div>';
        return;
      }
      var DX = 64, DY = 78, R = 21, TOP = 34;
      var nodes = bstLayout(tree), pos = {};
      nodes.forEach(function (n) { pos[n.value] = { x: (n.order + 0.5) * DX, y: TOP + n.depth * DY }; });
      var width = Math.max(360, count * DX), height = TOP + bstHeight(tree) * DY;
      var edges = nodes.filter(function (n) { return n.parent != null; }).map(function (n) {
        var a = pos[n.parent], b = pos[n.value];
        return '<line class="cl-bst-edge" x1="' + a.x + '" y1="' + a.y + '" x2="' + b.x + '" y2="' + b.y + '"/>';
      }).join('');
      var circles = nodes.map(function (n) {
        var p = pos[n.value], cls = highlights[n.value] ? ' ' + highlights[n.value] : '';
        return '<g class="cl-bst-node' + cls + '"><title>' + fa(n.value) + '</title>' +
          '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + R + '"/>' +
          '<text x="' + p.x + '" y="' + (p.y + 1) + '">' + fa(n.value) + '</text></g>';
      }).join('');
      q('tree').innerHTML = '<svg class="cl-bst-svg" width="' + width + '" height="' + height +
        '" viewBox="0 0 ' + width + ' ' + height + '" role="img" aria-label="درخت جست‌وجوی دودویی">' +
        edges + circles + '</svg>';
    }
    /* highlight seq step by step: trail = visited, current, final = last node */
    function animateSeq(seq, opts) {
      clearTimers();
      opts = opts || {};
      if (!seq.length) { draw({}); if (opts.done) opts.done(); return; }
      var interval = opts.interval || 450;
      (function step(i) {
        var hl = {};
        for (var j = 0; j < i; j++) hl[seq[j]] = opts.trail || 'path';
        hl[seq[i]] = i === seq.length - 1 && opts.final ? opts.final : (opts.current || opts.trail || 'path');
        draw(hl);
        if (opts.onStep) opts.onStep(i);
        if (i < seq.length - 1) later(function () { step(i + 1); }, interval);
        else if (opts.done) later(opts.done, interval);
      })(0);
    }
    function readValue() {
      var raw = q('value').value.trim(), v = Number(raw);
      if (raw === '' || !isFinite(v) || Math.floor(v) !== v || v < -999 || v > 999) {
        log('⚠️ یک عدد صحیح بین ' + fa(-999) + ' و ' + fa(999) + ' وارد کن.');
        q('value').focus();
        return null;
      }
      return v;
    }
    function resetTrav() {
      q('trav').innerHTML = '<span class="muted" dir="rtl">ترتیب پیمایش اینجا نمایش داده می‌شود.</span>';
    }

    q('insert').addEventListener('click', function () {
      var v = readValue(); if (v == null) return;
      if (bstCount(tree) >= MAX && !bstSearch(tree, v).found) {
        log('درخت پر است! (حداکثر ' + fa(MAX) + ' گره برای خوانایی)'); return;
      }
      var res = bstInsert(tree, v);
      if (res.duplicate) {
        animateSeq(res.path, { final: 'danger', done: function () {
          log('⚠️ مقدار ' + fa(v) + ' از قبل در درخت هست؛ در BST مقدار تکراری درج نمی‌شود. مسیر: ' + pathText(res.path));
        } });
        return;
      }
      tree = res.root;
      log('در حال درج ' + fa(v) + '…');
      animateSeq(res.path.concat([v]), { final: 'new', done: function () {
        log('✅ ' + fa(v) + ' درج شد' + (res.path.length
          ? ' — مسیر از ریشه: ' + pathText(res.path.concat([v])) + ' (در هر گره: کوچک‌تر = چپ، بزرگ‌تر = راست).'
          : ' — این اولین گره و ریشهٔ درخت شد.'));
      } });
      q('value').value = ''; q('value').focus();
    });
    q('search').addEventListener('click', function () {
      var v = readValue(); if (v == null) return;
      if (!tree) { log('درخت خالی است؛ چیزی برای جستجو نیست ⛔'); return; }
      var res = bstSearch(tree, v);
      log('در حال جستجوی ' + fa(v) + '…');
      animateSeq(res.path, { final: res.found ? 'found' : 'danger', done: function () {
        log(res.found
          ? '✅ ' + fa(v) + ' پیدا شد — مسیر جستجو: ' + pathText(res.path) + ' (' + fa(res.path.length) + ' مقایسه).'
          : '⛔ ' + fa(v) + ' در درخت نیست — مسیر جستجو: ' + pathText(res.path) + ' و بعد به جای خالی (null) رسیدیم.');
      } });
    });
    q('delete').addEventListener('click', function () {
      var v = readValue(); if (v == null) return;
      if (!tree) { log('درخت خالی است؛ چیزی برای حذف نیست ⛔'); return; }
      var res = bstDelete(tree, v);
      if (!res.deleted) {
        animateSeq(res.path, { final: 'danger', done: function () {
          log('⛔ ' + fa(v) + ' در درخت نیست، پس چیزی حذف نشد. مسیر جستجو: ' + pathText(res.path));
        } });
        return;
      }
      tree = res.root;
      var seq = res.path.slice(), final = 'path';
      if (res.kind === 'two') { seq[seq.length - 1] = res.successor; final = 'new'; }
      else seq = seq.slice(0, -1);
      var msg = res.kind === 'leaf'
        ? '🗑 ' + fa(v) + ' حذف شد — گرهٔ برگ بود (بدون فرزند)، پس ساده جدا شد.'
        : res.kind === 'one'
          ? '🗑 ' + fa(v) + ' حذف شد — فقط یک فرزند داشت، پس فرزندش جایش را گرفت.'
          : '🗑 ' + fa(v) + ' حذف شد — دو فرزند داشت، پس جانشینش (کوچک‌ترینِ زیردرخت راست = ' + fa(res.successor) + ') جایش نشست.';
      if (seq.length) animateSeq(seq, { final: final, done: function () { log(msg); } });
      else { clearTimers(); draw({}); log(msg); }
      resetTrav();
    });
    q('random').addEventListener('click', function () {
      clearTimers();
      var set = new Set();
      while (set.size < 9) set.add(5 + Math.floor(Math.random() * 91));
      var values = Array.from(set);
      tree = null;
      values.forEach(function (v) { tree = bstInsert(tree, v).root; });
      draw({}); resetTrav();
      log('🎲 درخت تصادفی ساخته شد — ترتیب درج: ' + values.map(function (v) { return fa(v); }).join('، '));
    });
    q('clear').addEventListener('click', function () {
      clearTimers(); tree = null; draw({}); resetTrav();
      log('درخت پاک شد.');
    });
    var TRAVERSALS = {
      inorder: 'میان‌ترتیب (چپ ← گره ← راست): خروجی همیشه مرتب‌شده است! 🎯',
      preorder: 'پیش‌ترتیب (گره ← چپ ← راست): برای کپی‌کردن یا ذخیرهٔ ساختار درخت کاربرد دارد.',
      postorder: 'پس‌ترتیب (چپ ← راست ← گره): برای حذف درخت یا محاسبهٔ عبارت‌ها کاربرد دارد.'
    };
    Object.keys(TRAVERSALS).forEach(function (order) {
      q('trav-' + order).addEventListener('click', function () {
        if (!tree) { log('درخت خالی است؛ پیمایشی در کار نیست ⛔'); return; }
        var seq = bstTraverse(tree, order);
        animateSeq(seq, {
          trail: 'done', current: 'visit', final: 'done', interval: 550,
          onStep: function (i) {
            q('trav').innerHTML = seq.slice(0, i + 1).map(function (v, k) {
              return (k ? '<span class="cl-trav-arrow">→</span>' : '') +
                '<span class="cl-trav-chip">' + fa(v) + '</span>';
            }).join('');
          },
          done: function () { log('پیمایش ' + TRAVERSALS[order]); }
        });
      });
    });
    q('value').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('insert').click(); });
    draw({}); resetTrav();
    log('یک مقدار وارد کن و درج، جستجو یا حذف را بزن؛ یا پیمایش‌ها را امتحان کن 🌳');
    registerCleanup(clearTimers);
  }

  /* ================= LINKED LIST ================= */
  function buildLinkedList(root, registerCleanup) {
    var MAX = 14, head = llFromArray([10, 20, 30, 40]), logs = [], timers = [];
    root.innerHTML =
      '<p class="muted">در <b>لیست پیوندی</b> هر گره یک مقدار و یک اشاره‌گر <span dir="ltr">next</span> به گرهٔ بعدی دارد؛ ' +
      'آخرین گره به <span dir="ltr">null</span> اشاره می‌کند. برخلاف آرایه، برای رسیدن به یک گره باید از <span dir="ltr">head</span> قدم‌به‌قدم جلو رفت.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <label>مقدار: <input class="input" data-r="value" dir="ltr" style="width:110px" placeholder="مقدار"></label>' +
      ' <label>اندیس: <input class="input" data-r="index" type="number" dir="ltr" style="width:80px" placeholder="0"></label></div>' +
      '<div class="cl-flexwrap mt">' +
      ' <button class="btn btn-primary" data-r="append">append — افزودن به انتها</button>' +
      ' <button class="btn" data-r="prepend">prepend — افزودن به ابتدا</button>' +
      ' <button class="btn" data-r="insert-at">درج در اندیس</button>' +
      ' <button class="btn" data-r="delete-value">حذف مقدار</button>' +
      ' <button class="btn" data-r="delete-index">حذف اندیس</button>' +
      ' <button class="btn" data-r="search">🔍 جستجو</button>' +
      ' <button class="btn" data-r="reverse">↩ معکوس کردن (reverse)</button>' +
      ' <button class="btn btn-ghost" data-r="clear">پاک کردن</button></div>' +
      '<div class="mt"><span class="badge">اندازه: <b data-r="size"></b></span></div>' +
      '<div class="cl-ll mt" data-r="list"></div>' +
      '<div class="output mt" data-r="log" dir="rtl"></div>' +
      '<div class="card mt"><strong>پیچیدگی و نکته‌ها</strong><p class="muted mt">' +
      'دسترسی و جستجو <span dir="ltr">O(n)</span> است (باید از head جلو رفت)، ولی درج در ابتدا <span dir="ltr">O(1)</span> است چون فقط اشاره‌گر head عوض می‌شود. ' +
      'درج و حذف در وسط، بعد از رسیدن به گره، <span dir="ltr">O(1)</span> است — فقط اشاره‌گرها جابه‌جا می‌شوند و هیچ عنصری شیفت نمی‌خورد (برخلاف آرایه). ' +
      'معکوس‌کردن هم با برگرداندن جهت اشاره‌گرهای next انجام می‌شود، بدون ساخت لیست جدید.</p></div>';
    var q = function (s) { return root.querySelector('[data-r="' + s + '"]'); };

    function clearTimers() { timers.forEach(clearTimeout); timers = []; }
    function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
    function disp(v) { return /^-?\d+$/.test(String(v)) ? fa(Number(v)) : esc(v); }
    function log(msg) {
      logs.unshift(msg); logs = logs.slice(0, 6);
      q('log').innerHTML = logs.map(function (m) { return '<div>' + esc(m) + '</div>'; }).join('');
    }
    function draw(hlIndex, hlCls) {
      var values = llToArray(head);
      q('size').textContent = fa(values.length);
      if (!values.length) {
        q('list').innerHTML =
          '<div class="cl-ll-wrap"><span class="cl-ll-tag">head (سر)</span>' +
          '<div class="cl-ll-null">null</div></div>' +
          '<div class="empty-state" dir="rtl">لیست خالی است</div>';
        return;
      }
      q('list').innerHTML = values.map(function (v, i) {
        var isHead = i === 0, isTail = i === values.length - 1;
        var tag = isHead && isTail ? 'head / tail' : isHead ? 'head (سر)' : isTail ? 'tail (دم)' : '&nbsp;';
        var cls = 'cl-ll-node' + (isHead ? ' is-head' : '') + (isTail ? ' is-tail' : '') +
          (i === hlIndex && hlCls ? ' ' + hlCls : '');
        return '<div class="cl-ll-wrap"><span class="cl-ll-tag' + (isTail && !isHead ? ' is-tail' : '') + '">' + tag + '</span>' +
          '<div class="' + cls + '">' + disp(v) + '<small>[' + fa(i) + ']</small></div></div>' +
          '<span class="cl-ll-arrow">→</span>';
      }).join('') +
        '<div class="cl-ll-wrap"><span class="cl-ll-tag">&nbsp;</span><div class="cl-ll-null">null</div></div>';
    }
    function flash(index, cls) {
      draw(index, cls);
      later(function () { draw(-1); }, 1100);
    }
    function animateIndices(last, finalCls, done) {
      clearTimers();
      (function step(i) {
        draw(i, i === last ? finalCls : 'hl');
        if (i < last) later(function () { step(i + 1); }, 420);
        else if (done) later(done, 420);
      })(0);
    }
    function readValue(required) {
      var v = q('value').value.trim();
      if (!v) {
        if (required) { log('⚠️ اول یک مقدار وارد کن.'); q('value').focus(); return null; }
        v = String(Math.floor(Math.random() * 90) + 10);
      }
      q('value').value = '';
      return v;
    }
    function readIndex() {
      var raw = q('index').value.trim(), v = Number(raw);
      if (raw === '' || !isFinite(v) || Math.floor(v) !== v) {
        log('⚠️ یک اندیس صحیح وارد کن.'); q('index').focus(); return null;
      }
      return v;
    }
    function full() {
      if (llLength(head) < MAX) return false;
      log('لیست پر است! (حداکثر ' + fa(MAX) + ' گره برای خوانایی)');
      return true;
    }

    q('append').addEventListener('click', function () {
      clearTimers(); if (full()) return;
      var v = readValue(false);
      head = llAppend(head, v);
      flash(llLength(head) - 1, 'new');
      log('append: «' + v + '» به انتهای لیست اضافه شد (اندیس ' + fa(llLength(head) - 1) + ')؛ گرهٔ قبلی حالا به آن اشاره می‌کند.');
    });
    q('prepend').addEventListener('click', function () {
      clearTimers(); if (full()) return;
      var v = readValue(false);
      head = llPrepend(head, v);
      flash(0, 'new');
      log('prepend: «' + v + '» سرِ جدید لیست شد و next آن به head قبلی اشاره می‌کند — O(1)!');
    });
    q('insert-at').addEventListener('click', function () {
      clearTimers(); if (full()) return;
      var index = readIndex(); if (index == null) return;
      var v = readValue(false), res = llInsertAt(head, index, v);
      if (!res.ok) {
        log('⛔ اندیس ' + fa(index) + ' معتبر نیست؛ برای درج باید بین ' + fa(0) + ' و ' + fa(llLength(head)) + ' باشد.');
        return;
      }
      head = res.head;
      flash(index, 'new');
      log('درج: «' + v + '» در اندیس ' + fa(index) + ' نشست؛ اشاره‌گرهای دو طرفش به‌روز شدند.');
    });
    q('delete-value').addEventListener('click', function () {
      clearTimers();
      var v = readValue(true); if (v == null) return;
      var res = llDeleteValue(head, v);
      if (!res.deleted) { log('⛔ «' + v + '» در لیست نیست؛ چیزی حذف نشد.'); draw(-1); return; }
      head = res.head; draw(-1);
      log('حذف مقدار: «' + v + '» از اندیس ' + fa(res.index) + ' حذف شد و گرهٔ قبلش مستقیم به گرهٔ بعدش وصل شد.');
    });
    q('delete-index').addEventListener('click', function () {
      clearTimers();
      var index = readIndex(); if (index == null) return;
      var res = llDeleteIndex(head, index);
      if (!res.deleted) {
        log('⛔ اندیس ' + fa(index) + ' معتبر نیست؛ لیست ' + fa(llLength(head)) + ' گره دارد.');
        return;
      }
      head = res.head; draw(-1);
      log('حذف اندیس: «' + res.value + '» از اندیس ' + fa(index) + ' حذف شد.');
    });
    q('search').addEventListener('click', function () {
      var v = readValue(true); if (v == null) return;
      if (!head) { log('لیست خالی است؛ چیزی برای جستجو نیست ⛔'); return; }
      var index = llSearch(head, v), last = index >= 0 ? index : llLength(head) - 1;
      log('در حال جستجوی «' + v + '» از head به جلو…');
      animateIndices(last, index >= 0 ? 'found' : 'danger', function () {
        log(index >= 0
          ? '✅ «' + v + '» در اندیس ' + fa(index) + ' پیدا شد (' + fa(index + 1) + ' گره بررسی شد).'
          : '⛔ «' + v + '» در لیست نیست؛ همهٔ ' + fa(llLength(head)) + ' گره بررسی شدند و به null رسیدیم.');
      });
    });
    q('reverse').addEventListener('click', function () {
      if (llLength(head) < 2) { log('لیست کمتر از دو گره دارد؛ معکوس‌کردن اثری ندارد.'); return; }
      head = llReverse(head);
      log('در حال معکوس‌کردن جهت اشاره‌گرها…');
      animateIndices(llLength(head) - 1, 'found', function () {
        draw(-1);
        log('↩ reverse انجام شد: head و tail جابه‌جا شدند و جهت همهٔ اشاره‌گرهای next برعکس شد.');
      });
    });
    q('clear').addEventListener('click', function () {
      clearTimers(); head = null; draw(-1);
      log('لیست پاک شد؛ head حالا به null اشاره می‌کند.');
    });
    q('value').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('append').click(); });
    q('index').addEventListener('keydown', function (e) { if (e.key === 'Enter') q('insert-at').click(); });
    draw(-1);
    log('لیست آماده است؛ append/prepend کن، در اندیسی درج کن یا چیزی را جستجو کن 🔗');
    registerCleanup(clearTimers);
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
      { id: 'stackqueue', label: '🥞 پشته و صف', build: buildStackQueue },
      { id: 'bst', label: '🌳 درخت جست‌وجوی دودویی', build: buildBST },
      { id: 'linkedlist', label: '🔗 لیست پیوندی', build: buildLinkedList }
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
