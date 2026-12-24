/* CodeLand — labs.js : playground / runner / api / snippets / cheatsheets / typing */
(function () {
  'use strict';

  /* ---------- helpers ---------- */
  function CL() { return window.CL || null; }
  function esc(s) {
    if (CL() && typeof CL().esc === 'function') return CL().esc(String(s == null ? '' : s));
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function toast(msg) { if (CL() && CL().toast) CL().toast(msg); }
  function copyText(t) {
    if (CL() && CL().copyText) { CL().copyText(t); return; }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('کپی شد ✅'); });
  }
  var store = {
    get: function (k, def) {
      try {
        if (CL() && CL().store) { var v = CL().store.get(k, def); return v == null ? def : v; }
        var raw = localStorage.getItem('codeland:' + k);
        return raw == null ? def : JSON.parse(raw);
      } catch (e) { return def; }
    },
    set: function (k, v) {
      try {
        if (CL() && CL().store) { CL().store.set(k, v); return; }
        localStorage.setItem('codeland:' + k, JSON.stringify(v));
      } catch (e) { /* ignore */ }
    }
  };
  function data() { return window.CLData || {}; }
  function fmtVal(v) {
    if (typeof v === 'string') return v;
    if (v instanceof Error) return v.stack || v.message;
    try {
      var seen = new WeakSet();
      var s = JSON.stringify(v, function (k, val) {
        if (typeof val === 'function') return '[Function ' + (val.name || 'anonymous') + ']';
        if (typeof val === 'bigint') return val.toString() + 'n';
        if (val && typeof val === 'object') {
          if (seen.has(val)) return '[Circular]';
          seen.add(val);
        }
        return val;
      }, 2);
      return s === undefined ? String(v) : s;
    } catch (e) { return String(v); }
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 400);
  }
  function uid() { return 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  function injectStyle() {
    if (document.getElementById('cl-labs-style')) return;
    var st = document.createElement('style');
    st.id = 'cl-labs-style';
    st.textContent = [
      '.cl-labs{direction:rtl}',
      '.cl-labs .ltr{direction:ltr;text-align:left}',
      '.cl-editor-wrap{display:flex;direction:ltr;background:var(--surface,#161b22);border:1px solid var(--border,#30363d);border-radius:10px;overflow:hidden}',
      '.cl-gutter{padding:10px 6px;text-align:right;color:var(--muted,#8b949e);font:12px/1.55 ui-monospace,Menlo,Consolas,monospace;user-select:none;overflow:hidden;min-width:38px;background:rgba(127,127,127,.06)}',
      '.cl-editor{flex:1;min-height:260px;resize:vertical;border:0;outline:0;padding:10px;background:transparent;color:var(--text,#e6edf3);font:13px/1.55 ui-monospace,Menlo,Consolas,monospace;tab-size:2;white-space:pre}',
      '.cl-editor.small{min-height:120px}',
      '.cl-split{display:grid;grid-template-columns:1fr 1fr;gap:14px}',
      '@media(max-width:900px){.cl-split{grid-template-columns:1fr}}',
      '.cl-preview{width:100%;height:100%;min-height:320px;border:1px solid var(--border,#30363d);border-radius:10px;background:#fff}',
      '.cl-preview-wrap{display:flex;flex-direction:column;min-height:320px;background:var(--bg,#0d1117)}',
      '.cl-preview-wrap:fullscreen{padding:10px}',
      '.cl-preview-wrap:fullscreen .cl-preview{flex:1}',
      '.cl-console{direction:ltr;text-align:left;font:12.5px/1.6 ui-monospace,Menlo,Consolas,monospace;max-height:220px;overflow:auto;white-space:pre-wrap;word-break:break-word}',
      '.cl-console .log{color:var(--text,#e6edf3)} .cl-console .warn{color:#d29922} .cl-console .error{color:#f85149} .cl-console .info{color:#58a6ff}',
      '.cl-console div{padding:3px 8px;border-bottom:1px solid rgba(127,127,127,.15)}',
      '.cl-codeblock{direction:ltr;text-align:left;font:12.5px/1.6 ui-monospace,Menlo,Consolas,monospace;white-space:pre;overflow:auto;max-height:300px;background:var(--bg,#0d1117);border:1px solid var(--border,#30363d);border-radius:8px;padding:10px;color:var(--text,#e6edf3)}',
      '.cl-status-ok{background:#238636;color:#fff} .cl-status-redirect{background:#9e6a03;color:#fff} .cl-status-client{background:#da3633;color:#fff} .cl-status-server{background:#8957e5;color:#fff}',
      '.cl-history-item{cursor:pointer} .cl-history-item:hover{opacity:.85}',
      '.cl-cheat-row{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;padding:9px 4px;border-bottom:1px solid var(--border,#30363d)}',
      '.cl-cheat-cmd{direction:ltr;text-align:left;font:13px ui-monospace,Menlo,Consolas,monospace;color:#7ee787;word-break:break-all}',
      '.cl-typing-code{direction:ltr;text-align:left;font:15px/1.8 ui-monospace,Menlo,Consolas,monospace;white-space:pre-wrap;word-break:break-all;background:var(--bg,#0d1117);border:1px solid var(--border,#30363d);border-radius:10px;padding:16px;color:var(--muted,#8b949e)}',
      '.cl-typing-code .ok{color:#3fb950} .cl-typing-code .bad{color:#f85149;background:rgba(248,81,73,.18);border-radius:2px}',
      '.cl-typing-code .cur{outline:1px solid #58a6ff;border-radius:2px;color:var(--text,#e6edf3)}',
      '.cl-stat{font-size:22px;font-weight:800} .cl-stat-label{font-size:12px;opacity:.75}',
      '.cl-labs select,.cl-labs input,.cl-labs textarea{max-width:100%}',
      '.cl-flexwrap{display:flex;flex-wrap:wrap;gap:8px;align-items:center}'
    ].join('\n');
    document.head.appendChild(st);
  }

  /* editor with line numbers; returns textarea */
  function makeEditor(parent, value, small) {
    var wrap = document.createElement('div'); wrap.className = 'cl-editor-wrap';
    var gutter = document.createElement('div'); gutter.className = 'cl-gutter';
    var ta = document.createElement('textarea');
    ta.className = 'cl-editor' + (small ? ' small' : '');
    ta.dir = 'ltr'; ta.spellcheck = false; ta.value = value || '';
    ta.setAttribute('aria-label', 'ویرایشگر کد');
    function sync() {
      var n = ta.value.split('\n').length, out = [];
      for (var i = 1; i <= n; i++) out.push(i);
      gutter.textContent = out.join('\n');
      gutter.scrollTop = ta.scrollTop;
    }
    ta.addEventListener('input', sync);
    ta.addEventListener('scroll', function () { gutter.scrollTop = ta.scrollTop; });
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') {
        e.preventDefault();
        var s = ta.selectionStart;
        ta.setRangeText('  ', s, ta.selectionEnd, 'end');
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    wrap.appendChild(gutter); wrap.appendChild(ta); parent.appendChild(wrap);
    sync();
    return ta;
  }

  /* ================= 1) PLAYGROUND ================= */
  function renderPlayground(container) {
    injectStyle();
    var defaults = {
      html: '<h1>سلام کد‌لند! 👋</h1>\n<p>کد را تغییر بده و نتیجه را زنده ببین.</p>\n<button id="btn">کلیک کن</button>',
      css: 'body{font-family:Tahoma,sans-serif;direction:rtl;text-align:center;padding:40px;background:#0d1117;color:#e6edf3}\nbutton{background:#238636;color:#fff;border:0;padding:10px 22px;border-radius:8px;cursor:pointer;font-size:16px}',
      js: "let n = 0;\ndocument.getElementById('btn').onclick = () => {\n  n++;\n  console.log('تعداد کلیک:', n);\n};\nconsole.log('پیش‌نمایش آماده است 🚀');"
    };
    var state = store.get('playground', null) || defaults;
    if (!state || typeof state !== 'object') state = defaults;
    ['html', 'css', 'js'].forEach(function (k) { if (typeof state[k] !== 'string') state[k] = defaults[k]; });

    /* share-link in hash: #playground?code=... or #code=... */
    try {
      var m = String(location.hash || '').match(/[?&#]code=([^&]+)/);
      if (m) {
        var json = decodeURIComponent(escape(atob(decodeURIComponent(m[1]))));
        var shared = JSON.parse(json);
        if (shared && typeof shared === 'object') {
          ['html', 'css', 'js'].forEach(function (k) { if (typeof shared[k] === 'string') state[k] = shared[k]; });
          toast('کد اشتراکی بارگذاری شد 🔗');
        }
      }
    } catch (e) { /* invalid share link: ignore */ }

    container.innerHTML =
      '<div class="cl-labs">' +
      '<h2 class="section-title">🧪 زمین بازی کد (Playground)</h2>' +
      '<div class="toolbar cl-flexwrap">' +
      '  <select class="select" data-role="template"><option value="">📦 انتخاب قالب آماده…</option></select>' +
      '  <button class="btn btn-primary" data-role="run">▶ اجرا <span class="kbd">Ctrl+Enter</span></button>' +
      '  <label class="row gap"><input type="checkbox" data-role="autorun" checked> اجرای خودکار</label>' +
      '  <button class="btn" data-role="share">🔗 اشتراک‌گذاری</button>' +
      '  <button class="btn" data-role="download">⬇ دانلود HTML</button>' +
      '  <button class="btn" data-role="copy">📋 کپی کد تب فعلی</button>' +
      '  <button class="btn btn-ghost" data-role="fullscreen">⛶ تمام‌صفحه پیش‌نمایش</button>' +
      '</div>' +
      '<div class="cl-split mt">' +
      '  <div class="panel"><div class="tabs" data-role="tabs">' +
      '    <button class="tab active" data-tab="html">HTML</button>' +
      '    <button class="tab" data-tab="css">CSS</button>' +
      '    <button class="tab" data-tab="js">JavaScript</button></div>' +
      '    <div data-role="editors" class="mt"></div></div>' +
      '  <div class="panel"><div class="row" style="justify-content:space-between"><strong>👁 پیش‌نمایش زنده</strong><span class="muted">sandbox</span></div>' +
      '    <div class="cl-preview-wrap mt" data-role="preview-wrap"><iframe class="cl-preview" data-role="preview" sandbox="allow-scripts" title="پیش‌نمایش"></iframe></div>' +
      '    <div class="row mt" style="justify-content:space-between"><strong>🖥 کنسول</strong><button class="btn btn-ghost" data-role="clear-console">پاک کردن</button></div>' +
      '    <div class="output cl-console" data-role="console"></div></div>' +
      '</div></div>';

    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };
    var editorsBox = q('editors'), iframe = q('preview'), consoleBox = q('console');
    var editors = {}, holders = {}, activeTab = 'html', debounce = null;

    ['html', 'css', 'js'].forEach(function (k) {
      var holder = document.createElement('div');
      holder.style.display = k === activeTab ? '' : 'none';
      editorsBox.appendChild(holder); holders[k] = holder;
      editors[k] = makeEditor(holder, state[k]);
      editors[k].addEventListener('input', function () {
        state[k] = editors[k].value;
        store.set('playground', state);
        if (q('autorun').checked) {
          clearTimeout(debounce);
          debounce = setTimeout(run, 600);
        }
      });
      editors[k].addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
      });
    });

    container.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activeTab = btn.getAttribute('data-tab');
        container.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('active', b === btn); });
        Object.keys(holders).forEach(function (k) { holders[k].style.display = k === activeTab ? '' : 'none'; });
        editors[activeTab].focus();
      });
    });

    var templates = Array.isArray(data().templates) ? data().templates : [];
    templates.forEach(function (t, i) {
      var o = document.createElement('option');
      o.value = String(i); o.textContent = t.titleFa || t.title || ('قالب ' + (i + 1));
      q('template').appendChild(o);
    });
    q('template').addEventListener('change', function () {
      var t = templates[Number(this.value)];
      if (!t) return;
      state = { html: t.html || '', css: t.css || '', js: t.js || '' };
      ['html', 'css', 'js'].forEach(function (k) {
        editors[k].value = state[k];
        editors[k].dispatchEvent(new Event('input', { bubbles: true }));
      });
      store.set('playground', state); run();
      toast('قالب «' + (t.titleFa || '') + '» بارگذاری شد');
      this.value = '';
    });

    function logToConsole(type, args) {
      var div = document.createElement('div');
      div.className = type;
      div.textContent = (type === 'error' ? '⛔ ' : type === 'warn' ? '⚠ ' : '› ') +
        (args || []).map(fmtVal).join(' ');
      consoleBox.appendChild(div);
      consoleBox.scrollTop = consoleBox.scrollHeight;
    }
    function onMessage(e) {
      var d = e.data;
      if (!d || d.source !== 'codeland-playground') return;
      if (iframe.contentWindow && e.source !== iframe.contentWindow) return;
      logToConsole(d.type || 'log', d.args || []);
    }
    window.addEventListener('message', onMessage);

    var capture =
      '<script>(function(){' +
      'function send(type,args){try{parent.postMessage({source:"codeland-playground",type:type,args:[].map.call(args,function(a){' +
      'if(a instanceof Error)return a.stack||a.message;' +
      'try{return typeof a==="string"?a:JSON.stringify(a,null,2)===undefined?String(a):JSON.stringify(a,null,2);}catch(e){return String(a);}})}, "*");}catch(e){}}' +
      '["log","info","warn","error","debug"].forEach(function(m){var orig=console[m];console[m]=function(){send(m==="debug"?"log":m,arguments);if(orig)orig.apply(console,arguments);};});' +
      'window.addEventListener("error",function(ev){send("error",[(ev.message||"خطا")+(ev.lineno?" (خط "+ev.lineno+")":"")]);});' +
      'window.addEventListener("unhandledrejection",function(ev){send("error",["Promise رد شد: "+(ev.reason&&ev.reason.stack||ev.reason)]);});' +
      '})();<\/script>';

    function buildDoc() {
      var js = String(state.js).replace(/<\/script/gi, '<\\/script');
      var css = String(state.css).replace(/<\/style/gi, '<\\/style');
      return '<!DOCTYPE html><html lang="fa" dir="rtl"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1"><style>' + css + '</style></head><body>' +
        state.html + capture + '<script>\n' + js + '\n<\/script></body></html>';
    }
    function run() {
      consoleBox.innerHTML = '';
      iframe.srcdoc = buildDoc();
    }
    q('run').addEventListener('click', run);
    q('clear-console').addEventListener('click', function () { consoleBox.innerHTML = ''; });
    q('copy').addEventListener('click', function () { copyText(state[activeTab]); toast('کد ' + activeTab.toUpperCase() + ' کپی شد ✅'); });
    q('download').addEventListener('click', function () {
      var doc = '<!DOCTYPE html>\n<html lang="fa" dir="rtl">\n<head>\n<meta charset="utf-8">\n' +
        '<meta name="viewport" content="width=device-width,initial-scale=1">\n<title>CodeLand</title>\n<style>\n' +
        state.css + '\n</style>\n</head>\n<body>\n' + state.html + '\n<script>\n' + state.js + '\n<\/script>\n</body>\n</html>';
      download('codeland.html', doc, 'text/html;charset=utf-8');
      toast('فایل HTML دانلود شد ⬇');
    });
    q('share').addEventListener('click', function () {
      try {
        var encoded = encodeURIComponent(btoa(unescape(encodeURIComponent(JSON.stringify(state)))));
        var url = location.origin + location.pathname + '#playground?code=' + encoded;
        history.replaceState(null, '', '#playground?code=' + encoded);
        copyText(url);
        toast('لینک اشتراک کپی شد 🔗');
      } catch (e) { toast('ساخت لینک اشتراک ناموفق بود'); }
    });
    q('fullscreen').addEventListener('click', function () {
      var wrap = q('preview-wrap');
      if (wrap.requestFullscreen) wrap.requestFullscreen().catch(function () { toast('تمام‌صفحه در دسترس نیست'); });
    });

    run();
    return function cleanup() {
      window.removeEventListener('message', onMessage);
      clearTimeout(debounce);
    };
  }

  /* ================= 2) JS RUNNER ================= */
  function renderRunner(container) {
    injectStyle();
    var examples = Array.isArray(data().jsExamples) ? data().jsExamples : [];
    var saved = store.get('runnerCode', '');
    container.innerHTML =
      '<div class="cl-labs"><h2 class="section-title">⚡ اجراکننده جاوااسکریپت</h2>' +
      '<p class="muted">کد را بنویس و اجرا کن؛ <span class="kbd">async/await</span> و <span class="kbd">console.log</span> پشتیبانی می‌شود.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <select class="select" data-role="examples"><option value="">📚 مثال‌های آماده…</option></select>' +
      ' <button class="btn btn-primary" data-role="run">▶ اجرا <span class="kbd">Ctrl+Enter</span></button>' +
      ' <button class="btn btn-ghost" data-role="clear">پاک کردن خروجی</button>' +
      ' <button class="btn" data-role="copy">📋 کپی کد</button>' +
      ' <span class="badge" data-role="time"></span></div>' +
      '<div class="cl-split mt"><div class="panel"><strong>کد</strong><div class="mt" data-role="editor"></div></div>' +
      '<div class="panel"><strong>خروجی</strong><div class="output cl-console mt" data-role="output" style="max-height:420px"></div></div></div></div>';

    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };
    var initial = saved || (examples[0] ? examples[0].code : "console.log('سلام دنیا! 🌍');\nconst wait = ms => new Promise(r => setTimeout(r, ms));\nawait wait(300);\nconsole.log('بعد از ۳۰۰ میلی‌ثانیه ⏱');");
    var editor = makeEditor(q('editor'), initial);
    editor.addEventListener('input', function () { store.set('runnerCode', editor.value); });
    examples.forEach(function (ex, i) {
      var o = document.createElement('option');
      o.value = String(i); o.textContent = ex.titleFa || ex.title || ('مثال ' + (i + 1));
      q('examples').appendChild(o);
    });
    q('examples').addEventListener('change', function () {
      var ex = examples[Number(this.value)];
      if (!ex) return;
      editor.value = ex.code || '';
      editor.dispatchEvent(new Event('input', { bubbles: true }));
      this.value = '';
    });

    var out = q('output'), running = false;
    function print(type, args) {
      var div = document.createElement('div');
      div.className = type;
      div.textContent = (type === 'error' ? '⛔ ' : type === 'warn' ? '⚠ ' : '› ') +
        [].map.call(args, fmtVal).join(' ');
      out.appendChild(div); out.scrollTop = out.scrollHeight;
    }
    async function run() {
      if (running) return;
      running = true;
      out.innerHTML = ''; q('time').textContent = 'در حال اجرا…';
      var fakeConsole = {};
      ['log', 'info', 'warn', 'error', 'debug', 'table', 'dir'].forEach(function (m) {
        fakeConsole[m] = function () { print(m === 'debug' || m === 'table' || m === 'dir' ? 'log' : m, arguments); };
      });
      fakeConsole.clear = function () { out.innerHTML = ''; };
      var t0 = performance.now();
      try {
        var AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
        var fn = new AsyncFunction('console', '"use strict";\n' + editor.value);
        var result = await fn(fakeConsole);
        if (result !== undefined) print('info', ['↩ مقدار بازگشتی:', result]);
        if (!out.children.length) print('info', ['(بدون خروجی) اجرای موفق ✅']);
      } catch (err) {
        print('error', [err && err.stack ? err.stack : String(err)]);
      } finally {
        var ms = performance.now() - t0;
        q('time').textContent = '⏱ ' + (ms < 1000 ? ms.toFixed(1) + ' میلی‌ثانیه' : (ms / 1000).toFixed(2) + ' ثانیه');
        running = false;
      }
    }
    q('run').addEventListener('click', run);
    q('clear').addEventListener('click', function () { out.innerHTML = ''; q('time').textContent = ''; });
    q('copy').addEventListener('click', function () { copyText(editor.value); toast('کد کپی شد ✅'); });
    editor.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); }
    });
    return function cleanup() { /* no timers/listeners outside container */ };
  }

  /* ================= 3) API TESTER ================= */
  function renderApi(container) {
    injectStyle();
    container.innerHTML =
      '<div class="cl-labs"><h2 class="section-title">🌐 تست API</h2>' +
      '<p class="muted">درخواست HTTP بفرست و پاسخ را ببین. ⚠ نکته: به‌خاطر سیاست <span class="kbd">CORS</span> مرورگر، بعضی سرورها اجازهٔ درخواست مستقیم از این صفحه را نمی‌دهند؛ اگر خطای شبکه دیدی، احتمالاً همین دلیل است.</p>' +
      '<div class="toolbar cl-flexwrap mt">' +
      ' <button class="btn" data-preset="get">مثال GET (jsonplaceholder)</button>' +
      ' <button class="btn" data-preset="post">مثال POST (jsonplaceholder)</button></div>' +
      '<div class="panel mt"><div class="cl-flexwrap">' +
      ' <select class="select" data-role="method" style="min-width:110px">' +
      ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].map(function (m) { return '<option>' + m + '</option>'; }).join('') +
      ' </select>' +
      ' <input class="input ltr" data-role="url" dir="ltr" style="flex:1;min-width:220px" placeholder="https://api.example.com/users">' +
      ' <button class="btn btn-primary" data-role="send">🚀 ارسال</button></div>' +
      '<div class="cl-split mt"><div><label class="muted">هدرها — هر خط <span class="kbd">Key: Value</span> یا JSON</label>' +
      '<textarea class="textarea ltr" data-role="headers" dir="ltr" rows="4" spellcheck="false" placeholder="Content-Type: application/json&#10;Authorization: Bearer …"></textarea></div>' +
      '<div><label class="muted">بدنهٔ درخواست (JSON) — برای GET نادیده گرفته می‌شود</label>' +
      '<textarea class="textarea ltr" data-role="body" dir="ltr" rows="4" spellcheck="false" placeholder="{&quot;title&quot;:&quot;سلام&quot;}"></textarea></div></div></div>' +
      '<div class="panel mt" data-role="response-panel" style="display:none">' +
      ' <div class="cl-flexwrap"><strong>پاسخ</strong><span class="badge" data-role="status"></span>' +
      ' <span class="badge" data-role="rtime"></span><span class="badge" data-role="rsize"></span>' +
      ' <button class="btn btn-ghost copy-btn" data-role="copy-response">📋 کپی پاسخ</button></div>' +
      ' <details class="mt"><summary>هدرهای پاسخ</summary><div class="cl-codeblock mt" data-role="rheaders"></div></details>' +
      ' <div class="cl-codeblock mt" data-role="rbody" style="max-height:420px"></div></div>' +
      '<div class="panel mt"><div class="row" style="justify-content:space-between"><strong>🕘 تاریخچه (۲۰ درخواست آخر)</strong>' +
      '<button class="btn btn-ghost" data-role="clear-history">پاک کردن تاریخچه</button></div>' +
      '<div data-role="history" class="mt"></div></div></div>';

    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };
    var lastResponseText = '', controller = null;

    function parseHeaders(text) {
      var headers = {}, t = String(text || '').trim();
      if (!t) return headers;
      if (t[0] === '{') {
        var obj = JSON.parse(t);
        Object.keys(obj).forEach(function (k) { headers[k] = String(obj[k]); });
        return headers;
      }
      t.split('\n').forEach(function (line) {
        var i = line.indexOf(':');
        if (i > 0) headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
      });
      return headers;
    }
    function statusClass(s) {
      return s < 300 ? 'cl-status-ok' : s < 400 ? 'cl-status-redirect' : s < 500 ? 'cl-status-client' : 'cl-status-server';
    }
    function renderHistory() {
      var hist = store.get('apiHistory', []) || [];
      var box = q('history');
      if (!hist.length) { box.innerHTML = '<div class="empty-state">هنوز درخواستی نفرستاده‌ای.</div>'; return; }
      box.innerHTML = hist.map(function (h, i) {
        return '<div class="cl-history-item row gap" data-hist="' + i + '" style="padding:7px 4px;border-bottom:1px solid var(--border,#30363d)">' +
          '<span class="badge">' + esc(h.method) + '</span>' +
          '<span class="ltr" dir="ltr" style="flex:1;word-break:break-all">' + esc(h.url) + '</span>' +
          '<span class="badge ' + statusClass(h.status || 0) + '">' + esc(h.status || '—') + '</span>' +
          '<span class="muted">' + esc(h.time || '') + '</span></div>';
      }).join('');
      box.querySelectorAll('[data-hist]').forEach(function (el) {
        el.addEventListener('click', function () {
          var h = hist[Number(el.getAttribute('data-hist'))];
          if (!h) return;
          q('method').value = h.method; q('url').value = h.url;
          q('headers').value = h.headers || ''; q('body').value = h.body || '';
          toast('درخواست از تاریخچه بارگذاری شد');
        });
      });
    }
    function pushHistory(entry) {
      var hist = store.get('apiHistory', []) || [];
      hist.unshift(entry);
      store.set('apiHistory', hist.slice(0, 20));
      renderHistory();
    }

    container.querySelectorAll('[data-preset]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (btn.getAttribute('data-preset') === 'get') {
          q('method').value = 'GET';
          q('url').value = 'https://jsonplaceholder.typicode.com/posts/1';
          q('headers').value = ''; q('body').value = '';
        } else {
          q('method').value = 'POST';
          q('url').value = 'https://jsonplaceholder.typicode.com/posts';
          q('headers').value = 'Content-Type: application/json';
          q('body').value = JSON.stringify({ title: 'سلام کد‌لند', body: 'این یک پست آزمایشی است', userId: 1 }, null, 2);
        }
      });
    });

    async function send() {
      var method = q('method').value, url = q('url').value.trim();
      if (!url) { toast('آدرس (URL) را وارد کن'); q('url').focus(); return; }
      if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
      var headers;
      try { headers = parseHeaders(q('headers').value); }
      catch (e) { toast('هدرها معتبر نیستند: ' + e.message); return; }
      var opts = { method: method, headers: headers };
      if (method !== 'GET' && method !== 'HEAD' && q('body').value.trim()) opts.body = q('body').value;
      q('send').disabled = true; q('send').textContent = '⏳ در حال ارسال…';
      q('response-panel').style.display = '';
      q('status').textContent = '…'; q('status').className = 'badge';
      q('rbody').textContent = 'در حال دریافت پاسخ…'; q('rheaders').textContent = '';
      controller = ('AbortController' in window) ? new AbortController() : null;
      if (controller) { opts.signal = controller.signal; setTimeout(function () { try { controller.abort(); } catch (e) {} }, 30000); }
      var t0 = performance.now(), status = 0;
      try {
        var res = await fetch(url, opts);
        status = res.status;
        var text = await res.text();
        var ms = performance.now() - t0;
        var pretty = text;
        try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch (e) { /* plain text */ }
        lastResponseText = pretty;
        q('status').textContent = res.status + ' ' + res.statusText;
        q('status').className = 'badge ' + statusClass(res.status);
        q('rtime').textContent = '⏱ ' + ms.toFixed(0) + ' ms';
        var bytes = new Blob([text]).size;
        q('rsize').textContent = '📦 ' + (bytes < 1024 ? bytes + ' B' : (bytes / 1024).toFixed(1) + ' KB');
        var hlines = [];
        res.headers.forEach(function (v, k) { hlines.push(k + ': ' + v); });
        q('rheaders').textContent = hlines.join('\n') || '(بدون هدر قابل‌مشاهده)';
        q('rbody').textContent = pretty || '(بدنهٔ خالی)';
      } catch (err) {
        var ms2 = performance.now() - t0;
        lastResponseText = '';
        q('status').textContent = 'خطای شبکه';
        q('status').className = 'badge cl-status-client';
        q('rtime').textContent = '⏱ ' + ms2.toFixed(0) + ' ms';
        q('rsize').textContent = '';
        q('rbody').textContent = '⛔ درخواست ناموفق بود: ' + (err && err.message ? err.message : err) +
          '\n\nدلایل محتمل: محدودیت CORS سرور، آدرس اشتباه، یا قطع بودن اینترنت.';
      } finally {
        q('send').disabled = false; q('send').textContent = '🚀 ارسال';
        pushHistory({
          method: method, url: url, headers: q('headers').value, body: q('body').value,
          status: status, time: new Date().toLocaleTimeString('fa-IR')
        });
      }
    }
    q('send').addEventListener('click', send);
    q('url').addEventListener('keydown', function (e) { if (e.key === 'Enter') send(); });
    q('copy-response').addEventListener('click', function () {
      if (lastResponseText) { copyText(lastResponseText); toast('پاسخ کپی شد ✅'); }
    });
    q('clear-history').addEventListener('click', function () { store.set('apiHistory', []); renderHistory(); });
    renderHistory();
    return function cleanup() { if (controller) { try { controller.abort(); } catch (e) {} } };
  }

  /* ================= 4) SNIPPETS ================= */
  function renderSnippets(container) {
    injectStyle();
    var activeLang = 'all', query = '';
    container.innerHTML =
      '<div class="cl-labs"><h2 class="section-title">✂️ قطعه‌کدها (Snippets)</h2>' +
      '<div class="toolbar cl-flexwrap">' +
      ' <input class="input search-input" data-role="search" placeholder="🔍 جستجو در عنوان، توضیح یا کد…" style="flex:1;min-width:200px">' +
      ' <button class="btn btn-primary" data-role="toggle-add">➕ قطعه‌کد من</button>' +
      ' <button class="btn" data-role="export">⬇ خروجی JSON</button>' +
      ' <label class="btn" style="cursor:pointer">⬆ ورود JSON<input type="file" accept="application/json,.json" data-role="import" hidden></label>' +
      '</div><div class="cl-flexwrap mt" data-role="langs"></div>' +
      '<form class="panel mt" data-role="add-form" style="display:none">' +
      ' <strong>افزودن قطعه‌کد شخصی</strong><div class="cl-split mt">' +
      '  <input class="input" data-f="title" placeholder="عنوان *" required>' +
      '  <input class="input ltr" data-f="lang" dir="ltr" placeholder="زبان (javascript, python, …)" value="javascript">' +
      '  <input class="input" data-f="desc" placeholder="توضیح کوتاه">' +
      '  <input class="input" data-f="tags" placeholder="برچسب‌ها با کاما جدا شوند"></div>' +
      ' <textarea class="textarea ltr mt" data-f="code" dir="ltr" rows="7" spellcheck="false" placeholder="// کد تو اینجا…" required></textarea>' +
      ' <div class="row gap mt"><button class="btn btn-primary" type="submit">💾 ذخیره</button>' +
      ' <button class="btn btn-ghost" type="button" data-role="cancel-add">انصراف</button></div></form>' +
      '<div class="grid mt" data-role="list"></div></div>';

    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };
    function mine() { var v = store.get('mySnippets', []); return Array.isArray(v) ? v : []; }
    function all() {
      var base = (Array.isArray(data().snippets) ? data().snippets : []).map(function (s) {
        return { id: s.id, title: s.title, lang: s.lang, tags: s.tags || [], code: s.code, desc: s.desc, own: false };
      });
      return mine().map(function (s) { s.own = true; return s; }).concat(base);
    }
    function renderLangs() {
      var langs = ['all'];
      all().forEach(function (s) { if (s.lang && langs.indexOf(s.lang) < 0) langs.push(s.lang); });
      q('langs').innerHTML = langs.map(function (l) {
        return '<button class="chip' + (l === activeLang ? ' active' : '') + '" data-lang="' + esc(l) + '">' +
          (l === 'all' ? 'همه' : esc(l)) + '</button>';
      }).join('');
      q('langs').querySelectorAll('[data-lang]').forEach(function (b) {
        b.addEventListener('click', function () { activeLang = b.getAttribute('data-lang'); renderLangs(); renderList(); });
      });
    }
    function renderList() {
      var list = all().filter(function (s) {
        if (activeLang !== 'all' && s.lang !== activeLang) return false;
        if (!query) return true;
        var hay = ((s.title || '') + ' ' + (s.desc || '') + ' ' + (s.code || '') + ' ' + (s.tags || []).join(' ')).toLowerCase();
        return hay.indexOf(query) >= 0;
      });
      if (!list.length) { q('list').innerHTML = '<div class="empty-state">قطعه‌کدی پیدا نشد 🔍</div>'; return; }
      q('list').innerHTML = list.map(function (s) {
        return '<article class="card"><div class="row" style="justify-content:space-between;gap:8px">' +
          '<strong>' + esc(s.title || 'بدون عنوان') + '</strong>' +
          '<span class="badge">' + esc(s.lang || '') + '</span></div>' +
          (s.desc ? '<p class="muted mt">' + esc(s.desc) + '</p>' : '') +
          '<div class="cl-codeblock mt">' + esc(s.code || '') + '</div>' +
          '<div class="cl-flexwrap mt">' +
          (s.tags || []).map(function (t) { return '<span class="chip">#' + esc(t) + '</span>'; }).join('') +
          (s.own ? '<span class="badge success-text">قطعه‌کد من</span>' : '') +
          '<span style="flex:1"></span>' +
          '<button class="btn copy-btn" data-copy="' + esc(s.id) + '">📋 کپی</button>' +
          (s.own ? '<button class="btn btn-ghost error-text" data-del="' + esc(s.id) + '">🗑 حذف</button>' : '') +
          '</div></article>';
      }).join('');
      q('list').querySelectorAll('[data-copy]').forEach(function (b) {
        b.addEventListener('click', function () {
          var s = all().filter(function (x) { return String(x.id) === b.getAttribute('data-copy'); })[0];
          if (s) { copyText(s.code || ''); toast('قطعه‌کد کپی شد ✅'); }
        });
      });
      q('list').querySelectorAll('[data-del]').forEach(function (b) {
        b.addEventListener('click', function () {
          store.set('mySnippets', mine().filter(function (x) { return String(x.id) !== b.getAttribute('data-del'); }));
          toast('حذف شد'); renderLangs(); renderList();
        });
      });
    }
    q('search').addEventListener('input', function () { query = this.value.trim().toLowerCase(); renderList(); });
    q('toggle-add').addEventListener('click', function () {
      var f = q('add-form'); f.style.display = f.style.display === 'none' ? '' : 'none';
    });
    q('cancel-add').addEventListener('click', function () { q('add-form').style.display = 'none'; });
    q('add-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = function (n) { return container.querySelector('[data-f="' + n + '"]').value.trim(); };
      if (!f('title') || !f('code')) { toast('عنوان و کد الزامی است'); return; }
      var list = mine();
      list.unshift({
        id: uid(), title: f('title'), lang: f('lang') || 'text', desc: f('desc'),
        tags: f('tags') ? f('tags').split(/[,،]/).map(function (t) { return t.trim(); }).filter(Boolean) : [],
        code: container.querySelector('[data-f="code"]').value
      });
      store.set('mySnippets', list);
      this.reset(); this.style.display = 'none';
      toast('قطعه‌کد ذخیره شد 💾'); renderLangs(); renderList();
    });
    q('export').addEventListener('click', function () {
      download('codeland-snippets.json', JSON.stringify(mine(), null, 2), 'application/json');
      toast('خروجی JSON دانلود شد');
    });
    q('import').addEventListener('change', function () {
      var file = this.files && this.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) throw new Error('قالب نامعتبر');
        var incoming = parsed.filter(function (s) { return s && typeof s.code === 'string'; }).map(function (s) {
          return {
            id: uid(), title: String(s.title || 'بدون عنوان'), lang: String(s.lang || 'text'),
            desc: String(s.desc || ''), tags: Array.isArray(s.tags) ? s.tags.map(String) : [], code: s.code
          };
        });
        store.set('mySnippets', incoming.concat(mine()));
        toast(incoming.length + ' قطعه‌کد وارد شد ✅');
        renderLangs(); renderList();
      }).catch(function () { toast('فایل JSON معتبر نیست ⛔'); });
      this.value = '';
    });
    renderLangs(); renderList();
    return function cleanup() {};
  }

  /* ================= 5) CHEATSHEETS ================= */
  function renderCheatsheets(container) {
    injectStyle();
    var sheets = data().cheatsheets || {};
    var topics = Object.keys(sheets);
    var active = topics[0] || null, query = '', across = true;
    container.innerHTML =
      '<div class="cl-labs"><h2 class="section-title">📖 برگهٔ تقلب (Cheatsheets)</h2>' +
      '<div class="toolbar cl-flexwrap"><input class="input search-input" data-role="search" placeholder="🔍 جستجوی دستور یا توضیح…" style="flex:1;min-width:200px">' +
      '<label class="row gap"><input type="checkbox" data-role="across" checked> جستجو در همهٔ موضوع‌ها</label></div>' +
      '<div class="tabs mt" data-role="tabs" style="flex-wrap:wrap"></div>' +
      '<div class="panel mt" data-role="body"></div></div>';
    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };

    function rowHtml(e) {
      return '<div class="cl-cheat-row"><div style="flex:1;min-width:200px">' +
        '<div class="cl-cheat-cmd">' + esc(e.cmd) + '</div>' +
        '<div class="muted mt">' + esc(e.descFa || e.desc || '') + '</div></div>' +
        '<button class="btn btn-ghost copy-btn" data-cmd="' + esc(e.cmd) + '">📋 کپی</button></div>';
    }
    function matches(e) {
      if (!query) return true;
      return ((e.cmd || '') + ' ' + (e.descFa || '')).toLowerCase().indexOf(query) >= 0;
    }
    function renderTabs() {
      q('tabs').innerHTML = topics.map(function (t) {
        var s = sheets[t] || {};
        return '<button class="tab' + (t === active ? ' active' : '') + '" data-topic="' + esc(t) + '">' +
          esc(s.icon || '📌') + ' ' + esc(s.titleFa || t) + '</button>';
      }).join('') || '<span class="muted">برگه‌ای موجود نیست.</span>';
      q('tabs').querySelectorAll('[data-topic]').forEach(function (b) {
        b.addEventListener('click', function () { active = b.getAttribute('data-topic'); renderTabs(); renderBody(); });
      });
    }
    function renderBody() {
      var html = '';
      if (query && across) {
        topics.forEach(function (t) {
          var entries = ((sheets[t] || {}).entries || []).filter(matches);
          if (!entries.length) return;
          html += '<h3 class="mt">' + esc((sheets[t] || {}).icon || '') + ' ' + esc((sheets[t] || {}).titleFa || t) +
            ' <span class="badge">' + entries.length + '</span></h3>' + entries.map(rowHtml).join('');
        });
        if (!html) html = '<div class="empty-state">چیزی پیدا نشد 🔍</div>';
      } else if (active && sheets[active]) {
        var entries2 = (sheets[active].entries || []).filter(matches);
        html = entries2.length ? entries2.map(rowHtml).join('')
          : '<div class="empty-state">در این موضوع چیزی پیدا نشد 🔍</div>';
      } else {
        html = '<div class="empty-state">برگهٔ تقلبی موجود نیست.</div>';
      }
      q('body').innerHTML = html;
      q('body').querySelectorAll('[data-cmd]').forEach(function (b) {
        b.addEventListener('click', function () { copyText(b.getAttribute('data-cmd')); toast('دستور کپی شد ✅'); });
      });
    }
    q('search').addEventListener('input', function () { query = this.value.trim().toLowerCase(); renderBody(); });
    q('across').addEventListener('change', function () { across = this.checked; renderBody(); });
    renderTabs(); renderBody();
    return function cleanup() {};
  }

  /* ================= 6) TYPING TEST ================= */
  function renderTyping(container) {
    injectStyle();
    var snippets = Array.isArray(data().typingSnippets) && data().typingSnippets.length
      ? data().typingSnippets
      : [{ id: 'fallback', titleFa: 'نمونه', lang: 'javascript', code: 'const sum = (a, b) => a + b;\nconsole.log(sum(2, 3));' }];
    var current = snippets[0], startedAt = null, timer = null, finished = false;

    container.innerHTML =
      '<div class="cl-labs"><h2 class="section-title">⌨️ آزمون سرعت تایپ کد</h2>' +
      '<p class="muted">کد زیر را دقیقاً همان‌طور که هست تایپ کن. تایمر با اولین کلید شروع می‌شود؛ برای تورفتگی از <span class="kbd">Tab</span> استفاده کن.</p>' +
      '<div class="toolbar cl-flexwrap mt"><select class="select" data-role="picker"></select>' +
      ' <button class="btn" data-role="restart">🔄 از اول</button>' +
      ' <button class="btn" data-role="random">🎲 متن جدید</button>' +
      ' <span class="badge" data-role="best"></span></div>' +
      '<div class="grid mt" style="grid-template-columns:repeat(auto-fit,minmax(110px,1fr))">' +
      ' <div class="card" style="text-align:center"><div class="cl-stat" data-role="wpm">۰</div><div class="cl-stat-label">کلمه در دقیقه (WPM)</div></div>' +
      ' <div class="card" style="text-align:center"><div class="cl-stat" data-role="acc">۱۰۰٪</div><div class="cl-stat-label">دقت</div></div>' +
      ' <div class="card" style="text-align:center"><div class="cl-stat" data-role="time">۰٫۰</div><div class="cl-stat-label">زمان (ثانیه)</div></div>' +
      ' <div class="card" style="text-align:center"><div class="cl-stat" data-role="progress">۰٪</div><div class="cl-stat-label">پیشرفت</div></div></div>' +
      '<div class="progress-bar mt"><div data-role="bar" style="height:100%;width:0%;background:#238636;transition:width .15s"></div></div>' +
      '<div class="cl-typing-code mt" data-role="display" dir="ltr"></div>' +
      '<textarea class="textarea ltr mt" data-role="input" dir="ltr" rows="5" spellcheck="false" autocomplete="off" autocapitalize="off" placeholder="اینجا تایپ کن… (برای شروع کلیک کن)"></textarea>' +
      '<div class="result-box mt" data-role="result" style="display:none"></div></div>';

    var q = function (s) { return container.querySelector('[data-role="' + s + '"]'); };
    var fa = function (n) { return Number(n).toLocaleString('fa-IR'); };
    snippets.forEach(function (s, i) {
      var o = document.createElement('option');
      o.value = String(i);
      o.textContent = (s.titleFa || s.title || 'متن ' + (i + 1)) + (s.lang ? ' (' + s.lang + ')' : '');
      q('picker').appendChild(o);
    });

    function bestLabel() {
      var best = (store.get('typingBest', {}) || {})[current.id];
      q('best').textContent = best ? '🏆 بهترین رکورد: ' + fa(best.wpm) + ' WPM با دقت ' + fa(best.acc) + '٪' : '🏆 هنوز رکوردی ثبت نشده';
    }
    function stats() {
      var typed = q('input').value, code = current.code || '';
      var correct = 0;
      for (var i = 0; i < typed.length && i < code.length; i++) if (typed[i] === code[i]) correct++;
      var acc = typed.length ? Math.round(correct / typed.length * 100) : 100;
      var elapsed = startedAt ? (Date.now() - startedAt) / 1000 : 0;
      var wpm = elapsed > 0 ? Math.round((correct / 5) / (elapsed / 60)) : 0;
      return { typed: typed, correct: correct, acc: acc, elapsed: elapsed, wpm: wpm };
    }
    function render() {
      var code = current.code || '', typed = q('input').value, html = '';
      for (var i = 0; i < code.length; i++) {
        var cls = i < typed.length ? (typed[i] === code[i] ? 'ok' : 'bad') : (i === typed.length ? 'cur' : '');
        html += '<span class="' + cls + '">' + esc(code[i]) + '</span>';
      }
      q('display').innerHTML = html || '<span class="muted">متنی نیست</span>';
      var s = stats();
      q('wpm').textContent = fa(s.wpm);
      q('acc').textContent = fa(s.acc) + '٪';
      q('time').textContent = s.elapsed.toLocaleString('fa-IR', { maximumFractionDigits: 1 });
      var pct = code.length ? Math.min(100, Math.round(typed.length / code.length * 100)) : 0;
      q('progress').textContent = fa(pct) + '٪';
      q('bar').style.width = pct + '%';
    }
    function finish() {
      finished = true;
      clearInterval(timer); timer = null;
      var s = stats();
      var allBest = store.get('typingBest', {}) || {};
      var prev = allBest[current.id];
      var isRecord = !prev || s.wpm > prev.wpm;
      if (isRecord) {
        allBest[current.id] = { wpm: s.wpm, acc: s.acc, time: Math.round(s.elapsed * 10) / 10, date: new Date().toISOString() };
        store.set('typingBest', allBest);
      }
      bestLabel();
      var box = q('result');
      box.style.display = '';
      box.innerHTML = '<strong>' + (isRecord ? '🎉 رکورد جدید!' : '✅ تمام شد!') + '</strong>' +
        '<div class="mt">سرعت: <b>' + fa(s.wpm) + ' WPM</b> · دقت: <b>' + fa(s.acc) + '٪</b> · زمان: <b>' +
        s.elapsed.toLocaleString('fa-IR', { maximumFractionDigits: 1 }) + ' ثانیه</b> · نویسه‌های درست: <b>' +
        fa(s.correct) + ' از ' + fa((current.code || '').length) + '</b></div>' +
        '<div class="muted mt">' + (s.wpm >= 60 ? 'سرعت حرفه‌ای! 🚀' : s.wpm >= 40 ? 'خیلی خوبه، ادامه بده 💪' : s.wpm >= 25 ? 'خوبه؛ با تمرین سریع‌تر می‌شی 🌱' : 'شروع خوبیه؛ هر روز چند دقیقه تمرین کن 🌱') + '</div>';
      toast(isRecord ? 'رکورد جدید ثبت شد 🏆' : 'آزمون تمام شد ✅');
    }
    function reset(snippet) {
      if (snippet) current = snippet;
      startedAt = null; finished = false;
      clearInterval(timer); timer = null;
      q('input').value = ''; q('input').disabled = false;
      q('result').style.display = 'none';
      bestLabel(); render();
      q('input').focus();
    }
    q('input').addEventListener('keydown', function (e) {
      if (finished) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        var code = current.code || '', pos = this.selectionStart;
        var rest = code.slice(pos), m = rest.match(/^[ ]+/);
        var insert = m ? m[0] : '  ';
        this.setRangeText(insert, pos, this.selectionEnd, 'end');
        this.dispatchEvent(new Event('input', { bubbles: true }));
      }
      /* Enter inserts a real newline via textarea default — matches code newlines. */
    });
    q('input').addEventListener('paste', function (e) {
      e.preventDefault(); toast('چسباندن مجاز نیست؛ تایپ کن! ⌨️');
    });
    q('input').addEventListener('input', function () {
      if (finished) return;
      if (!startedAt && this.value.length) {
        startedAt = Date.now();
        timer = setInterval(render, 200);
      }
      var code = current.code || '';
      if (this.value.length > code.length) this.value = this.value.slice(0, code.length);
      render();
      if (code.length && this.value.length >= code.length) finish();
    });
    q('display').addEventListener('click', function () { q('input').focus(); });
    q('picker').addEventListener('change', function () { reset(snippets[Number(this.value)]); });
    q('restart').addEventListener('click', function () { reset(); });
    q('random').addEventListener('click', function () {
      var idx = snippets.indexOf(current), next = idx;
      if (snippets.length > 1) { while (next === idx) next = Math.floor(Math.random() * snippets.length); }
      q('picker').value = String(next);
      reset(snippets[next]);
    });
    bestLabel(); render();
    return function cleanup() { clearInterval(timer); };
  }

  /* ---------- registration ---------- */
  function register() {
    if (!CL() || typeof CL().registerView !== 'function') return false;
    CL().registerView('playground', renderPlayground);
    CL().registerView('runner', renderRunner);
    CL().registerView('api', renderApi);
    CL().registerView('snippets', renderSnippets);
    CL().registerView('cheatsheets', renderCheatsheets);
    CL().registerView('typing', renderTyping);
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
