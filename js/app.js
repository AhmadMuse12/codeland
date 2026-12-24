/* ============================================================
   CodeLand «کدلند» — core app: router, dashboard, tools, palette,
   settings. Pure browser JS, no build, no CDN.
   Contracts: window.CLTools (tools.js), window.CLData (data.js),
   labs.js / viz.js register views via window.CL.registerView.
   ============================================================ */

/* ---------------- tiny DOM helpers ---------------- */
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
const faNum = (n) => Number(n || 0).toLocaleString('fa-IR');
const debounce = (fn, ms = 160) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

/* ---------------- persistent state ---------------- */
const LS_KEY = 'codeland-state-v1';
const defaultState = { theme: 'dark', favorites: [], recent: [] };
let state = { ...defaultState };
try {
  const raw = localStorage.getItem(LS_KEY);
  if (raw) state = { ...defaultState, ...JSON.parse(raw) };
} catch (e) { /* private mode etc. — run in-memory */ }
if (!Array.isArray(state.favorites)) state.favorites = [];
if (!Array.isArray(state.recent)) state.recent = [];
function saveState() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}
const store = {
  get(k, def) { return (k in state && state[k] !== undefined) ? state[k] : def; },
  set(k, v) { state[k] = v; saveState(); },
};

/* ---------------- toast + clipboard ---------------- */
function toast(msg, type = 'success') {
  const box = $('#toastContainer');
  if (!box) return;
  const icon = type === 'error' ? '⛔' : type === 'info' ? 'ℹ️' : '✅';
  const t = document.createElement('div');
  t.className = 'toast' + (type !== 'success' ? ' ' + type : '');
  t.innerHTML = `<span aria-hidden="true">${icon}</span><span>${esc(msg)}</span>`;
  box.appendChild(t);
  setTimeout(() => { t.classList.add('leaving'); setTimeout(() => t.remove(), 280); }, 3200);
}
async function copyText(text) {
  const str = String(text ?? '');
  try {
    await navigator.clipboard.writeText(str);
    toast('کپی شد 📋');
    return true;
  } catch (e) {
    try {
      const ta = document.createElement('textarea');
      ta.value = str; ta.style.position = 'fixed'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); ta.remove();
      toast('کپی شد 📋');
      return true;
    } catch (e2) {
      toast('کپی ممکن نشد؛ متن را دستی انتخاب کنید.', 'error');
      return false;
    }
  }
}
function download(filename, content, mime = 'text/plain;charset=utf-8') {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/* ---------------- CLTools / CLData access (defensive) ---------------- */
const T = () => window.CLTools || {};
const D = () => window.CLData || {};
/** Call a CLTools function; returns undefined if missing/throws. */
function call(name, ...args) {
  const fn = T()[name];
  if (typeof fn !== 'function') return undefined;
  try { return fn(...args); } catch (e) { return undefined; }
}
/** Like call() but propagates errors so tools can show Persian messages. */
function callOrThrow(name, ...args) {
  const fn = T()[name];
  if (typeof fn !== 'function') throw new Error('missing:' + name);
  return fn(...args);
}
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
/** Coerce assorted return shapes to displayable string. */
function str(v) {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string') return v;
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v, null, 2);
  return String(v);
}
/** Pick first defined key from object (tolerant to shape variants). */
function pick(o, keys) {
  if (!isObj(o)) return undefined;
  for (const k of keys) if (o[k] !== undefined && o[k] !== null) return o[k];
  return undefined;
}
/** Normalize CLData collections that may be arrays or objects. */
function asArray(v) {
  if (Array.isArray(v)) return v;
  if (isObj(v)) return Object.entries(v).map(([k, val]) =>
    isObj(val) ? { name: k, ...val } : { name: k, value: val, content: val });
  return [];
}
function countOf(v) {
  if (Array.isArray(v)) return v.length;
  if (isObj(v)) return Object.values(v).reduce((s, x) => s + (Array.isArray(x) ? x.length : 1), 0);
  return 0;
}

/* ------- local fallbacks (only if a CLTools fn is absent) ------- */
const FB = {
  b64encode: (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))),
  b64decode: (s) => new TextDecoder().decode(Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0))),
  urlEncode: (s) => encodeURIComponent(s),
  urlDecode: (s) => decodeURIComponent(s),
  htmlEscape: (s) => esc(s),
  htmlUnescape: (s) => { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; },
  uuidv4: () => (crypto.randomUUID ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    })),
  slugify: (s) => s.trim().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, ''),
  romanNumeral: (n) => {
    const table = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
    let out = ''; for (const [v, r] of table) while (n >= v) { out += r; n -= v; } return out;
  },
  fromRoman: (s) => {
    const map = { I:1, V:5, X:10, L:50, C:100, D:500, M:1000 }; let total = 0;
    const up = s.trim().toUpperCase();
    for (let i = 0; i < up.length; i++) {
      const cur = map[up[i]]; if (!cur) throw new Error('bad roman');
      total += (map[up[i + 1]] > cur) ? -cur : cur;
    }
    return total;
  },
};
/** Prefer CLTools, else local fallback, else throw. */
function tool(name, ...args) {
  const r = call(name, ...args);
  if (r !== undefined) return r;
  if (FB[name]) return FB[name](...args);
  throw new Error('این ابزار هنوز بارگذاری نشده است؛ صفحه را تازه‌سازی کنید.');
}

/* ---------------- shared tool-page scaffolding ---------------- */
function toolHead(tool) {
  const fav = state.favorites.includes(tool.id);
  return `<nav class="breadcrumb"><a href="#/dashboard">داشبورد</a> ← <a href="#/tools">ابزارها</a> ← ${esc(tool.category)}</nav>
  <div class="tool-head">
    <span class="tool-icon-big" aria-hidden="true">${tool.icon}</span>
    <div><h1>${esc(tool.titleFa)}</h1><p>${esc(tool.descFa)}</p></div>
    <button class="fav-star ${fav ? 'on' : ''}" data-fav="${tool.id}" title="افزودن به علاقه‌مندی‌ها" aria-label="علاقه‌مندی">${fav ? '★' : '☆'}</button>
  </div>`;
}
function outputHead(label, targetId) {
  return `<div class="output-head"><span class="field-label">${esc(label)}</span>
    <button class="btn btn-ghost btn-sm copy-btn" data-copy-target="${targetId}">📋 کپی</button></div>`;
}
/** Wire [data-copy-target], [data-copy-text], fav stars inside root. */
function bindCommon(root) {
  $$('[data-copy-target]', root).forEach((b) => b.addEventListener('click', () => {
    const el = document.getElementById(b.dataset.copyTarget);
    if (el) copyText('value' in el && el.tagName !== 'DIV' ? el.value : el.textContent);
  }));
  $$('[data-copy-text]', root).forEach((b) => b.addEventListener('click', () => copyText(b.dataset.copyText)));
  $$('[data-fav]', root).forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
    toggleFavorite(b.dataset.fav);
    const on = state.favorites.includes(b.dataset.fav);
    $$(`[data-fav="${b.dataset.fav}"]`).forEach((x) => { x.classList.toggle('on', on); x.textContent = on ? '★' : '☆'; });
  }));
}
function toggleFavorite(id) {
  const i = state.favorites.indexOf(id);
  if (i >= 0) { state.favorites.splice(i, 1); toast('از علاقه‌مندی‌ها حذف شد', 'info'); }
  else { state.favorites.unshift(id); toast('به علاقه‌مندی‌ها اضافه شد ⭐'); }
  saveState();
}
function recordRecent(id) {
  state.recent = [id, ...state.recent.filter((x) => x !== id)].slice(0, 8);
  saveState();
}
function setError(el, msg) { if (el) { el.textContent = msg || ''; el.hidden = !msg; } }
const errBox = (id) => `<p class="error-text" id="${id}" role="alert" hidden></p>`;
/** Live two-way codec panel (encode ⇄ decode). */
function codecPanel(c, toolDef, opts) {
  c.innerHTML = toolHead(toolDef) + `<div class="panel">
    <div class="toolbar" role="tablist">
      <button class="btn btn-primary btn-sm" data-mode="encode">${opts.encodeLabel}</button>
      <button class="btn btn-sm" data-mode="decode">${opts.decodeLabel}</button>
      <span class="spacer"></span>
      <button class="btn btn-ghost btn-sm" id="codecSample">نمونه</button>
      <button class="btn btn-ghost btn-sm" id="codecSwap">⇅ جابه‌جایی</button>
      <button class="btn btn-ghost btn-sm" id="codecClear">پاک کردن</button>
    </div>
    <label class="field"><span class="field-label">ورودی</span>
      <textarea class="code-area" id="codecIn" rows="6" placeholder="${esc(opts.placeholder)}" spellcheck="false"></textarea></label>
    ${errBox('codecErr')}
    ${outputHead('خروجی', 'codecOut')}
    <textarea class="code-area" id="codecOut" rows="6" readonly spellcheck="false" placeholder="خروجی اینجا نمایش داده می‌شود…"></textarea>
  </div>`;
  let mode = 'encode';
  const inp = $('#codecIn', c), out = $('#codecOut', c), err = $('#codecErr', c);
  const run = () => {
    setError(err, '');
    if (!inp.value) { out.value = ''; return; }
    try { out.value = str(mode === 'encode' ? opts.encode(inp.value) : opts.decode(inp.value)); }
    catch (e) { out.value = ''; setError(err, opts.errorMsg || 'ورودی نامعتبر است؛ لطفاً بررسی کنید.'); }
  };
  $$('[data-mode]', c).forEach((b) => b.addEventListener('click', () => {
    mode = b.dataset.mode;
    $$('[data-mode]', c).forEach((x) => x.classList.toggle('btn-primary', x === b));
    run();
  }));
  inp.addEventListener('input', run);
  $('#codecSwap', c).addEventListener('click', () => { inp.value = out.value; mode = mode === 'encode' ? 'decode' : 'encode';
    $$('[data-mode]', c).forEach((x) => x.classList.toggle('btn-primary', x.dataset.mode === mode)); run(); });
  $('#codecClear', c).addEventListener('click', () => { inp.value = ''; run(); inp.focus(); });
  $('#codecSample', c).addEventListener('click', () => { inp.value = opts.sample || ''; run(); });
  if (opts.sample) { inp.value = opts.sample; run(); }
  bindCommon(c);
}
/** Simple live transform: textarea in → pre out. */
function transformPanel(c, toolDef, opts) {
  c.innerHTML = toolHead(toolDef) + `<div class="panel">
    ${opts.controls || ''}
    <label class="field"><span class="field-label">${esc(opts.inputLabel || 'ورودی')}</span>
      <textarea class="code-area" id="trIn" rows="${opts.rows || 7}" placeholder="${esc(opts.placeholder || '')}" spellcheck="false"></textarea></label>
    ${errBox('trErr')}
    ${outputHead(opts.outputLabel || 'خروجی', 'trOut')}
    <pre class="output" id="trOut"></pre>
  </div>`;
  const inp = $('#trIn', c), out = $('#trOut', c), err = $('#trErr', c);
  const run = () => {
    setError(err, '');
    if (!inp.value.trim()) { out.textContent = ''; return; }
    try { out.textContent = str(opts.fn(inp.value, c)); }
    catch (e) { out.textContent = ''; setError(err, opts.errorMsg || ('خطا: ' + e.message)); }
  };
  inp.addEventListener('input', debounce(run, 120));
  if (opts.bind) opts.bind(c, run);
  if (opts.sample) { inp.value = opts.sample; run(); }
  bindCommon(c);
  return { run, inp, out };
}

/* ============================================================
   TOOLS registry — every tool is fully working via CLTools
   ============================================================ */
const CATS = [
  { name: 'داده و JSON', icon: '🗂️' },
  { name: 'رمزنگاری و امنیت', icon: '🔐' },
  { name: 'متن', icon: '✍️' },
  { name: 'وب و CSS', icon: '🎨' },
  { name: 'شبکه و سیستم', icon: '🖧' },
  { name: 'تولیدکننده', icon: '🏭' },
  { name: 'مرجع', icon: '📖' },
];
const TOOLS = [];
const defTool = (t) => TOOLS.push(t);

/* ---------- داده و JSON ---------- */
defTool({
  id: 'json-formatter', titleFa: 'فرمت‌کننده JSON', icon: '🧾', category: 'داده و JSON',
  descFa: 'زیباسازی، فشرده‌سازی و اعتبارسنجی JSON با نمایش درختی.',
  keywords: 'json format beautify minify validate pretty فرمت جیسون',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="toolbar">
        <label class="flex gap-sm">تورفتگی
          <select class="select" id="jfIndent" style="width:auto">
            <option value="2">۲ فاصله</option><option value="4">۴ فاصله</option><option value="tab">تب</option>
          </select></label>
        <button class="btn btn-primary btn-sm" id="jfFormat">✨ فرمت</button>
        <button class="btn btn-sm" id="jfMinify">فشرده‌سازی</button>
        <button class="btn btn-sm" id="jfValidate">اعتبارسنجی</button>
        <button class="btn btn-sm" id="jfTree">🌳 نمای درختی</button>
        <span class="spacer"></span>
        <button class="btn btn-ghost btn-sm" id="jfSample">نمونه</button>
        <button class="btn btn-ghost btn-sm" id="jfClear">پاک کردن</button>
      </div>
      <div class="grid-2">
        <label class="field"><span class="field-label">JSON ورودی</span>
          <textarea class="code-area" id="jfIn" rows="14" spellcheck="false" placeholder='{"name":"CodeLand","tools":41}'></textarea></label>
        <div>
          ${outputHead('خروجی', 'jfOut')}
          <textarea class="code-area" id="jfOut" rows="14" readonly spellcheck="false"></textarea>
        </div>
      </div>
      <p id="jfStatus" role="status"></p>
      <div id="jfTreeBox" class="result-box mono" hidden style="max-height:420px;overflow:auto"></div>
    </div>`;
    const inp = $('#jfIn', c), out = $('#jfOut', c), status = $('#jfStatus', c), treeBox = $('#jfTreeBox', c);
    const parse = () => {
      try { return { ok: true, value: JSON.parse(inp.value) }; }
      catch (e) { return { ok: false, error: e }; }
    };
    const showStatus = (ok, msg) => {
      status.className = ok ? 'success-text' : 'error-text';
      status.textContent = msg;
    };
    const indent = () => { const v = $('#jfIndent', c).value; return v === 'tab' ? '\t' : Number(v); };
    const doFormat = () => {
      if (!inp.value.trim()) { out.value = ''; status.textContent = ''; return; }
      const r = parse();
      if (!r.ok) { out.value = ''; showStatus(false, '❌ JSON نامعتبر است: ' + r.error.message); return; }
      out.value = JSON.stringify(r.value, null, indent());
      const keys = isObj(r.value) ? Object.keys(r.value).length : Array.isArray(r.value) ? r.value.length : 1;
      showStatus(true, `✅ JSON معتبر است — ${faNum(keys)} کلید/عضو در سطح اول، حجم خروجی ${faNum(new Blob([out.value]).size)} بایت.`);
    };
    $('#jfFormat', c).addEventListener('click', doFormat);
    $('#jfMinify', c).addEventListener('click', () => {
      const r = parse();
      if (!r.ok) { showStatus(false, '❌ JSON نامعتبر است: ' + r.error.message); return; }
      out.value = JSON.stringify(r.value);
      showStatus(true, `✅ فشرده شد — ${faNum(new Blob([out.value]).size)} بایت.`);
    });
    $('#jfValidate', c).addEventListener('click', () => {
      const r = parse();
      showStatus(r.ok, r.ok ? '✅ JSON کاملاً معتبر است.' : '❌ JSON نامعتبر است: ' + r.error.message);
    });
    const treeHtml = (v, depth = 0) => {
      const pad = '&nbsp;'.repeat(depth * 4);
      if (Array.isArray(v)) {
        if (!v.length) return pad + '<span class="muted">[]</span><br>';
        return pad + `<details ${depth < 2 ? 'open' : ''}><summary style="cursor:pointer">[ آرایه — ${v.length} عضو ]</summary>`
          + v.map((x, i) => pad + '&nbsp;&nbsp;<span class="muted">' + i + ':</span><br>' + treeHtml(x, depth + 1)).join('') + '</details>';
      }
      if (isObj(v)) {
        const ks = Object.keys(v);
        if (!ks.length) return pad + '<span class="muted">{}</span><br>';
        return pad + `<details ${depth < 2 ? 'open' : ''}><summary style="cursor:pointer">{ شیء — ${ks.length} کلید }</summary>`
          + ks.map((k) => {
            const val = v[k];
            return (isObj(val) || Array.isArray(val))
              ? pad + '&nbsp;&nbsp;<b style="color:var(--cyan)">' + esc(k) + '</b>:<br>' + treeHtml(val, depth + 1)
              : pad + '&nbsp;&nbsp;<b style="color:var(--cyan)">' + esc(k) + '</b>: ' + esc(JSON.stringify(val)) + '<br>';
          }).join('') + '</details>';
      }
      return pad + esc(JSON.stringify(v)) + '<br>';
    };
    $('#jfTree', c).addEventListener('click', () => {
      const r = parse();
      if (!r.ok) { showStatus(false, '❌ JSON نامعتبر است: ' + r.error.message); return; }
      treeBox.hidden = !treeBox.hidden;
      if (!treeBox.hidden) treeBox.innerHTML = treeHtml(r.value);
    });
    $('#jfSample', c).addEventListener('click', () => {
      inp.value = '{"project":"CodeLand","fa":"کدلند","tools":41,"free":true,"tags":["json","jwt","regex"],"author":{"name":"AhmadReza"}}';
      doFormat();
    });
    $('#jfClear', c).addEventListener('click', () => { inp.value = ''; out.value = ''; status.textContent = ''; treeBox.hidden = true; });
    inp.addEventListener('input', debounce(doFormat, 350));
    bindCommon(c);
  },
});

defTool({
  id: 'json-to-ts', titleFa: 'تبدیل JSON به TypeScript', icon: '🔷', category: 'داده و JSON',
  descFa: 'از نمونه JSON، اینترفیس‌های TypeScript تولید کنید.',
  keywords: 'json typescript interface type تایپ اسکریپت اینترفیس',
  render(c) {
    transformPanel(c, this, {
      placeholder: '{"id":1,"name":"Ali","tags":["dev"],"address":{"city":"Shiraz"}}',
      sample: '{"id":1,"name":"Ali","active":true,"tags":["dev","fa"],"address":{"city":"Shiraz","zip":"71364"}}',
      controls: `<label class="field" style="max-width:300px"><span class="field-label">نام اینترفیس اصلی</span>
        <input class="input mono" id="tsName" value="Root" spellcheck="false"></label>`,
      bind(root, run) { $('#tsName', root).addEventListener('input', debounce(run, 200)); },
      fn(v, root) {
        let parsed;
        try { parsed = JSON.parse(v); } catch (e) { throw new Error('JSON نامعتبر است: ' + e.message); }
        const name = ($('#tsName', root).value.trim() || 'Root').replace(/[^\w]/g, '') || 'Root';
        let r = call('jsonToTypeScript', v, name);
        if (r === undefined) r = call('jsonToTypeScript', parsed, name);
        if (r === undefined) { // local fallback generator
          const seen = [];
          const typeOf = (val, key) => {
            if (val === null) return 'null';
            if (Array.isArray(val)) return val.length ? typeOf(val[0], key) + '[]' : 'unknown[]';
            if (isObj(val)) {
              const iname = key.charAt(0).toUpperCase() + key.slice(1);
              seen.push('interface ' + iname + ' {\n'
                + Object.entries(val).map(([k, x]) => '  ' + k + ': ' + typeOf(x, k) + ';').join('\n') + '\n}');
              return iname;
            }
            return typeof val;
          };
          const rootType = typeOf(parsed, name);
          r = (Array.isArray(parsed) || !isObj(parsed))
            ? 'type ' + name + ' = ' + rootType + ';\n\n' + seen.join('\n\n')
            : seen.reverse().join('\n\n').replace('interface ' + name.charAt(0).toUpperCase() + name.slice(1), 'interface ' + name);
        }
        return str(r);
      },
    });
  },
});

defTool({
  id: 'diff-checker', titleFa: 'مقایسه متن (Diff)', icon: '🔀', category: 'داده و JSON',
  descFa: 'تفاوت خط‌به‌خط دو متن را با رنگ‌بندی ببینید.',
  keywords: 'diff compare difference مقایسه تفاوت متن',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="grid-2">
        <label class="field"><span class="field-label">متن اول (اصلی)</span>
          <textarea class="code-area" id="dfA" rows="10" spellcheck="false">function greet(name) {
  return "Hello " + name;
}
const x = 1;</textarea></label>
        <label class="field"><span class="field-label">متن دوم (جدید)</span>
          <textarea class="code-area" id="dfB" rows="10" spellcheck="false">function greet(name) {
  return "Salam " + name + "!";
}
const x = 2;
greet("CodeLand");</textarea></label>
      </div>
      <div class="toolbar">
        <button class="btn btn-primary btn-sm" id="dfRun">مقایسه</button>
        <label class="check-row"><input type="checkbox" id="dfIgnoreWs"> نادیده‌گرفتن فاصله‌های اضافی</label>
        <span class="spacer"></span><span id="dfStats" class="muted small"></span>
      </div>
      <pre class="output" id="dfOut" aria-label="نتیجه مقایسه"></pre>
    </div>`;
    const run = () => {
      let a = $('#dfA', c).value, b = $('#dfB', c).value;
      if ($('#dfIgnoreWs', c).checked) {
        const norm = (s) => s.split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).join('\n');
        a = norm(a); b = norm(b);
      }
      let lines = call('diffLines', a, b);
      if (!Array.isArray(lines)) lines = pick(lines || {}, ['lines', 'diff', 'result']);
      if (!Array.isArray(lines)) { // LCS fallback
        const A = a.split('\n'), B = b.split('\n');
        const dp = Array.from({ length: A.length + 1 }, () => new Array(B.length + 1).fill(0));
        for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--)
          dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
        lines = []; let i = 0, j = 0;
        while (i < A.length && j < B.length) {
          if (A[i] === B[j]) { lines.push({ type: 'same', text: A[i] }); i++; j++; }
          else if (dp[i + 1][j] >= dp[i][j + 1]) lines.push({ type: 'del', text: A[i++] });
          else lines.push({ type: 'add', text: B[j++] });
        }
        while (i < A.length) lines.push({ type: 'del', text: A[i++] });
        while (j < B.length) lines.push({ type: 'add', text: B[j++] });
      }
      let adds = 0, dels = 0;
      $('#dfOut', c).innerHTML = lines.map((l) => {
        const type = typeof l === 'string' ? (l.startsWith('+') ? 'add' : l.startsWith('-') ? 'del' : 'same')
          : String(pick(l, ['type', 'kind', 'status']) || 'same').toLowerCase();
        const text = typeof l === 'string' ? l.replace(/^[+\- ]/, '') : str(pick(l, ['text', 'line', 'value', 'content']) ?? '');
        const kind = /add|insert|\+/.test(type) ? 'add' : /del|remove|-/.test(type) ? 'del' : 'same';
        if (kind === 'add') adds++; if (kind === 'del') dels++;
        const sign = kind === 'add' ? '+ ' : kind === 'del' ? '− ' : '  ';
        return `<span class="diff-line diff-${kind}">${sign}${esc(text) || ' '}</span>`;
      }).join('');
      $('#dfStats', c).textContent = `${faNum(adds)} خط اضافه، ${faNum(dels)} خط حذف‌شده`;
    };
    $('#dfRun', c).addEventListener('click', run);
    ['dfA', 'dfB'].forEach((id) => $('#' + id, c).addEventListener('input', debounce(run, 300)));
    $('#dfIgnoreWs', c).addEventListener('change', run);
    run(); bindCommon(c);
  },
});

defTool({
  id: 'sql-formatter', titleFa: 'فرمت‌کننده SQL', icon: '🗄️', category: 'داده و JSON',
  descFa: 'کوئری SQL را خوانا و مرتب کنید.',
  keywords: 'sql format beautify query دیتابیس کوئری',
  render(c) {
    transformPanel(c, this, {
      placeholder: 'SELECT id, name FROM users WHERE age > 18 ORDER BY name;',
      sample: "select u.id,u.name,count(o.id) as orders from users u left join orders o on o.user_id=u.id where u.active=1 and u.city='Shiraz' group by u.id,u.name having count(o.id)>2 order by orders desc limit 10;",
      fn(v) {
        let r = call('formatSQL', v);
        if (r === undefined) {
          r = v.replace(/\s+/g, ' ').trim()
            .replace(/\b(SELECT|FROM|WHERE|GROUP BY|ORDER BY|HAVING|LIMIT|OFFSET|LEFT JOIN|RIGHT JOIN|INNER JOIN|JOIN|UNION|INSERT INTO|VALUES|UPDATE|SET|DELETE FROM)\b/gi, '\n$1')
            .replace(/\b(AND|OR)\b/gi, '\n  $1').trim();
        }
        return str(r);
      },
    });
  },
});

defTool({
  id: 'markdown-table-generator', titleFa: 'سازنده جدول Markdown', icon: '📋', category: 'داده و JSON',
  descFa: 'از داده‌های جدولی (با ویرگول یا تب) جدول مارک‌داون بسازید.',
  keywords: 'markdown table جدول مارک داون',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <p class="muted small">هر خط یک ردیف است و ستون‌ها با ویرگول یا تب جدا می‌شوند. خط اول سربرگ جدول است.</p>
      <label class="field"><span class="field-label">داده‌ها</span>
        <textarea class="code-area" id="mtIn" rows="7" spellcheck="false">نام, زبان, ستاره
React, JavaScript, 230k
Vue, JavaScript, 210k
Django, Python, 82k</textarea></label>
      <div class="toolbar">
        <label class="flex gap-sm">تراز ستون‌ها
          <select class="select" id="mtAlign" style="width:auto">
            <option value="left">چپ</option><option value="center">وسط</option><option value="right">راست</option>
          </select></label>
      </div>
      ${outputHead('جدول Markdown', 'mtOut')}
      <pre class="output" id="mtOut"></pre>
      <h3 class="mt">پیش‌نمایش</h3>
      <div class="markdown-body result-box" id="mtPreview"></div>
    </div>`;
    const run = () => {
      const rows = $('#mtIn', c).value.split('\n').filter((l) => l.trim())
        .map((l) => l.split(/\t|,/).map((x) => x.trim()));
      if (!rows.length) { $('#mtOut', c).textContent = ''; $('#mtPreview', c).innerHTML = ''; return; }
      const align = $('#mtAlign', c).value;
      let md = call('markdownTable', rows[0], rows.slice(1), align);
      if (md === undefined) md = call('markdownTable', rows);
      if (md === undefined) {
        const sep = align === 'center' ? ':---:' : align === 'right' ? '---:' : ':---';
        const width = Math.max(...rows.map((r) => r.length));
        const norm = rows.map((r) => [...r, ...Array(width - r.length).fill('')]);
        md = '| ' + norm[0].join(' | ') + ' |\n| ' + Array(width).fill(sep).join(' | ') + ' |\n'
          + norm.slice(1).map((r) => '| ' + r.join(' | ') + ' |').join('\n');
      }
      $('#mtOut', c).textContent = str(md);
      const html = call('markdownToHtml', str(md));
      $('#mtPreview', c).innerHTML = html !== undefined ? str(html)
        : '<table class="table"><thead><tr>' + rows[0].map((h) => `<th>${esc(h)}</th>`).join('')
          + '</tr></thead><tbody>' + rows.slice(1).map((r) => '<tr>' + r.map((x) => `<td>${esc(x)}</td>`).join('') + '</tr>').join('') + '</tbody></table>';
    };
    $('#mtIn', c).addEventListener('input', debounce(run, 150));
    $('#mtAlign', c).addEventListener('change', run);
    run(); bindCommon(c);
  },
});

/* ---------- رمزنگاری و امنیت ---------- */
defTool({
  id: 'jwt-decoder', titleFa: 'دیکودر JWT', icon: '🎫', category: 'رمزنگاری و امنیت',
  descFa: 'هدر و پی‌لود توکن JWT را بدون ارسال به سرور بخوانید و انقضایش را بررسی کنید.',
  keywords: 'jwt decode token توکن دیکود',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">توکن JWT</span>
        <textarea class="code-area" id="jwtIn" rows="4" spellcheck="false" placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.…"></textarea></label>
      <div class="toolbar"><button class="btn btn-ghost btn-sm" id="jwtSample">نمونه</button>
        <span class="muted small">⚠️ امضای توکن اینجا بررسی نمی‌شود؛ فقط خوانده می‌شود.</span></div>
      ${errBox('jwtErr')}
      <div id="jwtResult"></div>
    </div>`;
    const run = () => {
      const token = $('#jwtIn', c).value.trim();
      const box = $('#jwtResult', c); setError($('#jwtErr', c), '');
      if (!token) { box.innerHTML = ''; return; }
      let decoded = call('decodeJWT', token);
      if (decoded === undefined) {
        try {
          const parts = token.split('.');
          if (parts.length < 2) throw new Error('parts');
          const dec = (s) => JSON.parse(new TextDecoder().decode(
            Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')),
              (ch) => ch.charCodeAt(0))));
          decoded = { header: dec(parts[0]), payload: dec(parts[1]), signature: parts[2] || '' };
        } catch (e) { decoded = null; }
      }
      if (!decoded || (!decoded.header && !decoded.payload)) {
        box.innerHTML = ''; setError($('#jwtErr', c), 'توکن نامعتبر است؛ ساختار JWT باید سه بخش جدا‌شده با نقطه داشته باشد.');
        return;
      }
      const header = pick(decoded, ['header']) || {};
      const payload = pick(decoded, ['payload', 'claims', 'body']) || {};
      const sig = pick(decoded, ['signature', 'sig']) || token.split('.')[2] || '';
      const fmtTime = (sec) => {
        const d = new Date(sec * 1000);
        return d.toLocaleString('fa-IR') + '  (' + d.toISOString() + ')';
      };
      let expiry = '';
      if (payload.exp) {
        const left = payload.exp * 1000 - Date.now();
        expiry = left > 0
          ? `<p class="success-text">✅ توکن هنوز معتبر است؛ انقضا: ${esc(fmtTime(payload.exp))} (${faNum(Math.round(left / 60000))} دقیقه دیگر)</p>`
          : `<p class="error-text">⛔ توکن منقضی شده است؛ انقضا: ${esc(fmtTime(payload.exp))}</p>`;
      }
      const claims = [['iss', 'صادرکننده'], ['sub', 'موضوع/کاربر'], ['aud', 'مخاطب'], ['iat', 'زمان صدور'], ['nbf', 'معتبر از'], ['exp', 'انقضا'], ['jti', 'شناسه توکن']]
        .filter(([k]) => payload[k] !== undefined)
        .map(([k, fa]) => `<tr><td class="mono">${k}</td><td>${fa}</td><td class="mono">${esc(['iat','nbf','exp'].includes(k) ? fmtTime(payload[k]) : str(payload[k]))}</td></tr>`).join('');
      box.innerHTML = expiry + `<div class="grid-2">
        <div>${outputHead('Header', 'jwtHeader')}<pre class="output" id="jwtHeader">${esc(JSON.stringify(header, null, 2))}</pre></div>
        <div>${outputHead('Payload', 'jwtPayload')}<pre class="output" id="jwtPayload">${esc(JSON.stringify(payload, null, 2))}</pre></div>
      </div>
      ${outputHead('Signature', 'jwtSig')}<pre class="output" id="jwtSig">${esc(sig)}</pre>
      ${claims ? `<h3 class="mt">ادعاهای استاندارد (Claims)</h3><div class="table-wrap"><table class="table">
        <thead><tr><th>کلید</th><th>معنا</th><th>مقدار</th></tr></thead><tbody>${claims}</tbody></table></div>` : ''}`;
      bindCommon(box);
    };
    $('#jwtIn', c).addEventListener('input', debounce(run, 200));
    $('#jwtSample', c).addEventListener('click', () => {
      const b64 = (o) => btoa(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const now = Math.floor(Date.now() / 1000);
      $('#jwtIn', c).value = b64({ alg: 'HS256', typ: 'JWT' }) + '.'
        + b64({ sub: '1234567890', name: 'AhmadReza', admin: true, iat: now, exp: now + 3600 }) + '.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
      run();
    });
    bindCommon(c);
  },
});

defTool({
  id: 'base64', titleFa: 'کدگذاری Base64', icon: '🔡', category: 'رمزنگاری و امنیت',
  descFa: 'متن را به Base64 تبدیل کنید و برعکس (با پشتیبانی کامل از فارسی و ایموجی).',
  keywords: 'base64 encode decode کدگذاری',
  render(c) {
    codecPanel(c, this, {
      encodeLabel: 'متن ← Base64', decodeLabel: 'Base64 ← متن',
      placeholder: 'متن یا رشته Base64 را اینجا بنویسید…',
      sample: 'سلام کدلند! 👋 CodeLand',
      encode: (s) => tool('b64encode', s),
      decode: (s) => tool('b64decode', s),
      errorMsg: 'رشته Base64 نامعتبر است؛ فقط حروف، اعداد، + / و = مجاز است.',
    });
  },
});

defTool({
  id: 'hash-generator', titleFa: 'تولید هش (Hash)', icon: '🧬', category: 'رمزنگاری و امنیت',
  descFa: 'هش SHA-1، SHA-256، SHA-384 و SHA-512 متن را محاسبه کنید.',
  keywords: 'hash sha256 sha512 md5 هش رمزنگاری',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">متن ورودی</span>
        <textarea class="code-area" id="hashIn" rows="4" spellcheck="false" placeholder="متنی که می‌خواهید هش شود…">CodeLand</textarea></label>
      <div id="hashOut"></div>
    </div>`;
    const algos = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'];
    const run = async () => {
      const text = $('#hashIn', c).value;
      const box = $('#hashOut', c);
      if (!text) { box.innerHTML = '<p class="muted">متنی بنویسید تا هش آن محاسبه شود.</p>'; return; }
      const rows = [];
      for (const algo of algos) {
        let h;
        try {
          h = await callOrThrow('hashText', text, algo);
        } catch (e) {
          try {
            const buf = await crypto.subtle.digest(algo, new TextEncoder().encode(text));
            h = [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
          } catch (e2) { h = '—'; }
        }
        rows.push(`<div>${outputHead(algo, 'hash-' + algo)}<pre class="output" id="hash-${algo}">${esc(str(h))}</pre></div>`);
      }
      if ($('#hashIn', c).value === text) { box.innerHTML = rows.join(''); bindCommon(box); }
    };
    $('#hashIn', c).addEventListener('input', debounce(run, 200));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'password-generator', titleFa: 'تولید رمز عبور', icon: '🔑', category: 'رمزنگاری و امنیت',
  descFa: 'رمز عبور قوی و تصادفی بسازید و قدرت هر رمزی را بسنجید.',
  keywords: 'password generator strong رمز عبور پسورد',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="grid-2">
        <div>
          <label class="field"><span class="field-label">طول رمز: <b id="pwLenVal">۱۶</b></span>
            <input type="range" id="pwLen" min="4" max="64" value="16"></label>
          <label class="check-row"><input type="checkbox" id="pwUpper" checked> حروف بزرگ (A-Z)</label>
          <label class="check-row"><input type="checkbox" id="pwLower" checked> حروف کوچک (a-z)</label>
          <label class="check-row"><input type="checkbox" id="pwDigits" checked> اعداد (0-9)</label>
          <label class="check-row"><input type="checkbox" id="pwSymbols" checked> نمادها (!@#$…)</label>
          <label class="check-row"><input type="checkbox" id="pwAmbiguous"> حذف کاراکترهای شبیه‌هم (0 O l 1)</label>
          <label class="field mt-sm"><span class="field-label">تعداد</span>
            <input class="input" id="pwCount" type="number" min="1" max="50" value="5" style="max-width:120px"></label>
          <button class="btn btn-primary" id="pwGen">🎲 تولید رمز</button>
        </div>
        <div>
          ${outputHead('رمزهای تولیدشده', 'pwOut')}
          <pre class="output" id="pwOut"></pre>
          <div class="strength-meter" aria-hidden="true"><div class="strength-fill" id="pwMeter" style="width:0"></div></div>
          <p id="pwStrength" class="muted small"></p>
        </div>
      </div>
      <hr style="border:none;border-top:1px solid var(--border-soft);margin:22px 0">
      <h3>سنجش قدرت رمز دلخواه</h3>
      <label class="field"><span class="field-label">رمز را اینجا بنویسید (جایی ارسال نمی‌شود)</span>
        <input class="input mono" id="pwCheck" type="text" spellcheck="false" placeholder="مثلاً: P@ssw0rd!2024"></label>
      <div class="strength-meter"><div class="strength-fill" id="pwCheckMeter" style="width:0"></div></div>
      <p id="pwCheckText" class="muted small"></p>
    </div>`;
    const strengthInfo = (pw) => {
      let r = call('passwordStrength', pw);
      let score, label, entropy;
      if (typeof r === 'number') score = r;
      else if (isObj(r)) {
        score = pick(r, ['score', 'strength', 'level']);
        label = pick(r, ['label', 'text', 'description', 'message']);
        entropy = pick(r, ['entropy', 'bits']);
      }
      if (score === undefined || score === null) { // local estimate
        let pool = 0;
        if (/[a-z]/.test(pw)) pool += 26;
        if (/[A-Z]/.test(pw)) pool += 26;
        if (/\d/.test(pw)) pool += 10;
        if (/[^a-zA-Z0-9]/.test(pw)) pool += 32;
        entropy = pool ? Math.round(pw.length * Math.log2(pool)) : 0;
        score = entropy < 28 ? 0 : entropy < 36 ? 1 : entropy < 60 ? 2 : entropy < 90 ? 3 : 4;
      }
      if (score > 4) score = Math.min(4, Math.round(score / 25)); // 0-100 → 0-4
      const labels = ['خیلی ضعیف 😱', 'ضعیف', 'متوسط', 'قوی 💪', 'بسیار قوی 🛡️'];
      const colors = ['var(--red)', 'var(--orange)', 'var(--yellow)', 'var(--green)', 'var(--green)'];
      return { score, label: label || labels[score] || '', entropy, color: colors[score] || 'var(--muted)' };
    };
    const paintMeter = (meter, textEl, pw) => {
      if (!pw) { meter.style.width = '0'; textEl.textContent = ''; return; }
      const s = strengthInfo(pw);
      meter.style.width = ((s.score + 1) / 5 * 100) + '%';
      meter.style.background = s.color;
      textEl.textContent = 'قدرت: ' + s.label + (s.entropy ? ` — آنتروپی تقریبی ${faNum(s.entropy)} بیت` : '');
    };
    const genOne = (opts) => {
      let r = call('generatePassword', opts);
      if (r === undefined) r = call('generatePassword', opts.length, opts);
      if (r === undefined) { // local CSPRNG fallback
        let chars = '';
        if (opts.lowercase) chars += 'abcdefghijklmnopqrstuvwxyz';
        if (opts.uppercase) chars += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        if (opts.digits) chars += '0123456789';
        if (opts.symbols) chars += '!@#$%^&*()-_=+[]{};:,.<>?';
        if (opts.excludeAmbiguous) chars = chars.replace(/[0Ol1I]/g, '');
        if (!chars) chars = 'abcdefghijklmnopqrstuvwxyz';
        const buf = new Uint32Array(opts.length); crypto.getRandomValues(buf);
        r = [...buf].map((n) => chars[n % chars.length]).join('');
      }
      return str(pick(r, ['password', 'value']) ?? r);
    };
    const generate = () => {
      const opts = {
        length: Number($('#pwLen', c).value),
        uppercase: $('#pwUpper', c).checked, lowercase: $('#pwLower', c).checked,
        digits: $('#pwDigits', c).checked, symbols: $('#pwSymbols', c).checked,
        excludeAmbiguous: $('#pwAmbiguous', c).checked,
      };
      if (!opts.uppercase && !opts.lowercase && !opts.digits && !opts.symbols) {
        toast('حداقل یک نوع کاراکتر را انتخاب کنید.', 'error'); return;
      }
      const count = Math.min(50, Math.max(1, Number($('#pwCount', c).value) || 1));
      const list = Array.from({ length: count }, () => genOne(opts));
      $('#pwOut', c).textContent = list.join('\n');
      paintMeter($('#pwMeter', c), $('#pwStrength', c), list[0]);
    };
    $('#pwLen', c).addEventListener('input', (e) => { $('#pwLenVal', c).textContent = faNum(e.target.value); generate(); });
    ['pwUpper','pwLower','pwDigits','pwSymbols','pwAmbiguous','pwCount'].forEach((id) =>
      $('#' + id, c).addEventListener('change', generate));
    $('#pwGen', c).addEventListener('click', generate);
    $('#pwCheck', c).addEventListener('input', (e) =>
      paintMeter($('#pwCheckMeter', c), $('#pwCheckText', c), e.target.value));
    generate(); bindCommon(c);
  },
});

defTool({
  id: 'uuid-generator', titleFa: 'تولید UUID', icon: '🆔', category: 'تولیدکننده',
  descFa: 'شناسه یکتای UUID نسخه ۴ به‌صورت تکی یا دسته‌ای تولید کنید.',
  keywords: 'uuid guid generate شناسه یکتا',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="toolbar">
        <label class="flex gap-sm">تعداد
          <input class="input" id="uuidCount" type="number" min="1" max="500" value="5" style="width:110px"></label>
        <label class="check-row"><input type="checkbox" id="uuidUpper"> حروف بزرگ</label>
        <label class="check-row"><input type="checkbox" id="uuidBraces"> با آکولاد { }</label>
        <button class="btn btn-primary btn-sm" id="uuidGen">🎲 تولید</button>
        <span class="spacer"></span>
        <button class="btn btn-sm" id="uuidCopyAll">📋 کپی همه</button>
        <button class="btn btn-ghost btn-sm" id="uuidDownload">⬇ دانلود</button>
      </div>
      <pre class="output" id="uuidOut"></pre>
      <p class="muted small" id="uuidInfo"></p>
    </div>`;
    const generate = () => {
      const n = Math.min(500, Math.max(1, Number($('#uuidCount', c).value) || 1));
      let list = call('uuidBulk', n);
      if (!Array.isArray(list)) list = Array.from({ length: n }, () => tool('uuidv4'));
      list = list.map((u) => {
        let s = str(u);
        if ($('#uuidUpper', c).checked) s = s.toUpperCase();
        if ($('#uuidBraces', c).checked) s = '{' + s + '}';
        return s;
      });
      $('#uuidOut', c).textContent = list.join('\n');
      $('#uuidInfo', c).textContent = `${faNum(list.length)} شناسه تولید شد.`;
    };
    $('#uuidGen', c).addEventListener('click', generate);
    ['uuidCount','uuidUpper','uuidBraces'].forEach((id) => $('#' + id, c).addEventListener('change', generate));
    $('#uuidCopyAll', c).addEventListener('click', () => copyText($('#uuidOut', c).textContent));
    $('#uuidDownload', c).addEventListener('click', () => download('uuids.txt', $('#uuidOut', c).textContent));
    generate(); bindCommon(c);
  },
});

defTool({
  id: 'regex-tester', titleFa: 'تستر Regex', icon: '🎯', category: 'متن',
  descFa: 'عبارت باقاعده را زنده تست کنید؛ تطابق‌ها و گروه‌ها هایلایت می‌شوند.',
  keywords: 'regex regexp test pattern عبارت باقاعده',
  render(c) {
    const presets = asArray(D().regexCheats);
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <label class="field" style="flex:3;min-width:220px"><span class="field-label">الگو (Pattern)</span>
          <input class="input mono" id="rxPattern" spellcheck="false" value="(\\w+)@(\\w+)\\.(\\w+)" placeholder="مثلاً: \\d{4}-\\d{2}-\\d{2}"></label>
        <label class="field" style="flex:1;min-width:110px"><span class="field-label">پرچم‌ها (Flags)</span>
          <input class="input mono" id="rxFlags" spellcheck="false" value="g" placeholder="gimsuy"></label>
      </div>
      <div class="toolbar" id="rxPresets"></div>
      <label class="field"><span class="field-label">متن تست</span>
        <textarea class="code-area" id="rxText" rows="5" spellcheck="false">تماس: ali@example.com و sara@test.ir — تاریخ: 2024-12-24</textarea></label>
      ${errBox('rxErr')}
      <p id="rxSummary" class="muted small"></p>
      ${outputHead('هایلایت تطابق‌ها', 'rxHighlight')}
      <pre class="output" id="rxHighlight" dir="auto" style="text-align:start"></pre>
      <div id="rxGroups"></div>
    </div>`;
    const presetBox = $('#rxPresets', c);
    if (presets.length) {
      presetBox.innerHTML = '<span class="muted small">الگوهای آماده:</span>' + presets.slice(0, 14).map((p, i) => {
        const name = pick(p, ['name', 'title', 'label']) || ('الگو ' + (i + 1));
        return `<button class="chip" data-preset="${i}" title="${esc(pick(p, ['desc', 'description']) || '')}">${esc(name)}</button>`;
      }).join('');
      $$('[data-preset]', presetBox).forEach((b) => b.addEventListener('click', () => {
        const p = presets[Number(b.dataset.preset)];
        $('#rxPattern', c).value = str(pick(p, ['pattern', 'regex', 'value']) ?? '');
        const fl = pick(p, ['flags']);
        if (fl) $('#rxFlags', c).value = str(fl);
        const ex = pick(p, ['example', 'sample', 'test']);
        if (ex) $('#rxText', c).value = str(ex);
        run();
      }));
    }
    const run = () => {
      const pattern = $('#rxPattern', c).value;
      let flags = $('#rxFlags', c).value.replace(/[^gimsuy]/g, '');
      const text = $('#rxText', c).value;
      setError($('#rxErr', c), '');
      if (!pattern) { $('#rxHighlight', c).textContent = text; $('#rxSummary', c).textContent = ''; $('#rxGroups', c).innerHTML = ''; return; }
      let matches = null;
      const r = call('regexTest', pattern, flags, text);
      if (r !== undefined) {
        const arr = Array.isArray(r) ? r : pick(r, ['matches', 'results']);
        if (Array.isArray(arr)) {
          matches = arr.map((m) => typeof m === 'string'
            ? { match: m, index: text.indexOf(m), groups: [] }
            : {
              match: str(pick(m, ['match', 'text', 'value', 'full']) ?? ''),
              index: pick(m, ['index', 'start']) ?? text.indexOf(str(pick(m, ['match', 'text', 'value']) ?? '')),
              groups: pick(m, ['groups', 'captures']) || [],
            });
        }
      }
      if (!matches) {
        try {
          const re = new RegExp(pattern, flags.includes('g') ? flags : flags + 'g');
          matches = [...text.matchAll(re)].map((m) => ({ match: m[0], index: m.index, groups: m.slice(1) }));
        } catch (e) {
          setError($('#rxErr', c), 'الگوی Regex نامعتبر است: ' + e.message);
          $('#rxHighlight', c).textContent = text; $('#rxSummary', c).textContent = ''; $('#rxGroups', c).innerHTML = '';
          return;
        }
      }
      // highlight (build from escaped segments — never inject raw user HTML)
      let html = '', pos = 0;
      const sorted = [...matches].filter((m) => m.match && m.index >= 0).sort((a, b) => a.index - b.index);
      for (const m of sorted) {
        if (m.index < pos) continue;
        html += esc(text.slice(pos, m.index)) + '<mark>' + esc(text.slice(m.index, m.index + m.match.length)) + '</mark>';
        pos = m.index + m.match.length;
      }
      html += esc(text.slice(pos));
      $('#rxHighlight', c).innerHTML = html || esc(text);
      $('#rxSummary', c).textContent = matches.length
        ? `✅ ${faNum(matches.length)} تطابق پیدا شد.` : 'هیچ تطابقی پیدا نشد.';
      const withGroups = matches.filter((m) => (m.groups || []).length);
      $('#rxGroups', c).innerHTML = matches.length ? `<h3 class="mt">جزئیات تطابق‌ها</h3>
        <div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>تطابق</th><th>موقعیت</th>${withGroups.length ? '<th>گروه‌ها</th>' : ''}</tr></thead>
        <tbody>${matches.slice(0, 100).map((m, i) => `<tr><td>${faNum(i + 1)}</td><td class="mono">${esc(m.match)}</td>
          <td class="mono">${m.index}</td>${withGroups.length ? `<td class="mono">${esc((m.groups || []).map((g) => g ?? '∅').join(' | '))}</td>` : ''}</tr>`).join('')}
        </tbody></table></div>` : '';
    };
    ['rxPattern', 'rxFlags', 'rxText'].forEach((id) => $('#' + id, c).addEventListener('input', debounce(run, 150)));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'cron-explainer', titleFa: 'توضیح‌دهنده Cron', icon: '⏰', category: 'شبکه و سیستم',
  descFa: 'عبارت Cron را به فارسی بخوانید و ۵ اجرای بعدی را ببینید.',
  keywords: 'cron schedule crontab زمان بندی کرون',
  render(c) {
    const presets = asArray(D().cronPresets);
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">عبارت Cron (دقیقه ساعت روز ماه روزهفته)</span>
        <input class="input mono" id="cronIn" spellcheck="false" value="0 9 * * 1-5" style="font-size:1.1rem;text-align:center"></label>
      <div class="toolbar" id="cronPresets"></div>
      ${errBox('cronErr')}
      <div class="result-box" id="cronExplain" style="font-size:1.05rem"></div>
      <h3 class="mt">۵ اجرای بعدی</h3>
      <div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>زمان اجرا</th><th>نسبت به الان</th></tr></thead>
      <tbody id="cronNext"></tbody></table></div>
      <p class="muted small mt-sm">ترتیب فیلدها: <span class="mono">minute hour day-of-month month day-of-week</span> — مثال: <span class="mono">*/15 * * * *</span> یعنی هر ۱۵ دقیقه.</p>
    </div>`;
    const presetBox = $('#cronPresets', c);
    const fallbackPresets = [
      { label: 'هر دقیقه', expr: '* * * * *' }, { label: 'هر ساعت', expr: '0 * * * *' },
      { label: 'هر روز نیمه‌شب', expr: '0 0 * * *' }, { label: 'روزهای کاری ساعت ۹', expr: '0 9 * * 1-5' },
      { label: 'هر دوشنبه', expr: '0 8 * * 1' }, { label: 'اول هر ماه', expr: '0 0 1 * *' },
    ];
    const list = presets.length ? presets : fallbackPresets;
    presetBox.innerHTML = '<span class="muted small">نمونه‌ها:</span>' + list.slice(0, 12).map((p, i) => {
      const label = pick(p, ['label', 'name', 'title', 'desc']) || str(pick(p, ['expr', 'cron', 'value']) ?? '');
      return `<button class="chip" data-cron-preset="${i}">${esc(label)}</button>`;
    }).join('');
    $$('[data-cron-preset]', presetBox).forEach((b) => b.addEventListener('click', () => {
      const p = list[Number(b.dataset.cronPreset)];
      $('#cronIn', c).value = str(pick(p, ['expr', 'cron', 'value', 'expression']) ?? '');
      run();
    }));
    const relFa = (date) => {
      const diff = date - Date.now();
      const mins = Math.round(diff / 60000);
      if (mins < 60) return faNum(Math.max(1, mins)) + ' دقیقه دیگر';
      if (mins < 1440) return faNum(Math.round(mins / 60)) + ' ساعت دیگر';
      return faNum(Math.round(mins / 1440)) + ' روز دیگر';
    };
    const run = () => {
      const expr = $('#cronIn', c).value.trim();
      setError($('#cronErr', c), '');
      if (!expr) { $('#cronExplain', c).textContent = ''; $('#cronNext', c).innerHTML = ''; return; }
      let explanation;
      try { explanation = callOrThrow('cronExplain', expr); }
      catch (e) {
        if (String(e.message).startsWith('missing:')) explanation = null;
        else { setError($('#cronErr', c), 'عبارت Cron نامعتبر است: ' + e.message); $('#cronExplain', c).textContent = ''; $('#cronNext', c).innerHTML = ''; return; }
      }
      $('#cronExplain', c).textContent = explanation ? '🗓️ ' + str(pick(explanation, ['text', 'fa', 'description']) ?? explanation)
        : '🗓️ عبارت: ' + expr;
      let next = call('cronNext', expr, 5);
      if (next && !Array.isArray(next)) next = pick(next, ['next', 'dates', 'runs']);
      const dates = (Array.isArray(next) ? next : []).map((d) => d instanceof Date ? d : new Date(d)).filter((d) => !isNaN(d));
      $('#cronNext', c).innerHTML = dates.length
        ? dates.map((d, i) => `<tr><td>${faNum(i + 1)}</td><td>${esc(d.toLocaleString('fa-IR'))} <span class="muted mono small">${esc(d.toLocaleString('en-GB'))}</span></td><td>${relFa(d)}</td></tr>`).join('')
        : '<tr><td colspan="3" class="muted">اجرای بعدی قابل محاسبه نیست.</td></tr>';
    };
    $('#cronIn', c).addEventListener('input', debounce(run, 200));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'timestamp-converter', titleFa: 'مبدل زمان و تاریخ شمسی', icon: '📅', category: 'شبکه و سیستم',
  descFa: 'تبدیل Unix Timestamp به تاریخ میلادی و شمسی (جلالی) و برعکس.',
  keywords: 'timestamp unix epoch jalali shamsi تاریخ شمسی جلالی زمان',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="result-box" style="text-align:center">
        <div class="muted small">زمان فعلی (Unix)</div>
        <div class="big-number" id="tsNow">—</div>
        <div id="tsNowFa" class="muted"></div>
        <button class="btn btn-sm mt-sm" id="tsCopyNow">📋 کپی Timestamp فعلی</button>
      </div>
      <div class="grid-2 mt">
        <div>
          <h3>Unix ← تاریخ</h3>
          <label class="field"><span class="field-label">Timestamp (ثانیه یا میلی‌ثانیه)</span>
            <input class="input mono" id="tsUnix" spellcheck="false" placeholder="1735000000"></label>
          <div class="toolbar"><button class="btn btn-primary btn-sm" id="tsFromUnix">تبدیل</button>
            <button class="btn btn-ghost btn-sm" id="tsUseNow">الان</button></div>
          <div class="result-box" id="tsUnixOut">—</div>
        </div>
        <div>
          <h3>تاریخ ← Unix</h3>
          <label class="field"><span class="field-label">تاریخ و ساعت (میلادی)</span>
            <input class="input" id="tsDate" type="datetime-local"></label>
          <div class="toolbar"><button class="btn btn-primary btn-sm" id="tsFromDate">تبدیل</button></div>
          <div class="result-box" id="tsDateOut">—</div>
          <h3 class="mt">تاریخ شمسی ← میلادی</h3>
          <div class="row gap">
            <input class="input mono" id="tsJY" type="number" placeholder="سال" value="1403" aria-label="سال شمسی">
            <input class="input mono" id="tsJM" type="number" placeholder="ماه" min="1" max="12" value="10" aria-label="ماه شمسی">
            <input class="input mono" id="tsJD" type="number" placeholder="روز" min="1" max="31" value="4" aria-label="روز شمسی">
          </div>
          <div class="toolbar mt-sm"><button class="btn btn-primary btn-sm" id="tsFromJalali">تبدیل شمسی</button></div>
          <div class="result-box" id="tsJalaliOut">—</div>
        </div>
      </div>
    </div>`;
    const jalaliOf = (date) => {
      let j = call('gregorianToJalali', date.getFullYear(), date.getMonth() + 1, date.getDate());
      if (j === undefined) j = call('gregorianToJalali', date);
      if (j !== undefined) {
        const f = call('formatJalali', j);
        if (f !== undefined && typeof f === 'string') return f;
        if (Array.isArray(j)) return j.join('/');
        const jy = pick(j, ['jy', 'year', 'y']), jm = pick(j, ['jm', 'month', 'm']), jd = pick(j, ['jd', 'day', 'd']);
        if (jy) return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
        return str(j);
      }
      return date.toLocaleDateString('fa-IR-u-ca-persian');
    };
    const describe = (date) => {
      const sec = Math.floor(date.getTime() / 1000);
      return `<div class="mono" dir="ltr" style="text-align:left">
        Unix (s): <b>${sec}</b><br>Unix (ms): <b>${date.getTime()}</b><br>
        ISO: ${esc(date.toISOString())}<br>
        Local: ${esc(date.toLocaleString('en-GB'))}</div>
        <div class="mt-sm">📅 شمسی: <b>${esc(jalaliOf(date))}</b> — ${esc(date.toLocaleDateString('fa-IR', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }))}
        <br>🕐 ساعت: ${esc(date.toLocaleTimeString('fa-IR'))}</div>`;
    };
    const tick = () => {
      const now = new Date();
      const el = $('#tsNow', c); if (!el) return;
      el.textContent = Math.floor(now.getTime() / 1000);
      $('#tsNowFa', c).textContent = now.toLocaleString('fa-IR') + ' — شمسی: ' + jalaliOf(now);
    };
    tick();
    const timer = setInterval(tick, 1000);
    const fromUnix = () => {
      const raw = $('#tsUnix', c).value.trim();
      if (!raw) return;
      let n = Number(raw);
      if (isNaN(n)) { $('#tsUnixOut', c).innerHTML = '<span class="error-text">عدد معتبر وارد کنید.</span>'; return; }
      if (Math.abs(n) < 1e12) n *= 1000; // seconds → ms
      let d = call('unixToDate', Math.floor(n / 1000));
      const date = d instanceof Date ? d : (d !== undefined && !isNaN(new Date(d)) ? new Date(d) : new Date(n));
      $('#tsUnixOut', c).innerHTML = isNaN(date) ? '<span class="error-text">Timestamp نامعتبر است.</span>' : describe(date);
    };
    $('#tsFromUnix', c).addEventListener('click', fromUnix);
    $('#tsUnix', c).addEventListener('input', debounce(fromUnix, 250));
    $('#tsUseNow', c).addEventListener('click', () => { $('#tsUnix', c).value = Math.floor(Date.now() / 1000); fromUnix(); });
    $('#tsCopyNow', c).addEventListener('click', () => copyText(String(Math.floor(Date.now() / 1000))));
    $('#tsFromDate', c).addEventListener('click', () => {
      const v = $('#tsDate', c).value;
      if (!v) { toast('تاریخ را انتخاب کنید.', 'error'); return; }
      const date = new Date(v);
      let unix = call('dateToUnix', date);
      if (unix === undefined) unix = call('dateToUnix', v);
      $('#tsDateOut', c).innerHTML = describe(date)
        + (unix !== undefined ? `<div class="muted small mt-sm">dateToUnix: <span class="mono">${esc(str(pick(unix, ['seconds', 'unix', 'timestamp']) ?? unix))}</span></div>` : '');
    });
    $('#tsFromJalali', c).addEventListener('click', () => {
      const jy = Number($('#tsJY', c).value), jm = Number($('#tsJM', c).value), jd = Number($('#tsJD', c).value);
      if (!jy || jm < 1 || jm > 12 || jd < 1 || jd > 31) {
        $('#tsJalaliOut', c).innerHTML = '<span class="error-text">تاریخ شمسی نامعتبر است.</span>'; return;
      }
      let g = call('jalaliToGregorian', jy, jm, jd);
      let date = null;
      if (g instanceof Date) date = g;
      else if (Array.isArray(g)) date = new Date(g[0], g[1] - 1, g[2]);
      else if (isObj(g)) {
        const gy = pick(g, ['gy', 'year', 'y']), gm = pick(g, ['gm', 'month', 'm']), gd = pick(g, ['gd', 'day', 'd']);
        if (gy) date = new Date(gy, gm - 1, gd);
      } else if (typeof g === 'string') date = new Date(g);
      if (!date || isNaN(date)) {
        // Intl-based fallback: binary search is overkill; use known epoch offset approximation via fa calendar parsing
        $('#tsJalaliOut', c).innerHTML = '<span class="error-text">تبدیل شمسی در دسترس نیست.</span>'; return;
      }
      $('#tsJalaliOut', c).innerHTML = describe(date);
    });
    $('#tsUnix', c).value = Math.floor(Date.now() / 1000); fromUnix();
    bindCommon(c);
    return () => clearInterval(timer);
  },
});

/* ---------- متن ---------- */
defTool({
  id: 'slug-generator', titleFa: 'سازنده اسلاگ (Slug)', icon: '🔗', category: 'متن',
  descFa: 'عنوان را به اسلاگ مناسب URL تبدیل کنید.',
  keywords: 'slug url permalink اسلاگ آدرس',
  render(c) {
    transformPanel(c, this, {
      inputLabel: 'عنوان', outputLabel: 'اسلاگ', rows: 3,
      placeholder: 'عنوان مقاله شما…', sample: 'آموزش جامع JavaScript در سال ۲۰۲۴!',
      fn: (v) => v.split('\n').map((line) => tool('slugify', line)).join('\n'),
    });
  },
});

defTool({
  id: 'case-converter', titleFa: 'مبدل حالت حروف (Case)', icon: 'Aa', category: 'متن',
  descFa: 'تبدیل متن به camelCase، snake_case، PascalCase و حالت‌های دیگر.',
  keywords: 'case camel snake pascal kebab upper lower حروف',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">متن ورودی</span>
        <input class="input mono" id="caseIn" spellcheck="false" value="hello world from code land"></label>
      <div id="caseOut"></div>
    </div>`;
    const types = [
      ['camelCase', 'camel'], ['PascalCase', 'pascal'], ['snake_case', 'snake'],
      ['kebab-case', 'kebab'], ['SCREAMING_SNAKE', 'screaming'], ['Title Case', 'title'],
      ['UPPERCASE', 'upper'], ['lowercase', 'lower'], ['Sentence case', 'sentence'],
      ['aLtErNaTiNg', 'alternating'],
    ];
    const localConvert = (text, type) => {
      const words = text.trim().split(/[\s_\-]+/).filter(Boolean);
      const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      switch (type) {
        case 'camel': return words.map((w, i) => i ? cap(w) : w.toLowerCase()).join('');
        case 'pascal': return words.map(cap).join('');
        case 'snake': return words.join('_').toLowerCase();
        case 'kebab': return words.join('-').toLowerCase();
        case 'screaming': return words.join('_').toUpperCase();
        case 'title': return words.map(cap).join(' ');
        case 'upper': return text.toUpperCase();
        case 'lower': return text.toLowerCase();
        case 'sentence': return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase();
        case 'alternating': return [...text].map((ch, i) => i % 2 ? ch.toUpperCase() : ch.toLowerCase()).join('');
        default: return text;
      }
    };
    const run = () => {
      const text = $('#caseIn', c).value;
      const all = call('caseConvert', text); // may return object of all cases
      $('#caseOut', c).innerHTML = '<div class="table-wrap"><table class="table"><tbody>'
        + types.map(([label, type]) => {
          let v = isObj(all) ? pick(all, [type, label]) : undefined;
          if (v === undefined) v = call('caseConvert', text, type);
          if (v === undefined || isObj(v)) v = localConvert(text, type);
          return `<tr><td style="width:190px"><span class="badge">${esc(label)}</span></td>
            <td class="mono">${esc(str(v))}</td>
            <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(str(v))}">📋 کپی</button></td></tr>`;
        }).join('') + '</tbody></table></div>';
      bindCommon($('#caseOut', c));
    };
    $('#caseIn', c).addEventListener('input', debounce(run, 120));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'text-counter', titleFa: 'شمارشگر متن', icon: '🔢', category: 'متن',
  descFa: 'تعداد کاراکتر، کلمه، جمله و فراوانی کلمات متن را ببینید.',
  keywords: 'word count character counter شمارش کلمه کاراکتر',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">متن</span>
        <textarea class="textarea" id="tcIn" rows="8" placeholder="متن خود را اینجا بنویسید یا بچسبانید…">کدلند یک پلتفرم فارسی برای توسعه‌دهندگان است. در کدلند بیش از چهل ابزار کاربردی وجود دارد و همه ابزارها داخل مرورگر اجرا می‌شوند.</textarea></label>
      <div class="stats-row" id="tcStats"></div>
      <h3 class="mt">پرتکرارترین کلمات</h3>
      <div id="tcFreq"></div>
    </div>`;
    const run = () => {
      const text = $('#tcIn', c).value;
      let s = call('textStats', text);
      if (!isObj(s)) s = {};
      const words = text.trim() ? text.trim().split(/\s+/) : [];
      const stats = [
        ['کاراکتر (با فاصله)', pick(s, ['chars', 'characters', 'length', 'charCount']) ?? text.length],
        ['کاراکتر (بدون فاصله)', pick(s, ['charsNoSpaces', 'charactersNoSpaces']) ?? text.replace(/\s/g, '').length],
        ['کلمه', pick(s, ['words', 'wordCount']) ?? words.length],
        ['جمله', pick(s, ['sentences', 'sentenceCount']) ?? (text.match(/[^.!؟?]+[.!؟?]+/g) || []).length],
        ['پاراگراف', pick(s, ['paragraphs', 'paragraphCount']) ?? (text.trim() ? text.trim().split(/\n\s*\n/).length : 0)],
        ['خط', pick(s, ['lines', 'lineCount']) ?? (text ? text.split('\n').length : 0)],
        ['زمان مطالعه (دقیقه)', pick(s, ['readingTime', 'readTime']) ?? Math.max(1, Math.ceil(words.length / 200))],
        ['کلمات یکتا', new Set(words.map((w) => w.toLowerCase())).size],
      ];
      $('#tcStats', c).innerHTML = stats.map(([label, val]) =>
        `<div class="stat-card"><div class="stat-num">${faNum(val)}</div><div class="stat-label">${esc(label)}</div></div>`).join('');
      const freq = {};
      words.forEach((w) => { const k = w.replace(/[.,!?؟،؛:«»"']/g, '').toLowerCase(); if (k) freq[k] = (freq[k] || 0) + 1; });
      const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 15);
      const max = top.length ? top[0][1] : 1;
      $('#tcFreq', c).innerHTML = top.length
        ? top.map(([w, n]) => `<div class="row gap" style="margin-bottom:6px">
            <span style="min-width:130px">${esc(w)}</span>
            <div class="progress-bar" style="flex:1"><div style="width:${n / max * 100}%"></div></div>
            <span class="badge">${faNum(n)}</span></div>`).join('')
        : '<p class="muted">متنی وارد کنید.</p>';
    };
    $('#tcIn', c).addEventListener('input', debounce(run, 150));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'lorem-generator', titleFa: 'تولید متن نمونه (Lorem)', icon: '📝', category: 'تولیدکننده',
  descFa: 'متن جایگزین فارسی یا لاتین برای طراحی و تست تولید کنید.',
  keywords: 'lorem ipsum placeholder متن نمونه لورم',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="toolbar">
        <label class="flex gap-sm">زبان
          <select class="select" id="loremLang" style="width:auto">
            <option value="fa">فارسی</option><option value="en">Lorem (انگلیسی)</option>
          </select></label>
        <label class="flex gap-sm">واحد
          <select class="select" id="loremUnit" style="width:auto">
            <option value="paragraphs">پاراگراف</option><option value="sentences">جمله</option><option value="words">کلمه</option>
          </select></label>
        <label class="flex gap-sm">تعداد
          <input class="input" id="loremCount" type="number" min="1" max="100" value="3" style="width:100px"></label>
        <button class="btn btn-primary btn-sm" id="loremGen">تولید</button>
      </div>
      ${outputHead('متن نمونه', 'loremOut')}
      <div class="result-box" id="loremOut" style="white-space:pre-wrap"></div>
    </div>`;
    const faWords = 'برنامه‌نویسی توسعه وب نرم‌افزار کد داده کاربر تجربه طراحی رابط سرعت امنیت کیفیت تست مستندات تیم پروژه محصول فناوری اینترنت موبایل سرور پایگاه‌داده الگوریتم ساختار عملکرد بهینه‌سازی'.split(' ');
    const enWords = 'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam'.split(' ');
    const localLorem = (count, unit, lang) => {
      const words = lang === 'fa' ? faWords : enWords;
      const rnd = (n) => Math.floor(Math.random() * n);
      const sentence = () => {
        const len = 6 + rnd(9);
        const s = Array.from({ length: len }, () => words[rnd(words.length)]).join(' ');
        return (lang === 'fa' ? s : s.charAt(0).toUpperCase() + s.slice(1)) + (lang === 'fa' ? '۔' : '.');
      };
      if (unit === 'words') return Array.from({ length: count }, () => words[rnd(words.length)]).join(' ');
      if (unit === 'sentences') return Array.from({ length: count }, sentence).join(' ');
      return Array.from({ length: count }, () =>
        Array.from({ length: 3 + rnd(3) }, sentence).join(' ')).join('\n\n');
    };
    const generate = () => {
      const count = Math.min(100, Math.max(1, Number($('#loremCount', c).value) || 1));
      const unit = $('#loremUnit', c).value, lang = $('#loremLang', c).value;
      let r = call('loremIpsum', count, unit, lang);
      if (r === undefined) r = call('loremIpsum', { count, unit, lang, language: lang });
      if (r === undefined) r = call('loremIpsum', count, lang);
      const text = (r !== undefined && str(r).trim()) ? str(r) : localLorem(count, unit, lang);
      const out = $('#loremOut', c);
      out.textContent = text;
      out.dir = lang === 'fa' ? 'rtl' : 'ltr';
      out.style.textAlign = lang === 'fa' ? 'right' : 'left';
    };
    $('#loremGen', c).addEventListener('click', generate);
    ['loremLang', 'loremUnit', 'loremCount'].forEach((id) => $('#' + id, c).addEventListener('change', generate));
    generate(); bindCommon(c);
  },
});

defTool({
  id: 'morse-code', titleFa: 'کد مورس', icon: '📡', category: 'متن',
  descFa: 'متن انگلیسی را به کد مورس تبدیل کنید و برعکس؛ با پخش صدا.',
  keywords: 'morse code مورس تلگراف',
  render(c) {
    codecPanel(c, this, {
      encodeLabel: 'متن ← مورس', decodeLabel: 'مورس ← متن',
      placeholder: 'SOS یا ... --- ...',
      sample: 'SOS CodeLand',
      encode: (s) => tool('morseEncode', s),
      decode: (s) => tool('morseDecode', s),
      errorMsg: 'ورودی نامعتبر است؛ برای دیکود فقط نقطه، خط و فاصله مجاز است.',
    });
    const panel = $('.panel', c);
    const btn = document.createElement('button');
    btn.className = 'btn btn-sm mt';
    btn.textContent = '🔊 پخش صدای مورس خروجی';
    btn.addEventListener('click', async () => {
      const code = $('#codecOut', c).value || $('#codecIn', c).value;
      if (!/[.\-]/.test(code)) { toast('ابتدا متن را به مورس تبدیل کنید.', 'error'); return; }
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        let t = ctx.currentTime + 0.05;
        const beep = (dur) => {
          const osc = ctx.createOscillator(), gain = ctx.createGain();
          osc.frequency.value = 620; gain.gain.value = 0.12;
          osc.connect(gain).connect(ctx.destination);
          osc.start(t); osc.stop(t + dur); t += dur;
        };
        for (const ch of code) {
          if (ch === '.') { beep(0.09); t += 0.09; }
          else if (ch === '-') { beep(0.27); t += 0.09; }
          else if (ch === '/') t += 0.35;
          else t += 0.16;
        }
      } catch (e) { toast('پخش صدا در این مرورگر ممکن نیست.', 'error'); }
    });
    panel.appendChild(btn);
  },
});

defTool({
  id: 'roman-numerals', titleFa: 'اعداد رومی', icon: '🏛️', category: 'متن',
  descFa: 'تبدیل عدد به رومی و برعکس (۱ تا ۳۹۹۹).',
  keywords: 'roman numeral عدد رومی',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="grid-2">
        <div>
          <label class="field"><span class="field-label">عدد (۱ تا ۳۹۹۹)</span>
            <input class="input mono" id="romanNum" type="number" min="1" max="3999" value="2024"></label>
          <div class="big-number" id="romanOut">MMXXIV</div>
          <div style="text-align:center"><button class="btn btn-ghost btn-sm" data-copy-target="romanOut">📋 کپی</button></div>
        </div>
        <div>
          <label class="field"><span class="field-label">عدد رومی</span>
            <input class="input mono" id="romanStr" spellcheck="false" value="MMXXIV" style="text-transform:uppercase"></label>
          <div class="big-number" id="romanNumOut">2024</div>
          <p class="error-text" id="romanErr" hidden></p>
        </div>
      </div>
      <p class="muted small mt">نمادها: <span class="mono">I=1, V=5, X=10, L=50, C=100, D=500, M=1000</span></p>
    </div>`;
    const fromNum = () => {
      const n = Number($('#romanNum', c).value);
      if (!Number.isInteger(n) || n < 1 || n > 3999) {
        $('#romanOut', c).textContent = '—'; return;
      }
      let r = call('romanNumeral', n);
      if (r === undefined) r = FB.romanNumeral(n);
      $('#romanOut', c).textContent = str(r);
    };
    const fromStr = () => {
      const s = $('#romanStr', c).value.trim().toUpperCase();
      setError($('#romanErr', c), '');
      if (!s) { $('#romanNumOut', c).textContent = '—'; return; }
      try {
        let r = call('fromRoman', s);
        if (r === undefined) r = FB.fromRoman(s);
        $('#romanNumOut', c).textContent = str(pick(r, ['value', 'number']) ?? r);
      } catch (e) {
        $('#romanNumOut', c).textContent = '—';
        setError($('#romanErr', c), 'عدد رومی نامعتبر است؛ فقط I V X L C D M مجاز است.');
      }
    };
    $('#romanNum', c).addEventListener('input', fromNum);
    $('#romanStr', c).addEventListener('input', fromStr);
    fromNum(); fromStr(); bindCommon(c);
  },
});

/* ---------- وب و CSS ---------- */
defTool({
  id: 'url-codec', titleFa: 'کدگذاری URL', icon: '🌐', category: 'وب و CSS',
  descFa: 'Encode و Decode کردن آدرس‌ها و پارامترهای URL.',
  keywords: 'url encode decode uri percent آدرس',
  render(c) {
    codecPanel(c, this, {
      encodeLabel: 'Encode', decodeLabel: 'Decode',
      placeholder: 'https://example.com/جستجو?q=کدلند&lang=fa',
      sample: 'https://example.com/جستجو?q=کدلند و ابزار&lang=fa',
      encode: (s) => tool('urlEncode', s),
      decode: (s) => tool('urlDecode', s),
      errorMsg: 'رشته URL کدگذاری‌شده نامعتبر است (٪ ناقص).',
    });
  },
});

defTool({
  id: 'html-entities', titleFa: 'موجودیت‌های HTML', icon: '🏷️', category: 'وب و CSS',
  descFa: 'تبدیل کاراکترهای خاص به HTML Entity و برعکس.',
  keywords: 'html entities escape unescape موجودیت',
  render(c) {
    codecPanel(c, this, {
      encodeLabel: 'متن ← Entity', decodeLabel: 'Entity ← متن',
      placeholder: '<div class="x">سلام & خداحافظ</div>',
      sample: '<a href="?a=1&b=2">"کدلند" & <ابزار></a>',
      encode: (s) => tool('htmlEscape', s),
      decode: (s) => tool('htmlUnescape', s),
      errorMsg: 'ورودی نامعتبر است.',
    });
  },
});

defTool({
  id: 'color-converter', titleFa: 'مبدل رنگ و پالت', icon: '🎨', category: 'وب و CSS',
  descFa: 'تبدیل HEX، RGB و HSL و ساخت پالت رنگ هماهنگ.',
  keywords: 'color hex rgb hsl palette رنگ پالت',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <input type="color" id="colPicker" value="#2f81f7" aria-label="انتخاب رنگ">
        <label class="field" style="flex:1;min-width:200px;margin:0"><span class="field-label">رنگ (HEX / RGB / HSL / نام)</span>
          <input class="input mono" id="colIn" spellcheck="false" value="#2f81f7"></label>
      </div>
      ${errBox('colErr')}
      <div class="swatch mt" id="colSwatch"></div>
      <div id="colFormats" class="mt"></div>
      <h3 class="mt">پالت هماهنگ (برای کپی کلیک کنید)</h3>
      <div class="palette-row" id="colPalette"></div>
    </div>`;
    const toHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
    const parseLocal = (s) => {
      const el = document.createElement('span');
      el.style.color = ''; el.style.color = s;
      if (!el.style.color) return null;
      document.body.appendChild(el);
      const computed = getComputedStyle(el).color; el.remove();
      const m = computed.match(/[\d.]+/g);
      return m ? { r: +m[0], g: +m[1], b: +m[2] } : null;
    };
    const rgbToHslLocal = (r, g, b) => {
      r /= 255; g /= 255; b /= 255;
      const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
      if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
      const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      let h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return { h: Math.round(h * 60), s: Math.round(s * 100), l: Math.round(l * 100) };
    };
    const run = () => {
      const input = $('#colIn', c).value.trim();
      setError($('#colErr', c), '');
      if (!input) return;
      let rgb = null, hex = null, hsl = null;
      const parsed = call('parseColor', input);
      if (isObj(parsed)) {
        hex = pick(parsed, ['hex']);
        const pr = pick(parsed, ['rgb']);
        if (isObj(pr)) rgb = { r: pr.r, g: pr.g, b: pr.b };
        else if (Array.isArray(pr)) rgb = { r: pr[0], g: pr[1], b: pr[2] };
        if (parsed.r !== undefined) rgb = { r: parsed.r, g: parsed.g, b: parsed.b };
        const ph = pick(parsed, ['hsl']);
        if (isObj(ph)) hsl = { h: ph.h, s: ph.s, l: ph.l };
      }
      if (!rgb && /^#?[0-9a-f]{3,8}$/i.test(input)) {
        const r = call('hexToRgb', input);
        if (isObj(r)) rgb = { r: r.r, g: r.g, b: r.b };
        else if (Array.isArray(r)) rgb = { r: r[0], g: r[1], b: r[2] };
      }
      if (!rgb) rgb = parseLocal(input);
      if (!rgb) { setError($('#colErr', c), 'رنگ نامعتبر است؛ نمونه: #2f81f7 یا rgb(47,129,247) یا hsl(212,90%,58%)'); return; }
      if (!hex) {
        const hx = call('rgbToHex', rgb.r, rgb.g, rgb.b) ?? call('rgbToHex', rgb);
        hex = hx !== undefined ? str(hx) : toHex(rgb.r, rgb.g, rgb.b);
        if (!hex.startsWith('#')) hex = '#' + hex;
      }
      if (!hsl) {
        const hs = call('rgbToHsl', rgb.r, rgb.g, rgb.b) ?? call('rgbToHsl', rgb);
        if (isObj(hs)) hsl = { h: Math.round(hs.h), s: Math.round(hs.s > 1 ? hs.s : hs.s * 100), l: Math.round(hs.l > 1 ? hs.l : hs.l * 100) };
        else if (Array.isArray(hs)) hsl = { h: Math.round(hs[0]), s: Math.round(hs[1]), l: Math.round(hs[2]) };
        else hsl = rgbToHslLocal(rgb.r, rgb.g, rgb.b);
      }
      $('#colSwatch', c).style.background = hex;
      if (/^#[0-9a-f]{6}$/i.test(hex)) $('#colPicker', c).value = hex;
      const formats = [
        ['HEX', hex.toLowerCase()], ['RGB', `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`],
        ['RGBA', `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 1)`],
        ['HSL', `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`],
        ['CSS Variable', `--color: ${hex.toLowerCase()};`],
      ];
      $('#colFormats', c).innerHTML = '<div class="table-wrap"><table class="table"><tbody>'
        + formats.map(([k, v]) => `<tr><td style="width:150px"><span class="badge">${k}</span></td>
          <td class="mono">${esc(v)}</td>
          <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(v)}">📋 کپی</button></td></tr>`).join('')
        + '</tbody></table></div>';
      bindCommon($('#colFormats', c));
      // palette
      let palette = call('colorPalette', hex);
      if (palette && !Array.isArray(palette)) palette = pick(palette, ['colors', 'palette']);
      if (!Array.isArray(palette) || !palette.length) {
        palette = [0.85, 0.65, 0.45, 0.25, 0.1].map((a) => {
          const mix = (v) => Math.round(v + (255 - v) * a);
          return toHex(mix(rgb.r), mix(rgb.g), mix(rgb.b));
        }).concat([hex, toHex(rgb.r * 0.75, rgb.g * 0.75, rgb.b * 0.75), toHex(rgb.r * 0.5, rgb.g * 0.5, rgb.b * 0.5)]);
      }
      $('#colPalette', c).innerHTML = palette.map((col) => {
        const css = typeof col === 'string' ? col : str(pick(col, ['hex', 'css', 'value']) ?? '');
        return `<button class="palette-chip" style="background:${esc(css)}" data-copy-text="${esc(css)}" title="کپی ${esc(css)}"><span>${esc(css)}</span></button>`;
      }).join('');
      bindCommon($('#colPalette', c));
    };
    $('#colIn', c).addEventListener('input', debounce(run, 150));
    $('#colPicker', c).addEventListener('input', (e) => { $('#colIn', c).value = e.target.value; run(); });
    run(); bindCommon(c);
  },
});

defTool({
  id: 'gradient-generator', titleFa: 'سازنده گرادیان CSS', icon: '🌈', category: 'وب و CSS',
  descFa: 'گرادیان خطی و دایره‌ای بسازید و کد CSS آن را کپی کنید.',
  keywords: 'gradient css background گرادیان',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <label class="field" style="margin:0"><span class="field-label">رنگ اول</span>
          <span class="row gap-sm"><input type="color" id="grC1" value="#2f81f7">
          <input class="input mono" id="grC1t" value="#2f81f7" style="width:110px" spellcheck="false"></span></label>
        <label class="field" style="margin:0"><span class="field-label">رنگ دوم</span>
          <span class="row gap-sm"><input type="color" id="grC2" value="#3fb950">
          <input class="input mono" id="grC2t" value="#3fb950" style="width:110px" spellcheck="false"></span></label>
        <label class="field" style="margin:0"><span class="field-label">نوع</span>
          <select class="select" id="grType" style="width:auto">
            <option value="linear">خطی (Linear)</option><option value="radial">دایره‌ای (Radial)</option>
          </select></label>
        <label class="field" style="flex:1;min-width:180px;margin:0"><span class="field-label">زاویه: <b id="grAngleVal">۱۳۵°</b></span>
          <input type="range" id="grAngle" min="0" max="360" value="135"></label>
        <button class="btn btn-sm" id="grRandom">🎲 تصادفی</button>
      </div>
      <div class="swatch mt" id="grPreview" style="height:190px"></div>
      ${outputHead('کد CSS', 'grCss')}
      <pre class="output" id="grCss"></pre>
    </div>`;
    const run = () => {
      const c1 = $('#grC1t', c).value.trim() || '#000000';
      const c2 = $('#grC2t', c).value.trim() || '#ffffff';
      const angle = Number($('#grAngle', c).value);
      const type = $('#grType', c).value;
      $('#grAngleVal', c).textContent = faNum(angle) + '°';
      let css = call('gradientCSS', c1, c2, angle, type);
      if (css === undefined) css = call('gradientCSS', { color1: c1, color2: c2, angle, type, colors: [c1, c2] });
      if (css === undefined || typeof css !== 'string') {
        css = type === 'radial'
          ? `background: radial-gradient(circle, ${c1}, ${c2});`
          : `background: linear-gradient(${angle}deg, ${c1}, ${c2});`;
      }
      if (!css.trim().startsWith('background')) css = 'background: ' + css.replace(/;?$/, ';');
      $('#grCss', c).textContent = css;
      $('#grPreview', c).style.cssText = css;
    };
    const sync = (picker, text) => {
      $(picker, c).addEventListener('input', (e) => { $(text, c).value = e.target.value; run(); });
      $(text, c).addEventListener('input', (e) => {
        if (/^#[0-9a-f]{6}$/i.test(e.target.value.trim())) $(picker, c).value = e.target.value.trim();
        run();
      });
    };
    sync('#grC1', '#grC1t'); sync('#grC2', '#grC2t');
    $('#grAngle', c).addEventListener('input', run);
    $('#grType', c).addEventListener('change', run);
    $('#grRandom', c).addEventListener('click', () => {
      const rnd = () => '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0');
      const a = rnd(), b = rnd();
      $('#grC1', c).value = a; $('#grC1t', c).value = a;
      $('#grC2', c).value = b; $('#grC2t', c).value = b;
      $('#grAngle', c).value = Math.floor(Math.random() * 361);
      run();
    });
    run(); bindCommon(c);
  },
});

defTool({
  id: 'markdown-preview', titleFa: 'پیش‌نمایش Markdown', icon: '📄', category: 'وب و CSS',
  descFa: 'مارک‌داون بنویسید و پیش‌نمایش زنده و خروجی HTML بگیرید.',
  keywords: 'markdown preview editor مارک داون پیش نمایش',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="grid-2">
        <label class="field"><span class="field-label">Markdown</span>
          <textarea class="code-area" id="mdIn" rows="16" spellcheck="false"># سلام کدلند 👋

این یک **متن نمونه** با *تأکید* و \`کد درون‌خطی\` است.

## فهرست ابزارها
- فرمت JSON
- دیکود JWT
- تست Regex

> نقل‌قول: بهترین ابزار، ابزاری است که همیشه در دسترس باشد.

\`\`\`js
const land = "CodeLand";
console.log(land);
\`\`\`

| ابزار | دسته |
| --- | --- |
| JSON | داده |
| Cron | سیستم |

[گیت‌هاب کدلند](https://github.com/AhmadMuse12/codeland)</textarea></label>
        <div>
          <span class="field-label">پیش‌نمایش زنده</span>
          <div class="markdown-body result-box" id="mdPreview" style="min-height:340px"></div>
        </div>
      </div>
      <div class="toolbar mt">
        <button class="btn btn-sm" id="mdCopyHtml">📋 کپی HTML</button>
        <button class="btn btn-ghost btn-sm" id="mdDownload">⬇ دانلود .md</button>
        <span class="muted small" id="mdStats"></span>
      </div>
      ${outputHead('خروجی HTML', 'mdHtml')}
      <pre class="output" id="mdHtml" style="max-height:240px"></pre>
    </div>`;
    const localMd = (md) => { // minimal safe fallback renderer
      let h = esc(md);
      h = h.replace(/```(\w*)\n([\s\S]*?)```/g, '<pre><code>$2</code></pre>')
        .replace(/^###### (.*)$/gm, '<h6>$1</h6>').replace(/^##### (.*)$/gm, '<h5>$1</h5>')
        .replace(/^#### (.*)$/gm, '<h4>$1</h4>').replace(/^### (.*)$/gm, '<h3>$1</h3>')
        .replace(/^## (.*)$/gm, '<h2>$1</h2>').replace(/^# (.*)$/gm, '<h1>$1</h1>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\*([^*]+)\*/g, '<em>$1</em>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
        .replace(/^&gt; (.*)$/gm, '<blockquote>$1</blockquote>')
        .replace(/^- (.*)$/gm, '<li>$1</li>');
      return h.split(/\n{2,}/).map((p) => /^<(h\d|pre|blockquote|li)/.test(p.trim()) ? p : '<p>' + p.replace(/\n/g, '<br>') + '</p>').join('\n');
    };
    const run = () => {
      const md = $('#mdIn', c).value;
      let html = call('markdownToHtml', md);
      html = (html !== undefined && typeof html === 'string') ? html : localMd(md);
      $('#mdPreview', c).innerHTML = html;
      $('#mdHtml', c).textContent = html;
      $('#mdStats', c).textContent = `${faNum(md.length)} کاراکتر — ${faNum(md.trim() ? md.trim().split(/\s+/).length : 0)} کلمه`;
    };
    $('#mdIn', c).addEventListener('input', debounce(run, 150));
    $('#mdCopyHtml', c).addEventListener('click', () => copyText($('#mdHtml', c).textContent));
    $('#mdDownload', c).addEventListener('click', () => download('document.md', $('#mdIn', c).value, 'text/markdown;charset=utf-8'));
    run(); bindCommon(c);
  },
});

/** Shared slider-driven CSS generator scaffold. */
function cssGenPanel(c, toolDef, fields, build) {
  c.innerHTML = toolHead(toolDef) + `<div class="panel">
    <div class="grid-2">
      <div>${fields.map((f) => f.type === 'color'
        ? `<label class="field"><span class="field-label">${esc(f.label)}</span>
             <span class="row gap-sm"><input type="color" id="cg-${f.key}" value="${f.value}">
             <input class="input mono" id="cg-${f.key}-t" value="${f.value}" style="width:120px" spellcheck="false"></span></label>`
        : f.type === 'select'
          ? `<label class="field"><span class="field-label">${esc(f.label)}</span>
               <select class="select" id="cg-${f.key}">${f.options.map(([v, l]) =>
                 `<option value="${v}" ${v === f.value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`
          : f.type === 'check'
            ? `<label class="check-row"><input type="checkbox" id="cg-${f.key}" ${f.value ? 'checked' : ''}> ${esc(f.label)}</label>`
            : `<label class="field"><span class="field-label">${esc(f.label)}: <b id="cg-${f.key}-v">${faNum(f.value)}</b>${f.unit || ''}</span>
                 <input type="range" id="cg-${f.key}" min="${f.min}" max="${f.max}" step="${f.step || 1}" value="${f.value}"></label>`
      ).join('')}</div>
      <div>
        <span class="field-label">پیش‌نمایش</span>
        <div class="result-box" id="cgStage" style="min-height:230px;display:flex;align-items:center;justify-content:center;overflow:hidden"></div>
      </div>
    </div>
    ${outputHead('کد CSS', 'cgCss')}
    <pre class="output" id="cgCss"></pre>
  </div>`;
  const values = () => {
    const v = {};
    fields.forEach((f) => {
      const el = $('#cg-' + f.key, c);
      v[f.key] = f.type === 'check' ? el.checked
        : f.type === 'color' ? $('#cg-' + f.key + '-t', c).value.trim()
        : f.type === 'select' ? el.value : Number(el.value);
    });
    return v;
  };
  const run = () => {
    fields.forEach((f) => {
      const lab = $('#cg-' + f.key + '-v', c);
      if (lab) lab.textContent = faNum($('#cg-' + f.key, c).value);
    });
    const { css, stageHtml, stageStyle } = build(values());
    $('#cgCss', c).textContent = css;
    const stage = $('#cgStage', c);
    stage.innerHTML = stageHtml;
    if (stageStyle) stage.style.cssText += stageStyle;
  };
  fields.forEach((f) => {
    $('#cg-' + f.key, c).addEventListener('input', () => {
      if (f.type === 'color') $('#cg-' + f.key + '-t', c).value = $('#cg-' + f.key, c).value;
      run();
    });
    if (f.type === 'color') $('#cg-' + f.key + '-t', c).addEventListener('input', run);
  });
  run(); bindCommon(c);
}

defTool({
  id: 'box-shadow-generator', titleFa: 'سازنده سایه (Box Shadow)', icon: '🌑', category: 'وب و CSS',
  descFa: 'سایه CSS را بصری تنظیم کنید و کدش را کپی کنید.',
  keywords: 'box shadow css سایه',
  render(c) {
    cssGenPanel(c, this, [
      { key: 'x', label: 'جابه‌جایی افقی', min: -60, max: 60, value: 0, unit: 'px' },
      { key: 'y', label: 'جابه‌جایی عمودی', min: -60, max: 60, value: 10, unit: 'px' },
      { key: 'blur', label: 'محو‌شدگی (Blur)', min: 0, max: 100, value: 24, unit: 'px' },
      { key: 'spread', label: 'گسترش (Spread)', min: -30, max: 60, value: 0, unit: 'px' },
      { key: 'color', label: 'رنگ سایه', type: 'color', value: '#000000' },
      { key: 'opacity', label: 'شفافیت', min: 0, max: 100, value: 35, unit: '٪' },
      { key: 'inset', label: 'سایه داخلی (inset)', type: 'check', value: false },
    ], (v) => {
      const hex = /^#[0-9a-f]{6}$/i.test(v.color) ? v.color : '#000000';
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const rgba = `rgba(${r}, ${g}, ${b}, ${(v.opacity / 100).toFixed(2)})`;
      let css = call('boxShadowCSS', { x: v.x, y: v.y, blur: v.blur, spread: v.spread, color: rgba, inset: v.inset });
      if (css === undefined || typeof css !== 'string')
        css = `box-shadow: ${v.inset ? 'inset ' : ''}${v.x}px ${v.y}px ${v.blur}px ${v.spread}px ${rgba};`;
      if (!css.includes('box-shadow')) css = 'box-shadow: ' + css.replace(/;?$/, ';');
      const shadowVal = css.replace(/^.*box-shadow:\s*/, '').replace(/;$/, '');
      return {
        css,
        stageHtml: `<div style="width:170px;height:120px;border-radius:14px;background:var(--surface-3);
          border:1px solid var(--border);box-shadow:${esc(shadowVal)};display:flex;align-items:center;justify-content:center;font-weight:700">کدلند</div>`,
      };
    });
  },
});

defTool({
  id: 'border-radius-generator', titleFa: 'سازنده گردی گوشه‌ها', icon: '⬜', category: 'وب و CSS',
  descFa: 'border-radius هر چهار گوشه را جداگانه تنظیم کنید.',
  keywords: 'border radius css گوشه گرد',
  render(c) {
    cssGenPanel(c, this, [
      { key: 'tl', label: 'بالا-چپ', min: 0, max: 150, value: 24, unit: 'px' },
      { key: 'tr', label: 'بالا-راست', min: 0, max: 150, value: 24, unit: 'px' },
      { key: 'br', label: 'پایین-راست', min: 0, max: 150, value: 24, unit: 'px' },
      { key: 'bl', label: 'پایین-چپ', min: 0, max: 150, value: 24, unit: 'px' },
      { key: 'size', label: 'اندازه نمونه', min: 90, max: 230, value: 170, unit: 'px' },
    ], (v) => {
      let css = call('borderRadiusCSS', { topLeft: v.tl, topRight: v.tr, bottomRight: v.br, bottomLeft: v.bl, tl: v.tl, tr: v.tr, br: v.br, bl: v.bl });
      if (css === undefined || typeof css !== 'string')
        css = `border-radius: ${v.tl}px ${v.tr}px ${v.br}px ${v.bl}px;`;
      if (!css.includes('border-radius')) css = 'border-radius: ' + css.replace(/;?$/, ';');
      const val = css.replace(/^.*border-radius:\s*/, '').replace(/;$/, '');
      return {
        css,
        stageHtml: `<div style="width:${v.size}px;height:${v.size}px;background:linear-gradient(135deg,var(--accent),var(--green));
          border-radius:${esc(val)};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800">CodeLand</div>`,
      };
    });
  },
});

defTool({
  id: 'flexbox-generator', titleFa: 'سازنده Flexbox', icon: '📐', category: 'وب و CSS',
  descFa: 'چیدمان Flexbox را بصری بسازید و CSS آن را بگیرید.',
  keywords: 'flexbox css layout فلکس چیدمان',
  render(c) {
    cssGenPanel(c, this, [
      { key: 'direction', label: 'جهت (flex-direction)', type: 'select', value: 'row',
        options: [['row', 'row — افقی'], ['row-reverse', 'row-reverse'], ['column', 'column — عمودی'], ['column-reverse', 'column-reverse']] },
      { key: 'justify', label: 'justify-content', type: 'select', value: 'center',
        options: [['flex-start', 'flex-start'], ['center', 'center'], ['flex-end', 'flex-end'],
          ['space-between', 'space-between'], ['space-around', 'space-around'], ['space-evenly', 'space-evenly']] },
      { key: 'align', label: 'align-items', type: 'select', value: 'center',
        options: [['stretch', 'stretch'], ['flex-start', 'flex-start'], ['center', 'center'], ['flex-end', 'flex-end'], ['baseline', 'baseline']] },
      { key: 'wrap', label: 'flex-wrap', type: 'select', value: 'wrap',
        options: [['nowrap', 'nowrap'], ['wrap', 'wrap'], ['wrap-reverse', 'wrap-reverse']] },
      { key: 'gap', label: 'فاصله (gap)', min: 0, max: 48, value: 12, unit: 'px' },
      { key: 'count', label: 'تعداد آیتم نمونه', min: 2, max: 9, value: 5 },
    ], (v) => {
      let css = call('flexboxCSS', { direction: v.direction, justify: v.justify, align: v.align, wrap: v.wrap, gap: v.gap,
        flexDirection: v.direction, justifyContent: v.justify, alignItems: v.align, flexWrap: v.wrap });
      if (css === undefined || typeof css !== 'string') {
        css = `.container {\n  display: flex;\n  flex-direction: ${v.direction};\n  justify-content: ${v.justify};\n  align-items: ${v.align};\n  flex-wrap: ${v.wrap};\n  gap: ${v.gap}px;\n}`;
      }
      const items = Array.from({ length: v.count }, (_, i) =>
        `<div style="background:linear-gradient(135deg,var(--accent),var(--purple));color:#fff;border-radius:10px;
          padding:${14 + (i % 3) * 8}px 20px;font-weight:700">${faNum(i + 1)}</div>`).join('');
      return {
        css,
        stageHtml: `<div dir="ltr" style="display:flex;flex-direction:${v.direction};justify-content:${v.justify};
          align-items:${v.align};flex-wrap:${v.wrap};gap:${v.gap}px;width:100%;min-height:200px;
          border:1.5px dashed var(--border);border-radius:10px;padding:12px">${items}</div>`,
      };
    });
  },
});

defTool({
  id: 'badge-generator', titleFa: 'سازنده بج (Badge)', icon: '🏅', category: 'وب و CSS',
  descFa: 'بج shields.io برای README گیت‌هاب بسازید.',
  keywords: 'badge shields readme بج نشان',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="grid-3">
        <label class="field"><span class="field-label">برچسب (Label)</span>
          <input class="input mono" id="badgeLabel" value="build" spellcheck="false"></label>
        <label class="field"><span class="field-label">پیام (Message)</span>
          <input class="input mono" id="badgeMsg" value="passing" spellcheck="false"></label>
        <label class="field"><span class="field-label">رنگ</span>
          <select class="select" id="badgeColor">
            <option value="brightgreen">سبز روشن</option><option value="green">سبز</option>
            <option value="blue" selected>آبی</option><option value="orange">نارنجی</option>
            <option value="red">قرمز</option><option value="yellow">زرد</option>
            <option value="purple">بنفش</option><option value="grey">خاکستری</option>
          </select></label>
      </div>
      <label class="field"><span class="field-label">استایل</span>
        <select class="select" id="badgeStyle" style="max-width:240px">
          <option value="">پیش‌فرض</option><option value="flat">flat</option>
          <option value="flat-square">flat-square</option><option value="for-the-badge">for-the-badge</option>
          <option value="plastic">plastic</option><option value="social">social</option>
        </select></label>
      <div class="result-box" style="text-align:center"><img id="badgePreview" alt="پیش‌نمایش بج" height="28"></div>
      ${outputHead('Markdown (برای README)', 'badgeMd')}
      <pre class="output" id="badgeMd"></pre>
      ${outputHead('HTML', 'badgeHtml')}
      <pre class="output" id="badgeHtml"></pre>
      ${outputHead('آدرس مستقیم تصویر', 'badgeUrl')}
      <pre class="output" id="badgeUrl"></pre>
    </div>`;
    const run = () => {
      const label = $('#badgeLabel', c).value.trim() || 'label';
      const msg = $('#badgeMsg', c).value.trim() || 'message';
      const color = $('#badgeColor', c).value;
      const style = $('#badgeStyle', c).value;
      const enc = (s) => encodeURIComponent(s.replace(/-/g, '--').replace(/_/g, '__').replace(/ /g, '_'));
      const url = `https://img.shields.io/badge/${enc(label)}-${enc(msg)}-${color}` + (style ? `?style=${style}` : '');
      let md = call('badgeMarkdown', label, msg, color, style || undefined);
      if (md === undefined || typeof md !== 'string') md = `![${label}](${url})`;
      $('#badgePreview', c).src = url;
      $('#badgeMd', c).textContent = md;
      $('#badgeHtml', c).textContent = `<img src="${url}" alt="${esc(label)}">`;
      $('#badgeUrl', c).textContent = url;
    };
    ['badgeLabel', 'badgeMsg', 'badgeColor', 'badgeStyle'].forEach((id) =>
      $('#' + id, c).addEventListener('input', debounce(run, 150)));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'image-base64', titleFa: 'تبدیل تصویر و Base64', icon: '🖼️', category: 'وب و CSS',
  descFa: 'تصویر را به Data URI (Base64) تبدیل کنید یا برعکس.',
  keywords: 'image base64 data uri عکس تصویر',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="tabs" role="tablist">
        <button class="tab active" data-tab="encode">تصویر ← Base64</button>
        <button class="tab" data-tab="decode">Base64 ← تصویر</button>
      </div>
      <div id="imgEncodePane">
        <div class="empty-state" id="imgDrop" style="cursor:pointer">
          <span class="empty-icon">🖼️</span>
          تصویر را اینجا رها کنید یا کلیک کنید تا انتخاب شود
          <input type="file" id="imgFile" accept="image/*" hidden>
        </div>
        <p class="muted small mt-sm" id="imgInfo"></p>
        <div style="text-align:center" class="mt-sm"><img id="imgPreview" alt="" style="max-height:260px;border-radius:10px"></div>
        ${outputHead('Data URI', 'imgOut')}
        <textarea class="code-area" id="imgOut" rows="5" readonly spellcheck="false" placeholder="data:image/png;base64,…"></textarea>
      </div>
      <div id="imgDecodePane" hidden>
        <label class="field"><span class="field-label">رشته Base64 یا Data URI</span>
          <textarea class="code-area" id="imgIn" rows="5" spellcheck="false" placeholder="data:image/png;base64,iVBORw0KGgo…"></textarea></label>
        ${errBox('imgErr')}
        <div style="text-align:center"><img id="imgDecoded" alt="تصویر دیکودشده" style="max-height:320px;border-radius:10px"></div>
        <div style="text-align:center" class="mt-sm">
          <button class="btn btn-sm" id="imgDownload" hidden>⬇ دانلود تصویر</button></div>
      </div>
    </div>`;
    $$('[data-tab]', c).forEach((tab) => tab.addEventListener('click', () => {
      $$('[data-tab]', c).forEach((t) => t.classList.toggle('active', t === tab));
      $('#imgEncodePane', c).hidden = tab.dataset.tab !== 'encode';
      $('#imgDecodePane', c).hidden = tab.dataset.tab !== 'decode';
    }));
    const drop = $('#imgDrop', c), fileInput = $('#imgFile', c);
    drop.addEventListener('click', () => fileInput.click());
    ['dragover', 'dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => {
      e.preventDefault();
      drop.style.borderColor = ev === 'dragover' ? 'var(--accent)' : '';
      if (ev === 'drop' && e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
    }));
    fileInput.addEventListener('change', () => { if (fileInput.files[0]) handleFile(fileInput.files[0]); });
    function handleFile(file) {
      if (!file.type.startsWith('image/')) { toast('فایل انتخابی تصویر نیست.', 'error'); return; }
      const reader = new FileReader();
      reader.onload = () => {
        $('#imgOut', c).value = reader.result;
        $('#imgPreview', c).src = reader.result;
        $('#imgInfo', c).textContent = `${file.name} — ${faNum(Math.round(file.size / 1024))} کیلوبایت — ${file.type} — طول Data URI: ${faNum(reader.result.length)} کاراکتر`;
        toast('تصویر به Base64 تبدیل شد ✅');
      };
      reader.onerror = () => toast('خواندن فایل ممکن نشد.', 'error');
      reader.readAsDataURL(file);
    }
    $('#imgIn', c).addEventListener('input', debounce(() => {
      let v = $('#imgIn', c).value.trim();
      setError($('#imgErr', c), '');
      const img = $('#imgDecoded', c), dl = $('#imgDownload', c);
      if (!v) { img.removeAttribute('src'); dl.hidden = true; return; }
      if (!v.startsWith('data:')) v = 'data:image/png;base64,' + v.replace(/\s/g, '');
      img.onload = () => { dl.hidden = false; };
      img.onerror = () => { dl.hidden = true; setError($('#imgErr', c), 'رشته Base64 تصویر معتبر نیست.'); };
      img.src = v;
    }, 250));
    $('#imgDownload', c).addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = $('#imgDecoded', c).src; a.download = 'image.png'; a.click();
    });
    bindCommon(c);
  },
});

defTool({
  id: 'svg-tools', titleFa: 'ابزارهای SVG', icon: '✒️', category: 'وب و CSS',
  descFa: 'بهینه‌سازی SVG، تبدیل به Data URI و پیش‌نمایش زنده.',
  keywords: 'svg optimize data uri وکتور',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">کد SVG</span>
        <textarea class="code-area" id="svgIn" rows="8" spellcheck="false"><svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
  <!-- CodeLand logo -->
  <rect x="5" y="5" width="110" height="110" rx="24" fill="#238636"/>
  <text x="60" y="78" font-size="44" text-anchor="middle" fill="#ffffff" font-family="monospace" font-weight="bold">&lt;/&gt;</text>
</svg></textarea></label>
      <div class="toolbar">
        <button class="btn btn-primary btn-sm" id="svgOptimize">⚡ بهینه‌سازی</button>
        <span class="muted small" id="svgStats"></span>
      </div>
      <div class="grid-2">
        <div><span class="field-label">پیش‌نمایش</span>
          <div class="result-box" id="svgPreview" style="text-align:center;min-height:170px;display:flex;align-items:center;justify-content:center"></div></div>
        <div>${outputHead('SVG بهینه', 'svgOut')}
          <textarea class="code-area" id="svgOut" rows="8" readonly spellcheck="false"></textarea></div>
      </div>
      ${outputHead('Data URI (برای CSS)', 'svgUri')}
      <textarea class="code-area" id="svgUri" rows="3" readonly spellcheck="false"></textarea>
      ${outputHead('CSS background', 'svgCss')}
      <pre class="output" id="svgCss"></pre>
    </div>`;
    const run = () => {
      const svg = $('#svgIn', c).value.trim();
      const preview = $('#svgPreview', c);
      if (!svg) { preview.innerHTML = ''; return; }
      // Preview via blob URL in <img> — scripts inside SVG cannot run.
      const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      preview.innerHTML = `<img src="${url}" alt="پیش‌نمایش SVG" style="max-width:100%;max-height:220px">`;
      let optimized = call('optimizeSVG', svg);
      if (optimized === undefined || typeof optimized !== 'string') {
        optimized = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><')
          .replace(/\s{2,}/g, ' ').replace(/\s+\/>/g, '/>').trim();
      }
      $('#svgOut', c).value = optimized;
      let uri = call('svgToDataUri', optimized);
      if (uri === undefined || typeof uri !== 'string')
        uri = 'data:image/svg+xml,' + encodeURIComponent(optimized).replace(/'/g, '%27').replace(/"/g, '%22');
      if (!uri.startsWith('data:')) uri = 'data:image/svg+xml,' + uri;
      $('#svgUri', c).value = uri;
      $('#svgCss', c).textContent = `background-image: url("${uri}");`;
      const saved = svg.length - optimized.length;
      $('#svgStats', c).textContent = `حجم: ${faNum(svg.length)} ← ${faNum(optimized.length)} کاراکتر`
        + (saved > 0 ? ` (${faNum(Math.round(saved / svg.length * 100))}٪ کمتر)` : '');
    };
    $('#svgIn', c).addEventListener('input', debounce(run, 250));
    $('#svgOptimize', c).addEventListener('click', () => { run(); toast('SVG بهینه شد ⚡'); });
    run(); bindCommon(c);
  },
});

defTool({
  id: 'keycode-detector', titleFa: 'تشخیص کد کلید', icon: '⌨️', category: 'وب و CSS',
  descFa: 'هر کلیدی را فشار دهید تا key، code و keyCode آن را ببینید.',
  keywords: 'keycode key event keyboard کلید کیبورد',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="key-display" id="keyBox" tabindex="0" role="button" aria-label="اینجا کلیک کنید و کلیدی فشار دهید">
        <div class="key-name" id="keyName">?</div>
        <div class="muted">اینجا کلیک کنید و یک کلید فشار دهید…</div>
      </div>
      <div id="keyInfo" class="mt"></div>
      <h3 class="mt">تاریخچه کلیدها</h3>
      <div class="row gap-sm wrap" id="keyHistory"><span class="muted small">هنوز کلیدی فشار داده نشده.</span></div>
    </div>`;
    const history = [];
    const onKey = (e) => {
      if (!document.body.contains(c)) return;
      e.preventDefault();
      let info = call('keycodeInfo', e) ?? call('keycodeInfo', e.key) ?? call('keycodeInfo', e.keyCode);
      if (!isObj(info)) info = {};
      const rows = [
        ['event.key', pick(info, ['key']) ?? e.key],
        ['event.code', pick(info, ['code']) ?? e.code],
        ['event.keyCode', pick(info, ['keyCode', 'which']) ?? e.keyCode],
        ['event.which', e.which],
        ['موقعیت (location)', ['استاندارد', 'چپ', 'راست', 'نام‌پد'][e.location] || e.location],
        ['کلیدهای ترکیبی', [e.ctrlKey && 'Ctrl', e.altKey && 'Alt', e.shiftKey && 'Shift', e.metaKey && 'Meta'].filter(Boolean).join(' + ') || '—'],
        ['تکرار (repeat)', e.repeat ? 'بله' : 'خیر'],
      ];
      const desc = pick(info, ['description', 'desc', 'nameFa']);
      $('#keyName', c).textContent = e.key === ' ' ? 'Space' : e.key;
      $('#keyInfo', c).innerHTML = (desc ? `<p>${esc(desc)}</p>` : '')
        + '<div class="table-wrap"><table class="table"><tbody>'
        + rows.map(([k, v]) => `<tr><td class="mono" style="width:220px">${esc(k)}</td><td class="mono">${esc(str(v))}</td>
            <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(str(v))}">📋</button></td></tr>`).join('')
        + '</tbody></table></div>';
      bindCommon($('#keyInfo', c));
      history.unshift(e.key === ' ' ? 'Space' : e.key);
      $('#keyHistory', c).innerHTML = history.slice(0, 24).map((k) => `<span class="kbd" style="font-size:.85rem;padding:3px 10px">${esc(k)}</span>`).join('');
    };
    $('#keyBox', c).addEventListener('click', () => $('#keyBox', c).focus());
    document.addEventListener('keydown', onKey);
    $('#keyBox', c).focus();
    bindCommon(c);
    return () => document.removeEventListener('keydown', onKey);
  },
});

/* ---------- شبکه و سیستم ---------- */
defTool({
  id: 'subnet-calculator', titleFa: 'ماشین‌حساب ساب‌نت', icon: '🖧', category: 'شبکه و سیستم',
  descFa: 'مشخصات شبکه IPv4 را از روی IP و CIDR محاسبه کنید.',
  keywords: 'subnet ip cidr network ساب نت شبکه آی پی',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <label class="field" style="flex:2;min-width:200px;margin:0"><span class="field-label">آدرس IP</span>
          <input class="input mono" id="snIp" spellcheck="false" value="192.168.1.10"></label>
        <label class="field" style="flex:1;min-width:120px;margin:0"><span class="field-label">CIDR (پیشوند)</span>
          <input class="input mono" id="snCidr" type="number" min="0" max="32" value="24"></label>
        <label class="field" style="flex:2;min-width:200px;margin:0"><span class="field-label">یا ماسک شبکه</span>
          <input class="input mono" id="snMask" spellcheck="false" value="255.255.255.0"></label>
      </div>
      ${errBox('snErr')}
      <div id="snOut" class="mt"></div>
    </div>`;
    const ipToInt = (ip) => ip.split('.').reduce((a, o) => ((a << 8) + Number(o)) >>> 0, 0);
    const intToIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
    const localCalc = (ip, cidr) => {
      const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
      const network = (ipToInt(ip) & mask) >>> 0;
      const broadcast = (network | (~mask >>> 0)) >>> 0;
      const total = Math.pow(2, 32 - cidr);
      return {
        network: intToIp(network), broadcast: intToIp(broadcast),
        netmask: intToIp(mask), wildcard: intToIp(~mask >>> 0),
        firstHost: cidr >= 31 ? intToIp(network) : intToIp(network + 1),
        lastHost: cidr >= 31 ? intToIp(broadcast) : intToIp(broadcast - 1),
        totalHosts: total, usableHosts: cidr >= 31 ? total : Math.max(0, total - 2),
        cidr, ipClass: (() => { const f = Number(ip.split('.')[0]); return f < 128 ? 'A' : f < 192 ? 'B' : f < 224 ? 'C' : f < 240 ? 'D' : 'E'; })(),
        isPrivate: /^(10\.|172\.(1[6-9]|2\d|3[01])\.|192\.168\.)/.test(ip),
      };
    };
    const run = (source) => {
      const ip = $('#snIp', c).value.trim();
      setError($('#snErr', c), '');
      if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(ip) || ip.split('.').some((o) => Number(o) > 255)) {
        setError($('#snErr', c), 'آدرس IP نامعتبر است؛ نمونه: 192.168.1.10'); $('#snOut', c).innerHTML = ''; return;
      }
      let cidr = Number($('#snCidr', c).value);
      if (source === 'mask') {
        const mask = $('#snMask', c).value.trim();
        if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(mask)) { setError($('#snErr', c), 'ماسک شبکه نامعتبر است.'); return; }
        cidr = mask.split('.').reduce((s, o) => s + Number(o).toString(2).split('1').length - 1, 0);
        $('#snCidr', c).value = cidr;
      }
      if (isNaN(cidr) || cidr < 0 || cidr > 32) { setError($('#snErr', c), 'CIDR باید بین ۰ تا ۳۲ باشد.'); return; }
      let r = call('subnetCalc', ip, cidr);
      if (r === undefined) r = call('subnetCalc', ip + '/' + cidr);
      if (!isObj(r)) r = localCalc(ip, cidr);
      const get = (keys, fallback) => pick(r, keys) ?? fallback;
      const local = localCalc(ip, cidr);
      if (source !== 'mask') $('#snMask', c).value = str(get(['netmask', 'mask', 'subnetMask'], local.netmask));
      const rows = [
        ['آدرس شبکه (Network)', get(['network', 'networkAddress'], local.network)],
        ['برادکست (Broadcast)', get(['broadcast', 'broadcastAddress'], local.broadcast)],
        ['ماسک شبکه (Netmask)', get(['netmask', 'mask', 'subnetMask'], local.netmask)],
        ['وایلدکارد (Wildcard)', get(['wildcard', 'wildcardMask'], local.wildcard)],
        ['اولین هاست قابل استفاده', get(['firstHost', 'firstUsable', 'hostMin'], local.firstHost)],
        ['آخرین هاست قابل استفاده', get(['lastHost', 'lastUsable', 'hostMax'], local.lastHost)],
        ['تعداد کل آدرس‌ها', faNum(get(['totalHosts', 'total', 'addresses'], local.totalHosts))],
        ['هاست‌های قابل استفاده', faNum(get(['usableHosts', 'usable', 'hosts'], local.usableHosts))],
        ['کلاس IP', get(['ipClass', 'class'], local.ipClass)],
        ['نوع آدرس', (get(['isPrivate', 'private'], local.isPrivate)) ? 'خصوصی (Private)' : 'عمومی (Public)'],
        ['نشانی CIDR', ip + '/' + cidr],
      ];
      $('#snOut', c).innerHTML = '<div class="table-wrap"><table class="table"><tbody>'
        + rows.map(([k, v]) => `<tr><td style="width:260px">${esc(k)}</td><td class="mono"><b>${esc(str(v))}</b></td>
            <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(str(v))}">📋</button></td></tr>`).join('')
        + '</tbody></table></div>';
      bindCommon($('#snOut', c));
    };
    $('#snIp', c).addEventListener('input', debounce(() => run(), 200));
    $('#snCidr', c).addEventListener('input', debounce(() => run(), 200));
    $('#snMask', c).addEventListener('input', debounce(() => run('mask'), 300));
    run(); bindCommon(c);
  },
});

defTool({
  id: 'chmod-calculator', titleFa: 'ماشین‌حساب chmod', icon: '🛡️', category: 'شبکه و سیستم',
  descFa: 'مجوزهای فایل لینوکس را با چک‌باکس بسازید و معادل عددی و نمادین بگیرید.',
  keywords: 'chmod permission linux مجوز فایل لینوکس',
  render(c) {
    const groups = [['owner', 'مالک (Owner)'], ['group', 'گروه (Group)'], ['others', 'دیگران (Others)']];
    const perms = [['read', 'خواندن r', 4], ['write', 'نوشتن w', 2], ['execute', 'اجرا x', 1]];
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="chmod-grid">
        <span></span>${perms.map(([, label]) => `<span class="chmod-head">${label}</span>`).join('')}
        ${groups.map(([g, label]) => `<span class="chmod-head" style="text-align:start">${label}</span>`
          + perms.map(([p]) => `<span class="chmod-cell"><input type="checkbox" data-chmod="${g}-${p}" aria-label="${label} ${p}"></span>`).join('')
        ).join('')}
      </div>
      <div class="grid-3 mt" style="text-align:center">
        <div class="stat-card"><div class="stat-num mono" id="chmodOctal">755</div><div class="stat-label">عدد اکتال</div></div>
        <div class="stat-card"><div class="stat-num mono" id="chmodSymbolic" style="font-size:1.35rem">rwxr-xr-x</div><div class="stat-label">نمادین</div></div>
        <div class="stat-card"><div class="stat-num mono" id="chmodBinary" style="font-size:1.1rem">111101101</div><div class="stat-label">باینری</div></div>
      </div>
      ${outputHead('دستور chmod', 'chmodCmd')}
      <pre class="output" id="chmodCmd"></pre>
      <hr style="border:none;border-top:1px solid var(--border-soft);margin:20px 0">
      <h3>تجزیه مجوز موجود</h3>
      <div class="row gap wrap">
        <input class="input mono" id="chmodParseIn" spellcheck="false" placeholder="755 یا rwxr-xr-x" style="max-width:260px">
        <button class="btn btn-sm" id="chmodParseBtn">اعمال روی جدول</button>
      </div>
      ${errBox('chmodErr')}
    </div>`;
    const state755 = { owner: [1, 1, 1], group: [1, 0, 1], others: [1, 0, 1] };
    groups.forEach(([g]) => perms.forEach(([p], i) => {
      $(`[data-chmod="${g}-${p}"]`, c).checked = !!state755[g][i];
    }));
    const run = () => {
      const bits = {};
      groups.forEach(([g]) => { bits[g] = perms.map(([p]) => $(`[data-chmod="${g}-${p}"]`, c).checked); });
      let r = call('chmodCalc', bits);
      if (r === undefined) r = call('chmodCalc',
        groups.map(([g]) => bits[g].reduce((s, on, i) => s + (on ? perms[i][2] : 0), 0)).join(''));
      const octal = groups.map(([g]) => bits[g].reduce((s, on, i) => s + (on ? perms[i][2] : 0), 0)).join('');
      const symbolic = groups.map(([g]) => bits[g].map((on, i) => on ? 'rwx'[i] : '-').join('')).join('');
      $('#chmodOctal', c).textContent = str(pick(r, ['octal', 'numeric', 'mode']) ?? octal);
      $('#chmodSymbolic', c).textContent = str(pick(r, ['symbolic', 'string']) ?? symbolic);
      $('#chmodBinary', c).textContent = groups.map(([g]) => bits[g].map((on) => on ? 1 : 0).join('')).join(' ');
      $('#chmodCmd', c).textContent = 'chmod ' + $('#chmodOctal', c).textContent + ' filename';
    };
    $$('[data-chmod]', c).forEach((box) => box.addEventListener('change', run));
    $('#chmodParseBtn', c).addEventListener('click', () => {
      const v = $('#chmodParseIn', c).value.trim();
      setError($('#chmodErr', c), '');
      let parsed = call('chmodParse', v);
      let bitsArr = null;
      if (isObj(parsed)) {
        const src = pick(parsed, ['permissions', 'bits']) || parsed;
        bitsArr = groups.map(([g]) => {
          const gv = src[g];
          if (Array.isArray(gv)) return gv.map(Boolean);
          if (isObj(gv)) return perms.map(([p]) => !!gv[p]);
          if (typeof gv === 'number') return [4, 2, 1].map((n) => !!(gv & n));
          return null;
        });
        if (bitsArr.some((x) => !x)) bitsArr = null;
      }
      if (!bitsArr) {
        if (/^[0-7]{3,4}$/.test(v)) {
          bitsArr = v.slice(-3).split('').map((d) => [4, 2, 1].map((n) => !!(Number(d) & n)));
        } else if (/^[rwx-]{9}$/.test(v)) {
          bitsArr = [0, 1, 2].map((g) => [0, 1, 2].map((i) => v[g * 3 + i] !== '-'));
        }
      }
      if (!bitsArr) { setError($('#chmodErr', c), 'مجوز نامعتبر است؛ نمونه: 755 یا rwxr-xr-x'); return; }
      groups.forEach(([g], gi) => perms.forEach(([p], pi) => {
        $(`[data-chmod="${g}-${p}"]`, c).checked = bitsArr[gi][pi];
      }));
      run();
    });
    run(); bindCommon(c);
  },
});

defTool({
  id: 'base-converter', titleFa: 'مبدل مبنای اعداد', icon: '🔟', category: 'شبکه و سیستم',
  descFa: 'تبدیل بین مبناهای ۲، ۸، ۱۰، ۱۶ و هر مبنای دلخواه.',
  keywords: 'base convert binary hex octal decimal مبنا باینری هگز',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <label class="field" style="flex:2;min-width:200px;margin:0"><span class="field-label">عدد ورودی</span>
          <input class="input mono" id="baseIn" spellcheck="false" value="255"></label>
        <label class="field" style="flex:1;min-width:140px;margin:0"><span class="field-label">مبنای ورودی</span>
          <select class="select" id="baseFrom">
            <option value="2">۲ — باینری</option><option value="8">۸ — اکتال</option>
            <option value="10" selected>۱۰ — دهدهی</option><option value="16">۱۶ — هگز</option>
          </select></label>
      </div>
      ${errBox('baseErr')}
      <div id="baseOut" class="mt"></div>
    </div>`;
    const run = () => {
      const raw = $('#baseIn', c).value.trim().replace(/^0[xXbBoO]/, '');
      const from = Number($('#baseFrom', c).value);
      setError($('#baseErr', c), '');
      if (!raw) { $('#baseOut', c).innerHTML = ''; return; }
      const dec = parseInt(raw, from);
      if (isNaN(dec) || ![...raw].every((ch) => parseInt(ch, 36) < from)) {
        setError($('#baseErr', c), `عدد «${raw}» در مبنای ${faNum(from)} معتبر نیست.`);
        $('#baseOut', c).innerHTML = ''; return;
      }
      const bases = [[2, 'باینری (Binary)'], [8, 'اکتال (Octal)'], [10, 'دهدهی (Decimal)'], [16, 'هگزادسیمال (Hex)'], [32, 'مبنای ۳۲'], [36, 'مبنای ۳۶']];
      $('#baseOut', c).innerHTML = '<div class="table-wrap"><table class="table"><tbody>'
        + bases.map(([b, label]) => {
          let v = call('baseConvert', raw, from, b);
          if (v === undefined) v = call('baseConvert', dec, 10, b);
          v = (v !== undefined && !isObj(v)) ? str(v) : dec.toString(b).toUpperCase();
          return `<tr><td style="width:220px">${esc(label)}</td><td class="mono"><b>${esc(v)}</b></td>
            <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(v)}">📋</button></td></tr>`;
        }).join('') + '</tbody></table></div>';
      bindCommon($('#baseOut', c));
    };
    $('#baseIn', c).addEventListener('input', debounce(run, 150));
    $('#baseFrom', c).addEventListener('change', run);
    run(); bindCommon(c);
  },
});

defTool({
  id: 'bytes-converter', titleFa: 'مبدل حجم داده', icon: '💾', category: 'شبکه و سیستم',
  descFa: 'تبدیل بین بایت، کیلوبایت، مگابایت، گیگابایت و واحدهای باینری.',
  keywords: 'bytes convert kb mb gb حجم بایت',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="row gap wrap">
        <label class="field" style="flex:2;min-width:180px;margin:0"><span class="field-label">مقدار</span>
          <input class="input mono" id="bytesIn" type="number" min="0" value="1536"></label>
        <label class="field" style="flex:1;min-width:150px;margin:0"><span class="field-label">واحد</span>
          <select class="select" id="bytesUnit">
            <option value="B">بایت (B)</option><option value="KB" selected>کیلوبایت (KB)</option>
            <option value="MB">مگابایت (MB)</option><option value="GB">گیگابایت (GB)</option>
            <option value="TB">ترابایت (TB)</option><option value="KiB">کیبی‌بایت (KiB)</option>
            <option value="MiB">مبی‌بایت (MiB)</option><option value="GiB">گیبی‌بایت (GiB)</option>
          </select></label>
      </div>
      <div id="bytesOut" class="mt"></div>
    </div>`;
    const units = [['B', 1], ['KB', 1e3], ['MB', 1e6], ['GB', 1e9], ['TB', 1e12], ['PB', 1e15],
      ['KiB', 1024], ['MiB', 1024 ** 2], ['GiB', 1024 ** 3], ['TiB', 1024 ** 4]];
    const fmt = (n) => n >= 100 ? n.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : n.toPrecision(6).replace(/\.?0+$/, '');
    const run = () => {
      const value = Number($('#bytesIn', c).value);
      const unit = $('#bytesUnit', c).value;
      if (isNaN(value) || value < 0) { $('#bytesOut', c).innerHTML = '<p class="error-text">عدد معتبر و نامنفی وارد کنید.</p>'; return; }
      const factor = (units.find(([u]) => u === unit) || ['B', 1])[1];
      const bytes = value * factor;
      let converted = call('bytesConvert', bytes);
      const human = converted !== undefined
        ? str(pick(converted, ['human', 'formatted', 'text']) ?? (typeof converted === 'string' ? converted : ''))
        : '';
      $('#bytesOut', c).innerHTML = (human ? `<div class="result-box mb" style="text-align:center;font-size:1.15rem">📦 <b class="mono">${esc(human)}</b></div>` : '')
        + '<div class="table-wrap"><table class="table"><tbody>'
        + units.map(([u, f]) => `<tr><td style="width:140px"><span class="badge">${u}</span></td>
            <td class="mono">${fmt(bytes / f)} ${u}</td>
            <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${fmt(bytes / f)} ${u}">📋</button></td></tr>`).join('')
        + `<tr><td><span class="badge">bit</span></td><td class="mono">${fmt(bytes * 8)} bit</td><td></td></tr>`
        + '</tbody></table></div>'
        + '<p class="muted small mt-sm">واحدهای KB/MB دهدهی (۱۰۰۰) و KiB/MiB باینری (۱۰۲۴) هستند.</p>';
      bindCommon($('#bytesOut', c));
    };
    $('#bytesIn', c).addEventListener('input', debounce(run, 150));
    $('#bytesUnit', c).addEventListener('change', run);
    run(); bindCommon(c);
  },
});

defTool({
  id: 'device-info', titleFa: 'اطلاعات دستگاه و مرورگر', icon: '💻', category: 'شبکه و سیستم',
  descFa: 'مشخصات صفحه، مرورگر، سخت‌افزار و اتصال شما — همه داخل مرورگر خوانده می‌شود.',
  keywords: 'device info browser screen user agent اطلاعات دستگاه مرورگر',
  render(c) {
    const nav = navigator, scr = screen;
    const conn = nav.connection || {};
    const rows = [
      ['User Agent', nav.userAgent],
      ['پلتفرم', nav.platform || '—'],
      ['زبان مرورگر', nav.language + (nav.languages ? '  (' + nav.languages.join(', ') + ')' : '')],
      ['وضوح صفحه', `${scr.width} × ${scr.height}`],
      ['فضای قابل استفاده', `${scr.availWidth} × ${scr.availHeight}`],
      ['اندازه پنجره', `${innerWidth} × ${innerHeight}`],
      ['نسبت پیکسل (DPR)', String(devicePixelRatio || 1)],
      ['عمق رنگ', scr.colorDepth + ' بیت'],
      ['جهت صفحه', (scr.orientation && scr.orientation.type) || '—'],
      ['هسته‌های پردازنده', nav.hardwareConcurrency ? faNum(nav.hardwareConcurrency) + ' هسته' : 'نامشخص'],
      ['حافظه دستگاه', nav.deviceMemory ? 'حدود ' + faNum(nav.deviceMemory) + ' گیگابایت' : 'نامشخص'],
      ['وضعیت اتصال', nav.onLine ? 'آنلاین 🟢' : 'آفلاین 🔴'],
      ['نوع اتصال', conn.effectiveType || 'نامشخص'],
      ['سرعت تقریبی دانلود', conn.downlink ? conn.downlink + ' Mbps' : 'نامشخص'],
      ['کوکی فعال', nav.cookieEnabled ? 'بله' : 'خیر'],
      ['لمسی بودن', ('ontouchstart' in window || nav.maxTouchPoints > 0) ? `بله (${faNum(nav.maxTouchPoints)} نقطه)` : 'خیر'],
      ['منطقه زمانی', Intl.DateTimeFormat().resolvedOptions().timeZone || '—'],
      ['تم سیستم', matchMedia('(prefers-color-scheme: dark)').matches ? 'تیره 🌙' : 'روشن ☀️'],
      ['پشتیبانی WebGL', (() => { try { return document.createElement('canvas').getContext('webgl') ? 'بله' : 'خیر'; } catch (e) { return 'خیر'; } })()],
      ['ذخیره‌سازی محلی', (() => { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return 'فعال'; } catch (e) { return 'غیرفعال'; } })()],
    ];
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="table-wrap" style="max-height:none"><table class="table"><tbody>
      ${rows.map(([k, v]) => `<tr><td style="width:230px"><b>${esc(k)}</b></td>
        <td class="mono" style="word-break:break-all">${esc(str(v))}</td>
        <td style="width:70px"><button class="btn btn-ghost btn-sm" data-copy-text="${esc(str(v))}">📋</button></td></tr>`).join('')}
      </tbody></table></div>
      <div class="toolbar mt">
        <button class="btn btn-sm" id="devCopyAll">📋 کپی همه به‌صورت JSON</button>
        <span class="muted small" id="devBattery"></span>
      </div>
    </div>`;
    $('#devCopyAll', c).addEventListener('click', () =>
      copyText(JSON.stringify(Object.fromEntries(rows), null, 2)));
    if (nav.getBattery) nav.getBattery().then((b) => {
      const el = $('#devBattery', c);
      if (el) el.textContent = `🔋 باتری: ${faNum(Math.round(b.level * 100))}٪ ${b.charging ? '(در حال شارژ)' : ''}`;
    }).catch(() => {});
    bindCommon(c);
  },
});

/* ---------- مرجع ---------- */
function referenceTool(c, toolDef, opts) {
  const data = opts.data();
  c.innerHTML = toolHead(toolDef) + `<div class="panel">
    <input class="search-input" id="refSearch" type="search" placeholder="${esc(opts.placeholder)}" aria-label="جست‌وجو">
    <p class="muted small mt-sm" id="refCount"></p>
    <div class="table-wrap mt-sm"><table class="table">
      <thead><tr>${opts.columns.map((col) => `<th>${esc(col)}</th>`).join('')}</tr></thead>
      <tbody id="refBody"></tbody>
    </table></div>
  </div>`;
  const render = (q) => {
    const query = q.trim().toLowerCase();
    const filtered = query
      ? data.filter((row) => opts.searchText(row).toLowerCase().includes(query))
      : data;
    $('#refCount', c).textContent = `${faNum(filtered.length)} مورد از ${faNum(data.length)} مورد`;
    $('#refBody', c).innerHTML = filtered.length
      ? filtered.slice(0, 400).map((row) => '<tr>' + opts.cells(row).map((cell) => `<td>${cell}</td>`).join('') + '</tr>').join('')
      : `<tr><td colspan="${opts.columns.length}" class="muted" style="text-align:center;padding:28px">موردی پیدا نشد 🔍</td></tr>`;
    bindCommon($('#refBody', c));
  };
  $('#refSearch', c).addEventListener('input', debounce((e) => render(e.target.value), 120));
  render('');
  bindCommon(c);
}
const FALLBACK_HTTP = [
  [200, 'OK', 'درخواست موفق بود'], [201, 'Created', 'منبع جدید ساخته شد'], [204, 'No Content', 'موفق، بدون بدنه پاسخ'],
  [301, 'Moved Permanently', 'انتقال دائمی'], [302, 'Found', 'انتقال موقت'], [304, 'Not Modified', 'تغییر نکرده (کش)'],
  [400, 'Bad Request', 'درخواست نامعتبر'], [401, 'Unauthorized', 'نیاز به احراز هویت'], [403, 'Forbidden', 'دسترسی ممنوع'],
  [404, 'Not Found', 'پیدا نشد'], [405, 'Method Not Allowed', 'متد مجاز نیست'], [409, 'Conflict', 'تعارض وضعیت'],
  [422, 'Unprocessable Entity', 'داده قابل پردازش نیست'], [429, 'Too Many Requests', 'درخواست بیش از حد'],
  [500, 'Internal Server Error', 'خطای داخلی سرور'], [502, 'Bad Gateway', 'دروازه نامعتبر'],
  [503, 'Service Unavailable', 'سرویس در دسترس نیست'], [504, 'Gateway Timeout', 'اتمام زمان دروازه'],
].map(([code, title, desc]) => ({ code, title, desc }));
defTool({
  id: 'http-codes', titleFa: 'کدهای وضعیت HTTP', icon: '🚦', category: 'مرجع',
  descFa: 'مرجع قابل جست‌وجوی کدهای وضعیت HTTP با توضیح فارسی.',
  keywords: 'http status codes 404 500 کد وضعیت',
  render(c) {
    referenceTool(c, this, {
      placeholder: 'جست‌وجو: 404 یا Not Found یا خطا…',
      columns: ['کد', 'عنوان', 'توضیح', 'دسته'],
      data() {
        const raw = asArray(D().httpCodes);
        const list = raw.length ? raw : FALLBACK_HTTP;
        return list.map((h) => ({
          code: pick(h, ['code', 'status', 'number']) ?? h,
          title: pick(h, ['title', 'name', 'text', 'message']) || '',
          desc: pick(h, ['desc', 'description', 'fa', 'descriptionFa']) || '',
          cat: pick(h, ['category', 'group', 'type']) || '',
        })).filter((h) => h.code);
      },
      searchText: (h) => `${h.code} ${h.title} ${h.desc} ${h.cat}`,
      cells: (h) => {
        const code = Number(h.code);
        const cat = h.cat || (code < 200 ? 'اطلاعاتی' : code < 300 ? 'موفقیت' : code < 400 ? 'هدایت' : code < 500 ? 'خطای کلاینت' : 'خطای سرور');
        const color = code < 300 ? 'badge-green' : code < 400 ? 'badge-accent' : '';
        return [`<span class="badge ${color} mono" style="font-size:.95rem">${esc(str(h.code))}</span>`,
          `<span class="mono">${esc(h.title)}</span>`, esc(h.desc), esc(cat)];
      },
    });
  },
});

defTool({
  id: 'mime-types', titleFa: 'انواع MIME', icon: '📎', category: 'مرجع',
  descFa: 'مرجع قابل جست‌وجوی پسوند فایل‌ها و نوع MIME آن‌ها.',
  keywords: 'mime type extension content-type پسوند فایل',
  render(c) {
    referenceTool(c, this, {
      placeholder: 'جست‌وجو: png یا application/json یا تصویر…',
      columns: ['پسوند', 'نوع MIME', 'توضیح', ''],
      data() {
        const raw = D().mimeTypes;
        let list = [];
        if (Array.isArray(raw)) list = raw;
        else if (isObj(raw)) list = Object.entries(raw).map(([k, v]) =>
          typeof v === 'string' ? { ext: k, type: v } : { ext: k, ...v });
        if (!list.length) list = [
          ['html', 'text/html'], ['css', 'text/css'], ['js', 'text/javascript'], ['json', 'application/json'],
          ['png', 'image/png'], ['jpg', 'image/jpeg'], ['svg', 'image/svg+xml'], ['gif', 'image/gif'],
          ['webp', 'image/webp'], ['pdf', 'application/pdf'], ['zip', 'application/zip'], ['mp3', 'audio/mpeg'],
          ['mp4', 'video/mp4'], ['txt', 'text/plain'], ['md', 'text/markdown'], ['xml', 'application/xml'],
          ['csv', 'text/csv'], ['woff2', 'font/woff2'], ['ico', 'image/x-icon'], ['wasm', 'application/wasm'],
        ].map(([ext, type]) => ({ ext, type }));
        return list.map((m) => ({
          ext: str(pick(m, ['ext', 'extension', 'name']) ?? '').replace(/^\./, ''),
          type: str(pick(m, ['type', 'mime', 'mimeType', 'value', 'contentType']) ?? ''),
          desc: str(pick(m, ['desc', 'description', 'fa']) ?? ''),
        })).filter((m) => m.ext || m.type);
      },
      searchText: (m) => `${m.ext} ${m.type} ${m.desc}`,
      cells: (m) => [`<span class="badge mono">.${esc(m.ext)}</span>`,
        `<span class="mono">${esc(m.type)}</span>`, esc(m.desc),
        `<button class="btn btn-ghost btn-sm" data-copy-text="${esc(m.type)}">📋 کپی</button>`],
    });
  },
});

/* ---------- تولیدکننده / گیت ---------- */
defTool({
  id: 'git-builder', titleFa: 'سازنده دستور Git', icon: '🌿', category: 'تولیدکننده',
  descFa: 'عملیات موردنظر را انتخاب کنید تا دستور دقیق Git ساخته شود.',
  keywords: 'git command دستور گیت کامیت برنچ',
  render(c) {
    const actions = [
      ['clone', 'کلون کردن مخزن', [['url', 'آدرس مخزن', 'https://github.com/user/repo.git']]],
      ['init', 'ساخت مخزن جدید', [['name', 'نام پوشه (اختیاری)', 'my-project']]],
      ['status', 'وضعیت فایل‌ها', []],
      ['add', 'افزودن فایل به استیج', [['files', 'فایل‌ها', '.']]],
      ['commit', 'کامیت کردن', [['message', 'پیام کامیت', 'feat: add new feature']]],
      ['push', 'پوش کردن', [['remote', 'ریموت', 'origin'], ['branch', 'برنچ', 'main']]],
      ['pull', 'پول کردن', [['remote', 'ریموت', 'origin'], ['branch', 'برنچ', 'main']]],
      ['branch-create', 'ساخت برنچ جدید', [['branch', 'نام برنچ', 'feature/login']]],
      ['checkout', 'رفتن به برنچ/کامیت', [['target', 'برنچ یا کامیت', 'main']]],
      ['merge', 'ادغام برنچ', [['branch', 'برنچی که ادغام می‌شود', 'feature/login']]],
      ['log', 'تاریخچه کامیت‌ها', [['count', 'تعداد', '10']]],
      ['diff', 'دیدن تغییرات', [['file', 'فایل (اختیاری)', '']]],
      ['stash', 'ذخیره موقت تغییرات', [['message', 'توضیح (اختیاری)', 'work in progress']]],
      ['reset-soft', 'برگرداندن کامیت (نرم)', [['count', 'تعداد کامیت', '1']]],
      ['reset-hard', 'برگرداندن کامیت (سخت ⚠️)', [['count', 'تعداد کامیت', '1']]],
      ['remote-add', 'افزودن ریموت', [['name', 'نام ریموت', 'origin'], ['url', 'آدرس', 'https://github.com/user/repo.git']]],
      ['tag', 'ساخت تگ نسخه', [['version', 'نسخه', 'v1.0.0'], ['message', 'پیام', 'Release 1.0.0']]],
      ['rebase', 'ریبیس روی برنچ', [['branch', 'برنچ پایه', 'main']]],
      ['cherry-pick', 'چری‌پیک کامیت', [['hash', 'هش کامیت', 'abc1234']]],
      ['undo-file', 'برگرداندن تغییرات یک فایل', [['file', 'فایل', 'src/app.js']]],
    ];
    c.innerHTML = toolHead(this) + `<div class="panel">
      <label class="field"><span class="field-label">عملیات</span>
        <select class="select" id="gitAction">${actions.map(([v, l]) => `<option value="${v}">${esc(l)}</option>`).join('')}</select></label>
      <div id="gitParams"></div>
      ${outputHead('دستور Git', 'gitOut')}
      <pre class="output" id="gitOut" style="font-size:1.02rem"></pre>
      <p class="muted small" id="gitExplain"></p>
    </div>`;
    const localCommand = (action, p) => {
      switch (action) {
        case 'clone': return 'git clone ' + (p.url || '<url>');
        case 'init': return 'git init' + (p.name ? ' ' + p.name : '');
        case 'status': return 'git status';
        case 'add': return 'git add ' + (p.files || '.');
        case 'commit': return `git commit -m "${p.message || 'commit message'}"`;
        case 'push': return `git push ${p.remote || 'origin'} ${p.branch || 'main'}`;
        case 'pull': return `git pull ${p.remote || 'origin'} ${p.branch || 'main'}`;
        case 'branch-create': return 'git checkout -b ' + (p.branch || 'new-branch');
        case 'checkout': return 'git checkout ' + (p.target || 'main');
        case 'merge': return 'git merge ' + (p.branch || 'branch');
        case 'log': return 'git log --oneline -n ' + (p.count || 10);
        case 'diff': return 'git diff' + (p.file ? ' ' + p.file : '');
        case 'stash': return 'git stash push' + (p.message ? ` -m "${p.message}"` : '');
        case 'reset-soft': return 'git reset --soft HEAD~' + (p.count || 1);
        case 'reset-hard': return 'git reset --hard HEAD~' + (p.count || 1);
        case 'remote-add': return `git remote add ${p.name || 'origin'} ${p.url || '<url>'}`;
        case 'tag': return `git tag -a ${p.version || 'v1.0.0'} -m "${p.message || 'release'}"`;
        case 'rebase': return 'git rebase ' + (p.branch || 'main');
        case 'cherry-pick': return 'git cherry-pick ' + (p.hash || '<hash>');
        case 'undo-file': return 'git checkout -- ' + (p.file || '<file>');
        default: return 'git ' + action;
      }
    };
    const renderParams = () => {
      const [action, label, params] = actions.find(([v]) => v === $('#gitAction', c).value);
      $('#gitParams', c).innerHTML = params.map(([key, plabel, ph]) =>
        `<label class="field"><span class="field-label">${esc(plabel)}</span>
           <input class="input mono" data-git-param="${key}" spellcheck="false" placeholder="${esc(ph)}" value="${esc(ph)}"></label>`).join('');
      $$('[data-git-param]', c).forEach((i) => i.addEventListener('input', debounce(run, 120)));
      $('#gitExplain', c).textContent = 'عملیات: ' + label;
      run();
    };
    const run = () => {
      const action = $('#gitAction', c).value;
      const params = {};
      $$('[data-git-param]', c).forEach((i) => { params[i.dataset.gitParam] = i.value.trim(); });
      let cmd = call('gitCommand', action, params);
      if (cmd === undefined) cmd = call('gitCommand', action, ...Object.values(params));
      $('#gitOut', c).textContent = (cmd !== undefined && typeof cmd === 'string' && cmd.trim())
        ? cmd : localCommand(action, params);
    };
    $('#gitAction', c).addEventListener('change', renderParams);
    renderParams(); bindCommon(c);
  },
});

defTool({
  id: 'gitignore-generator', titleFa: 'سازنده .gitignore', icon: '🙈', category: 'تولیدکننده',
  descFa: 'قالب‌های آماده را انتخاب کنید و فایل .gitignore بسازید.',
  keywords: 'gitignore generate قالب گیت ایگنور',
  render(c) {
    const templates = asArray(D().gitignoreTemplates).map((t) => ({
      name: str(pick(t, ['name', 'title', 'label']) ?? 'قالب'),
      content: str(pick(t, ['content', 'value', 'template', 'body']) ?? ''),
    })).filter((t) => t.content);
    const fallback = [
      { name: 'Node', content: 'node_modules/\nnpm-debug.log*\n.env\n.env.local\ndist/\nbuild/' },
      { name: 'Python', content: '__pycache__/\n*.py[cod]\n.venv/\nvenv/\n.env\n*.egg-info/' },
      { name: 'VS Code', content: '.vscode/\n*.code-workspace' },
      { name: 'macOS', content: '.DS_Store\n.AppleDouble\n.LSOverride' },
      { name: 'Windows', content: 'Thumbs.db\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/' },
      { name: 'React / Vite', content: 'node_modules/\ndist/\n.env.local\n*.local' },
      { name: 'Java', content: '*.class\ntarget/\n*.jar\n.gradle/' },
      { name: 'Go', content: '*.exe\n*.test\n*.out\nvendor/' },
    ];
    const list = templates.length ? templates : fallback;
    c.innerHTML = toolHead(this) + `<div class="panel">
      <p class="muted small">یک یا چند قالب انتخاب کنید؛ خروجی ترکیب همه آن‌هاست.</p>
      <div class="toolbar" id="giChips">${list.map((t, i) =>
        `<button class="chip" data-gi="${i}" aria-pressed="false">${esc(t.name)}</button>`).join('')}</div>
      <label class="field"><span class="field-label">موارد اضافه (هر خط یک مورد)</span>
        <textarea class="code-area" id="giExtra" rows="3" spellcheck="false" placeholder="*.log&#10;secrets.json"></textarea></label>
      ${outputHead('محتوای .gitignore', 'giOut')}
      <textarea class="code-area" id="giOut" rows="12" readonly spellcheck="false"></textarea>
      <div class="toolbar mt-sm">
        <button class="btn btn-primary btn-sm" id="giDownload">⬇ دانلود .gitignore</button>
        <span class="muted small" id="giInfo"></span>
      </div>
    </div>`;
    const selected = new Set();
    const run = () => {
      const parts = [...selected].sort((a, b) => a - b)
        .map((i) => '# ' + list[i].name + '\n' + list[i].content.trim());
      const extra = $('#giExtra', c).value.trim();
      if (extra) parts.push('# موارد اضافه\n' + extra);
      const out = parts.join('\n\n');
      $('#giOut', c).value = out;
      $('#giInfo', c).textContent = out ? `${faNum(out.split('\n').length)} خط` : 'قالبی انتخاب نشده است.';
    };
    $$('[data-gi]', c).forEach((chip) => chip.addEventListener('click', () => {
      const i = Number(chip.dataset.gi);
      if (selected.has(i)) selected.delete(i); else selected.add(i);
      chip.classList.toggle('active', selected.has(i));
      chip.setAttribute('aria-pressed', String(selected.has(i)));
      run();
    }));
    $('#giExtra', c).addEventListener('input', debounce(run, 150));
    $('#giDownload', c).addEventListener('click', () => {
      if (!$('#giOut', c).value) { toast('ابتدا قالبی انتخاب کنید.', 'error'); return; }
      download('.gitignore', $('#giOut', c).value + '\n');
    });
    const first = $('[data-gi="0"]', c); if (first) first.click();
    bindCommon(c);
  },
});

defTool({
  id: 'fake-data-generator', titleFa: 'تولید داده نمونه', icon: '👥', category: 'تولیدکننده',
  descFa: 'کاربر و داده جعلی برای تست بسازید و JSON یا CSV دانلود کنید.',
  keywords: 'fake data mock users test داده جعلی نمونه',
  render(c) {
    c.innerHTML = toolHead(this) + `<div class="panel">
      <div class="toolbar">
        <label class="flex gap-sm">تعداد رکورد
          <input class="input" id="fakeCount" type="number" min="1" max="500" value="10" style="width:110px"></label>
        <button class="btn btn-primary btn-sm" id="fakeGen">🎲 تولید</button>
        <span class="spacer"></span>
        <button class="btn btn-sm" id="fakeJson">⬇ JSON</button>
        <button class="btn btn-sm" id="fakeCsv">⬇ CSV</button>
        <button class="btn btn-ghost btn-sm" id="fakeCopy">📋 کپی JSON</button>
      </div>
      <div class="table-wrap"><table class="table" id="fakeTable"></table></div>
    </div>`;
    let current = [];
    const faNames = ['علی رضایی', 'سارا محمدی', 'رضا کریمی', 'مریم احمدی', 'حسین موسوی', 'زهرا صادقی', 'محمد حسینی', 'فاطمه نجفی', 'امیر تهرانی', 'نگار شیرازی'];
    const cities = ['تهران', 'شیراز', 'اصفهان', 'مشهد', 'تبریز', 'کرج', 'اهواز', 'قم'];
    const localFake = (n) => Array.from({ length: n }, (_, i) => {
      const name = faNames[Math.floor(Math.random() * faNames.length)];
      return {
        id: i + 1, name,
        email: 'user' + (1000 + Math.floor(Math.random() * 9000)) + '@example.com',
        age: 18 + Math.floor(Math.random() * 45),
        city: cities[Math.floor(Math.random() * cities.length)],
        phone: '09' + String(Math.floor(100000000 + Math.random() * 900000000)),
        active: Math.random() > 0.3,
      };
    });
    const generate = () => {
      const n = Math.min(500, Math.max(1, Number($('#fakeCount', c).value) || 10));
      let data = call('fakeData', n);
      if (data && !Array.isArray(data)) data = pick(data, ['users', 'data', 'records', 'items']);
      current = (Array.isArray(data) && data.length) ? data : localFake(n);
      const cols = [...new Set(current.flatMap((r) => isObj(r) ? Object.keys(r) : ['value']))].slice(0, 8);
      $('#fakeTable', c).innerHTML = '<thead><tr>' + cols.map((col) => `<th class="mono">${esc(col)}</th>`).join('') + '</tr></thead>'
        + '<tbody>' + current.slice(0, 100).map((r) => '<tr>' + cols.map((col) =>
          `<td>${esc(str(isObj(r) ? r[col] : r))}</td>`).join('') + '</tr>').join('') + '</tbody>';
      if (current.length > 100) toast(`نمایش ۱۰۰ رکورد اول از ${faNum(current.length)} رکورد`, 'info');
    };
    $('#fakeGen', c).addEventListener('click', generate);
    $('#fakeCount', c).addEventListener('change', generate);
    $('#fakeJson', c).addEventListener('click', () =>
      download('fake-data.json', JSON.stringify(current, null, 2), 'application/json;charset=utf-8'));
    $('#fakeCopy', c).addEventListener('click', () => copyText(JSON.stringify(current, null, 2)));
    $('#fakeCsv', c).addEventListener('click', () => {
      let csv = call('toCSV', current);
      if (csv === undefined || typeof csv !== 'string') {
        const cols = [...new Set(current.flatMap((r) => Object.keys(r)))];
        const cell = (v) => '"' + str(v).replace(/"/g, '""') + '"';
        csv = cols.join(',') + '\n' + current.map((r) => cols.map((col) => cell(r[col])).join(',')).join('\n');
      }
      download('fake-data.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8');
    });
    generate(); bindCommon(c);
  },
});

/* ============================================================
   Views: dashboard / tools grid / settings (+ registered views)
   ============================================================ */
const toolById = (id) => TOOLS.find((t) => t.id === id);
const MODULE_CARDS = [
  { view: 'playground', icon: '🎮', title: 'پلی‌گراند کد', desc: 'HTML، CSS و JS را زنده بنویسید و نتیجه را همان لحظه ببینید.' },
  { view: 'runner', icon: '▶️', title: 'اجرای جاوااسکریپت', desc: 'کد JS را با کنسول داخلی اجرا و خروجی را بررسی کنید.' },
  { view: 'visualizer', icon: '📊', title: 'ویژوالایزر الگوریتم', desc: 'مرتب‌سازی، جست‌وجو و مسیریابی را قدم‌به‌قدم تماشا کنید.' },
  { view: 'api', icon: '🌐', title: 'تست API', desc: 'درخواست HTTP بفرستید و پاسخ را با جزئیات ببینید.' },
  { view: 'snippets', icon: '✂️', title: 'اسنیپت‌ها', desc: 'کتابخانه قطعه‌کدهای آماده و کاربردی.' },
  { view: 'cheatsheets', icon: '📚', title: 'چیت‌شیت‌ها', desc: 'خلاصه‌های سریع Git، CSS، JS و بیشتر.' },
  { view: 'typing', icon: '⌨️', title: 'تست تایپ کد', desc: 'سرعت و دقت تایپ کد خود را بسنجید.' },
  { view: 'terminal', icon: '🖥️', title: 'ترمینال لینوکس', desc: 'شل شبیه‌سازی‌شده با فایل‌سیستم مجازی؛ دستورها را تمرین کنید.' },
  { view: 'git', icon: '🌿', title: 'شبیه‌ساز Git', desc: 'برنچ، کامیت و مرج را با گراف زنده یاد بگیرید.' },
  { view: 'python', icon: '🐍', title: 'اجرای پایتون', desc: 'زیرمجموعه آموزشی پایتون، مستقیم داخل مرورگر.' },
  { view: 'sql', icon: '🗄️', title: 'پلی‌گراند SQL', desc: 'روی جدول‌های نمونه کوئری بزنید؛ JOIN و GROUP BY هم دارد.' },
  { view: 'tools', icon: '🧰', title: 'همه ابزارها', desc: 'مجموعه کامل ابزارهای توسعه‌دهنده کدلند.' },
];
function toolCard(tool) {
  const fav = state.favorites.includes(tool.id);
  return `<a class="card tool-card" href="#/tool/${tool.id}">
    <button class="fav-star ${fav ? 'on' : ''}" data-fav="${tool.id}" aria-label="علاقه‌مندی ${esc(tool.titleFa)}">${fav ? '★' : '☆'}</button>
    <span class="tool-icon" aria-hidden="true">${tool.icon}</span>
    <h3>${esc(tool.titleFa)}</h3>
    <p>${esc(tool.descFa)}</p>
    <span class="badge tool-cat">${esc(tool.category)}</span>
  </a>`;
}
function renderDashboard(c) {
  const d = D();
  const snippetCount = countOf(d.snippets);
  const cheatCount = countOf(d.cheatsheets);
  const favTools = state.favorites.map(toolById).filter(Boolean);
  const recentTools = state.recent.map(toolById).filter(Boolean);
  c.innerHTML = `
  <section class="hero">
    <h1>به <span class="grad">کدلند</span> خوش آمدید 👋</h1>
    <p>پلتفرم فارسی ابزارهای توسعه‌دهنده؛ ${faNum(TOOLS.length)} ابزار کاربردی، پلی‌گراند کد، ویژوالایزر الگوریتم و کتابخانه اسنیپت — همه رایگان، سریع و داخل مرورگر شما (بدون ارسال داده به سرور).</p>
    <form class="hero-search" id="heroSearchForm">
      <input class="search-input" id="heroSearch" type="search" placeholder="دنبال چه ابزاری می‌گردید؟ مثلاً JWT یا رنگ…" aria-label="جست‌وجوی ابزار">
      <button class="btn btn-primary" type="submit">🔍 جست‌وجو</button>
    </form>
    <p class="muted small mt-sm">میانبر: <span class="kbd" dir="ltr">Ctrl+K</span> پالت فرمان را باز می‌کند.</p>
  </section>

  <div class="stats-row">
    <div class="stat-card"><div class="stat-num">${faNum(TOOLS.length)}</div><div class="stat-label">ابزار کاربردی</div></div>
    <div class="stat-card"><div class="stat-num">${faNum(snippetCount)}</div><div class="stat-label">اسنیپت آماده</div></div>
    <div class="stat-card"><div class="stat-num">${faNum(cheatCount)}</div><div class="stat-label">مدخل چیت‌شیت</div></div>
    <div class="stat-card"><div class="stat-num">${faNum(countOf(d.httpCodes) || FALLBACK_HTTP.length)}</div><div class="stat-label">کد وضعیت HTTP</div></div>
    <div class="stat-card"><div class="stat-num">${faNum(state.favorites.length)}</div><div class="stat-label">ابزار محبوب شما</div></div>
  </div>

  ${favTools.length ? `<h2 class="section-title">⭐ علاقه‌مندی‌های شما</h2>
    <div class="grid">${favTools.map(toolCard).join('')}</div>` : ''}

  ${recentTools.length ? `<h2 class="section-title">🕘 اخیراً استفاده‌شده</h2>
    <div class="grid">${recentTools.map(toolCard).join('')}</div>` : ''}

  <h2 class="section-title">🚀 بخش‌های اصلی</h2>
  <div class="launch-grid">
    ${MODULE_CARDS.map((m) => `<a class="card launch-card" href="#/${m.view}">
      <span class="launch-icon" aria-hidden="true">${m.icon}</span>
      <h3>${esc(m.title)}</h3><p>${esc(m.desc)}</p></a>`).join('')}
  </div>

  <h2 class="section-title">🗂️ دسته‌بندی ابزارها</h2>
  <div class="grid">
    ${CATS.map((cat) => {
      const n = TOOLS.filter((t) => t.category === cat.name).length;
      return `<a class="card cat-card" href="#/tools" data-cat-link="${esc(cat.name)}">
        <span class="cat-icon" aria-hidden="true">${cat.icon}</span>
        <h3>${esc(cat.name)}</h3><p>${faNum(n)} ابزار</p></a>`;
    }).join('')}
  </div>

  <h2 class="section-title">🔥 ابزارهای پرکاربرد</h2>
  <div class="grid">
    ${['json-formatter', 'jwt-decoder', 'regex-tester', 'password-generator', 'color-converter', 'cron-explainer']
      .map(toolById).filter(Boolean).map(toolCard).join('')}
  </div>`;
  $('#heroSearchForm', c).addEventListener('submit', (e) => {
    e.preventDefault();
    pendingToolQuery = $('#heroSearch', c).value.trim();
    navigate('tools');
  });
  $$('[data-cat-link]', c).forEach((a) => a.addEventListener('click', () => {
    pendingToolCategory = a.dataset.catLink;
  }));
  bindCommon(c);
}

let pendingToolQuery = '';
let pendingToolCategory = 'همه';
function renderTools(c) {
  c.innerHTML = `
    <h1>🧰 ابزارها</h1>
    <p class="muted">${faNum(TOOLS.length)} ابزار فارسی برای توسعه‌دهندگان؛ روی هر ابزار کلیک کنید تا باز شود. با ستاره ★ آن را به علاقه‌مندی‌ها اضافه کنید.</p>
    <div class="toolbar mt">
      <input class="search-input" id="toolsSearch" type="search" style="flex:1;min-width:220px"
        placeholder="جست‌وجو در ابزارها… (مثلاً: هش، رنگ، git)" value="${esc(pendingToolQuery)}" aria-label="جست‌وجو در ابزارها">
    </div>
    <div class="toolbar" id="toolsCats" role="tablist" aria-label="دسته‌بندی‌ها">
      ${['همه', '⭐ علاقه‌مندی‌ها', ...CATS.map((x) => x.name)].map((name) =>
        `<button class="chip ${name === pendingToolCategory ? 'active' : ''}" data-cat="${esc(name)}">${esc(name)}</button>`).join('')}
    </div>
    <div id="toolsGrid"></div>`;
  let query = pendingToolQuery.toLowerCase();
  let cat = pendingToolCategory;
  pendingToolQuery = ''; pendingToolCategory = 'همه';
  const normalize = (s) => s.toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک');
  const render = () => {
    const q = normalize(query.trim());
    let list = TOOLS.filter((t) => {
      const inCat = cat === 'همه' ? true
        : cat === '⭐ علاقه‌مندی‌ها' ? state.favorites.includes(t.id)
        : t.category === cat;
      const inQuery = !q || normalize(t.titleFa + ' ' + t.descFa + ' ' + t.keywords + ' ' + t.id).includes(q);
      return inCat && inQuery;
    });
    const grid = $('#toolsGrid', c);
    if (!list.length) {
      grid.innerHTML = `<div class="empty-state"><span class="empty-icon">🔍</span>
        ابزاری با این مشخصات پیدا نشد.<br><span class="small">عبارت دیگری امتحان کنید یا دسته‌بندی را عوض کنید.</span></div>`;
      return;
    }
    if (cat === 'همه' && !q) {
      // grouped by category, favorites first
      let html = '';
      const favs = list.filter((t) => state.favorites.includes(t.id));
      if (favs.length) html += `<h2 class="section-title">⭐ علاقه‌مندی‌ها</h2><div class="grid">${favs.map(toolCard).join('')}</div>`;
      for (const category of CATS) {
        const inCat = list.filter((t) => t.category === category.name);
        if (inCat.length)
          html += `<h2 class="section-title">${category.icon} ${esc(category.name)}</h2><div class="grid">${inCat.map(toolCard).join('')}</div>`;
      }
      grid.innerHTML = html;
    } else {
      grid.innerHTML = `<p class="muted small">${faNum(list.length)} ابزار</p><div class="grid">${list.map(toolCard).join('')}</div>`;
    }
    bindCommon(grid);
  };
  $('#toolsSearch', c).addEventListener('input', debounce((e) => { query = e.target.value; render(); }, 120));
  $$('[data-cat]', c).forEach((chip) => chip.addEventListener('click', () => {
    cat = chip.dataset.cat;
    $$('[data-cat]', c).forEach((x) => x.classList.toggle('active', x === chip));
    render();
  }));
  render();
  bindCommon(c);
}

function renderSettings(c) {
  c.innerHTML = `
    <h1>⚙️ تنظیمات</h1>
    <div class="panel">
      <h2>🎨 ظاهر</h2>
      <div class="row gap wrap">
        <span>تم فعلی: <b id="setThemeName">${state.theme === 'light' ? 'روشن ☀️' : 'تیره 🌙'}</b></span>
        <button class="btn btn-sm" id="setThemeToggle">تغییر تم</button>
        <button class="btn btn-ghost btn-sm install-btn" id="setInstall" ${deferredInstall ? '' : 'hidden'}>⬇ نصب کدلند روی دستگاه</button>
      </div>
    </div>
    <div class="panel">
      <h2>💾 داده‌های محلی</h2>
      <p class="muted">علاقه‌مندی‌ها، ابزارهای اخیر و تم شما فقط در همین مرورگر ذخیره می‌شود
        (<span class="mono">${LS_KEY}</span>). می‌توانید از آن نسخه پشتیبان بگیرید یا به دستگاه دیگری منتقل کنید.</p>
      <div class="stats-row">
        <div class="stat-card"><div class="stat-num">${faNum(state.favorites.length)}</div><div class="stat-label">علاقه‌مندی</div></div>
        <div class="stat-card"><div class="stat-num">${faNum(state.recent.length)}</div><div class="stat-label">ابزار اخیر</div></div>
      </div>
      <div class="toolbar mt">
        <button class="btn btn-primary btn-sm" id="setExport">⬇ خروجی گرفتن (JSON)</button>
        <button class="btn btn-sm" id="setImportBtn">⬆ وارد کردن از فایل</button>
        <input type="file" id="setImport" accept="application/json,.json" hidden>
        <span class="spacer"></span>
        <button class="btn btn-danger btn-sm" id="setReset">🗑️ پاک کردن همه داده‌ها</button>
      </div>
    </div>
    <div class="panel">
      <h2>⌨️ میانبرهای صفحه‌کلید</h2>
      <div class="table-wrap" style="max-height:none"><table class="table"><tbody>
        <tr><td><span class="kbd" dir="ltr">Ctrl + K</span></td><td>باز کردن پالت فرمان (جست‌وجوی سریع)</td></tr>
        <tr><td><span class="kbd" dir="ltr">↑</span> <span class="kbd" dir="ltr">↓</span></td><td>حرکت بین نتایج پالت فرمان</td></tr>
        <tr><td><span class="kbd" dir="ltr">Enter</span></td><td>باز کردن نتیجه انتخاب‌شده</td></tr>
        <tr><td><span class="kbd" dir="ltr">Esc</span></td><td>بستن پالت فرمان / منوی موبایل</td></tr>
        <tr><td><span class="kbd" dir="ltr">Alt + 1…9</span></td><td>رفتن سریع به بخش‌های اصلی</td></tr>
      </tbody></table></div>
    </div>
    <div class="panel">
      <h2>ℹ️ درباره کدلند</h2>
      <p><b>کدلند (CodeLand)</b> یک پلتفرم متن‌باز و فارسی برای توسعه‌دهندگان است:
        ${faNum(TOOLS.length)} ابزار کاربردی، پلی‌گراند کد، اجرای جاوااسکریپت، ویژوالایزر الگوریتم،
        تست API، اسنیپت‌ها، چیت‌شیت‌ها و تست تایپ کد.</p>
      <p class="muted">همه پردازش‌ها داخل مرورگر شما انجام می‌شود و هیچ داده‌ای به سرور ارسال نمی‌شود.
        کدلند به‌صورت PWA قابل نصب است و آفلاین هم کار می‌کند.</p>
      <p><a href="https://github.com/AhmadMuse12/codeland" target="_blank" rel="noopener">مشاهده در گیت‌هاب ↗</a></p>
    </div>`;
  $('#setThemeToggle', c).addEventListener('click', () => {
    toggleTheme();
    $('#setThemeName', c).textContent = state.theme === 'light' ? 'روشن ☀️' : 'تیره 🌙';
  });
  const installBtn = $('#setInstall', c);
  if (installBtn) installBtn.addEventListener('click', promptInstall);
  $('#setExport', c).addEventListener('click', () => {
    download('codeland-backup.json', JSON.stringify({
      app: 'codeland', version: 1, exportedAt: new Date().toISOString(), state,
    }, null, 2), 'application/json;charset=utf-8');
    toast('نسخه پشتیبان دانلود شد 💾');
  });
  $('#setImportBtn', c).addEventListener('click', () => $('#setImport', c).click());
  $('#setImport', c).addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    file.text().then((text) => {
      try {
        const parsed = JSON.parse(text);
        const incoming = parsed.state || parsed;
        if (!isObj(incoming)) throw new Error('bad');
        state = {
          ...defaultState,
          theme: incoming.theme === 'light' ? 'light' : 'dark',
          favorites: Array.isArray(incoming.favorites) ? incoming.favorites.filter((id) => toolById(id)) : [],
          recent: Array.isArray(incoming.recent) ? incoming.recent.filter((id) => toolById(id)) : [],
          ...Object.fromEntries(Object.entries(incoming).filter(([k]) => !['theme', 'favorites', 'recent'].includes(k))),
        };
        saveState(); applyTheme();
        toast('داده‌ها با موفقیت وارد شد ✅');
        renderSettings(c);
      } catch (err) {
        toast('فایل پشتیبان معتبر نیست.', 'error');
      }
    }).catch(() => toast('خواندن فایل ممکن نشد.', 'error'));
  });
  $('#setReset', c).addEventListener('click', () => {
    if (!confirm('همه داده‌های محلی کدلند (علاقه‌مندی‌ها، اخیرها و تنظیمات) پاک شود؟ این کار برگشت‌پذیر نیست.')) return;
    state = { ...defaultState };
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* ignore */ }
    saveState(); applyTheme();
    toast('همه داده‌ها پاک شد 🗑️', 'info');
    renderSettings(c);
  });
  bindCommon(c);
}

/* ============================================================
   Router (hash-based) + view registry
   ============================================================ */
const registeredViews = {}; // name -> renderFn(container, param)
let currentCleanup = null;
let currentView = '';
function registerView(name, renderFn) {
  if (typeof renderFn === 'function') registeredViews[name] = renderFn;
}
function navigate(view, param) {
  const hash = '#/' + view + (param ? '/' + encodeURIComponent(param) : '');
  if (location.hash === hash) route();
  else location.hash = hash;
}
function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [view, param] = raw.split('/');
  return { view: view || 'dashboard', param: param ? decodeURIComponent(param) : undefined };
}
function setActiveNav(view) {
  const navView = view === 'tool' ? 'tools' : view;
  $$('.nav-item').forEach((a) => a.classList.toggle('active', a.dataset.view === navView));
}
function closeSidebar() {
  $('#sidebar')?.classList.remove('open');
  const scrim = $('#sidebarScrim'); if (scrim) scrim.hidden = true;
  $('#hamburger')?.setAttribute('aria-expanded', 'false');
}
function route() {
  const { view, param } = parseHash();
  const container = $('#view');
  if (!container) return;
  if (typeof currentCleanup === 'function') {
    try { currentCleanup(); } catch (e) { /* ignore */ }
    currentCleanup = null;
  }
  currentView = view;
  setActiveNav(view);
  closeSidebar();
  container.innerHTML = '';
  let cleanup;
  try {
    if (view === 'dashboard') cleanup = renderDashboard(container);
    else if (view === 'tools') cleanup = renderTools(container);
    else if (view === 'settings') cleanup = renderSettings(container);
    else if (view === 'tool') {
      const tool = toolById(param);
      if (tool) {
        recordRecent(tool.id);
        document.title = tool.titleFa + ' | کدلند';
        cleanup = tool.render(container);
      } else {
        container.innerHTML = `<div class="empty-state"><span class="empty-icon">🧭</span>
          ابزاری با این نشانی پیدا نشد.<br><a class="btn btn-primary btn-sm mt" href="#/tools">مشاهده همه ابزارها</a></div>`;
      }
    } else if (registeredViews[view]) {
      cleanup = registeredViews[view](container, param);
    } else {
      container.innerHTML = `<div class="empty-state"><span class="empty-icon">🚧</span>
        این بخش هنوز آماده نیست یا نشانی اشتباه است.<br>
        <a class="btn btn-primary btn-sm mt" href="#/dashboard">بازگشت به داشبورد</a></div>`;
    }
  } catch (err) {
    console.error('[CodeLand] view error:', err);
    container.innerHTML = `<div class="empty-state"><span class="empty-icon">⛔</span>
      در نمایش این بخش خطایی رخ داد.<br><span class="small muted">${esc(err.message || '')}</span><br>
      <a class="btn btn-primary btn-sm mt" href="#/dashboard">بازگشت به داشبورد</a></div>`;
  }
  if (typeof cleanup === 'function') currentCleanup = cleanup;
  if (view !== 'tool') {
    const titles = { dashboard: 'کدلند | CodeLand', tools: 'ابزارها | کدلند', settings: 'تنظیمات | کدلند',
      playground: 'پلی‌گراند | کدلند', runner: 'اجرای JS | کدلند', api: 'تست API | کدلند',
      snippets: 'اسنیپت‌ها | کدلند', cheatsheets: 'چیت‌شیت | کدلند', typing: 'تست تایپ کد | کدلند',
      visualizer: 'ویژوالایزر | کدلند', terminal: 'ترمینال | کدلند', git: 'شبیه‌ساز Git | کدلند',
      python: 'اجرای پایتون | کدلند', sql: 'پلی‌گراند SQL | کدلند' };
    document.title = titles[view] || 'کدلند | CodeLand';
  }
  window.scrollTo({ top: 0 });
}

/* ============================================================
   Command palette (Ctrl+K)
   ============================================================ */
let paletteItems = [];
let paletteIndex = 0;
function paletteSource() {
  const views = [
    ['dashboard', 'داشبورد', '🏠', 'صفحه اصلی'], ['playground', 'پلی‌گراند', '🎮', 'ویرایش زنده HTML/CSS/JS'],
    ['runner', 'اجرای JS', '▶️', 'اجرای جاوااسکریپت'], ['tools', 'همه ابزارها', '🧰', 'فهرست ابزارها'],
    ['visualizer', 'ویژوالایزر', '📊', 'الگوریتم‌ها'], ['api', 'تست API', '🌐', 'درخواست HTTP'],
    ['snippets', 'اسنیپت‌ها', '✂️', 'قطعه‌کد آماده'], ['cheatsheets', 'چیت‌شیت', '📚', 'خلاصه‌های سریع'],
    ['typing', 'تست تایپ کد', '⌨️', 'سرعت تایپ'], ['settings', 'تنظیمات', '⚙️', 'تم و داده‌ها'],
    ['terminal', 'ترمینال لینوکس', '🖥️', 'شل و فایل‌سیستم مجازی'], ['git', 'شبیه‌ساز Git', '🌿', 'برنچ و مرج تصویری'],
    ['python', 'اجرای پایتون', '🐍', 'پایتون آموزشی در مرورگر'], ['sql', 'پلی‌گراند SQL', '🗄️', 'کوئری روی جدول نمونه'],
  ].map(([view, title, icon, desc]) => ({ kind: 'view', view, title, icon, desc, cat: 'بخش' }));
  const tools = TOOLS.map((t) => ({
    kind: 'tool', view: 'tool', param: t.id, title: t.titleFa, icon: t.icon,
    desc: t.descFa, cat: t.category, keywords: t.keywords + ' ' + t.id,
  }));
  return [...views, ...tools];
}
function fuzzyScore(query, text) {
  // subsequence match with bonus for consecutive / start matches
  let score = 0, ti = 0, streak = 0;
  const q = query.toLowerCase(), t = text.toLowerCase();
  for (let qi = 0; qi < q.length; qi++) {
    let found = -1;
    for (let i = ti; i < t.length; i++) if (t[i] === q[qi]) { found = i; break; }
    if (found === -1) return -1;
    streak = found === ti && qi > 0 ? streak + 1 : 0;
    score += 10 + streak * 6 - Math.min(9, found - ti);
    if (found === 0 || t[found - 1] === ' ') score += 8;
    ti = found + 1;
  }
  return score;
}
function renderPalette(query) {
  const list = $('#paletteList');
  const q = query.trim();
  const source = paletteSource();
  paletteItems = !q
    ? [...source.filter((i) => i.kind === 'view'),
       ...state.recent.map(toolById).filter(Boolean).map((t) => ({
         kind: 'tool', view: 'tool', param: t.id, title: t.titleFa, icon: t.icon, desc: 'اخیراً استفاده‌شده', cat: t.category,
       }))].slice(0, 12)
    : source.map((item) => ({
        item,
        score: Math.max(
          fuzzyScore(q, item.title),
          fuzzyScore(q, item.keywords || '') - 15,
          fuzzyScore(q, item.desc || '') - 25,
        ),
      })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 12).map((x) => x.item);
  paletteIndex = 0;
  list.innerHTML = paletteItems.length
    ? paletteItems.map((item, i) => `<li class="palette-item ${i === 0 ? 'selected' : ''}" role="option"
        aria-selected="${i === 0}" data-palette="${i}">
        <span class="p-icon" aria-hidden="true">${item.icon}</span>
        <span style="min-width:0"><span class="p-title">${esc(item.title)}</span><br>
        <span class="p-desc">${esc(item.desc)}</span></span>
        <span class="badge p-cat">${esc(item.cat)}</span></li>`).join('')
    : '<li class="palette-empty">نتیجه‌ای پیدا نشد 🔍</li>';
  $$('[data-palette]', list).forEach((li) => {
    li.addEventListener('click', () => openPaletteItem(Number(li.dataset.palette)));
    li.addEventListener('mousemove', () => selectPalette(Number(li.dataset.palette)));
  });
}
function selectPalette(i) {
  paletteIndex = i;
  $$('.palette-item').forEach((li, idx) => {
    li.classList.toggle('selected', idx === i);
    li.setAttribute('aria-selected', String(idx === i));
    if (idx === i) li.scrollIntoView({ block: 'nearest' });
  });
}
function openPaletteItem(i) {
  const item = paletteItems[i];
  if (!item) return;
  closePalette();
  navigate(item.view, item.param);
}
function openPalette(prefill = '') {
  const overlay = $('#paletteOverlay');
  overlay.hidden = false;
  const input = $('#paletteInput');
  input.value = prefill;
  renderPalette(prefill);
  setTimeout(() => input.focus(), 30);
}
function closePalette() { $('#paletteOverlay').hidden = true; }
const paletteIsOpen = () => !$('#paletteOverlay').hidden;

/* ============================================================
   Theme, PWA install, service worker
   ============================================================ */
function applyTheme() {
  document.documentElement.dataset.theme = state.theme === 'light' ? 'light' : 'dark';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = state.theme === 'light' ? '#f6f8fa' : '#0d1117';
  const btn = $('#themeToggle');
  if (btn) btn.textContent = state.theme === 'light' ? '☀️' : '🌙';
}
function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  saveState(); applyTheme();
  toast(state.theme === 'light' ? 'تم روشن فعال شد ☀️' : 'تم تیره فعال شد 🌙', 'info');
}
let deferredInstall = null;
function promptInstall() {
  if (!deferredInstall) { toast('نصب در این مرورگر در دسترس نیست؛ از منوی مرورگر «Add to Home Screen» را انتخاب کنید.', 'info'); return; }
  deferredInstall.prompt();
  deferredInstall.userChoice.then((choice) => {
    if (choice.outcome === 'accepted') toast('کدلند در حال نصب است 🎉');
    deferredInstall = null;
    $$('.install-btn').forEach((b) => { b.hidden = true; });
  }).catch(() => {});
}

/* ============================================================
   Public API for labs.js / viz.js
   ============================================================ */
window.CL = {
  registerView,
  addTool: defTool,
  toolHead,
  bindCommon,
  navigate,
  toast,
  copyText,
  esc,
  store,
  state,
  tools: TOOLS,
  openPalette,
  download,
  version: '2.0.0',
};

/* ============================================================
   Init (modules execute in document order before DOMContentLoaded,
   so labs/viz registrations are already in place here)
   ============================================================ */
document.addEventListener('DOMContentLoaded', () => {
  applyTheme();
  const badge = $('#toolsCountBadge');
  if (badge) badge.textContent = faNum(TOOLS.length);

  $('#themeToggle')?.addEventListener('click', toggleTheme);
  $('#searchTrigger')?.addEventListener('click', () => openPalette());
  $$('.install-btn').forEach((b) => b.addEventListener('click', promptInstall));

  // mobile sidebar drawer
  const hamburger = $('#hamburger'), sidebar = $('#sidebar'), scrim = $('#sidebarScrim');
  hamburger?.addEventListener('click', () => {
    const open = sidebar.classList.toggle('open');
    scrim.hidden = !open;
    hamburger.setAttribute('aria-expanded', String(open));
  });
  scrim?.addEventListener('click', closeSidebar);

  // command palette wiring
  const overlay = $('#paletteOverlay'), input = $('#paletteInput');
  overlay.addEventListener('click', (e) => { if (e.target === overlay) closePalette(); });
  input.addEventListener('input', () => renderPalette(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); selectPalette(Math.min(paletteItems.length - 1, paletteIndex + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); selectPalette(Math.max(0, paletteIndex - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); openPaletteItem(paletteIndex); }
    else if (e.key === 'Escape') closePalette();
  });

  // global shortcuts
  const quickViews = ['dashboard', 'playground', 'runner', 'tools', 'visualizer', 'api', 'snippets', 'cheatsheets', 'typing'];
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      paletteIsOpen() ? closePalette() : openPalette();
    } else if (e.key === 'Escape') {
      if (paletteIsOpen()) closePalette();
      closeSidebar();
    } else if (e.altKey && /^[1-9]$/.test(e.key)) {
      e.preventDefault();
      navigate(quickViews[Number(e.key) - 1]);
    }
  });

  window.addEventListener('hashchange', route);
  route();

  // PWA install prompt
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstall = e;
    $$('.install-btn').forEach((b) => { b.hidden = false; });
  });
  window.addEventListener('appinstalled', () => {
    deferredInstall = null;
    $$('.install-btn').forEach((b) => { b.hidden = true; });
    toast('کدلند نصب شد 🎉');
  });

  // service worker (offline support) — guarded, never fatal
  try {
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(() => { /* sw.js may not exist yet */ });
    }
  } catch (e) { /* ignore */ }
});
