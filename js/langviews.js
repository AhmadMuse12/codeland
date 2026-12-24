/* ============================================================
   CodeLand «کدلند» — langviews.js
   Views: 'python' («اجرای پایتون») + 'sql' («پلی‌گراند SQL»)

   Engine contracts (engine files load before this one):
     window.PyLite.runPython(code)
       -> { output, error: { message, line } | null }
     window.SQLEngine.sampleDatabase() -> db
     window.SQLEngine.executeSQL(db, sql)
       -> { columns, rows, message }   (throws Error on failure)

   Both engines are accessed defensively: a missing engine or an
   unexpected result/db shape shows a Persian message instead of
   crashing the view. Loaded as an ES module; no exports needed.
   ============================================================ */
(function () {
  'use strict';

  /* Node / non-browser guard: nothing to register there. */
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  /* ---------- shared helpers (same conventions as labs.js / viz.js) ---------- */
  function CL() { return window.CL || null; }
  function esc(s) {
    if (CL() && typeof CL().esc === 'function') return CL().esc(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>\"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg, type) { if (CL() && CL().toast) CL().toast(msg, type); }
  function faNum(n) {
    var v = Number(n);
    return isFinite(v) ? v.toLocaleString('fa-IR') : String(n == null ? '' : n);
  }
  function copyText(t) {
    if (CL() && typeof CL().copyText === 'function') { CL().copyText(t); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(
        function () { toast('کپی شد 📋'); },
        function () { toast('کپی ممکن نشد؛ متن را دستی انتخاب کنید.', 'error'); }
      );
      return;
    }
    try {
      var ta = document.createElement('textarea');
      ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      toast('کپی شد 📋');
    } catch (e) { toast('کپی ممکن نشد؛ متن را دستی انتخاب کنید.', 'error'); }
  }

  /* CL.store when available, localStorage otherwise. */
  var store = {
    get: function (k, def) {
      try {
        if (CL() && CL().store && typeof CL().store.get === 'function') {
          var v = CL().store.get(k, def);
          return v == null ? def : v;
        }
        var raw = localStorage.getItem('codeland:' + k);
        if (raw == null) return def;
        try { return JSON.parse(raw); } catch (e) { return raw; }
      } catch (e) { return def; }
    },
    set: function (k, v) {
      try {
        if (CL() && CL().store && typeof CL().store.set === 'function') { CL().store.set(k, v); return; }
        localStorage.setItem('codeland:' + k, JSON.stringify(v));
      } catch (e) { /* private mode etc. — run in-memory */ }
    }
  };

  function nowMs() {
    return (window.performance && typeof performance.now === 'function')
      ? performance.now() : Date.now();
  }
  function fmtMs(ms) {
    var v = Math.max(0, ms);
    return faNum(v < 10 ? Math.round(v * 10) / 10 : Math.round(v));
  }

  /* ---------- styles (own classes are all .cl-lang-*) ---------- */
  function injectStyle() {
    if (document.getElementById('cl-lang-style')) return;
    var st = document.createElement('style');
    st.id = 'cl-lang-style';
    st.textContent = [
      '.cl-lang{direction:rtl}',
      '.cl-lang-title{font-size:1.35rem;font-weight:800;margin:0 0 6px}',
      '.cl-lang-banner{display:flex;gap:10px;align-items:flex-start;background:var(--accent-soft,rgba(47,129,247,.14));border:1px solid var(--border,#30363d);border-radius:10px;padding:12px 14px;margin:14px 0}',
      '.cl-lang-banner-icon{font-size:1.15rem;line-height:1.4;flex:none}',
      '.cl-lang-alert{background:var(--red-soft,rgba(248,81,73,.13));border:1px solid var(--red,#f85149);color:var(--text,#e6edf3);border-radius:10px;padding:12px 14px;margin:14px 0}',
      '.cl-lang-chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0}',
      '.cl-lang-chips-label{font-weight:700;font-size:.9rem}',
      '.cl-lang-editor-wrap{display:flex;direction:ltr;background:var(--code-bg,#0a0e14);border:1px solid var(--border,#30363d);border-radius:10px;overflow:hidden}',
      '.cl-lang-editor-wrap:focus-within{border-color:var(--accent,#2f81f7);box-shadow:0 0 0 3px var(--accent-soft,rgba(47,129,247,.14))}',
      '.cl-lang-editor-wrap.cl-lang-has-error{border-color:var(--red,#f85149)}',
      '.cl-lang-gutter{flex:none;min-width:44px;padding:12px 8px 12px 4px;text-align:right;color:var(--muted,#8b949e);background:rgba(127,127,127,.07);font:13px/20px ui-monospace,Menlo,Consolas,monospace;user-select:none;overflow:hidden}',
      '.cl-lang-gutter span{display:block;height:20px;border-radius:4px;padding:0 4px}',
      '.cl-lang-gutter span.cl-lang-gutter-error{background:var(--red-soft,rgba(248,81,73,.2));color:var(--red,#f85149);font-weight:800}',
      'textarea.code-area.cl-lang-editor{flex:1;min-width:0;border:0;border-radius:0;box-shadow:none;outline:0;background:transparent;padding:12px;font-size:13.5px;line-height:20px;white-space:pre;overflow:auto;resize:vertical;tab-size:4}',
      'textarea.code-area.cl-lang-editor:focus{border:0;box-shadow:none}',
      '.cl-lang-editor-py{min-height:320px}',
      '.cl-lang-editor-sql{min-height:170px}',
      '.cl-lang-output{min-height:120px;max-height:420px}',
      '.cl-lang-output-empty{direction:rtl;text-align:right;color:var(--muted,#8b949e);font-family:inherit}',
      '.cl-lang-error-box{background:var(--red-soft,rgba(248,81,73,.13));border:1px solid var(--red,#f85149);border-radius:10px;padding:12px 14px;margin-top:12px}',
      '.cl-lang-error-msg{direction:ltr;text-align:left;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.88rem;white-space:pre-wrap;word-break:break-word;margin-top:6px}',
      '.cl-lang-message{border-radius:10px;padding:11px 14px;margin-top:12px;border:1px solid var(--border,#30363d)}',
      '.cl-lang-message-ok{background:var(--green-soft,rgba(63,185,80,.14))}',
      '.cl-lang-message-err{background:var(--red-soft,rgba(248,81,73,.13));border-color:var(--red,#f85149)}',
      '.cl-lang-head-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}',
      '.cl-lang-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.cl-lang-sql-layout{display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;align-items:start}',
      '@media(max-width:900px){.cl-lang-sql-layout{grid-template-columns:1fr}}',
      '@media(max-width:900px){.cl-lang-grid2{grid-template-columns:1fr}}',
      '.cl-lang-schema-table{border:1px solid var(--border-soft,#21262d);border-radius:10px;padding:10px 12px;margin-bottom:10px;background:var(--surface-2,#1c2128)}',
      '.cl-lang-schema-head{display:flex;gap:8px;align-items:center;justify-content:space-between;width:100%;background:none;border:0;padding:0;color:var(--text,#e6edf3);font:inherit;text-align:start;cursor:pointer}',
      '.cl-lang-schema-name{direction:ltr;font-family:ui-monospace,Menlo,Consolas,monospace;font-weight:700;word-break:break-all}',
      '.cl-lang-schema-cols{list-style:none;margin:8px 0 0;padding:0;direction:ltr;text-align:left}',
      '.cl-lang-schema-cols li{padding:2px 0}',
      '.cl-lang-col-btn{background:none;border:0;padding:1px 4px;border-radius:5px;color:var(--text-2,#c9d1d9);font:12.5px ui-monospace,Menlo,Consolas,monospace;cursor:pointer;text-align:left;word-break:break-all}',
      '.cl-lang-col-btn:hover{background:var(--surface-3,#21262d);color:var(--text,#e6edf3)}',
      '.cl-lang-col-type{color:var(--muted,#8b949e);font-size:11.5px;margin-left:6px;text-transform:uppercase}',
      '.cl-lang-table-wrap{overflow:auto;border:1px solid var(--border-soft,#21262d);border-radius:10px;max-height:480px;direction:ltr;margin-top:12px}',
      '.cl-lang-table{width:100%;border-collapse:collapse;font-size:.9rem}',
      '.cl-lang-table th,.cl-lang-table td{padding:8px 12px;border-bottom:1px solid var(--border-soft,#21262d);text-align:left;vertical-align:top;white-space:nowrap}',
      '.cl-lang-table thead th{position:sticky;top:0;z-index:1;background:var(--surface-2,#1c2128);color:var(--text,#e6edf3);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.85rem}',
      '.cl-lang-table tbody tr:hover{background:var(--surface-2,#1c2128)}',
      '.cl-lang-null{color:var(--muted,#8b949e);font-style:italic;font-size:.82rem}',
      '.cl-lang-history{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;max-height:300px;overflow:auto}',
      '.cl-lang-history-item{display:block;width:100%;direction:ltr;text-align:left;background:var(--code-bg,#0a0e14);border:1px solid var(--border-soft,#21262d);border-radius:8px;padding:8px 10px;color:var(--text-2,#c9d1d9);font:12.5px/1.5 ui-monospace,Menlo,Consolas,monospace;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;cursor:pointer}',
      '.cl-lang-history-item:hover{border-color:var(--accent,#2f81f7);color:var(--text,#e6edf3)}',
      '.cl-lang-tips{margin:0;padding-inline-start:20px}',
      '.cl-lang-tips li{margin-bottom:6px}',
      '.cl-lang-tips code{direction:ltr;unicode-bidi:embed}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* ---------- code editor: LTR mono textarea + synced line-number gutter ----------
     opts: { value, ariaLabel, className, autoIndent, onInput, onRun } */
  function createEditor(opts) {
    opts = opts || {};
    var wrap = document.createElement('div');
    wrap.className = 'cl-lang-editor-wrap';
    var gutter = document.createElement('div');
    gutter.className = 'cl-lang-gutter';
    gutter.setAttribute('aria-hidden', 'true');
    var ta = document.createElement('textarea');
    ta.className = 'code-area cl-lang-editor ' + (opts.className || '');
    ta.dir = 'ltr';
    ta.spellcheck = false;
    ta.setAttribute('autocomplete', 'off');
    ta.setAttribute('autocapitalize', 'off');
    ta.setAttribute('wrap', 'off');
    ta.setAttribute('aria-label', opts.ariaLabel || 'ویرایشگر کد');
    ta.value = opts.value || '';

    var errorLine = 0;
    var lastLineCount = -1;

    function syncGutter(force) {
      var n = ta.value.split('\n').length;
      if (force || n !== lastLineCount) {
        lastLineCount = n;
        var html = '';
        for (var i = 1; i <= n; i++) {
          html += '<span' + (i === errorLine ? ' class="cl-lang-gutter-error"' : '') + '>' + i + '</span>';
        }
        gutter.innerHTML = html;
      }
      gutter.scrollTop = ta.scrollTop;
    }
    function setErrorLine(line) {
      var n = ta.value.split('\n').length;
      errorLine = (line && line >= 1) ? Math.min(Math.floor(line), n) : 0;
      wrap.classList.toggle('cl-lang-has-error', errorLine > 0);
      syncGutter(true);
    }
    function clearError() { if (errorLine) setErrorLine(0); }

    /* Scroll to + select a 1-based line (used for error highlighting). */
    function highlightLine(line) {
      if (!line || line < 1) return;
      setErrorLine(line);
      var lines = ta.value.split('\n');
      var idx = Math.min(Math.floor(line), lines.length) - 1;
      var start = 0;
      for (var i = 0; i < idx; i++) start += lines[i].length + 1;
      var end = start + lines[idx].length;
      var lh = 20;
      try {
        var parsed = parseFloat(window.getComputedStyle(ta).lineHeight);
        if (isFinite(parsed) && parsed > 0) lh = parsed;
      } catch (e) { /* keep default */ }
      ta.focus();
      try { ta.setSelectionRange(start, end); } catch (e) { /* ignore */ }
      ta.scrollTop = Math.max(0, idx * lh - lh * 2);
      gutter.scrollTop = ta.scrollTop;
    }

    function insertText(text) {
      var s = ta.selectionStart == null ? ta.value.length : ta.selectionStart;
      var e = ta.selectionEnd == null ? s : ta.selectionEnd;
      if (typeof ta.setRangeText === 'function') ta.setRangeText(text, s, e, 'end');
      else {
        ta.value = ta.value.slice(0, s) + text + ta.value.slice(e);
        ta.selectionStart = ta.selectionEnd = s + text.length;
      }
      ta.dispatchEvent(new Event('input', { bubbles: true }));
    }

    ta.addEventListener('scroll', function () { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener('input', function () {
      clearError();
      syncGutter(false);
      if (typeof opts.onInput === 'function') opts.onInput(ta.value);
    });
    ta.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        if (typeof opts.onRun === 'function') opts.onRun();
        return;
      }
      if (e.key === 'Tab' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        if (e.shiftKey) {
          /* dedent current line by up to 4 spaces (or one tab) */
          var s = ta.selectionStart || 0;
          var lineStart = ta.value.lastIndexOf('\n', s - 1) + 1;
          var m = ta.value.slice(lineStart).match(/^( {1,4}|\t)/);
          if (m) {
            ta.value = ta.value.slice(0, lineStart) + ta.value.slice(lineStart + m[0].length);
            var pos = Math.max(lineStart, s - m[0].length);
            ta.selectionStart = ta.selectionEnd = pos;
            ta.dispatchEvent(new Event('input', { bubbles: true }));
          }
        } else {
          insertText('    '); /* Tab = 4 spaces */
        }
        return;
      }
      if (e.key === 'Enter' && opts.autoIndent && !e.ctrlKey && !e.metaKey) {
        var caret = ta.selectionStart || 0;
        if (caret !== ta.selectionEnd) return; /* let selection replacement behave normally */
        var ls = ta.value.lastIndexOf('\n', caret - 1) + 1;
        var before = ta.value.slice(ls, caret);
        var indent = (before.match(/^[ \t]*/) || [''])[0];
        if (before.replace(/\s+$/, '').slice(-1) === ':') indent += '    ';
        if (indent) {
          e.preventDefault();
          insertText('\n' + indent);
        }
      }
    });

    wrap.appendChild(gutter);
    wrap.appendChild(ta);
    syncGutter(true);

    return {
      wrap: wrap,
      textarea: ta,
      getValue: function () { return ta.value; },
      setValue: function (v) {
        ta.value = v == null ? '' : String(v);
        setErrorLine(0);
        ta.scrollTop = 0; ta.scrollLeft = 0;
        syncGutter(true);
      },
      insertText: insertText,
      highlightLine: highlightLine,
      setErrorLine: setErrorLine,
      clearError: clearError,
      focus: function () { ta.focus(); }
    };
  }

  /* ============================================================
     1) PYTHON — «اجرای پایتون»
     ============================================================ */
  var PY_EXAMPLES = [
    {
      title: 'فیبوناچی بازگشتی',
      code: [
        '# دنباله فیبوناچی با تابع بازگشتی',
        'def fib(n):',
        '    if n < 2:',
        '        return n',
        '    return fib(n - 1) + fib(n - 2)',
        '',
        'for i in range(10):',
        '    result = fib(i)',
        '    print(f"fib({i}) = {result}")'
      ].join('\n')
    },
    {
      title: 'فیزباز',
      code: [
        '# فیزباز: مضرب‌های ۳ و ۵',
        'for i in range(1, 21):',
        '    if i % 15 == 0:',
        '        print("FizzBuzz")',
        '    elif i % 3 == 0:',
        '        print("Fizz")',
        '    elif i % 5 == 0:',
        '        print("Buzz")',
        '    else:',
        '        print(i)'
      ].join('\n')
    },
    {
      title: 'مرتب‌سازی حبابی',
      code: [
        '# مرتب‌سازی حبابی (Bubble Sort)',
        'numbers = [5, 2, 9, 1, 7, 3]',
        'n = len(numbers)',
        '',
        'for i in range(n):',
        '    for j in range(n - 1):',
        '        if numbers[j] > numbers[j + 1]:',
        '            temp = numbers[j]',
        '            numbers[j] = numbers[j + 1]',
        '            numbers[j + 1] = temp',
        '',
        'print(numbers)'
      ].join('\n')
    },
    {
      title: 'غربال اعداد اول',
      code: [
        '# غربال اراتستن: اعداد اول تا ۵۰',
        'n = 50',
        'is_prime = []',
        'for i in range(n + 1):',
        '    is_prime.append(True)',
        'is_prime[0] = False',
        'is_prime[1] = False',
        '',
        'p = 2',
        'while p * p <= n:',
        '    if is_prime[p]:',
        '        multiple = p * p',
        '        while multiple <= n:',
        '            is_prime[multiple] = False',
        '            multiple = multiple + p',
        '    p = p + 1',
        '',
        'for i in range(2, n + 1):',
        '    if is_prime[i]:',
        '        print(i)'
      ].join('\n')
    },
    {
      title: 'شمارش کلمات با دیکشنری',
      code: [
        '# شمارش تکرار هر کلمه با دیکشنری',
        'words = ["پایتون", "کد", "پایتون", "داده", "کد", "پایتون", "وب"]',
        'counts = {}',
        '',
        'for word in words:',
        '    if word in counts:',
        '        counts[word] = counts[word] + 1',
        '    else:',
        '        counts[word] = 1',
        '',
        'for word in counts:',
        '    count = counts[word]',
        '    print(f"{word}: {count}")'
      ].join('\n')
    },
    {
      title: 'لیست و حلقه',
      code: [
        '# کار با لیست، حلقه for و while',
        'scores = [18, 15, 20, 12, 17]',
        'total = 0',
        'best = scores[0]',
        '',
        'for score in scores:',
        '    total = total + score',
        '    if score > best:',
        '        best = score',
        '',
        'average = total / len(scores)',
        'print(f"average = {average}")',
        'print(f"best = {best}")',
        '',
        'i = 0',
        'while i < len(scores):',
        '    score = scores[i]',
        '    print(f"scores[{i}] = {score}")',
        '    i = i + 1'
      ].join('\n')
    }
  ];

  function pyEngine() {
    var e = window.PyLite;
    if (e && typeof e.runPython === 'function') return e;
    if (typeof e === 'function') return { runPython: e };
    return null;
  }

  /* Normalize whatever the engine returns into { output, error }. */
  function normalizePyResult(result) {
    if (typeof result === 'string') return { output: result, error: null };
    if (!result || typeof result !== 'object') return { output: '', error: null };
    var output = result.output;
    if (Array.isArray(output)) output = output.join('\n');
    else if (output == null) output = '';
    else output = String(output);
    var err = result.error;
    if (!err) return { output: output, error: null };
    if (typeof err === 'string') return { output: output, error: { message: err, line: null } };
    var line = err.line != null ? err.line : (err.lineno != null ? err.lineno : err.lineNumber);
    line = Number(line);
    return {
      output: output,
      error: {
        message: String(err.message || err.msg || 'خطای نامشخص در اجرای کد.'),
        line: isFinite(line) && line >= 1 ? Math.floor(line) : null
      }
    };
  }

  function renderPython(container) {
    injectStyle();
    var saved = store.get('python-code', null);
    var initialCode = (typeof saved === 'string') ? saved : PY_EXAMPLES[0].code;
    /* Code the user has not edited since load/example-load: safe to replace. */
    var pristineCode = initialCode;
    var lastOutput = '';

    container.innerHTML =
      '<div class="cl-lang">' +
      '  <h2 class="cl-lang-title">🐍 اجرای پایتون</h2>' +
      '  <p class="muted">کد پایتون بنویسید و همان‌جا نتیجه را ببینید؛ برای یادگیری و تمرین سریع.</p>' +
      '  <div class="cl-lang-banner" role="note">' +
      '    <span class="cl-lang-banner-icon" aria-hidden="true">ℹ️</span>' +
      '    <div><strong>زیرمجموعه آموزشی پایتون — داخل مرورگر اجرا می‌شود</strong>' +
      '    <div class="small muted">متغیر، <span dir="ltr">print</span>، شرط و حلقه (<span dir="ltr">if / for / while</span>)، ' +
      'تابع و بازگشت، لیست، دیکشنری و <span dir="ltr">f-string</span> پشتیبانی می‌شود؛ کتابخانه‌های پایتون واقعی در دسترس نیستند.</div></div>' +
      '  </div>' +
      '  <div class="cl-lang-alert" data-role="engine-alert" role="alert" hidden>' +
      '    ⛔ موتور اجرای پایتون بارگذاری نشده است؛ صفحه را تازه‌سازی کنید یا کمی بعد دوباره تلاش کنید.' +
      '  </div>' +
      '  <div class="panel">' +
      '    <div class="toolbar">' +
      '      <button type="button" class="btn btn-primary" data-role="run">▶ اجرا</button>' +
      '      <span class="badge" dir="ltr">Ctrl+Enter</span>' +
      '      <span class="badge" data-role="status">آماده</span>' +
      '      <span class="small muted" data-role="timing"></span>' +
      '    </div>' +
      '    <div class="cl-lang-chips" data-role="examples">' +
      '      <span class="cl-lang-chips-label">مثال‌ها:</span>' +
      '    </div>' +
      '    <div data-role="editor-holder"></div>' +
      '    <p class="small muted mt">کلید <span dir="ltr">Tab</span> چهار فاصله می‌گذارد و کدتان به‌صورت خودکار ذخیره می‌شود.</p>' +
      '  </div>' +
      '  <div class="panel">' +
      '    <div class="cl-lang-head-row">' +
      '      <strong>🖥️ خروجی</strong>' +
      '      <div class="cl-lang-meta">' +
      '        <button type="button" class="btn btn-sm btn-ghost" data-role="copy-output">📋 کپی خروجی</button>' +
      '        <button type="button" class="btn btn-sm btn-ghost" data-role="clear-output">پاک کردن خروجی</button>' +
      '      </div>' +
      '    </div>' +
      '    <pre class="output cl-lang-output cl-lang-output-empty mt" data-role="output" aria-live="polite">هنوز چیزی اجرا نشده است؛ «اجرا» را بزنید.</pre>' +
      '    <div class="cl-lang-error-box" data-role="error-box" role="alert" hidden>' +
      '      <div class="cl-lang-head-row">' +
      '        <strong data-role="error-title">⛔ خطا</strong>' +
      '        <button type="button" class="btn btn-sm" data-role="goto-line" hidden>رفتن به خط خطا</button>' +
      '      </div>' +
      '      <div class="cl-lang-error-msg" data-role="error-msg"></div>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    function q(role) { return container.querySelector('[data-role="' + role + '"]'); }
    var runBtn = q('run'), statusEl = q('status'), timingEl = q('timing');
    var outputEl = q('output'), errorBox = q('error-box');
    var errorTitle = q('error-title'), errorMsg = q('error-msg'), gotoBtn = q('goto-line');
    var errorLine = null;

    if (!pyEngine()) q('engine-alert').hidden = false;

    var editor = createEditor({
      value: initialCode,
      ariaLabel: 'ویرایشگر کد پایتون',
      className: 'cl-lang-editor-py',
      autoIndent: true,
      onInput: function (value) {
        store.set('python-code', value);
        markActiveExample(value);
      },
      onRun: function () { run(); }
    });
    q('editor-holder').appendChild(editor.wrap);

    /* example chips */
    var chipBtns = [];
    PY_EXAMPLES.forEach(function (ex) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = ex.title;
      b.addEventListener('click', function () {
        var current = editor.getValue();
        if (current !== pristineCode && current.trim() !== '' &&
            !window.confirm('کد فعلی شما با این مثال جایگزین شود؟')) return;
        editor.setValue(ex.code);
        pristineCode = ex.code;
        store.set('python-code', ex.code);
        markActiveExample(ex.code);
        hideError();
        editor.focus();
        toast('مثال «' + ex.title + '» بارگذاری شد');
      });
      q('examples').appendChild(b);
      chipBtns.push(b);
    });
    function markActiveExample(code) {
      chipBtns.forEach(function (b, i) {
        b.classList.toggle('active', PY_EXAMPLES[i].code === code);
      });
    }
    markActiveExample(initialCode);

    function setOutput(text) {
      lastOutput = text || '';
      if (lastOutput) {
        outputEl.textContent = lastOutput;
        outputEl.classList.remove('cl-lang-output-empty');
      } else {
        outputEl.textContent = 'برنامه خروجی‌ای چاپ نکرد.';
        outputEl.classList.add('cl-lang-output-empty');
      }
    }
    function hideError() {
      errorBox.hidden = true;
      errorLine = null;
      editor.clearError();
    }
    function showError(message, line) {
      errorLine = line || null;
      errorTitle.textContent = '⛔ خطا' + (line ? ' در خط ' + faNum(line) : '');
      errorMsg.textContent = message;
      gotoBtn.hidden = !line;
      errorBox.hidden = false;
      if (line) editor.highlightLine(line);
    }
    gotoBtn.addEventListener('click', function () {
      if (errorLine) editor.highlightLine(errorLine);
    });
    q('copy-output').addEventListener('click', function () {
      if (!lastOutput) { toast('خروجی‌ای برای کپی کردن نیست.', 'info'); return; }
      copyText(lastOutput);
    });
    q('clear-output').addEventListener('click', function () {
      lastOutput = '';
      outputEl.textContent = 'هنوز چیزی اجرا نشده است؛ «اجرا» را بزنید.';
      outputEl.classList.add('cl-lang-output-empty');
      hideError();
      statusEl.textContent = 'آماده';
      timingEl.textContent = '';
    });

    var running = false;
    function run() {
      if (running) return;
      var code = editor.getValue();
      store.set('python-code', code);
      hideError();
      var engine = pyEngine();
      if (!engine) {
        q('engine-alert').hidden = false;
        statusEl.textContent = 'خطا';
        showError('موتور اجرای پایتون (PyLite) بارگذاری نشده است؛ صفحه را تازه‌سازی کنید.', null);
        return;
      }
      running = true;
      runBtn.disabled = true;
      statusEl.textContent = 'در حال اجرا…';
      timingEl.textContent = '';
      var t0 = nowMs();
      var settled;
      try {
        settled = Promise.resolve(engine.runPython(code));
      } catch (err) {
        settled = Promise.reject(err);
      }
      settled.then(function (result) {
        var r = normalizePyResult(result);
        setOutput(r.output);
        if (r.error) {
          statusEl.textContent = 'خطا';
          showError(r.error.message, r.error.line);
        } else {
          statusEl.textContent = 'اجرا شد ✅';
        }
      }).catch(function (err) {
        var line = err && (err.line != null ? err.line : err.lineno);
        line = Number(line);
        statusEl.textContent = 'خطا';
        showError(
          (err && err.message) ? String(err.message) : 'خطای نامشخص در اجرای کد.',
          isFinite(line) && line >= 1 ? Math.floor(line) : null
        );
      }).then(function () {
        running = false;
        runBtn.disabled = false;
        timingEl.textContent = fmtMs(nowMs() - t0) + ' میلی‌ثانیه';
      });
    }
    runBtn.addEventListener('click', run);
  }

  /* ============================================================
     2) SQL — «پلی‌گراند SQL»
     ============================================================ */
  function sqlEngine() {
    var e = window.SQLEngine;
    if (e && typeof e.sampleDatabase === 'function' && typeof e.executeSQL === 'function') return e;
    return null;
  }

  /* --- defensive db-shape inspection ---
     Accepts db.tables as { name: { columns, rows } } or as an array of
     table objects, a bare { name: table } map, columns as strings or
     { name, type } objects (or a name->type map), and rows as arrays
     or as objects. Returns [{ name, columns: [{name,type}], rows, rowCount }]. */
  function normalizeColumns(raw, rows) {
    var cols = [];
    if (Array.isArray(raw)) {
      raw.forEach(function (c) {
        if (typeof c === 'string') cols.push({ name: c, type: '' });
        else if (c && typeof c === 'object') {
          var name = c.name || c.column || c.field || c.key || '';
          if (name) cols.push({ name: String(name), type: String(c.type || c.dataType || '') });
        }
      });
    } else if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (k) {
        var v = raw[k];
        cols.push({ name: k, type: typeof v === 'string' ? v : String((v && v.type) || '') });
      });
    }
    if (!cols.length && Array.isArray(rows) && rows.length &&
        rows[0] && typeof rows[0] === 'object' && !Array.isArray(rows[0])) {
      Object.keys(rows[0]).forEach(function (k) { cols.push({ name: k, type: '' }); });
    }
    return cols;
  }

  function normalizeSchema(db) {
    if (!db || typeof db !== 'object') return [];
    var raw = null, explicit = false;
    if (db.tables && typeof db.tables === 'object') { raw = db.tables; explicit = true; }
    else if (db.schema && typeof db.schema === 'object') {
      raw = (db.schema.tables && typeof db.schema.tables === 'object') ? db.schema.tables : db.schema;
      explicit = true;
    } else raw = db;

    var entries = [];
    if (Array.isArray(raw)) {
      raw.forEach(function (t, i) {
        if (t && typeof t === 'object') {
          entries.push([String(t.name || t.table || t.tableName || ('table' + (i + 1))), t]);
        }
      });
    } else if (typeof Map !== 'undefined' && raw instanceof Map) {
      raw.forEach(function (v, k) { entries.push([String(k), v]); });
    } else if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(function (k) { entries.push([k, raw[k]]); });
    }

    var tables = [];
    entries.forEach(function (pair) {
      var name = pair[0], t = pair[1];
      if (!name || !t || typeof t !== 'object') return;
      var rows = null, colsRaw = null;
      if (Array.isArray(t)) {
        rows = t;
      } else {
        rows = t.rows || t.data || t.records || t.values || null;
        colsRaw = t.columns || t.cols || t.fields || t.columnNames || t.schema || null;
        if (!explicit && !rows && !colsRaw) return; /* not a table, just a db property */
      }
      if (!Array.isArray(rows)) rows = [];
      var rowCount = rows.length;
      if (!rows.length && t && typeof t === 'object' && !Array.isArray(t)) {
        var rc = (t.rowCount != null ? t.rowCount : t.count);
        if (typeof rc === 'number' && isFinite(rc)) rowCount = rc;
      }
      tables.push({
        name: name,
        columns: normalizeColumns(colsRaw, rows),
        rows: rows,
        rowCount: rowCount
      });
    });
    return tables;
  }

  function findTable(tables, re) {
    for (var i = 0; i < tables.length; i++) if (re.test(tables[i].name)) return tables[i];
    return null;
  }
  function findColumn(table, res) {
    if (!table) return null;
    for (var r = 0; r < res.length; r++) {
      for (var i = 0; i < table.columns.length; i++) {
        if (res[r].test(table.columns[i].name)) return table.columns[i];
      }
    }
    return null;
  }
  function cellOf(table, row, colName) {
    if (!row) return undefined;
    if (Array.isArray(row)) {
      for (var i = 0; i < table.columns.length; i++) {
        if (table.columns[i].name === colName) return row[i];
      }
      return undefined;
    }
    return row[colName];
  }
  function sqlString(v) { return "'" + String(v).replace(/'/g, "''") + "'"; }
  function sqlLiteral(v) {
    if (v == null) return 'NULL';
    if (typeof v === 'number' && isFinite(v)) return String(v);
    if (typeof v === 'boolean') return v ? '1' : '0';
    return sqlString(v);
  }
  function isAsciiText(s) { return /^[\x00-\x7F]*$/.test(String(s)); }

  /* A plausible new value for a column, based on its name/type/sample row. */
  function sampleValueFor(table, col) {
    var name = col.name.toLowerCase();
    var type = String(col.type || '').toLowerCase();
    var sample = table.rows.length ? cellOf(table, table.rows[0], col.name) : undefined;
    var numeric = /int|real|float|double|numeric|decimal/.test(type) ||
      typeof sample === 'number' ||
      /(^|_)(id|age|price|amount|total|stock|quantity|qty|count|year|score)$/.test(name);
    if (/email/.test(name)) return sqlString('new@example.com');
    if (/date|time/.test(name) || /date|time/.test(type)) return sqlString('2026-01-01');
    if (numeric) {
      if (/age/.test(name)) return '30';
      if (/price|amount|total/.test(name)) return '100';
      if (/stock|quantity|qty|count/.test(name)) return '5';
      if (/year/.test(name)) return '2026';
      return '1';
    }
    var fa = !(typeof sample === 'string' && isAsciiText(sample));
    if (/name|full/.test(name)) return sqlString(fa ? 'کاربر جدید' : 'New User');
    if (/title/.test(name)) return sqlString(fa ? 'عنوان جدید' : 'New Title');
    if (/city/.test(name)) return sqlString(fa ? 'تهران' : 'Tehran');
    if (/status/.test(name)) return sqlString(fa ? 'فعال' : 'active');
    if (/category/.test(name)) return sqlString(fa ? 'عمومی' : 'general');
    return sqlString(fa ? 'نمونه' : 'sample');
  }

  /* Example queries, adapted to the actual schema when it is known so
     table/column names match the sample database the engine built. */
  function buildSqlExamples(tables) {
    var users = findTable(tables, /user|customer|کاربر|مشتری/i) || tables[0] || null;
    var orders = findTable(tables, /order|سفارش/i);
    var first = tables[0] || null;
    var usersName = users ? users.name : 'users';
    var ordersName = orders ? orders.name : 'orders';
    var firstName = first ? first.name : 'users';

    var nameCol = findColumn(users, [/^name$/i, /full_?name/i, /نام/, /title/i, /عنوان/]);
    var nameColName = nameCol ? nameCol.name : 'name';
    var userPk = findColumn(users, [/^id$/i, /_id$/i]);
    var userPkName = userPk ? userPk.name : 'id';

    /* WHERE + LIKE: pattern taken from a real value so it matches rows. */
    var likePattern = '%ا%';
    if (users && nameCol && users.rows.length) {
      for (var i = 0; i < users.rows.length; i++) {
        var v = cellOf(users, users.rows[i], nameCol.name);
        if (typeof v === 'string' && v.trim().length >= 2) {
          likePattern = '%' + v.trim().slice(0, 3) + '%';
          break;
        }
      }
    }

    var fkCol = findColumn(orders, [/user_?id/i, /customer_?id/i, /کاربر/]);
    var fkName = fkCol ? fkCol.name : 'user_id';
    var orderPk = findColumn(orders, [/^id$/i, /_id$/i]);
    var totalCol = findColumn(orders, [/^total/i, /amount/i, /price/i, /مبلغ/, /قیمت/, /جمع/]);
    var qtyCol = findColumn(orders, [/^qty$/i, /quantity/i, /تعداد/]);
    /* Orders may carry no money column (only qty + product_id, with the
       price on products) — then the purchase total is price * qty. */
    var products = findTable(tables, /product|محصول|کالا/i);
    var priceCol = findColumn(products, [/price/i, /قیمت/, /مبلغ/]);
    var productFkCol = findColumn(orders, [/product_?id/i, /محصول/, /کالا/]);
    var productPkCol = findColumn(products, [/^id$/i, /_id$/i]);

    var joinSelect = usersName + '.' + nameColName;
    if (orderPk) joinSelect += ', ' + ordersName + '.' + orderPk.name;
    if (totalCol) joinSelect += ', ' + ordersName + '.' + totalCol.name;
    else if (qtyCol) joinSelect += ', ' + ordersName + '.' + qtyCol.name;
    else if (!orders) joinSelect += ', ' + ordersName + '.total';
    var joinFrom = 'FROM ' + ordersName + ' JOIN ' + usersName +
      ' ON ' + ordersName + '.' + fkName + ' = ' + usersName + '.' + userPkName;

    var groupSql;
    if (totalCol) {
      groupSql = 'SELECT ' + usersName + '.' + nameColName +
        ', SUM(' + ordersName + '.' + totalCol.name + ') ' + joinFrom +
        ' GROUP BY ' + usersName + '.' + nameColName + ';';
    } else if (products && priceCol && productFkCol && qtyCol) {
      groupSql = 'SELECT ' + usersName + '.' + nameColName +
        ', SUM(' + products.name + '.' + priceCol.name + ' * ' + ordersName + '.' + qtyCol.name + ') ' +
        joinFrom + ' JOIN ' + products.name +
        ' ON ' + ordersName + '.' + productFkCol.name + ' = ' + products.name + '.' +
        (productPkCol ? productPkCol.name : 'id') +
        ' GROUP BY ' + usersName + '.' + nameColName + ';';
    } else if (qtyCol) {
      groupSql = 'SELECT ' + usersName + '.' + nameColName +
        ', SUM(' + ordersName + '.' + qtyCol.name + ') ' + joinFrom +
        ' GROUP BY ' + usersName + '.' + nameColName + ';';
    } else {
      groupSql = 'SELECT ' + usersName + '.' + nameColName +
        ', SUM(' + ordersName + '.total) ' + joinFrom +
        ' GROUP BY ' + usersName + '.' + nameColName + ';';
    }

    /* INSERT into users (or first table), skipping an auto id column. */
    var insertSql;
    var insertTable = users || first;
    if (insertTable && insertTable.columns.length) {
      var cols = insertTable.columns.filter(function (c) {
        return !(/^id$/i.test(c.name) && /int/i.test(String(c.type || 'int')));
      });
      if (!cols.length) cols = insertTable.columns.slice();
      insertSql = 'INSERT INTO ' + insertTable.name +
        ' (' + cols.map(function (c) { return c.name; }).join(', ') + ') VALUES (' +
        cols.map(function (c) { return sampleValueFor(insertTable, c); }).join(', ') + ');';
    } else {
      insertSql = "INSERT INTO users (name, email, age) VALUES ('کاربر جدید', 'new@example.com', 30);";
    }

    /* UPDATE one row of users (or first table). */
    var updateSql;
    var updateTable = users || first;
    if (updateTable && updateTable.columns.length) {
      var setCol = findColumn(updateTable, [/age/i, /price/i, /city/i, /status/i, /^name$/i, /title/i]) ||
        updateTable.columns[updateTable.columns.length - 1];
      var pkCol = findColumn(updateTable, [/^id$/i, /_id$/i]) || updateTable.columns[0];
      var pkVal = updateTable.rows.length ? cellOf(updateTable, updateTable.rows[0], pkCol.name) : 1;
      if (pkVal === undefined) pkVal = 1;
      var currentVal = updateTable.rows.length ? cellOf(updateTable, updateTable.rows[0], setCol.name) : undefined;
      var newVal = (typeof currentVal === 'number' && isFinite(currentVal))
        ? String(currentVal + 1)
        : sampleValueFor(updateTable, setCol);
      updateSql = 'UPDATE ' + updateTable.name + ' SET ' + setCol.name + ' = ' +
        newVal + ' WHERE ' + pkCol.name + ' = ' + sqlLiteral(pkVal) + ';';
    } else {
      updateSql = 'UPDATE users SET age = 31 WHERE id = 1;';
    }

    var newTable = 'notes';
    var suffix = 2;
    while (findTable(tables, new RegExp('^' + newTable + '$', 'i'))) {
      newTable = 'notes' + suffix;
      suffix++;
    }

    return [
      { title: 'SELECT ساده', sql: 'SELECT * FROM ' + firstName + ';' },
      {
        title: 'WHERE + LIKE',
        sql: 'SELECT * FROM ' + usersName + ' WHERE ' + nameColName + ' LIKE ' + sqlString(likePattern) + ';'
      },
      {
        title: 'JOIN سفارش‌ها با کاربران',
        sql: 'SELECT ' + joinSelect + ' ' + joinFrom + ';'
      },
      { title: 'GROUP BY مجموع خرید هر کاربر', sql: groupSql },
      { title: 'INSERT', sql: insertSql },
      { title: 'UPDATE', sql: updateSql },
      {
        title: 'CREATE TABLE',
        sql: 'CREATE TABLE ' + newTable + ' (id INTEGER, title TEXT, body TEXT);'
      }
    ];
  }

  /* Normalize an executeSQL result into { columns:[name], rows, message, affected }. */
  function normalizeSqlResult(result) {
    if (Array.isArray(result)) {
      return { columns: [], rows: result, message: '', affected: null };
    }
    if (!result || typeof result !== 'object') {
      return { columns: [], rows: [], message: '', affected: null };
    }
    var rows = result.rows || result.data || result.records || result.result || [];
    if (!Array.isArray(rows)) rows = [];
    var colsRaw = result.columns || result.cols || result.fields || [];
    var columns = normalizeColumns(colsRaw, rows).map(function (c) { return c.name; });
    if (!columns.length && rows.length && Array.isArray(rows[0])) {
      columns = rows[0].map(function (_, i) { return 'ستون ' + faNum(i + 1); });
    }
    var affected = null;
    ['affectedRows', 'affected', 'changes', 'rowCount'].forEach(function (k) {
      if (affected == null && typeof result[k] === 'number') affected = result[k];
    });
    return {
      columns: columns,
      rows: rows,
      message: String(result.message || result.msg || ''),
      affected: affected
    };
  }

  function cellText(v) {
    if (v == null) return null;
    if (typeof v === 'object') {
      try { return JSON.stringify(v); } catch (e) { return String(v); }
    }
    return String(v);
  }

  function renderSql(container) {
    injectStyle();
    var engine = sqlEngine();
    var db = null;
    var tables = [];
    var dbError = '';

    function freshDatabase() {
      engine = sqlEngine();
      if (!engine) {
        db = null; tables = [];
        dbError = 'موتور SQL بارگذاری نشده است؛ صفحه را تازه‌سازی کنید یا کمی بعد دوباره تلاش کنید.';
        return false;
      }
      try {
        db = engine.sampleDatabase();
        tables = normalizeSchema(db);
        dbError = '';
        return true;
      } catch (err) {
        db = null; tables = [];
        dbError = 'ساختن پایگاه‌داده نمونه ممکن نشد' +
          (err && err.message ? ': ' + err.message : '.');
        return false;
      }
    }
    freshDatabase();

    var examples = buildSqlExamples(tables);
    var history = store.get('sql-history', []);
    if (!Array.isArray(history)) history = [];
    history = history.filter(function (h) { return typeof h === 'string' && h.trim(); }).slice(0, 30);

    container.innerHTML =
      '<div class="cl-lang">' +
      '  <h2 class="cl-lang-title">🗄️ پلی‌گراند SQL</h2>' +
      '  <p class="muted">روی یک پایگاه‌داده نمونه داخل مرورگر پرس‌وجو بزنید؛ ' +
      'تغییرات (INSERT و UPDATE و …) تا وقتی «بازنشانی پایگاه‌داده» را نزنید باقی می‌مانند.</p>' +
      '  <div class="cl-lang-alert" data-role="engine-alert" role="alert" hidden></div>' +
      '  <div class="cl-lang-sql-layout mt">' +
      '    <aside class="panel">' +
      '      <div class="cl-lang-head-row"><strong>📋 ساختار پایگاه‌داده</strong>' +
      '      <span class="badge" data-role="table-count"></span></div>' +
      '      <div class="mt" data-role="schema"></div>' +
      '      <p class="small muted">روی نام جدول کلیک کنید تا SELECT آن بارگذاری شود؛ ' +
      'روی نام ستون کلیک کنید تا در ویرایشگر درج شود.</p>' +
      '      <button type="button" class="btn btn-sm mt" data-role="reset">↺ بازنشانی پایگاه‌داده</button>' +
      '    </aside>' +
      '    <div>' +
      '      <div class="panel">' +
      '        <div class="toolbar">' +
      '          <button type="button" class="btn btn-primary" data-role="run">▶ اجرا</button>' +
      '          <span class="badge" dir="ltr">Ctrl+Enter</span>' +
      '          <span class="badge" data-role="status">آماده</span>' +
      '        </div>' +
      '        <div class="cl-lang-chips" data-role="examples">' +
      '          <span class="cl-lang-chips-label">مثال‌ها:</span>' +
      '        </div>' +
      '        <div data-role="editor-holder"></div>' +
      '      </div>' +
      '      <div class="panel">' +
      '        <div class="cl-lang-head-row">' +
      '          <strong>📊 نتیجه</strong>' +
      '          <div class="cl-lang-meta" data-role="result-meta"></div>' +
      '        </div>' +
      '        <div class="cl-lang-message" data-role="message" role="status" aria-live="polite" hidden></div>' +
      '        <div data-role="results"></div>' +
      '      </div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="grid-2 cl-lang-grid2 mt">' +
      '    <div class="panel">' +
      '      <div class="cl-lang-head-row"><strong>🕘 تاریخچه پرس‌وجوها</strong>' +
      '      <button type="button" class="btn btn-sm btn-ghost" data-role="clear-history">پاک کردن تاریخچه</button></div>' +
      '      <div class="mt" data-role="history"></div>' +
      '      <p class="small muted mt">روی هر مورد کلیک کنید تا در ویرایشگر بارگذاری شود.</p>' +
      '    </div>' +
      '    <div class="panel">' +
      '      <strong>💡 راهنمای سریع</strong>' +
      '      <ul class="cl-lang-tips mt">' +
      '        <li>خواندن داده: <code>SELECT * FROM users WHERE age &gt; 20;</code></li>' +
      '        <li>جست‌وجوی متنی: <code>WHERE name LIKE \'%علی%\'</code></li>' +
      '        <li>اتصال دو جدول: <code>JOIN … ON orders.user_id = users.id</code></li>' +
      '        <li>گروه‌بندی و جمع: <code>GROUP BY</code> همراه <code>SUM(…)</code></li>' +
      '        <li>بعد از INSERT یا CREATE TABLE، ساختار سمت راست به‌روز می‌شود.</li>' +
      '      </ul>' +
      '    </div>' +
      '  </div>' +
      '</div>';

    function q(role) { return container.querySelector('[data-role="' + role + '"]'); }
    var alertEl = q('engine-alert'), schemaEl = q('schema'), tableCountEl = q('table-count');
    var runBtn = q('run'), resetBtn = q('reset'), statusEl = q('status');
    var messageEl = q('message'), resultsEl = q('results'), metaEl = q('result-meta');
    var historyEl = q('history');

    var editor = createEditor({
      value: examples[0].sql,
      ariaLabel: 'ویرایشگر پرس‌وجوی SQL',
      className: 'cl-lang-editor-sql',
      autoIndent: false,
      onInput: function (value) { markActiveExample(value); },
      onRun: function () { run(true); }
    });
    q('editor-holder').appendChild(editor.wrap);

    /* --- schema sidebar --- */
    function renderSchema() {
      tableCountEl.textContent = faNum(tables.length) + ' جدول';
      if (!tables.length) {
        schemaEl.innerHTML = '<p class="muted small">جدولی برای نمایش نیست.</p>';
        return;
      }
      schemaEl.innerHTML = '';
      tables.forEach(function (table) {
        var box = document.createElement('div');
        box.className = 'cl-lang-schema-table';
        var head = document.createElement('button');
        head.type = 'button';
        head.className = 'cl-lang-schema-head';
        head.title = 'بارگذاری SELECT از جدول ' + table.name;
        var nameSpan = document.createElement('span');
        nameSpan.className = 'cl-lang-schema-name';
        nameSpan.textContent = table.name;
        var countBadge = document.createElement('span');
        countBadge.className = 'badge';
        countBadge.textContent = faNum(table.rowCount) + ' ردیف';
        head.appendChild(nameSpan);
        head.appendChild(countBadge);
        head.addEventListener('click', function () {
          editor.setValue('SELECT * FROM ' + table.name + ';');
          markActiveExample(editor.getValue());
          editor.focus();
        });
        box.appendChild(head);

        var ul = document.createElement('ul');
        ul.className = 'cl-lang-schema-cols';
        if (!table.columns.length) {
          var li = document.createElement('li');
          li.className = 'muted small';
          li.textContent = '—';
          ul.appendChild(li);
        }
        table.columns.forEach(function (col) {
          var li = document.createElement('li');
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'cl-lang-col-btn';
          b.title = 'درج ستون ' + col.name + ' در ویرایشگر';
          b.textContent = col.name;
          b.addEventListener('click', function () {
            var v = editor.getValue();
            var needsSpace = v.length && !/[\s(,]$/.test(v.slice(0, editor.textarea.selectionStart || 0));
            editor.insertText((needsSpace ? ' ' : '') + col.name);
            editor.focus();
          });
          li.appendChild(b);
          if (col.type) {
            var t = document.createElement('span');
            t.className = 'cl-lang-col-type';
            t.textContent = col.type;
            li.appendChild(t);
          }
          ul.appendChild(li);
        });
        box.appendChild(ul);
        schemaEl.appendChild(box);
      });
    }

    /* --- example chips (regenerated when the schema changes) --- */
    var chipBtns = [];
    function renderExamples() {
      examples = buildSqlExamples(tables);
      var holder = q('examples');
      chipBtns.forEach(function (b) { b.remove(); });
      chipBtns = [];
      examples.forEach(function (ex) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = ex.title;
        b.title = ex.sql;
        b.addEventListener('click', function () {
          editor.setValue(ex.sql);
          markActiveExample(ex.sql);
          editor.focus();
          toast('مثال «' + ex.title + '» بارگذاری شد؛ «اجرا» را بزنید');
        });
        holder.appendChild(b);
        chipBtns.push(b);
      });
      markActiveExample(editor.getValue());
    }
    function markActiveExample(sql) {
      chipBtns.forEach(function (b, i) {
        b.classList.toggle('active', examples[i] && examples[i].sql === sql);
      });
    }

    /* --- history --- */
    function renderHistory() {
      historyEl.innerHTML = '';
      if (!history.length) {
        historyEl.innerHTML = '<p class="muted small">هنوز پرس‌وجویی اجرا نشده است.</p>';
        return;
      }
      var ul = document.createElement('ul');
      ul.className = 'cl-lang-history';
      history.forEach(function (sql) {
        var li = document.createElement('li');
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cl-lang-history-item';
        b.textContent = sql.replace(/\s+/g, ' ').trim();
        b.title = sql;
        b.addEventListener('click', function () {
          editor.setValue(sql);
          markActiveExample(sql);
          editor.focus();
        });
        li.appendChild(b);
        ul.appendChild(li);
      });
      historyEl.appendChild(ul);
    }
    function pushHistory(sql) {
      var trimmed = sql.trim();
      if (!trimmed) return;
      history = history.filter(function (h) { return h.trim() !== trimmed; });
      history.unshift(trimmed);
      history = history.slice(0, 30);
      store.set('sql-history', history);
      renderHistory();
    }
    q('clear-history').addEventListener('click', function () {
      history = [];
      store.set('sql-history', history);
      renderHistory();
      toast('تاریخچه پاک شد');
    });

    /* --- message / results --- */
    function showMessage(text, isError) {
      if (!text) { messageEl.hidden = true; messageEl.textContent = ''; return; }
      messageEl.hidden = false;
      messageEl.className = 'cl-lang-message ' + (isError ? 'cl-lang-message-err' : 'cl-lang-message-ok');
      messageEl.setAttribute('role', isError ? 'alert' : 'status');
      messageEl.textContent = text;
    }
    function setMeta(badges) {
      metaEl.innerHTML = badges.map(function (b) {
        return '<span class="badge">' + esc(b) + '</span>';
      }).join('');
    }
    function renderResults(r, ms) {
      var badges = [];
      if (r.columns.length || r.rows.length) badges.push(faNum(r.rows.length) + ' ردیف');
      if (r.affected != null && !r.columns.length) {
        badges.push(faNum(r.affected) + ' ردیف تحت تأثیر');
      }
      badges.push(fmtMs(ms) + ' میلی‌ثانیه');
      setMeta(badges);

      if (!r.columns.length) {
        resultsEl.innerHTML = '';
        showMessage(r.message || 'دستور با موفقیت اجرا شد. ✅', false);
        return;
      }
      showMessage(r.message || '', false);

      var CAP = 500;
      var shown = r.rows.slice(0, CAP);
      var html = '<div class="cl-lang-table-wrap"><table class="cl-lang-table"><thead><tr>' +
        r.columns.map(function (c) { return '<th>' + esc(c) + '</th>'; }).join('') +
        '</tr></thead><tbody>';
      if (!shown.length) {
        html += '<tr><td colspan="' + r.columns.length + '">' +
          '<span class="muted">ردیفی برگردانده نشد.</span></td></tr>';
      }
      shown.forEach(function (row) {
        html += '<tr>' + r.columns.map(function (col, i) {
          var v = Array.isArray(row) ? row[i] : (row && typeof row === 'object' ? row[col] : undefined);
          var text = cellText(v);
          return '<td>' + (text == null
            ? '<span class="cl-lang-null">NULL</span>'
            : esc(text)) + '</td>';
        }).join('') + '</tr>';
      });
      html += '</tbody></table></div>';
      if (r.rows.length > CAP) {
        html += '<p class="small muted mt">فقط ' + faNum(CAP) + ' ردیف اول از ' +
          faNum(r.rows.length) + ' ردیف نمایش داده شد.</p>';
      }
      resultsEl.innerHTML = html;
    }

    function refreshDbUi() {
      if (dbError) {
        alertEl.hidden = false;
        alertEl.textContent = '⛔ ' + dbError;
      } else {
        alertEl.hidden = true;
        alertEl.textContent = '';
      }
      runBtn.disabled = !db;
      resetBtn.disabled = !sqlEngine();
      renderSchema();
      renderExamples();
    }

    var running = false;
    function run(recordHistory) {
      if (running) return;
      var sql = editor.getValue().trim();
      if (!sql) { toast('ابتدا یک پرس‌وجوی SQL بنویسید.', 'info'); editor.focus(); return; }
      engine = sqlEngine();
      if (!engine || !db) {
        if (!db && engine) freshDatabase();
        refreshDbUi();
        if (!db) {
          statusEl.textContent = 'خطا';
          showMessage(dbError || 'موتور SQL بارگذاری نشده است؛ صفحه را تازه‌سازی کنید.', true);
          return;
        }
      }
      running = true;
      runBtn.disabled = true;
      statusEl.textContent = 'در حال اجرا…';
      var t0 = nowMs();
      var settled;
      try {
        settled = Promise.resolve(engine.executeSQL(db, sql));
      } catch (err) {
        settled = Promise.reject(err);
      }
      settled.then(function (result) {
        var ms = nowMs() - t0;
        statusEl.textContent = 'اجرا شد ✅';
        renderResults(normalizeSqlResult(result), ms);
        /* reflect INSERT / UPDATE / CREATE TABLE in the sidebar + examples */
        tables = normalizeSchema(db);
        renderSchema();
        renderExamples();
      }).catch(function (err) {
        var ms = nowMs() - t0;
        statusEl.textContent = 'خطا';
        resultsEl.innerHTML = '';
        setMeta([fmtMs(ms) + ' میلی‌ثانیه']);
        showMessage('⛔ ' + ((err && err.message) ? String(err.message) : 'خطای نامشخص در اجرای پرس‌وجو.'), true);
      }).then(function () {
        running = false;
        runBtn.disabled = !db;
        if (recordHistory) pushHistory(sql);
      });
    }
    runBtn.addEventListener('click', function () { run(true); });

    resetBtn.addEventListener('click', function () {
      if (freshDatabase()) {
        refreshDbUi();
        resultsEl.innerHTML = '';
        setMeta([]);
        showMessage('پایگاه‌داده به حالت نمونه اولیه برگشت. ↺', false);
        statusEl.textContent = 'آماده';
        toast('پایگاه‌داده بازنشانی شد ↺');
      } else {
        refreshDbUi();
        showMessage(dbError, true);
      }
    });

    refreshDbUi();
    renderHistory();
    /* Show something useful immediately: run the initial SELECT (not recorded). */
    if (db) run(false);
    else showMessage(dbError, true);
  }

  /* ---------- registration (same pattern as labs.js / viz.js) ---------- */
  function register() {
    if (!CL() || typeof CL().registerView !== 'function') return false;
    CL().registerView('python', renderPython);
    CL().registerView('sql', renderSql);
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
