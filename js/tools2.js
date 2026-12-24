/* ============================================================
   CodeLand «کدلند» — tools2.js
   ۲۲ ابزار جدید: توابع خالص (قابل تست در Node) + رابط کاربری فارسی.
   قرارداد با app.js: window.CL.addTool / toolHead / bindCommon /
   esc / toast / copyText / download — همه با گارد، تا فایل در Node
   هم بدون DOM قابل import باشد.
   ============================================================ */

const err = (m) => { throw new Error(m); };
const needStr = (v, name = 'ورودی') => { if (typeof v !== 'string') err(`${name} باید متن باشد.`); return v; };
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const escHtml = (s) => String(s ?? '').replace(/[&<>\"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
}[c]));
const faNum = (n) => Number(n || 0).toLocaleString('fa-IR');

/* ============================================================
   ۱) JSONPath — زیرمجموعه: $.a.b ، [n] ، [*] ، ..key ، [?(...)]
   ============================================================ */
function parseJsonPath(path) {
  needStr(path, 'مسیر JSONPath');
  const p = path.trim();
  if (!p.startsWith('$')) err('مسیر JSONPath باید با $ شروع شود؛ مثال: $.store.book[*].title');
  const steps = [];
  let i = 1;
  while (i < p.length) {
    if (p.startsWith('..', i)) {
      i += 2;
      if (p[i] === '*') { steps.push({ type: 'recursiveAll' }); i++; continue; }
      if (p[i] === '[') continue; // ..[n] → حلقهٔ بعدی bracket را می‌خواند با پرچم recursive
      const m = /^[A-Za-z_$][\w$]*/.exec(p.slice(i));
      if (!m) err(`بعد از .. نام کلید لازم است (موقعیت ${i}).`);
      steps.push({ type: 'recursive', key: m[0] });
      i += m[0].length;
      continue;
    }
    if (p[i] === '.') {
      i++;
      if (p[i] === '*') { steps.push({ type: 'wildcard' }); i++; continue; }
      const m = /^[A-Za-z_$][\w$]*/.exec(p.slice(i));
      if (!m) err(`نام کلید بعد از نقطه نامعتبر است (موقعیت ${i}).`);
      steps.push({ type: 'child', key: m[0] });
      i += m[0].length;
      continue;
    }
    if (p[i] === '[') {
      const close = findBracketClose(p, i);
      if (close < 0) err('کروشهٔ بسته‌نشده در مسیر JSONPath.');
      const inner = p.slice(i + 1, close).trim();
      steps.push(parseBracket(inner));
      i = close + 1;
      continue;
    }
    err(`نویسهٔ نامعتبر «${p[i]}» در مسیر JSONPath (موقعیت ${i}).`);
  }
  return steps;
}
function findBracketClose(p, start) {
  let depth = 0, quote = null;
  for (let i = start; i < p.length; i++) {
    const c = p[i];
    if (quote) { if (c === quote && p[i - 1] !== '\\') quote = null; continue; }
    if (c === "'" || c === '"') quote = c;
    else if (c === '[' || c === '(') depth++;
    else if (c === ']' || c === ')') { depth--; if (depth === 0) return i; }
  }
  return -1;
}
function parseBracket(inner) {
  if (inner === '*') return { type: 'wildcard' };
  if (/^-?\d+$/.test(inner)) return { type: 'index', index: parseInt(inner, 10) };
  if (/^-?\d+(\s*,\s*-?\d+)+$/.test(inner)) {
    return { type: 'union', indexes: inner.split(',').map((x) => parseInt(x, 10)) };
  }
  const q = /^(['"])(.*)\1$/.exec(inner);
  if (q) return { type: 'child', key: q[2] };
  if (/^(['"]).*\1(\s*,\s*(['"]).*\3)+$/.test(inner)) {
    const keys = [...inner.matchAll(/(['"])(.*?)\1/g)].map((m) => m[2]);
    return { type: 'unionKeys', keys };
  }
  if (inner.startsWith('?')) {
    let expr = inner.slice(1).trim();
    if (expr.startsWith('(') && expr.endsWith(')')) expr = expr.slice(1, -1).trim();
    return { type: 'filter', expr };
  }
  // برش آرایه [start:end]
  const slice = /^(-?\d*)\s*:\s*(-?\d*)$/.exec(inner);
  if (slice) return { type: 'slice', start: slice[1] === '' ? null : +slice[1], end: slice[2] === '' ? null : +slice[2] };
  err(`بخش [${inner}] در JSONPath پشتیبانی نمی‌شود.`);
}
function evalFilterExpr(expr, item) {
  // پشتیبانی: @.a.b OP value | @ OP value | @.a (وجود/درستی) | !@.a
  let e = expr.trim();
  let negate = false;
  if (e.startsWith('!')) { negate = true; e = e.slice(1).trim(); }
  const m = /^@((?:\.[A-Za-z_$][\w$]*|\[\s*-?\d+\s*\])*)\s*(==|!=|>=|<=|>|<|=~)?\s*(.*)$/.exec(e);
  if (!m) err(`عبارت فیلتر «${expr}» پشتیبانی نمی‌شود؛ مثال: @.price < 10`);
  let val = item;
  const segs = [...m[1].matchAll(/\.([A-Za-z_$][\w$]*)|\[\s*(-?\d+)\s*\]/g)];
  for (const s of segs) {
    if (val === null || typeof val !== 'object') { val = undefined; break; }
    val = s[1] !== undefined ? val[s[1]] : val[+s[2]];
  }
  const op = m[2], rhsRaw = (m[3] || '').trim();
  let result;
  if (!op) {
    result = val !== undefined && val !== false && val !== null;
  } else {
    let rhs;
    if (/^(['"]).*\1$/.test(rhsRaw)) rhs = rhsRaw.slice(1, -1);
    else if (/^-?\d+(\.\d+)?$/.test(rhsRaw)) rhs = parseFloat(rhsRaw);
    else if (rhsRaw === 'true') rhs = true;
    else if (rhsRaw === 'false') rhs = false;
    else if (rhsRaw === 'null') rhs = null;
    else err(`مقدار سمت راست فیلتر «${rhsRaw}» نامعتبر است.`);
    switch (op) {
      case '==': result = val === rhs; break;
      case '!=': result = val !== rhs; break;
      case '>': result = val > rhs; break;
      case '<': result = val < rhs; break;
      case '>=': result = val >= rhs; break;
      case '<=': result = val <= rhs; break;
      case '=~': result = typeof val === 'string' && new RegExp(String(rhs)).test(val); break;
      default: result = false;
    }
  }
  return negate ? !result : result;
}
function collectRecursive(value, key, out) {
  if (Array.isArray(value)) {
    for (const item of value) collectRecursive(item, key, out);
  } else if (isObj(value)) {
    if (Object.prototype.hasOwnProperty.call(value, key)) out.push(value[key]);
    for (const v of Object.values(value)) collectRecursive(v, key, out);
  }
}
function collectAll(value, out) {
  out.push(value);
  if (Array.isArray(value)) value.forEach((v) => collectAll(v, out));
  else if (isObj(value)) Object.values(value).forEach((v) => collectAll(v, out));
}
/** jsonPathQuery(data, path) → آرایهٔ همهٔ مقادیر منطبق */
function jsonPathQuery(data, path) {
  const steps = parseJsonPath(path);
  let current = [data];
  for (const step of steps) {
    const next = [];
    for (const item of current) {
      switch (step.type) {
        case 'child':
          if (isObj(item) && Object.prototype.hasOwnProperty.call(item, step.key)) next.push(item[step.key]);
          break;
        case 'index':
          if (Array.isArray(item)) {
            const idx = step.index < 0 ? item.length + step.index : step.index;
            if (idx >= 0 && idx < item.length) next.push(item[idx]);
          }
          break;
        case 'union':
          if (Array.isArray(item)) for (const ix of step.indexes) {
            const idx = ix < 0 ? item.length + ix : ix;
            if (idx >= 0 && idx < item.length) next.push(item[idx]);
          }
          break;
        case 'unionKeys':
          if (isObj(item)) for (const k of step.keys) {
            if (Object.prototype.hasOwnProperty.call(item, k)) next.push(item[k]);
          }
          break;
        case 'slice':
          if (Array.isArray(item)) {
            const s = step.start === null ? 0 : (step.start < 0 ? item.length + step.start : step.start);
            const e2 = step.end === null ? item.length : (step.end < 0 ? item.length + step.end : step.end);
            next.push(...item.slice(Math.max(0, s), Math.max(0, e2)));
          }
          break;
        case 'wildcard':
          if (Array.isArray(item)) next.push(...item);
          else if (isObj(item)) next.push(...Object.values(item));
          break;
        case 'recursive':
          collectRecursive(item, step.key, next);
          break;
        case 'recursiveAll': {
          const all = []; collectAll(item, all); next.push(...all.slice(1));
          break;
        }
        case 'filter': {
          const pool = Array.isArray(item) ? item : (isObj(item) ? Object.values(item) : []);
          for (const cand of pool) if (evalFilterExpr(step.expr, cand)) next.push(cand);
          break;
        }
      }
    }
    current = next;
  }
  return current;
}

/* ============================================================
   ۲) YAML ↔ JSON — زیرمجموعهٔ YAML (نگاشت، لیست، اسکالر، تو در تو)
   ============================================================ */
function stripYamlComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) { if (c === quote && line[i - 1] !== '\\') quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i).replace(/\s+$/, '');
  }
  return line.replace(/\s+$/, '');
}
function parseYamlScalar(raw) {
  const s = raw.trim();
  if (s === '' || s === '~' || /^null$/i.test(s)) return null;
  if (/^true$/i.test(s)) return true;
  if (/^false$/i.test(s)) return false;
  if (s.startsWith('"') && s.endsWith('"') && s.length >= 2) {
    try { return JSON.parse(s); } catch { return s.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, '\\'); }
  }
  if (s.startsWith("'") && s.endsWith("'") && s.length >= 2) return s.slice(1, -1).replace(/''/g, "'");
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(s)) return Number(s);
  if (/^-?0x[0-9a-fA-F]+$/.test(s)) return parseInt(s, 16);
  if (s.startsWith('[') || s.startsWith('{')) return parseYamlFlow(s);
  return s;
}
function parseYamlFlow(s) {
  let i = 0;
  const skipWs = () => { while (i < s.length && /\s/.test(s[i])) i++; };
  function parseValue() {
    skipWs();
    if (s[i] === '[') {
      i++; const arr = []; skipWs();
      if (s[i] === ']') { i++; return arr; }
      for (;;) {
        arr.push(parseValue()); skipWs();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === ']') { i++; return arr; }
        err('مقدار flow در YAML نامعتبر است.');
      }
    }
    if (s[i] === '{') {
      i++; const obj = {}; skipWs();
      if (s[i] === '}') { i++; return obj; }
      for (;;) {
        skipWs();
        const key = parsePlainKey();
        skipWs();
        if (s[i] !== ':') err('در نگاشت flow کلید و مقدار با : جدا می‌شوند.');
        i++;
        obj[key] = parseValue(); skipWs();
        if (s[i] === ',') { i++; continue; }
        if (s[i] === '}') { i++; return obj; }
        err('مقدار flow در YAML نامعتبر است.');
      }
    }
    if (s[i] === '"' || s[i] === "'") {
      const q = s[i]; let j = i + 1;
      while (j < s.length && s[j] !== q) j++;
      const token = s.slice(i, j + 1); i = j + 1;
      return parseYamlScalar(token);
    }
    let j = i;
    while (j < s.length && !',]}:'.includes(s[j])) j++;
    const token = s.slice(i, j).trim(); i = j;
    return parseYamlScalar(token);
  }
  function parsePlainKey() {
    if (s[i] === '"' || s[i] === "'") return String(parseValue());
    let j = i;
    while (j < s.length && s[j] !== ':') j++;
    const k = s.slice(i, j).trim(); i = j;
    return k;
  }
  const v = parseValue();
  skipWs();
  if (i < s.length) err('نویسهٔ اضافی بعد از مقدار flow در YAML.');
  return v;
}
function splitYamlKey(content) {
  // «key: value» یا «key:» — کولن داخل گیومه/flow شمرده نمی‌شود
  let quote = null, depth = 0;
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (quote) { if (c === quote && content[i - 1] !== '\\') quote = null; continue; }
    if (c === '"' || c === "'") quote = c;
    else if (c === '[' || c === '{') depth++;
    else if (c === ']' || c === '}') depth--;
    else if (c === ':' && depth === 0 && (i === content.length - 1 || /\s/.test(content[i + 1]))) {
      let key = content.slice(0, i).trim();
      if ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'"))) {
        key = String(parseYamlScalar(key));
      }
      if (!key) return null;
      return { key, value: content.slice(i + 1).trim() };
    }
  }
  return null;
}
/** parseYaml(text) → مقدار JS (زیرمجموعهٔ YAML) */
function parseYaml(text) {
  needStr(text, 'متن YAML');
  const rawLines = text.replace(/\t/g, '  ').split(/\r?\n/);
  const lines = [];
  rawLines.forEach((raw, idx) => {
    const noComment = stripYamlComment(raw);
    if (!noComment.trim()) return;
    if (/^---\s*$/.test(noComment.trim()) || /^\.\.\.\s*$/.test(noComment.trim())) return;
    const indent = noComment.length - noComment.replace(/^ +/, '').length;
    lines.push({ indent, content: noComment.trim(), lineNo: idx + 1 });
  });
  if (!lines.length) return null;
  let pos = 0;

  function parseBlock(indent) {
    if (pos >= lines.length) return null;
    const line = lines[pos];
    if (line.indent < indent) return null;
    if (line.content === '-' || line.content.startsWith('- ')) return parseList(line.indent);
    if (splitYamlKey(line.content)) return parseMap(line.indent);
    pos++;
    return parseYamlScalar(line.content);
  }
  function parseMap(indent) {
    const obj = {};
    while (pos < lines.length) {
      const line = lines[pos];
      if (line.indent !== indent) break;
      if (line.content === '-' || line.content.startsWith('- ')) break;
      const kv = splitYamlKey(line.content);
      if (!kv) err(`خط ${line.lineNo}: «${line.content}» نگاشت معتبر YAML نیست (کلید: مقدار).`);
      pos++;
      if (kv.value === '|' || kv.value === '>' || kv.value === '|-' || kv.value === '>-') {
        const parts = [];
        while (pos < lines.length && lines[pos].indent > indent) { parts.push(lines[pos].content); pos++; }
        obj[kv.key] = parts.join(kv.value.startsWith('>') ? ' ' : '\n');
      } else if (kv.value !== '') {
        obj[kv.key] = parseYamlScalar(kv.value);
      } else if (pos < lines.length && lines[pos].indent > indent) {
        obj[kv.key] = parseBlock(lines[pos].indent);
      } else if (pos < lines.length && lines[pos].indent === indent &&
                 (lines[pos].content === '-' || lines[pos].content.startsWith('- '))) {
        obj[kv.key] = parseList(indent); // لیست هم‌تراز با کلید
      } else {
        obj[kv.key] = null;
      }
    }
    return obj;
  }
  function parseList(indent) {
    const arr = [];
    while (pos < lines.length) {
      const line = lines[pos];
      if (line.indent !== indent) break;
      if (!(line.content === '-' || line.content.startsWith('- '))) break;
      const rest = line.content === '-' ? '' : line.content.slice(2).trim();
      if (rest === '') {
        pos++;
        if (pos < lines.length && lines[pos].indent > indent) arr.push(parseBlock(lines[pos].indent));
        else arr.push(null);
      } else if (splitYamlKey(rest)) {
        // «- key: value» → خط مجازی با تورفتگی indent+2
        lines[pos] = { indent: indent + 2, content: rest, lineNo: line.lineNo };
        arr.push(parseMap(indent + 2));
      } else {
        pos++;
        arr.push(parseYamlScalar(rest));
      }
    }
    return arr;
  }
  const result = parseBlock(lines[0].indent);
  if (pos < lines.length) {
    err(`خط ${lines[pos].lineNo}: تورفتگی یا ساختار YAML نامعتبر است («${lines[pos].content}»).`);
  }
  return result;
}
const yamlToJson = parseYaml;
function yamlScalarOut(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'boolean' || typeof v === 'number') return String(v);
  const s = String(v);
  if (s === '' || /^[\s]|[\s]$/.test(s) || /[:#\[\]{}&*!|>'"%@`,]/.test(s) ||
      /^(true|false|null|~)$/i.test(s) || /^-?\d+(\.\d+)?$/.test(s) || s.includes('\n')) {
    return JSON.stringify(s);
  }
  return s;
}
/** jsonToYaml(value) → متن YAML */
function jsonToYaml(value, indent = 0) {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return pad + '[]';
    return value.map((item) => {
      if (isObj(item) && Object.keys(item).length) {
        const inner = jsonToYaml(item, indent + 2).split('\n');
        inner[0] = pad + '- ' + inner[0].slice(indent + 2);
        return inner.join('\n');
      }
      if (Array.isArray(item) && item.length) {
        const inner = jsonToYaml(item, indent + 2).split('\n');
        inner[0] = pad + '- ' + inner[0].slice(indent + 2);
        return inner.join('\n');
      }
      return pad + '- ' + (isObj(item) ? '{}' : Array.isArray(item) ? '[]' : yamlScalarOut(item));
    }).join('\n');
  }
  if (isObj(value)) {
    const keys = Object.keys(value);
    if (!keys.length) return pad + '{}';
    return keys.map((k) => {
      const v = value[k];
      const key = /^[A-Za-z_$][\w$-]*$/.test(k) ? k : JSON.stringify(k);
      if (Array.isArray(v) && v.length) return `${pad}${key}:\n${jsonToYaml(v, indent + 2)}`;
      if (isObj(v) && Object.keys(v).length) return `${pad}${key}:\n${jsonToYaml(v, indent + 2)}`;
      if (Array.isArray(v)) return `${pad}${key}: []`;
      if (isObj(v)) return `${pad}${key}: {}`;
      return `${pad}${key}: ${yamlScalarOut(v)}`;
    }).join('\n');
  }
  return pad + yamlScalarOut(value);
}

/* ============================================================
   ۳) CSV ↔ JSON
   ============================================================ */
function parseCsvRows(text, delimiter = ',') {
  needStr(text, 'متن CSV');
  const rows = [];
  let row = [], field = '', inQuotes = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += c;
    } else if (c === '"' && field === '') {
      inQuotes = true;
    } else if (c === delimiter) {
      row.push(field); field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      rows.push(row); row = [];
    } else field += c;
  }
  if (inQuotes) err('گیومهٔ بسته‌نشده در CSV.');
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => !(r.length === 1 && r[0] === ''));
}
function inferCsvValue(v) {
  if (v === '') return null;
  if (/^true$/i.test(v)) return true;
  if (/^false$/i.test(v)) return false;
  if (/^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?$/.test(v)) return Number(v);
  return v;
}
/** csvToJson(text, {delimiter, header, infer}) */
function csvToJson(text, opts = {}) {
  const { delimiter = ',', header = true, infer = true } = opts || {};
  const rows = parseCsvRows(text, delimiter);
  if (!rows.length) return [];
  const conv = (v) => (infer ? inferCsvValue(v) : v);
  if (!header) return rows.map((r) => r.map(conv));
  const heads = rows[0].map((h, i) => h.trim() || `column_${i + 1}`);
  return rows.slice(1).map((r) => {
    const obj = {};
    heads.forEach((h, i) => { obj[h] = conv(r[i] ?? ''); });
    return obj;
  });
}
/** jsonToCsv(data, {delimiter, header}) */
function jsonToCsv(data, opts = {}) {
  const { delimiter = ',', header = true } = opts || {};
  if (!Array.isArray(data)) err('برای تبدیل به CSV، داده باید آرایه باشد.');
  if (!data.length) return '';
  const cell = (v) => {
    const s = v === null || v === undefined ? ''
      : (typeof v === 'object' ? JSON.stringify(v) : String(v));
    return (s.includes(delimiter) || /["\n\r]/.test(s))
      ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  if (Array.isArray(data[0])) {
    return data.map((r) => r.map(cell).join(delimiter)).join('\n');
  }
  if (!isObj(data[0])) err('هر ردیف باید شیء یا آرایه باشد.');
  const heads = [...new Set(data.flatMap((r) => (isObj(r) ? Object.keys(r) : [])))];
  const lines = data.map((r) => heads.map((h) => cell(isObj(r) ? r[h] : '')).join(delimiter));
  return (header ? [heads.map(cell).join(delimiter), ...lines] : lines).join('\n');
}

/* ============================================================
   ۴) XML — فرمت و فشرده‌سازی با اعتبارسنجی پایه
   ============================================================ */
function parseXmlTree(xml) {
  needStr(xml, 'متن XML');
  const s = xml.trim();
  if (!s) err('متن XML خالی است.');
  const root = { tag: '#root', attrs: '', children: [] };
  const stack = [root];
  let i = 0;
  const pushText = (t) => { if (t) stack[stack.length - 1].children.push({ tag: '#text', text: t }); };
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt === -1) { pushText(s.slice(i)); break; }
    if (lt > i) pushText(s.slice(i, lt));
    if (s.startsWith('<!--', lt)) {
      const end = s.indexOf('-->', lt);
      if (end === -1) err('توضیح (comment) در XML بسته نشده است.');
      stack[stack.length - 1].children.push({ tag: '#comment', text: s.slice(lt, end + 3) });
      i = end + 3; continue;
    }
    if (s.startsWith('<![CDATA[', lt)) {
      const end = s.indexOf(']]>', lt);
      if (end === -1) err('بخش CDATA بسته نشده است.');
      stack[stack.length - 1].children.push({ tag: '#cdata', text: s.slice(lt, end + 3) });
      i = end + 3; continue;
    }
    if (s.startsWith('<?', lt)) {
      const end = s.indexOf('?>', lt);
      if (end === -1) err('دستور پردازش (<?...?>) بسته نشده است.');
      stack[stack.length - 1].children.push({ tag: '#pi', text: s.slice(lt, end + 2) });
      i = end + 2; continue;
    }
    if (/^<!DOCTYPE/i.test(s.slice(lt, lt + 9))) {
      let j = lt, depth = 0;
      while (j < s.length) {
        if (s[j] === '[') depth++;
        else if (s[j] === ']') depth--;
        else if (s[j] === '>' && depth === 0) break;
        j++;
      }
      if (j >= s.length) err('DOCTYPE بسته نشده است.');
      stack[stack.length - 1].children.push({ tag: '#doctype', text: s.slice(lt, j + 1) });
      i = j + 1; continue;
    }
    // تگ معمولی: تا > با احترام به گیومه‌ها
    let j = lt + 1, quote = null;
    while (j < s.length) {
      const c = s[j];
      if (quote) { if (c === quote) quote = null; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      j++;
    }
    if (j >= s.length) err('تگ XML بسته نشده است (علامت > پیدا نشد).');
    const inside = s.slice(lt + 1, j).trim();
    i = j + 1;
    if (inside.startsWith('/')) {
      const name = inside.slice(1).trim();
      const top = stack[stack.length - 1];
      if (stack.length === 1) err(`تگ بستهٔ اضافی </${name}> بدون تگ باز.`);
      if (top.tag !== name) err(`عدم تطابق تگ‌ها: انتظار </${top.tag}> ولی </${name}> آمد.`);
      stack.pop();
      continue;
    }
    const selfClose = inside.endsWith('/');
    const body = selfClose ? inside.slice(0, -1).trim() : inside;
    const m = /^([A-Za-z_][\w:.-]*)([\s\S]*)$/.exec(body);
    if (!m) err(`تگ نامعتبر: <${inside}>`);
    const node = { tag: m[1], attrs: m[2].trim().replace(/\s+/g, ' '), children: [], selfClose };
    stack[stack.length - 1].children.push(node);
    if (!selfClose) stack.push(node);
  }
  if (stack.length > 1) err(`تگ <${stack[stack.length - 1].tag}> بسته نشده است.`);
  const elements = root.children.filter((c) => !c.tag.startsWith('#') || c.tag === '#pi' || c.tag === '#doctype');
  if (!root.children.some((c) => !c.tag.startsWith('#'))) err('هیچ عنصر ریشه‌ای در XML پیدا نشد.');
  return root;
}
function renderXmlNode(node, depth, indentStr, minify) {
  const pad = minify ? '' : indentStr.repeat(depth);
  if (node.tag === '#text') return minify ? node.text.trim() : node.text.trim();
  if (node.tag.startsWith('#')) return pad + node.text;
  const attrs = node.attrs ? ' ' + node.attrs : '';
  const kids = node.children.filter((c) => c.tag !== '#text' || c.text.trim() !== '');
  if (!kids.length) return `${pad}<${node.tag}${attrs}/>`;
  if (kids.length === 1 && (kids[0].tag === '#text' || kids[0].tag === '#cdata')) {
    const inner = kids[0].tag === '#text' ? kids[0].text.trim() : kids[0].text;
    return `${pad}<${node.tag}${attrs}>${inner}</${node.tag}>`;
  }
  if (minify) {
    return `<${node.tag}${attrs}>${kids.map((k) => renderXmlNode(k, 0, '', true)).join('')}</${node.tag}>`;
  }
  const inner = kids.map((k) => renderXmlNode(k, depth + 1, indentStr, false)).join('\n');
  return `${pad}<${node.tag}${attrs}>\n${inner}\n${pad}</${node.tag}>`;
}
/** formatXml(xml, {indent=2, minify=false}) */
function formatXml(xml, opts = {}) {
  const { indent = 2, minify = false } = opts || {};
  const root = parseXmlTree(xml);
  const indentStr = indent === 'tab' ? '\t' : ' '.repeat(Number(indent) || 2);
  const kids = root.children.filter((c) => c.tag !== '#text' || c.text.trim() !== '');
  return kids.map((k) => renderXmlNode(k, 0, indentStr, minify)).join(minify ? '' : '\n');
}
const minifyXml = (xml) => formatXml(xml, { minify: true });

/* ============================================================
   ۵) سازندهٔ درخواست HTTP (cURL / fetch / axios / Python)
   ============================================================ */
function parseHeadersText(text) {
  if (!text) return [];
  if (Array.isArray(text)) return text.filter(Boolean);
  if (isObj(text)) return Object.entries(text).map(([name, value]) => ({ name, value: String(value) }));
  return String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean).map((line) => {
    const idx = line.indexOf(':');
    if (idx === -1) err(`سربرگ نامعتبر «${line}»؛ قالب درست: Name: Value`);
    return { name: line.slice(0, idx).trim(), value: line.slice(idx + 1).trim() };
  });
}
function normalizeRequest(opts = {}) {
  const method = String(opts.method || 'GET').toUpperCase();
  const url = String(opts.url || '').trim();
  if (!url) err('نشانی (URL) را وارد کنید.');
  const headers = parseHeadersText(opts.headers);
  let body = opts.body === undefined || opts.body === null ? '' : String(opts.body);
  if (['GET', 'HEAD'].includes(method)) body = '';
  const hasCT = headers.some((h) => h.name.toLowerCase() === 'content-type');
  const looksJson = /^\s*[[{]/.test(body);
  if (body && !hasCT && looksJson) headers.push({ name: 'Content-Type', value: 'application/json' });
  let jsonBody = null;
  if (body && looksJson) { try { jsonBody = JSON.parse(body); } catch { jsonBody = null; } }
  return { method, url, headers, body, jsonBody };
}
const shellQuote = (s) => "'" + String(s).replace(/'/g, "'\\''") + "'";
/** buildCurl({method,url,headers,body}) → دستور cURL */
function buildCurl(opts = {}) {
  const r = normalizeRequest(opts);
  const parts = [`curl -X ${r.method} ${shellQuote(r.url)}`];
  for (const h of r.headers) parts.push(`-H ${shellQuote(`${h.name}: ${h.value}`)}`);
  if (r.body) parts.push(`-d ${shellQuote(r.body)}`);
  return parts.join(' \\\n  ');
}
function buildFetch(opts = {}) {
  const r = normalizeRequest(opts);
  const lines = [`const response = await fetch(${JSON.stringify(r.url)}, {`, `  method: ${JSON.stringify(r.method)},`];
  if (r.headers.length) {
    lines.push('  headers: {');
    for (const h of r.headers) lines.push(`    ${JSON.stringify(h.name)}: ${JSON.stringify(h.value)},`);
    lines.push('  },');
  }
  if (r.body) lines.push(`  body: ${r.jsonBody !== null ? `JSON.stringify(${JSON.stringify(r.jsonBody, null, 2).replace(/\n/g, '\n  ')})` : JSON.stringify(r.body)},`);
  lines.push('});', 'const data = await response.json();', 'console.log(data);');
  return lines.join('\n');
}
function buildAxios(opts = {}) {
  const r = normalizeRequest(opts);
  const lines = ['const { data } = await axios({', `  method: ${JSON.stringify(r.method.toLowerCase())},`, `  url: ${JSON.stringify(r.url)},`];
  if (r.headers.length) {
    lines.push('  headers: {');
    for (const h of r.headers) lines.push(`    ${JSON.stringify(h.name)}: ${JSON.stringify(h.value)},`);
    lines.push('  },');
  }
  if (r.body) lines.push(`  data: ${r.jsonBody !== null ? JSON.stringify(r.jsonBody, null, 2).replace(/\n/g, '\n  ') : JSON.stringify(r.body)},`);
  lines.push('});', 'console.log(data);');
  return lines.join('\n');
}
function pyLiteral(v, indent = 0) {
  const pad = ' '.repeat(indent);
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map((x) => pyLiteral(x, indent)).join(', ') + ']';
  if (isObj(v)) {
    const items = Object.entries(v).map(([k, val]) => `${pad}    ${JSON.stringify(k)}: ${pyLiteral(val, indent + 4)}`);
    return '{\n' + items.join(',\n') + `\n${pad}}`;
  }
  return JSON.stringify(String(v));
}
function buildPythonRequests(opts = {}) {
  const r = normalizeRequest(opts);
  const lines = ['import requests', ''];
  const args = [JSON.stringify(r.url)];
  if (r.headers.length) {
    lines.push('headers = {');
    for (const h of r.headers) lines.push(`    ${JSON.stringify(h.name)}: ${JSON.stringify(h.value)},`);
    lines.push('}', '');
    args.push('headers=headers');
  }
  if (r.body) {
    if (r.jsonBody !== null) { lines.push(`payload = ${pyLiteral(r.jsonBody)}`, ''); args.push('json=payload'); }
    else args.push(`data=${JSON.stringify(r.body)}`);
  }
  lines.push(`response = requests.${r.method.toLowerCase()}(${args.join(', ')})`);
  lines.push('print(response.status_code)', 'print(response.text)');
  return lines.join('\n');
}
/** buildHttpSnippets(opts) → {curl, fetch, axios, python} */
function buildHttpSnippets(opts = {}) {
  return {
    curl: buildCurl(opts), fetch: buildFetch(opts),
    axios: buildAxios(opts), python: buildPythonRequests(opts),
  };
}

/* ============================================================
   ۶) متا تگ‌های Open Graph / Twitter
   ============================================================ */
/** ogMetaTags({title,description,url,image,type,siteName,locale,twitterCard,twitterSite}) */
function ogMetaTags(opts = {}) {
  const o = opts || {};
  const title = String(o.title || '').trim();
  if (!title) err('عنوان صفحه را وارد کنید.');
  const a = (v) => escHtml(String(v).trim());
  const lines = [`<title>${escHtml(title)}</title>`];
  if (o.description) lines.push(`<meta name="description" content="${a(o.description)}">`);
  lines.push(`<meta property="og:title" content="${a(title)}">`);
  if (o.description) lines.push(`<meta property="og:description" content="${a(o.description)}">`);
  lines.push(`<meta property="og:type" content="${a(o.type || 'website')}">`);
  if (o.url) lines.push(`<meta property="og:url" content="${a(o.url)}">`);
  if (o.image) {
    lines.push(`<meta property="og:image" content="${a(o.image)}">`);
    if (o.imageAlt) lines.push(`<meta property="og:image:alt" content="${a(o.imageAlt)}">`);
  }
  if (o.siteName) lines.push(`<meta property="og:site_name" content="${a(o.siteName)}">`);
  if (o.locale) lines.push(`<meta property="og:locale" content="${a(o.locale)}">`);
  lines.push(`<meta name="twitter:card" content="${a(o.twitterCard || (o.image ? 'summary_large_image' : 'summary'))}">`);
  if (o.twitterSite) lines.push(`<meta name="twitter:site" content="${a(o.twitterSite.startsWith('@') ? o.twitterSite : '@' + o.twitterSite)}">`);
  lines.push(`<meta name="twitter:title" content="${a(title)}">`);
  if (o.description) lines.push(`<meta name="twitter:description" content="${a(o.description)}">`);
  if (o.image) lines.push(`<meta name="twitter:image" content="${a(o.image)}">`);
  return lines.join('\n');
}

/* ============================================================
   ۷) فاوآیکون — تگ‌های لینک (ترسیم روی Canvas در رابط کاربری)
   ============================================================ */
function faviconLinkTags(base = '') {
  const b = String(base || '').replace(/\/?$/, base ? '/' : '');
  return [
    `<link rel="icon" type="image/png" sizes="32x32" href="${b}favicon-32x32.png">`,
    `<link rel="icon" type="image/png" sizes="16x16" href="${b}favicon-16x16.png">`,
    `<link rel="apple-touch-icon" sizes="180x180" href="${b}apple-touch-icon.png">`,
  ].join('\n');
}

/* ============================================================
   ۸) سازندهٔ انیمیشن CSS
   ============================================================ */
const ANIM_PRESETS = {
  none: { labelFa: 'بدون تغییر', transform: 'none', opacity: '1' },
  fade: { labelFa: 'محو (شفاف)', transform: 'none', opacity: '0' },
  'slide-up': { labelFa: 'لغزش از پایین', transform: 'translateY(40px)', opacity: '0' },
  'slide-down': { labelFa: 'لغزش از بالا', transform: 'translateY(-40px)', opacity: '0' },
  'slide-right': { labelFa: 'لغزش از چپ', transform: 'translateX(-40px)', opacity: '0' },
  'slide-left': { labelFa: 'لغزش از راست', transform: 'translateX(40px)', opacity: '0' },
  zoom: { labelFa: 'بزرگ‌نمایی', transform: 'scale(0.5)', opacity: '0' },
  'zoom-out': { labelFa: 'کوچک‌نمایی', transform: 'scale(1.5)', opacity: '0' },
  rotate: { labelFa: 'چرخش', transform: 'rotate(-180deg)', opacity: '0' },
  flip: { labelFa: 'چرخش سه‌بعدی', transform: 'rotateY(90deg)', opacity: '0' },
  bounce: { labelFa: 'پرش', transform: 'translateY(-30px)', opacity: '1' },
};
/** cssAnimationCss({name,duration,timing,iteration,delay,direction,fill,from,to,fromTransform,fromOpacity,toTransform,toOpacity}) */
function cssAnimationCss(opts = {}) {
  const o = opts || {};
  const name = String(o.name || 'my-animation').trim().replace(/[^A-Za-z0-9_-]/g, '-');
  if (!/^[A-Za-z_-]/.test(name)) err('نام انیمیشن باید با حرف یا _ شروع شود.');
  const duration = Number(o.duration ?? 1);
  if (!(duration > 0)) err('مدت انیمیشن باید عددی مثبت (ثانیه) باشد.');
  const delay = Number(o.delay ?? 0);
  const fromP = ANIM_PRESETS[o.from] || ANIM_PRESETS.fade;
  const toP = ANIM_PRESETS[o.to] || ANIM_PRESETS.none;
  const fromT = o.fromTransform || fromP.transform;
  const fromO = o.fromOpacity ?? fromP.opacity;
  const toT = o.toTransform || toP.transform;
  const toO = o.toOpacity ?? toP.opacity;
  const timing = o.timing || 'ease';
  const iteration = o.iteration || '1';
  const direction = o.direction || 'normal';
  const fill = o.fill || 'both';
  const shorthand = [name, `${duration}s`, timing, delay ? `${delay}s` : null,
    String(iteration), direction !== 'normal' ? direction : null, fill].filter(Boolean).join(' ');
  return [
    `@keyframes ${name} {`,
    `  from { transform: ${fromT}; opacity: ${fromO}; }`,
    `  to { transform: ${toT}; opacity: ${toO}; }`,
    `}`,
    ``,
    `.animated {`,
    `  animation: ${shorthand};`,
    `}`,
  ].join('\n');
}

/* ============================================================
   ۹) Clip-Path
   ============================================================ */
const CLIP_PRESETS = {
  circle: 'circle(50% at 50% 50%)',
  ellipse: 'ellipse(50% 35% at 50% 50%)',
  triangle: 'polygon(50% 0%, 0% 100%, 100% 100%)',
  diamond: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
  hexagon: 'polygon(25% 0%, 75% 0%, 100% 50%, 75% 100%, 25% 100%, 0% 50%)',
  star: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)',
  trapezoid: 'polygon(20% 0%, 80% 0%, 100% 100%, 0% 100%)',
  parallelogram: 'polygon(25% 0%, 100% 0%, 75% 100%, 0% 100%)',
  arrow: 'polygon(0% 20%, 60% 20%, 60% 0%, 100% 50%, 60% 100%, 60% 80%, 0% 80%)',
  inset: 'inset(10% 10% 10% 10% round 16px)',
};
function polygonFromPoints(text) {
  needStr(text, 'نقاط چندضلعی');
  const pts = text.trim().split(/[\s;]+/).filter(Boolean).map((pair) => {
    const m = /^(-?\d+(?:\.\d+)?)[,%](-?\d+(?:\.\d+)?)%?$/.exec(pair) ||
              /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(pair);
    if (!m) err(`نقطهٔ «${pair}» نامعتبر است؛ قالب: x,y با درصد (مثال 50,0).`);
    return `${m[1]}% ${m[2]}%`;
  });
  if (pts.length < 3) err('چندضلعی دست‌کم به ۳ نقطه نیاز دارد.');
  return `polygon(${pts.join(', ')})`;
}
const clipPathCss = (value) => `clip-path: ${value};`;

/* ============================================================
   ۱۰) کنتراست رنگ (WCAG)
   ============================================================ */
function parseHexColor(hex) {
  needStr(hex, 'رنگ');
  let s = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(s)) err(`رنگ «${hex}» معتبر نیست؛ قالب: #RRGGBB`);
  return { r: parseInt(s.slice(0, 2), 16), g: parseInt(s.slice(2, 4), 16), b: parseInt(s.slice(4, 6), 16) };
}
function relativeLuminance(hex) {
  const { r, g, b } = parseHexColor(hex);
  const f = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}
/** contrastRatio(fg,bg) → نسبت کنتراست WCAG (۱ تا ۲۱) */
function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg), l2 = relativeLuminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}
function contrastInfo(fg, bg) {
  const ratio = contrastRatio(fg, bg);
  return {
    ratio,
    aaNormal: ratio >= 4.5, aaLarge: ratio >= 3,
    aaaNormal: ratio >= 7, aaaLarge: ratio >= 4.5,
  };
}

/* ============================================================
   ۱۱) بارکد Code 39
   ============================================================ */
const CODE39_PATTERNS = {
  '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn', '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw', B: 'nnwnnwnnw', C: 'wnwnnwnnn', D: 'nnnnwwnnw',
  E: 'wnnnwwnnn', F: 'nnwnwwnnn', G: 'nnnnnwwnw', H: 'wnnnnwwnn',
  I: 'nnwnnwwnn', J: 'nnnnwwwnn', K: 'wnnnnnnww', L: 'nnwnnnnww',
  M: 'wnwnnnnwn', N: 'nnnnwnnww', O: 'wnnnwnnwn', P: 'nnwnwnnwn',
  Q: 'nnnnnnwww', R: 'wnnnnnwwn', S: 'nnwnnnwwn', T: 'nnnnwnwwn',
  U: 'wwnnnnnnw', V: 'nwwnnnnnw', W: 'wwwnnnnnn', X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn', Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn', '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};
const CODE39_VALUES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
function code39ChecksumChar(text) {
  let sum = 0;
  for (const ch of String(text).toUpperCase()) {
    const v = CODE39_VALUES.indexOf(ch);
    if (v === -1) err(`نویسهٔ «${ch}» در Code 39 پشتیبانی نمی‌شود.`);
    sum += v;
  }
  return CODE39_VALUES[sum % 43];
}
/** code39Encode(text,{checksum}) → {data, checksumChar, pattern} */
function code39Encode(text, opts = {}) {
  needStr(text, 'متن بارکد');
  const data = text.toUpperCase();
  if (!data) err('متن بارکد را وارد کنید.');
  for (const ch of data) {
    if (!(ch in CODE39_PATTERNS) || ch === '*') {
      err(`نویسهٔ «${ch}» در Code 39 مجاز نیست؛ فقط حروف بزرگ انگلیسی، رقم و - . $ / + % و فاصله.`);
    }
  }
  const checksumChar = opts.checksum ? code39ChecksumChar(data) : null;
  const full = '*' + data + (checksumChar || '') + '*';
  const pattern = [...full].map((ch) => CODE39_PATTERNS[ch]).join('n'); // فاصلهٔ باریک بین نویسه‌ها
  return { data, checksumChar, full, pattern };
}
const code39Pattern = (text, opts) => code39Encode(text, opts).pattern;
/** code39Svg(text,{checksum,height,showText,narrow,wide}) → رشتهٔ SVG */
function code39Svg(text, opts = {}) {
  const { checksum = false, height = 80, showText = true, narrow = 2, wide = 5 } = opts || {};
  const { data, checksumChar, pattern } = code39Encode(text, { checksum });
  const quiet = narrow * 10;
  let x = quiet;
  const rects = [];
  [...pattern].forEach((el, i) => {
    const w = el === 'w' ? wide : narrow;
    if (i % 2 === 0) rects.push(`<rect x="${x}" y="0" width="${w}" height="${height}" fill="#000"/>`);
    x += w;
  });
  const width = x + quiet;
  const textH = showText ? 22 : 0;
  const label = escHtml(data + (checksumChar || ''));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + textH}" viewBox="0 0 ${width} ${height + textH}" role="img" aria-label="Code 39: ${label}">`
    + `<rect width="${width}" height="${height + textH}" fill="#fff"/>`
    + rects.join('')
    + (showText ? `<text x="${width / 2}" y="${height + 16}" font-family="monospace" font-size="15" text-anchor="middle" fill="#000">${label}</text>` : '')
    + `</svg>`;
}

/* ============================================================
   ۱۲) سازندهٔ JWT (HS256 با WebCrypto)
   ============================================================ */
function base64UrlEncode(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function jwtUnsigned(header, payload) {
  if (!isObj(header)) err('سربرگ (header) باید یک شیء JSON باشد.');
  if (!isObj(payload)) err('بدنه (payload) باید یک شیء JSON باشد.');
  return base64UrlEncode(JSON.stringify(header)) + '.' + base64UrlEncode(JSON.stringify(payload));
}
/** signJwtHS256(header, payload, secret) → Promise<token> */
async function signJwtHS256(header, payload, secret) {
  if (!secret) err('کلید محرمانه (secret) را وارد کنید.');
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) err('WebCrypto در این محیط در دسترس نیست.');
  const unsigned = jwtUnsigned({ alg: 'HS256', typ: 'JWT', ...header }, payload);
  const key = await subtle.importKey(
    'raw', new TextEncoder().encode(String(secret)),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  const sig = await subtle.sign('HMAC', key, new TextEncoder().encode(unsigned));
  return unsigned + '.' + base64UrlEncode(new Uint8Array(sig));
}

/* ============================================================
   ۱۳) TOTP (RFC 6238) — SHA-1 و HMAC خالص، همگام و تست‌پذیر
   ============================================================ */
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
/** base32Decode(str) → Uint8Array */
function base32Decode(str) {
  needStr(str, 'کلید Base32');
  const clean = str.toUpperCase().replace(/[\s-]/g, '').replace(/=+$/, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) err('کلید Base32 معتبر نیست؛ فقط حروف A تا Z و ارقام ۲ تا ۷.');
  const out = [];
  let bits = 0, value = 0;
  for (const ch of clean) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(ch);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Uint8Array.from(out);
}
function base32Encode(bytes) {
  let bits = 0, value = 0, out = '';
  for (const b of bytes) {
    value = (value << 8) | b; bits += 8;
    while (bits >= 5) { out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
function sha1Bytes(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  const ml = bytes.length;
  const totalLen = (((ml + 9 + 63) >> 6) << 6);
  const msg = new Uint8Array(totalLen);
  msg.set(bytes);
  msg[ml] = 0x80;
  const view = new DataView(msg.buffer);
  view.setUint32(totalLen - 4, (ml * 8) >>> 0);
  view.setUint32(totalLen - 8, Math.floor(ml / 0x20000000));
  let h0 = 0x67452301, h1 = 0xefcdab89, h2 = 0x98badcfe, h3 = 0x10325476, h4 = 0xc3d2e1f0;
  const w = new Uint32Array(80);
  const rol = (x, n) => (x << n) | (x >>> (32 - n));
  for (let chunk = 0; chunk < totalLen; chunk += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(chunk + i * 4);
    for (let i = 16; i < 80; i++) w[i] = rol(w[i - 3] ^ w[i - 8] ^ w[i - 14] ^ w[i - 16], 1);
    let a = h0, b = h1, c = h2, d = h3, e = h4;
    for (let i = 0; i < 80; i++) {
      let f, k;
      if (i < 20) { f = (b & c) | (~b & d); k = 0x5a827999; }
      else if (i < 40) { f = b ^ c ^ d; k = 0x6ed9eba1; }
      else if (i < 60) { f = (b & c) | (b & d) | (c & d); k = 0x8f1bbcdc; }
      else { f = b ^ c ^ d; k = 0xca62c1d6; }
      const tmp = (rol(a, 5) + f + e + k + w[i]) | 0;
      e = d; d = c; c = rol(b, 30); b = a; a = tmp;
    }
    h0 = (h0 + a) | 0; h1 = (h1 + b) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0;
  }
  const out = new Uint8Array(20);
  const ov = new DataView(out.buffer);
  [h0, h1, h2, h3, h4].forEach((h, i) => ov.setUint32(i * 4, h >>> 0));
  return out;
}
function hmacSha1(keyBytes, msgBytes) {
  let key = keyBytes;
  if (key.length > 64) key = sha1Bytes(key);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const kb = i < key.length ? key[i] : 0;
    ipad[i] = kb ^ 0x36; opad[i] = kb ^ 0x5c;
  }
  const inner = new Uint8Array(64 + msgBytes.length);
  inner.set(ipad); inner.set(msgBytes, 64);
  const innerHash = sha1Bytes(inner);
  const outer = new Uint8Array(64 + 20);
  outer.set(opad); outer.set(innerHash, 64);
  return sha1Bytes(outer);
}
/** hotp(secretBase32, counter, digits=6) → کد رشته‌ای */
function hotp(secretBase32, counter, digits = 6) {
  const key = base32Decode(secretBase32);
  const msg = new Uint8Array(8);
  let c = Math.floor(counter);
  for (let i = 7; i >= 0; i--) { msg[i] = c & 0xff; c = Math.floor(c / 256); }
  const hash = hmacSha1(key, msg);
  const offset = hash[19] & 0x0f;
  const binary = ((hash[offset] & 0x7f) << 24) | (hash[offset + 1] << 16) |
                 (hash[offset + 2] << 8) | hash[offset + 3];
  const mod = Math.pow(10, digits);
  return String(binary % mod).padStart(digits, '0');
}
/** totp(secretBase32, timestampSec, digits=6, period=30) → کد رشته‌ای */
function totp(secretBase32, timestampSec = Math.floor(Date.now() / 1000), digits = 6, period = 30) {
  if (![6, 7, 8].includes(digits)) err('تعداد ارقام کد باید ۶، ۷ یا ۸ باشد.');
  if (!(period > 0)) err('بازهٔ زمانی باید مثبت باشد.');
  return hotp(secretBase32, Math.floor(timestampSec / period), digits);
}
function generateTotpSecret(byteLength = 20) {
  const bytes = new Uint8Array(byteLength);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < byteLength; i++) bytes[i] = Math.floor(Math.random() * 256);
  return base32Encode(bytes);
}
function otpauthUri({ secret, issuer = '', account = '', digits = 6, period = 30 } = {}) {
  if (!secret) err('کلید محرمانه را وارد کنید.');
  base32Decode(secret); // اعتبارسنجی
  const label = issuer ? `${encodeURIComponent(issuer)}:${encodeURIComponent(account || 'user')}`
                       : encodeURIComponent(account || 'user');
  const params = new URLSearchParams({ secret: String(secret).toUpperCase().replace(/[\s-]/g, '') });
  if (issuer) params.set('issuer', issuer);
  params.set('algorithm', 'SHA1');
  params.set('digits', String(digits));
  params.set('period', String(period));
  return `otpauth://totp/${label}?${params.toString()}`;
}

/* ============================================================
   ۱۴) SemVer — مقایسه و بررسی بازه
   ============================================================ */
function parseSemver(version) {
  needStr(version, 'نسخه');
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(version.trim());
  if (!m) err(`نسخهٔ «${version}» SemVer معتبر نیست؛ قالب: 1.2.3`);
  return {
    major: +m[1], minor: +m[2], patch: +m[3],
    prerelease: m[4] ? m[4].split('.') : [],
  };
}
function compareParsed(a, b) {
  for (const k of ['major', 'minor', 'patch']) {
    if (a[k] !== b[k]) return a[k] < b[k] ? -1 : 1;
  }
  const pa = a.prerelease, pb = b.prerelease;
  if (!pa.length && !pb.length) return 0;
  if (!pa.length) return 1;  // نسخهٔ نهایی بزرگ‌تر از پیش‌انتشار است
  if (!pb.length) return -1;
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === undefined) return -1;
    if (pb[i] === undefined) return 1;
    const na = /^\d+$/.test(pa[i]), nb = /^\d+$/.test(pb[i]);
    if (na && nb) { if (+pa[i] !== +pb[i]) return +pa[i] < +pb[i] ? -1 : 1; }
    else if (na) return -1;
    else if (nb) return 1;
    else if (pa[i] !== pb[i]) return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
}
/** semverCompare(a,b) → -1 | 0 | 1 */
function semverCompare(a, b) {
  return compareParsed(parseSemver(a), parseSemver(b));
}
const sv = (major, minor, patch, prerelease = []) => ({ major, minor, patch, prerelease });
function expandComparator(token) {
  // خروجی: فهرست [عملگر, نسخهٔ پارس‌شده]
  const t = token.trim();
  if (t === '' || t === '*' || /^x$/i.test(t)) return [];
  const m = /^(\^|~|>=|<=|>|<|=)?\s*v?(\d+|[xX*])(?:\.(\d+|[xX*]))?(?:\.(\d+|[xX*]))?(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(t);
  if (!m) err(`بازهٔ «${token}» SemVer معتبر نیست.`);
  const op = m[1] || '';
  const isWild = (v) => v === undefined || /^[xX*]$/.test(v);
  const [majW, minW, patW] = [isWild(m[2]), isWild(m[3]), isWild(m[4])];
  const major = majW ? 0 : +m[2], minor = minW ? 0 : +m[3], patch = patW ? 0 : +m[4];
  const pre = m[5] ? m[5].split('.') : [];
  const base = sv(major, minor, patch, pre);
  if (majW) return [];
  if (op === '^') {
    let upper;
    if (major > 0) upper = sv(major + 1, 0, 0);
    else if (minW) upper = sv(1, 0, 0);
    else if (minor > 0) upper = sv(0, minor + 1, 0);
    else if (patW) upper = sv(0, 1, 0);
    else upper = sv(0, 0, patch + 1);
    return [['>=', base], ['<', upper]];
  }
  if (op === '~') {
    const upper = minW ? sv(major + 1, 0, 0) : sv(major, minor + 1, 0);
    return [['>=', base], ['<', upper]];
  }
  if (minW || patW) {
    const low = base;
    const high = minW ? sv(major + 1, 0, 0) : sv(major, minor + 1, 0);
    switch (op) {
      case '': case '=': return [['>=', low], ['<', high]];
      case '>=': return [['>=', low]];
      case '>': return [['>=', high]];
      case '<': return [['<', low]];
      case '<=': return [['<', high]];
      default: err(`عملگر «${op}» با wildcard پشتیبانی نمی‌شود.`);
    }
  }
  return [[op || '=', base]];
}
function satisfiesComparator(version, [op, target]) {
  const c = compareParsed(version, target);
  switch (op) {
    case '=': return c === 0;
    case '>': return c > 0;
    case '<': return c < 0;
    case '>=': return c >= 0;
    case '<=': return c <= 0;
    default: return false;
  }
}
/** semverSatisfies(version, range) — ^ ~ >= <= > < = ، wildcard، || ، بازهٔ خط‌تیره‌ای */
function semverSatisfies(version, range) {
  const v = parseSemver(version);
  needStr(range, 'بازه');
  const r = range.trim();
  if (!r) err('بازه را وارد کنید؛ مثال: ^1.2.0');
  return r.split('||').some((partRaw) => {
    const part = partRaw.trim();
    const hyphen = /^(\S+)\s+-\s+(\S+)$/.exec(part);
    if (hyphen) {
      const lo = expandComparator('>=' + hyphen[1]);
      // سقف بازهٔ خط‌تیره‌ای: نسخهٔ کامل یعنی <=، ناقص یعنی < مرز بعدی
      const hiToken = hyphen[2];
      const hiParts = hiToken.replace(/^v/, '').split('.');
      let hi;
      if (hiParts.length >= 3) hi = [['<=', parseSemver(hiToken)]];
      else if (hiParts.length === 2) hi = [['<', sv(+hiParts[0], +hiParts[1] + 1, 0)]];
      else hi = [['<', sv(+hiParts[0] + 1, 0, 0)]];
      return [...lo, ...hi].every((c) => satisfiesComparator(v, c));
    }
    const tokens = part.split(/\s+/).filter(Boolean);
    // چسباندن عملگر جدا از نسخه: «>= 1.2.3»
    const merged = [];
    for (const tok of tokens) {
      if (/^(\^|~|>=|<=|>|<|=)$/.test(tok) && merged.length >= 0) merged.push(tok);
      else if (merged.length && /^(\^|~|>=|<=|>|<|=)$/.test(merged[merged.length - 1])) {
        merged[merged.length - 1] += tok;
      } else merged.push(tok);
    }
    const comparators = merged.flatMap(expandComparator);
    return comparators.every((c) => satisfiesComparator(v, c));
  });
}

/* ============================================================
   ۱۵) تولیدکنندهٔ docker-compose.yml
   ============================================================ */
const DOCKER_SERVICES = {
  nginx: { labelFa: 'Nginx (وب‌سرور)', defaultPort: 8080, containerPort: 80 },
  postgres: { labelFa: 'PostgreSQL', defaultPort: 5432, containerPort: 5432 },
  redis: { labelFa: 'Redis', defaultPort: 6379, containerPort: 6379 },
  mysql: { labelFa: 'MySQL', defaultPort: 3306, containerPort: 3306 },
  mongo: { labelFa: 'MongoDB', defaultPort: 27017, containerPort: 27017 },
  node: { labelFa: 'اپ Node.js (build از Dockerfile)', defaultPort: 3000, containerPort: 3000 },
  wordpress: { labelFa: 'WordPress', defaultPort: 8081, containerPort: 80 },
};
/** dockerCompose({services, ports, dbName, dbUser, dbPassword, projectName}) */
function dockerCompose(opts = {}) {
  const o = opts || {};
  let services = o.services || [];
  if (isObj(services)) services = Object.keys(services).filter((k) => services[k]);
  services = [...new Set(services)].filter((s) => s in DOCKER_SERVICES);
  if (!services.length) err('دست‌کم یک سرویس را انتخاب کنید.');
  const ports = o.ports || {};
  const dbName = o.dbName || 'app_db';
  const dbUser = o.dbUser || 'app_user';
  const dbPassword = o.dbPassword || 'change-me-please';
  const portOf = (s) => {
    const p = Number(ports[s] ?? DOCKER_SERVICES[s].defaultPort);
    if (!Number.isInteger(p) || p < 1 || p > 65535) err(`پورت سرویس ${s} باید بین ۱ تا ۶۵۵۳۵ باشد.`);
    return p;
  };
  const volumes = new Set();
  const blocks = [];
  const add = (name, lines) => blocks.push([`  ${name}:`, ...lines.map((l) => '    ' + l)].join('\n'));
  const envLines = (pairs) => ['environment:', ...pairs.map(([k, v]) => `  ${k}: ${JSON.stringify(String(v))}`)];

  for (const s of services) {
    if (s === 'nginx') {
      add('nginx', [
        'image: nginx:alpine', 'container_name: nginx', 'restart: unless-stopped',
        'ports:', `  - "${portOf(s)}:80"`,
        'volumes:', '  - ./html:/usr/share/nginx/html:ro',
      ]);
    } else if (s === 'postgres') {
      volumes.add('postgres_data');
      add('postgres', [
        'image: postgres:16-alpine', 'container_name: postgres', 'restart: unless-stopped',
        ...envLines([['POSTGRES_DB', dbName], ['POSTGRES_USER', dbUser], ['POSTGRES_PASSWORD', dbPassword]]),
        'ports:', `  - "${portOf(s)}:5432"`,
        'volumes:', '  - postgres_data:/var/lib/postgresql/data',
        'healthcheck:', '  test: ["CMD-SHELL", "pg_isready -U ' + dbUser + '"]',
        '  interval: 5s', '  timeout: 3s', '  retries: 5',
      ]);
    } else if (s === 'redis') {
      volumes.add('redis_data');
      add('redis', [
        'image: redis:7-alpine', 'container_name: redis', 'restart: unless-stopped',
        'command: redis-server --appendonly yes',
        'ports:', `  - "${portOf(s)}:6379"`,
        'volumes:', '  - redis_data:/data',
      ]);
    } else if (s === 'mysql') {
      volumes.add('mysql_data');
      add('mysql', [
        'image: mysql:8', 'container_name: mysql', 'restart: unless-stopped',
        ...envLines([['MYSQL_DATABASE', dbName], ['MYSQL_USER', dbUser],
                     ['MYSQL_PASSWORD', dbPassword], ['MYSQL_ROOT_PASSWORD', dbPassword]]),
        'ports:', `  - "${portOf(s)}:3306"`,
        'volumes:', '  - mysql_data:/var/lib/mysql',
      ]);
    } else if (s === 'mongo') {
      volumes.add('mongo_data');
      add('mongo', [
        'image: mongo:7', 'container_name: mongo', 'restart: unless-stopped',
        ...envLines([['MONGO_INITDB_ROOT_USERNAME', dbUser], ['MONGO_INITDB_ROOT_PASSWORD', dbPassword]]),
        'ports:', `  - "${portOf(s)}:27017"`,
        'volumes:', '  - mongo_data:/data/db',
      ]);
    } else if (s === 'node') {
      const deps = services.filter((x) => ['postgres', 'redis', 'mysql', 'mongo'].includes(x));
      add('app', [
        'build: .', 'container_name: app', 'restart: unless-stopped',
        ...envLines([['NODE_ENV', 'production'], ['PORT', '3000']]),
        'ports:', `  - "${portOf(s)}:3000"`,
        ...(deps.length ? ['depends_on:', ...deps.map((d) => `  - ${d}`)] : []),
      ]);
    } else if (s === 'wordpress') {
      volumes.add('wordpress_data');
      const hasMysql = services.includes('mysql');
      if (!hasMysql) {
        volumes.add('wordpress_db_data');
        add('wordpress-db', [
          'image: mysql:8', 'container_name: wordpress-db', 'restart: unless-stopped',
          ...envLines([['MYSQL_DATABASE', 'wordpress'], ['MYSQL_USER', dbUser],
                       ['MYSQL_PASSWORD', dbPassword], ['MYSQL_ROOT_PASSWORD', dbPassword]]),
          'volumes:', '  - wordpress_db_data:/var/lib/mysql',
        ]);
      }
      add('wordpress', [
        'image: wordpress:latest', 'container_name: wordpress', 'restart: unless-stopped',
        ...envLines([
          ['WORDPRESS_DB_HOST', hasMysql ? 'mysql:3306' : 'wordpress-db:3306'],
          ['WORDPRESS_DB_NAME', hasMysql ? dbName : 'wordpress'],
          ['WORDPRESS_DB_USER', dbUser], ['WORDPRESS_DB_PASSWORD', dbPassword],
        ]),
        'ports:', `  - "${portOf(s)}:80"`,
        'volumes:', '  - wordpress_data:/var/www/html',
        'depends_on:', `  - ${hasMysql ? 'mysql' : 'wordpress-db'}`,
      ]);
    }
  }
  const head = o.projectName ? [`name: ${o.projectName}`, ''] : [];
  const tail = volumes.size ? ['', 'volumes:', ...[...volumes].map((v) => `  ${v}:`)] : [];
  return [...head, 'services:', ...blocks, ...tail, ''].join('\n');
}

/* ============================================================
   ۱۶) تولیدکنندهٔ پیکربندی Nginx
   ============================================================ */
/** nginxConfig({mode, domain, upstreamPort, listenPort, root, sslCert, sslKey, clientMaxBodySize, gzip}) */
function nginxConfig(opts = {}) {
  const o = opts || {};
  let mode = o.mode || 'proxy';
  if (mode === 'ssl') mode = 'proxy-ssl';
  if (!['proxy', 'static', 'proxy-ssl', 'static-ssl'].includes(mode)) err('حالت Nginx نامعتبر است.');
  const domain = String(o.domain || '').trim();
  if (!domain || !/^[A-Za-z0-9._*-]+(\s+[A-Za-z0-9._*-]+)*$/.test(domain)) {
    err('دامنه را درست وارد کنید؛ مثال: example.com');
  }
  const useSsl = mode.endsWith('-ssl');
  const isProxy = mode.startsWith('proxy');
  const upstreamPort = Number(o.upstreamPort ?? o.port ?? 3000);
  const root = String(o.root || '/var/www/html').trim();
  const cert = o.sslCert || `/etc/letsencrypt/live/${domain.split(' ')[0]}/fullchain.pem`;
  const key = o.sslKey || `/etc/letsencrypt/live/${domain.split(' ')[0]}/privkey.pem`;
  const bodySize = o.clientMaxBodySize || '10m';
  const location = isProxy ? [
    '    location / {',
    `        proxy_pass http://127.0.0.1:${upstreamPort};`,
    '        proxy_http_version 1.1;',
    '        proxy_set_header Host $host;',
    '        proxy_set_header X-Real-IP $remote_addr;',
    '        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;',
    '        proxy_set_header X-Forwarded-Proto $scheme;',
    '        proxy_set_header Upgrade $http_upgrade;',
    '        proxy_set_header Connection "upgrade";',
    '    }',
  ] : [
    `    root ${root};`,
    '    index index.html;',
    '',
    '    location / {',
    '        try_files $uri $uri/ /index.html;',
    '    }',
    '',
    '    location ~* \\.(js|css|png|jpg|jpeg|gif|svg|ico|woff2?)$ {',
    '        expires 30d;',
    '        add_header Cache-Control "public, immutable";',
    '    }',
  ];
  const common = [
    `    server_name ${domain};`,
    `    client_max_body_size ${bodySize};`,
    ...(o.gzip ? ['    gzip on;', '    gzip_types text/plain text/css application/json application/javascript image/svg+xml;'] : []),
    '',
    ...location,
  ];
  const blocks = [];
  if (useSsl) {
    blocks.push([
      'server {',
      '    listen 80;',
      `    server_name ${domain};`,
      '    return 301 https://$host$request_uri;',
      '}',
      '',
      'server {',
      '    listen 443 ssl;',
      '    http2 on;',
      `    ssl_certificate ${cert};`,
      `    ssl_certificate_key ${key};`,
      '    ssl_protocols TLSv1.2 TLSv1.3;',
      '    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;',
      ...common,
      '}',
    ].join('\n'));
  } else {
    const listenPort = Number(o.listenPort ?? 80);
    blocks.push(['server {', `    listen ${listenPort};`, ...common, '}'].join('\n'));
  }
  return blocks.join('\n') + '\n';
}

/* ============================================================
   ۱۷) ویرایشگر فایل .env
   ============================================================ */
function parseEnvValue(raw) {
  const v = raw.trim();
  if (v.startsWith('"') && v.length >= 2) {
    const end = v.indexOf('"', 1);
    if (end === -1) return { value: v.slice(1), quoted: 'double', unterminated: true };
    return {
      value: v.slice(1, end).replace(/\\n/g, '\n').replace(/\\r/g, '\r')
        .replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\\\/g, '\\'),
      quoted: 'double',
    };
  }
  if (v.startsWith("'") && v.length >= 2) {
    const end = v.indexOf("'", 1);
    if (end === -1) return { value: v.slice(1), quoted: 'single', unterminated: true };
    return { value: v.slice(1, end), quoted: 'single' };
  }
  const commentIdx = v.indexOf(' #');
  return { value: (commentIdx === -1 ? v : v.slice(0, commentIdx)).trim(), quoted: null };
}
/** parseEnv(text) → {entries:[{key,value,line}], errors:[{line,message}], warnings:[...]} */
function parseEnv(text) {
  needStr(text, 'متن .env');
  const entries = [], errors = [], warnings = [];
  const seen = new Map();
  text.split(/\r?\n/).forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) return;
    const body = line.replace(/^export\s+/, '');
    const eq = body.indexOf('=');
    if (eq === -1) {
      errors.push({ line: lineNo, message: `خط ${lineNo}: علامت = پیدا نشد («${line}»).` });
      return;
    }
    const key = body.slice(0, eq).trim();
    const rawValue = body.slice(eq + 1);
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      errors.push({ line: lineNo, message: `خط ${lineNo}: نام متغیر «${key}» نامعتبر است (فقط حرف، رقم و _ و شروع با حرف یا _).` });
    }
    const { value, quoted, unterminated } = parseEnvValue(rawValue);
    if (unterminated) errors.push({ line: lineNo, message: `خط ${lineNo}: گیومهٔ مقدار ${key} بسته نشده است.` });
    if (!quoted && /\s/.test(value)) {
      warnings.push({ line: lineNo, message: `خط ${lineNo}: مقدار ${key} فاصله دارد ولی بدون گیومه است؛ بهتر است داخل "..." باشد.` });
    }
    if (seen.has(key)) {
      warnings.push({ line: lineNo, message: `خط ${lineNo}: کلید ${key} تکراری است (قبلاً خط ${seen.get(key)}).` });
    } else seen.set(key, lineNo);
    entries.push({ key, value, line: lineNo });
  });
  return { entries, errors, warnings };
}
function stringifyEnv(entries) {
  return entries.filter((e) => e.key && e.key.trim()).map((e) => {
    const v = String(e.value ?? '');
    const needsQuote = v === '' ? false : /[\s#"'$]/.test(v);
    const out = needsQuote
      ? '"' + v.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n') + '"'
      : v;
    return `${e.key.trim()}=${out}`;
  }).join('\n') + (entries.length ? '\n' : '');
}
function validateEnvEntries(entries) {
  const errors = [], warnings = [];
  const seen = new Set();
  entries.forEach((e, i) => {
    const key = (e.key || '').trim();
    if (!key) { if (e.value) errors.push(`ردیف ${i + 1}: نام متغیر خالی است.`); return; }
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) errors.push(`«${key}»: نام نامعتبر (فقط حرف، رقم و _).`);
    if (seen.has(key)) warnings.push(`«${key}»: کلید تکراری.`);
    seen.add(key);
  });
  return { errors, warnings };
}

/* ============================================================
   ۱۸) تحلیل‌گر سربرگ‌های پاسخ HTTP
   ============================================================ */
const HEADER_INFO = {
  'content-type': 'نوع محتوای بدنه (مثلاً application/json یا text/html) و معمولاً charset.',
  'content-length': 'طول بدنهٔ پاسخ به بایت.',
  'cache-control': 'دستورهای کش: مدت نگهداری، عمومی/خصوصی بودن و نیاز به اعتبارسنجی دوباره.',
  'etag': 'شناسهٔ نسخهٔ منبع برای کش شرطی (If-None-Match).',
  'last-modified': 'زمان آخرین تغییر منبع؛ برای کش شرطی استفاده می‌شود.',
  'expires': 'زمان انقضای کش (روش قدیمی‌تر از Cache-Control).',
  'date': 'زمان تولید پاسخ در سرور.',
  'server': 'نام/نسخهٔ نرم‌افزار سرور؛ افشای آن می‌تواند به مهاجم کمک کند.',
  'x-powered-by': 'فناوری سمت سرور (مثلاً Express یا PHP)؛ بهتر است حذف شود.',
  'set-cookie': 'کوکی‌ای که سرور در مرورگر ذخیره می‌کند؛ به پرچم‌های HttpOnly و Secure و SameSite دقت کنید.',
  'location': 'نشانی مقصد در پاسخ‌های ریدایرکت (3xx).',
  'content-encoding': 'فشرده‌سازی بدنه (gzip، br و…).',
  'vary': 'سربرگ‌های درخواستی که پاسخ بر اساس آن‌ها فرق می‌کند (برای کش مهم است).',
  'access-control-allow-origin': 'دامنه‌های مجاز برای خواندن پاسخ در CORS؛ مقدار * یعنی همه.',
  'access-control-allow-methods': 'متدهای مجاز در CORS.',
  'access-control-allow-headers': 'سربرگ‌های مجاز در درخواست CORS.',
  'access-control-allow-credentials': 'آیا کوکی/اعتبارنامه در CORS مجاز است.',
  'strict-transport-security': 'HSTS: مرورگر را مجبور می‌کند فقط با HTTPS وصل شود.',
  'content-security-policy': 'CSP: منابع مجاز اسکریپت/استایل/تصویر؛ سپر اصلی در برابر XSS.',
  'x-content-type-options': 'با مقدار nosniff جلوی حدس‌زدن نوع محتوا توسط مرورگر را می‌گیرد.',
  'x-frame-options': 'جلوگیری از قرارگرفتن صفحه در iframe سایت‌های دیگر (ضد Clickjacking).',
  'referrer-policy': 'مقدار ارسالی در سربرگ Referer هنگام رفتن به سایت‌های دیگر.',
  'permissions-policy': 'دسترسی به قابلیت‌های مرورگر مثل دوربین و موقعیت مکانی را محدود می‌کند.',
  'x-xss-protection': 'فیلتر XSS قدیمی مرورگرها؛ امروز CSP جای آن را گرفته است.',
  'alt-svc': 'پروتکل‌های جایگزین مثل HTTP/3 را تبلیغ می‌کند.',
  'connection': 'مدیریت اتصال (keep-alive یا close).',
  'keep-alive': 'پارامترهای زنده‌نگه‌داشتن اتصال.',
  'transfer-encoding': 'نحوهٔ انتقال بدنه؛ chunked یعنی تکه‌تکه بدون طول از پیش معلوم.',
  'accept-ranges': 'پشتیبانی از دانلود تکه‌ای (Range)؛ برای ویدیو و ادامهٔ دانلود.',
  'content-disposition': 'نمایش inline یا دانلود فایل با نام مشخص.',
  'retry-after': 'در پاسخ 429/503 می‌گوید چه‌قدر صبر کنید.',
  'www-authenticate': 'روش احراز هویت موردنیاز (در پاسخ 401).',
  'age': 'مدت زمانی که پاسخ در کش واسطه مانده است (ثانیه).',
  'via': 'پروکسی‌هایی که پاسخ از آن‌ها گذشته است.',
  'cf-cache-status': 'وضعیت کش Cloudflare (HIT/MISS و…).',
  'x-request-id': 'شناسهٔ یکتای درخواست برای ردیابی در لاگ‌ها.',
  'x-ratelimit-limit': 'سقف مجاز درخواست در بازهٔ محدودیت نرخ.',
  'x-ratelimit-remaining': 'تعداد درخواست باقی‌مانده تا سقف نرخ.',
};
const SECURITY_HEADERS = [
  ['strict-transport-security', 'HSTS وجود ندارد؛ مرورگر ممکن است با HTTP وصل شود.'],
  ['content-security-policy', 'CSP وجود ندارد؛ خطر XSS بیشتر است.'],
  ['x-content-type-options', 'X-Content-Type-Options: nosniff وجود ندارد.'],
  ['x-frame-options', 'X-Frame-Options وجود ندارد؛ خطر Clickjacking (مگر CSP با frame-ancestors داشته باشید).'],
  ['referrer-policy', 'Referrer-Policy وجود ندارد؛ نشانی صفحه ممکن است به سایت‌های دیگر نشت کند.'],
  ['permissions-policy', 'Permissions-Policy وجود ندارد؛ دسترسی به دوربین/موقعیت محدود نشده است.'],
];
/** analyzeHeaders(text) → {statusLine, headers, missingSecurity, warnings} */
function analyzeHeaders(text) {
  needStr(text, 'سربرگ‌ها');
  const lines = text.split(/\r?\n/);
  let statusLine = null;
  const headers = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    if (/^HTTP\/[\d.]+\s+\d{3}/i.test(line.trim())) { statusLine = line.trim(); continue; }
    if (/^\s/.test(line) && headers.length) { // ادامهٔ خط قبلی (folding)
      headers[headers.length - 1].value += ' ' + line.trim();
      continue;
    }
    const idx = line.indexOf(':');
    if (idx === -1) err(`خط نامعتبر «${line.trim()}»؛ قالب سربرگ: Name: Value`);
    const name = line.slice(0, idx).trim();
    const value = line.slice(idx + 1).trim();
    const lower = name.toLowerCase();
    headers.push({
      name, value,
      descriptionFa: HEADER_INFO[lower] || 'سربرگ ناشناخته یا سفارشی.',
      known: lower in HEADER_INFO,
      security: SECURITY_HEADERS.some(([n]) => n === lower),
    });
  }
  if (!headers.length) err('هیچ سربرگی پیدا نشد؛ متن پاسخ HTTP را بچسبانید.');
  const present = new Set(headers.map((h) => h.name.toLowerCase()));
  const csp = headers.find((h) => h.name.toLowerCase() === 'content-security-policy');
  const missingSecurity = SECURITY_HEADERS
    .filter(([name]) => !present.has(name))
    .filter(([name]) => !(name === 'x-frame-options' && csp && /frame-ancestors/i.test(csp.value)))
    .map(([name, message]) => ({ name, message }));
  const warnings = [];
  for (const h of headers) {
    const lower = h.name.toLowerCase();
    if (lower === 'server' || lower === 'x-powered-by') {
      warnings.push(`سربرگ ${h.name} فناوری سرور را افشا می‌کند؛ حذف آن امن‌تر است.`);
    }
    if (lower === 'access-control-allow-origin' && h.value === '*') {
      warnings.push('CORS برای همهٔ دامنه‌ها (*) باز است؛ اگر داده حساس است محدودش کنید.');
    }
    if (lower === 'set-cookie') {
      if (!/httponly/i.test(h.value)) warnings.push('کوکی بدون HttpOnly است؛ اسکریپت‌ها می‌توانند آن را بخوانند.');
      if (!/secure/i.test(h.value)) warnings.push('کوکی بدون Secure است؛ روی HTTP هم ارسال می‌شود.');
      if (!/samesite/i.test(h.value)) warnings.push('کوکی بدون SameSite است؛ خطر CSRF بیشتر می‌شود.');
    }
    if (lower === 'cache-control' && /public/i.test(h.value) && headers.some((x) => x.name.toLowerCase() === 'set-cookie')) {
      warnings.push('پاسخ هم Set-Cookie دارد هم Cache-Control: public؛ ممکن است دادهٔ کاربر در کش مشترک ذخیره شود.');
    }
  }
  return { statusLine, headers, missingSecurity, warnings };
}

/* ============================================================
   ۱۹) تحلیل‌گر User-Agent
   ============================================================ */
/** parseUserAgent(ua) → {browser, browserVersion, os, osVersion, device, engine, isBot} */
function parseUserAgent(ua) {
  needStr(ua, 'User-Agent');
  const s = ua.trim();
  if (!s) err('رشتهٔ User-Agent را وارد کنید.');
  const grab = (re) => { const m = re.exec(s); return m ? m[1] : ''; };
  const isBot = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|headless/i.test(s);
  let browser = 'نامشخص', browserVersion = '';
  const browsers = [
    [/Edg(?:A|iOS)?\/([\d.]+)/, 'Microsoft Edge'],
    [/OPR\/([\d.]+)/, 'Opera'],
    [/SamsungBrowser\/([\d.]+)/, 'Samsung Internet'],
    [/YaBrowser\/([\d.]+)/, 'Yandex Browser'],
    [/CriOS\/([\d.]+)/, 'Google Chrome (iOS)'],
    [/FxiOS\/([\d.]+)/, 'Mozilla Firefox (iOS)'],
    [/Chrome\/([\d.]+)/, 'Google Chrome'],
    [/Firefox\/([\d.]+)/, 'Mozilla Firefox'],
    [/Version\/([\d.]+).*Safari\//, 'Apple Safari'],
    [/MSIE ([\d.]+)/, 'Internet Explorer'],
    [/Trident\/.*rv:([\d.]+)/, 'Internet Explorer'],
  ];
  for (const [re, name] of browsers) {
    const v = grab(re);
    if (v) { browser = name; browserVersion = v; break; }
  }
  if (isBot) {
    const botName = grab(/(Googlebot|Bingbot|DuckDuckBot|YandexBot|Baiduspider|facebookexternalhit|Twitterbot|Slackbot|TelegramBot|Discordbot)/i);
    if (botName) browser = `ربات ${botName}`;
  }
  let os = 'نامشخص', osVersion = '';
  const winMap = { '10.0': '10 / 11', '6.3': '8.1', '6.2': '8', '6.1': '7', '6.0': 'Vista', '5.1': 'XP' };
  if (/Windows NT ([\d.]+)/.test(s)) { os = 'Windows'; osVersion = winMap[grab(/Windows NT ([\d.]+)/)] || grab(/Windows NT ([\d.]+)/); }
  else if (/Android ([\d.]+)/.test(s)) { os = 'Android'; osVersion = grab(/Android ([\d.]+)/); }
  else if (/iPhone|iPad|iPod/.test(s)) { os = 'iOS'; osVersion = grab(/OS ([\d_]+)/).replace(/_/g, '.'); }
  else if (/Mac OS X ([\d_]+)/.test(s)) { os = 'macOS'; osVersion = grab(/Mac OS X ([\d_]+)/).replace(/_/g, '.'); }
  else if (/CrOS/.test(s)) os = 'ChromeOS';
  else if (/Linux/.test(s)) os = 'Linux';
  let device = 'رایانه (Desktop)';
  if (isBot) device = 'ربات / خزنده';
  else if (/iPad|Tablet|PlayBook|Silk/i.test(s) || (/Android/.test(s) && !/Mobile/.test(s))) device = 'تبلت';
  else if (/Mobile|iPhone|iPod|Android.*Mobile|Windows Phone/i.test(s)) device = 'موبایل';
  let engine = 'نامشخص';
  if (/Trident|MSIE/.test(s)) engine = 'Trident';
  else if (/Firefox\/|FxiOS/.test(s) && !/FxiOS/.test(s)) engine = 'Gecko';
  else if (/AppleWebKit/.test(s)) engine = /Chrome\/|Chromium|Edg|OPR|SamsungBrowser/.test(s) ? 'Blink' : 'WebKit';
  else if (/Gecko\//.test(s)) engine = 'Gecko';
  return { browser, browserVersion, os, osVersion, device, engine, isBot, raw: s };
}

/* ============================================================
   ۲۰) تغییر اندازهٔ تصویر — توابع کمکی خالص (Canvas در رابط)
   ============================================================ */
function formatBytes(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${faNum(n)} بایت`;
  if (n < 1024 * 1024) return `${(n / 1024).toLocaleString('fa-IR', { maximumFractionDigits: 1 })} کیلوبایت`;
  return `${(n / (1024 * 1024)).toLocaleString('fa-IR', { maximumFractionDigits: 2 })} مگابایت`;
}
function calcResizeDimensions({ width, height, targetWidth, targetHeight, keepRatio = true } = {}) {
  if (!(width > 0) || !(height > 0)) err('ابعاد اصلی تصویر نامعتبر است.');
  let w = Number(targetWidth) || 0, h = Number(targetHeight) || 0;
  if (!w && !h) { w = width; h = height; }
  else if (keepRatio) {
    if (w && !h) h = Math.round((w * height) / width);
    else if (h && !w) w = Math.round((h * width) / height);
    else {
      const scale = Math.min(w / width, h / height);
      w = Math.round(width * scale); h = Math.round(height * scale);
    }
  }
  return { width: Math.max(1, Math.round(w)), height: Math.max(1, Math.round(h)) };
}

/* ============================================================
   ۲۱) Cron → تایمر systemd (زیرمجموعهٔ رایج)
   ============================================================ */
const CRON_ALIASES = {
  '@hourly': '0 * * * *', '@daily': '0 0 * * *', '@midnight': '0 0 * * *',
  '@weekly': '0 0 * * 0', '@monthly': '0 0 1 * *', '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
};
const DOW_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function cronFieldToSystemd(field, { min, max, names = null, pad = 0 }) {
  const convAtom = (atom) => {
    if (names) {
      const idx = names.findIndex((n) => n.toLowerCase() === atom.toLowerCase());
      if (idx !== -1) return names[idx];
    }
    const n = Number(atom);
    if (!Number.isInteger(n) || n < min || n > max) err(`مقدار «${atom}» خارج از بازهٔ ${min} تا ${max} است.`);
    if (names) return names[n]; // روز هفته در systemd با نام می‌آید: Mon..Fri
    return String(n).padStart(pad, '0');
  };
  return field.split(',').map((part) => {
    const [range, step] = part.split('/');
    if (step !== undefined && (!/^\d+$/.test(step) || +step < 1)) err(`گام «${part}» در Cron نامعتبر است.`);
    let base;
    if (range === '*') base = step ? `${String(min).padStart(pad, '0')}` : '*';
    else if (range.includes('-')) {
      const [a, b] = range.split('-');
      base = `${convAtom(a)}..${convAtom(b)}`;
    } else base = convAtom(range);
    return step ? `${base}/${step}` : base;
  }).join(',');
}
/** cronToSystemd(expr) → مقدار OnCalendar (رشته) */
function cronToSystemd(expr) {
  needStr(expr, 'عبارت Cron');
  let e = expr.trim().toLowerCase();
  if (CRON_ALIASES[e]) e = CRON_ALIASES[e];
  if (e === '@reboot') err('@reboot معادل OnCalendar ندارد؛ در systemd از OnBootSec استفاده کنید.');
  const fields = e.split(/\s+/);
  if (fields.length !== 5) err('عبارت Cron باید ۵ بخش داشته باشد: دقیقه ساعت روز ماه روزِهفته');
  const [minute, hour, dom, month, dow] = fields;
  // نام ماه‌ها
  const monthNames = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const normMonth = month.replace(/[a-z]{3}/g, (m) => {
    const idx = monthNames.indexOf(m);
    if (idx === -1) err(`نام ماه «${m}» نامعتبر است.`);
    return String(idx + 1);
  });
  const dowNamesLower = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const normDow = dow.replace(/[a-z]{3}/g, (m) => {
    const idx = dowNamesLower.indexOf(m);
    if (idx === -1) err(`نام روز هفته «${m}» نامعتبر است.`);
    return String(idx);
  }).replace(/\b7\b/g, '0');
  if (dom !== '*' && normDow !== '*') {
    err('ترکیب هم‌زمان «روز ماه» و «روز هفته» در Cron معنای OR دارد و معادل دقیق systemd ندارد؛ این زیرمجموعه پشتیبانی نمی‌کند.');
  }
  if (normDow.includes('/')) err('گام (/) روی روز هفته در این زیرمجموعه پشتیبانی نمی‌شود.');
  const mm = cronFieldToSystemd(minute, { min: 0, max: 59, pad: 2 });
  const hh = cronFieldToSystemd(hour, { min: 0, max: 23, pad: 2 });
  const dd = cronFieldToSystemd(dom, { min: 1, max: 31, pad: 2 });
  const mo = cronFieldToSystemd(normMonth, { min: 1, max: 12, pad: 2 });
  const dowPart = normDow === '*' ? '' :
    cronFieldToSystemd(normDow, { min: 0, max: 6, names: DOW_NAMES }) + ' ';
  // دقیقه/ساعت پله‌ای مثل */15 → در systemd به صورت 00/15 می‌آید که معتبر است
  return `${dowPart}*-${mo}-${dd} ${hh}:${mm}:00`;
}
/** systemdUnits({expr, description, command, user, workingDirectory, persistent}) */
function systemdUnits(opts = {}) {
  const o = opts || {};
  const onCalendar = cronToSystemd(o.expr || '');
  const name = String(o.name || 'my-job').trim().replace(/[^A-Za-z0-9_.-]/g, '-') || 'my-job';
  const description = o.description || 'کار زمان‌بندی‌شدهٔ من';
  const command = o.command || '/usr/bin/echo hello';
  const timer = [
    '[Unit]',
    `Description=${description} (timer)`,
    '',
    '[Timer]',
    `OnCalendar=${onCalendar}`,
    `Persistent=${o.persistent === false ? 'false' : 'true'}`,
    `Unit=${name}.service`,
    '',
    '[Install]',
    'WantedBy=timers.target',
    '',
  ].join('\n');
  const service = [
    '[Unit]',
    `Description=${description}`,
    '',
    '[Service]',
    'Type=oneshot',
    ...(o.user ? [`User=${o.user}`] : []),
    ...(o.workingDirectory ? [`WorkingDirectory=${o.workingDirectory}`] : []),
    `ExecStart=${command}`,
    '',
  ].join('\n');
  return { onCalendar, timer, service, name };
}

/* ============================================================
   ۲۲) مبدل کدگذاری متن (Hex / Binary / Octal / Codepoint / Unicode)
   ============================================================ */
const utf8Bytes = (s) => new TextEncoder().encode(s);
function textToHex(text, separator = ' ') {
  needStr(text);
  return [...utf8Bytes(text)].map((b) => b.toString(16).padStart(2, '0')).join(separator);
}
function hexToText(hex) {
  needStr(hex, 'Hex');
  const clean = hex.trim().replace(/^0x/i, '').replace(/[\s,;-]/g, '').replace(/0x/gi, '');
  if (!clean) return '';
  if (!/^[0-9a-fA-F]+$/.test(clean) || clean.length % 2) err('رشتهٔ Hex نامعتبر است؛ تعداد ارقام باید زوج باشد.');
  const bytes = Uint8Array.from(clean.match(/../g).map((h) => parseInt(h, 16)));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
  catch { err('بایت‌های Hex متن UTF-8 معتبر نمی‌سازند.'); }
}
function textToBinary(text, separator = ' ') {
  needStr(text);
  return [...utf8Bytes(text)].map((b) => b.toString(2).padStart(8, '0')).join(separator);
}
function binaryToText(binary) {
  needStr(binary, 'باینری');
  const parts = binary.trim().split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return '';
  const bytes = parts.map((p) => {
    if (!/^[01]{1,8}$/.test(p)) err(`گروه باینری «${p}» نامعتبر است (۱ تا ۸ بیت).`);
    return parseInt(p, 2);
  });
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)); }
  catch { err('بایت‌های باینری متن UTF-8 معتبر نمی‌سازند.'); }
}
function textToOctal(text, separator = ' ') {
  needStr(text);
  return [...utf8Bytes(text)].map((b) => b.toString(8).padStart(3, '0')).join(separator);
}
function octalToText(octal) {
  needStr(octal, 'اکتال');
  const parts = octal.trim().split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return '';
  const bytes = parts.map((p) => {
    if (!/^[0-7]{1,3}$/.test(p) || parseInt(p, 8) > 255) err(`گروه اکتال «${p}» نامعتبر است.`);
    return parseInt(p, 8);
  });
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(bytes)); }
  catch { err('بایت‌های اکتال متن UTF-8 معتبر نمی‌سازند.'); }
}
function textToCodepoints(text, separator = ' ') {
  needStr(text);
  return [...text].map((ch) => ch.codePointAt(0)).join(separator);
}
function codepointsToText(input) {
  needStr(input, 'کدپوینت');
  const parts = input.trim().split(/[\s,;]+/).filter(Boolean);
  return parts.map((p) => {
    const n = /^0x/i.test(p) || /^U\+/i.test(p)
      ? parseInt(p.replace(/^(0x|U\+)/i, ''), 16) : Number(p);
    if (!Number.isInteger(n) || n < 0 || n > 0x10ffff) err(`کدپوینت «${p}» نامعتبر است.`);
    return String.fromCodePoint(n);
  }).join('');
}
function textToUnicodeEscape(text) {
  needStr(text);
  return [...text].map((ch) => {
    const cp = ch.codePointAt(0);
    if (cp >= 0x20 && cp < 0x7f) return ch;
    return cp <= 0xffff
      ? '\\u' + cp.toString(16).padStart(4, '0')
      : '\\u{' + cp.toString(16) + '}';
  }).join('');
}
function unicodeEscapeToText(input) {
  needStr(input, 'Unicode escape');
  return input
    .replace(/\\u\{([0-9a-fA-F]+)\}/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)));
}
const ENCODINGS = {
  hex: { labelFa: 'هگزادسیمال (Hex)', encode: (s) => textToHex(s), decode: hexToText },
  binary: { labelFa: 'باینری (Binary)', encode: (s) => textToBinary(s), decode: binaryToText },
  octal: { labelFa: 'اکتال (Octal)', encode: (s) => textToOctal(s), decode: octalToText },
  codepoint: { labelFa: 'کدپوینت دهدهی', encode: (s) => textToCodepoints(s), decode: codepointsToText },
  unicode: { labelFa: 'Unicode Escape ‏(\\u)', encode: textToUnicodeEscape, decode: unicodeEscapeToText },
};

/* ============================================================
   رابط کاربری — کمک‌تابع‌ها (همه با گارد DOM/window)
   ============================================================ */
const hasWindow = typeof window !== 'undefined';
const clApi = () => (hasWindow && window.CL) || {};
const q = (root, sel) => root.querySelector(sel);
const qa = (root, sel) => [...root.querySelectorAll(sel)];
function head(tool) {
  const api = clApi();
  if (typeof api.toolHead === 'function') {
    try { return api.toolHead(tool); } catch { /* fallback below */ }
  }
  return `<div class="panel" style="margin-bottom:16px"><h1>${escHtml(tool.icon)} ${escHtml(tool.titleFa)}</h1>`
    + `<p class="muted">${escHtml(tool.descFa)}</p></div>`;
}
function bind(c) {
  const api = clApi();
  if (typeof api.bindCommon === 'function') {
    try { api.bindCommon(c); return; } catch { /* fallback below */ }
  }
  qa(c, '[data-copy-target]').forEach((b) => b.addEventListener('click', () => {
    const el = c.querySelector('#' + b.dataset.copyTarget) ||
               (typeof document !== 'undefined' && document.getElementById(b.dataset.copyTarget));
    if (el) copyFallback('value' in el && el.tagName !== 'DIV' ? el.value : el.textContent);
  }));
}
function copyFallback(text) {
  const api = clApi();
  if (typeof api.copyText === 'function') return api.copyText(text);
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    return navigator.clipboard.writeText(String(text)).then(() => toastMsg('کپی شد 📋'));
  }
  return Promise.resolve(false);
}
function toastMsg(msg, type = 'success') {
  const api = clApi();
  if (typeof api.toast === 'function') api.toast(msg, type);
}
function downloadFile(filename, content, mime = 'text/plain;charset=utf-8') {
  const api = clApi();
  if (typeof api.download === 'function') { api.download(filename, content, mime); return; }
  if (typeof document === 'undefined') return;
  const blob = content instanceof Blob ? content : new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
const outHead = (label, id) =>
  `<div class="output-head"><span class="field-label">${escHtml(label)}</span>`
  + `<button class="btn btn-ghost btn-sm" data-copy-target="${id}">📋 کپی</button></div>`;
const errHtml = (id) => `<p class="error-text" id="${id}" role="alert" hidden></p>`;
function showErr(c, id, msg) {
  const el = q(c, '#' + id);
  if (el) { el.textContent = msg || ''; el.hidden = !msg; }
}
function define(def, renderFn) {
  const tool = { ...def, render(c) { return renderFn(c, tool); } };
  return tool;
}
function wireLive(c, run) {
  qa(c, 'input, textarea, select').forEach((el) => {
    el.addEventListener('input', run);
    el.addEventListener('change', run);
  });
  run();
}
/** مبدل دوطرفهٔ عمومی: ورودی ⇄ خروجی با جهت، نمونه، پاک‌کردن و دانلود */
function renderConverter(c, tool, opts) {
  const p = opts.prefix;
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="toolbar">
      <button class="btn btn-primary btn-sm" data-dir="forward">${escHtml(opts.forwardLabel)}</button>
      <button class="btn btn-sm" data-dir="backward">${escHtml(opts.backwardLabel)}</button>
      ${opts.controlsHtml || ''}
      <span style="flex:1"></span>
      <button class="btn btn-ghost btn-sm" id="${p}Sample">نمونه</button>
      <button class="btn btn-ghost btn-sm" id="${p}Swap">⇅ جابه‌جایی</button>
      <button class="btn btn-ghost btn-sm" id="${p}Clear">پاک کردن</button>
      ${opts.downloadName ? `<button class="btn btn-ghost btn-sm" id="${p}Download">⬇ دانلود خروجی</button>` : ''}
    </div>
    ${opts.noteHtml || ''}
    <div class="grid-2">
      <label class="field"><span class="field-label" id="${p}InLabel">ورودی</span>
        <textarea class="code-area" id="${p}In" rows="${opts.rows || 12}" spellcheck="false"></textarea></label>
      <div>
        ${outHead('خروجی', p + 'Out')}
        <textarea class="code-area" id="${p}Out" rows="${opts.rows || 12}" readonly spellcheck="false"></textarea>
      </div>
    </div>
    ${errHtml(p + 'Err')}
    <p class="success-text" id="${p}Status" role="status"></p>
  </div>`;
  let dir = 'forward';
  const inp = q(c, `#${p}In`), out = q(c, `#${p}Out`);
  const run = () => {
    showErr(c, p + 'Err', '');
    q(c, `#${p}Status`).textContent = '';
    q(c, `#${p}InLabel`).textContent = dir === 'forward' ? opts.forwardLabel : opts.backwardLabel;
    if (!inp.value.trim()) { out.value = ''; return; }
    try {
      const result = opts.convert(dir, inp.value, c);
      out.value = typeof result === 'string' ? result : result.text;
      if (result && result.status) q(c, `#${p}Status`).textContent = result.status;
    } catch (e) {
      out.value = '';
      showErr(c, p + 'Err', e.message || 'ورودی نامعتبر است.');
    }
  };
  qa(c, '[data-dir]').forEach((b) => b.addEventListener('click', () => {
    dir = b.dataset.dir;
    qa(c, '[data-dir]').forEach((x) => x.classList.toggle('btn-primary', x === b));
    run();
  }));
  inp.addEventListener('input', run);
  qa(c, 'select, input[type="checkbox"]').forEach((el) => el.addEventListener('change', run));
  q(c, `#${p}Sample`).addEventListener('click', () => { inp.value = opts.sample || ''; run(); });
  q(c, `#${p}Clear`).addEventListener('click', () => { inp.value = ''; run(); inp.focus(); });
  q(c, `#${p}Swap`).addEventListener('click', () => {
    if (!out.value) return;
    inp.value = out.value;
    dir = dir === 'forward' ? 'backward' : 'forward';
    qa(c, '[data-dir]').forEach((x) => x.classList.toggle('btn-primary', x.dataset.dir === dir));
    run();
  });
  if (opts.downloadName) {
    q(c, `#${p}Download`).addEventListener('click', () => {
      if (out.value) downloadFile(opts.downloadName(dir), out.value);
    });
  }
  if (opts.sample) inp.value = opts.sample;
  run();
  bind(c);
}

/* ============================================================
   تعریف ابزارها
   ============================================================ */
const TOOLS2 = [

define({
  id: 'jsonpath-query', titleFa: 'پرس‌وجوی JSONPath', icon: '🛤️', category: 'داده و JSON',
  descFa: 'استخراج مقادیر از JSON با مسیرهایی مثل $.store.book[*].title و فیلتر و جست‌وجوی بازگشتی.',
  keywords: 'jsonpath query json path filter پرسوجو مسیر جیسون فیلتر',
}, (c, tool) => {
  const sample = JSON.stringify({
    store: {
      book: [
        { title: 'کتاب الف', price: 8.95, category: 'reference' },
        { title: 'کتاب ب', price: 12.99, category: 'fiction' },
        { title: 'کتاب ج', price: 8.99, category: 'fiction' },
      ],
      bicycle: { color: 'red', price: 19.95 },
    },
  }, null, 2);
  const examples = ['$.store.book[*].title', '$..price', '$.store.book[?(@.price < 10)]',
    '$.store.book[0]', '$..book[?(@.category == \'fiction\')].title'];
  c.innerHTML = head(tool) + `<div class="panel">
    <label class="field"><span class="field-label">مسیر JSONPath</span>
      <input class="input mono" id="jpPath" spellcheck="false" value="$.store.book[*].title"></label>
    <div class="toolbar">${examples.map((e) =>
      `<button class="chip mono" data-example="${escHtml(e)}">${escHtml(e)}</button>`).join('')}</div>
    <div class="grid-2">
      <label class="field"><span class="field-label">JSON ورودی</span>
        <textarea class="code-area" id="jpIn" rows="14" spellcheck="false"></textarea></label>
      <div>${outHead('نتایج منطبق (JSON)', 'jpOut')}
        <textarea class="code-area" id="jpOut" rows="14" readonly spellcheck="false"></textarea></div>
    </div>
    ${errHtml('jpErr')}
    <p class="muted small" id="jpStatus" role="status"></p>
    <p class="muted small">پشتیبانی: <span class="mono">$.a.b</span>، <span class="mono">[n]</span>،
    <span class="mono">[*]</span>، جست‌وجوی بازگشتی <span class="mono">..key</span>،
    برش <span class="mono">[0:2]</span> و فیلتر <span class="mono">[?(@.price &lt; 10)]</span>.</p>
  </div>`;
  q(c, '#jpIn').value = sample;
  const run = () => {
    showErr(c, 'jpErr', '');
    try {
      const data = JSON.parse(q(c, '#jpIn').value);
      const matches = jsonPathQuery(data, q(c, '#jpPath').value);
      q(c, '#jpOut').value = JSON.stringify(matches, null, 2);
      q(c, '#jpStatus').textContent = `${faNum(matches.length)} نتیجه پیدا شد.`;
    } catch (e) {
      q(c, '#jpOut').value = '';
      q(c, '#jpStatus').textContent = '';
      showErr(c, 'jpErr', e instanceof SyntaxError ? 'JSON ورودی معتبر نیست: ' + e.message : e.message);
    }
  };
  qa(c, '[data-example]').forEach((b) => b.addEventListener('click', () => {
    q(c, '#jpPath').value = b.dataset.example; run();
  }));
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'yaml-json', titleFa: 'مبدل YAML و JSON', icon: '🔄', category: 'داده و JSON',
  descFa: 'تبدیل دوطرفهٔ YAML و JSON برای فایل‌های پیکربندی و Docker Compose.',
  keywords: 'yaml json convert config یمل جیسون تبدیل پیکربندی',
}, (c, tool) => {
  renderConverter(c, tool, {
    prefix: 'yj',
    forwardLabel: 'YAML ← JSON',
    backwardLabel: 'JSON ← YAML',
    sample: [
      '# پیکربندی نمونه', 'name: codeland', 'version: 2', 'debug: true',
      'server:', '  host: localhost', '  port: 8080',
      'tags:', '  - dev', '  - tools',
      'users:', '  - name: Ali', '    role: admin', '  - name: Sara', '    role: user',
    'note: "متن با گیومه"',
    ].join('\n'),
    noteHtml: '<p class="muted small">توجه: این ابزار <strong>زیرمجموعهٔ YAML</strong> را پشتیبانی می‌کند: نگاشت، لیست، اسکالر، ساختار تو در تو با تورفتگی، رشتهٔ گیومه‌دار و توضیح (#). لنگرها (anchors) و تگ‌های پیشرفته پشتیبانی نمی‌شوند.</p>',
    downloadName: (dir) => (dir === 'forward' ? 'output.json' : 'output.yaml'),
    convert(dir, input) {
      if (dir === 'forward') return JSON.stringify(parseYaml(input), null, 2);
      let data;
      try { data = JSON.parse(input); } catch (e) { err('JSON ورودی معتبر نیست: ' + e.message); }
      return jsonToYaml(data);
    },
  });
}),

define({
  id: 'csv-json', titleFa: 'مبدل CSV و JSON', icon: '📊', category: 'داده و JSON',
  descFa: 'تبدیل جدول CSV به JSON و برعکس، با پشتیبانی از فیلدهای گیومه‌دار و جداکننده‌های مختلف.',
  keywords: 'csv json table spreadsheet جدول اکسل تبدیل',
}, (c, tool) => {
  renderConverter(c, tool, {
    prefix: 'cj',
    forwardLabel: 'CSV ← JSON',
    backwardLabel: 'JSON ← CSV',
    controlsHtml: `
      <label class="small">جداکننده
        <select class="select" id="cjDelim" style="width:auto">
          <option value=",">کاما ,</option><option value=";">نقطه‌ویرگول ;</option>
          <option value="\t">تب</option><option value="|">خط عمودی |</option>
        </select></label>
      <label class="small" style="display:flex;align-items:center;gap:6px">
        <input type="checkbox" id="cjHeader" checked> ردیف سرستون دارد</label>
      <label class="small" style="display:flex;align-items:center;gap:6px">
        <input type="checkbox" id="cjInfer" checked> تشخیص عدد و بولین</label>`,
    sample: 'name,age,city,active\n"Ali, Reza",30,Tehran,true\nSara,25,"Shiraz, Fars",false\nMina,41,Isfahan,true',
    downloadName: (dir) => (dir === 'forward' ? 'output.json' : 'output.csv'),
    convert(dir, input, root) {
      const delimiter = q(root, '#cjDelim').value === '\\t' ? '\t' : q(root, '#cjDelim').value;
      const header = q(root, '#cjHeader').checked;
      if (dir === 'forward') {
        const data = csvToJson(input, { delimiter, header, infer: q(root, '#cjInfer').checked });
        return { text: JSON.stringify(data, null, 2), status: `${faNum(data.length)} ردیف تبدیل شد.` };
      }
      let data;
      try { data = JSON.parse(input); } catch (e) { err('JSON ورودی معتبر نیست: ' + e.message); }
      const csv = jsonToCsv(data, { delimiter, header });
      return { text: csv, status: `${faNum(Array.isArray(data) ? data.length : 0)} ردیف ساخته شد.` };
    },
  });
  // مقدار تب در select به‌صورت واقعی تنظیم شود
  const sel = q(c, '#cjDelim');
  if (sel) sel.options[2].value = '\t';
}),

define({
  id: 'xml-formatter', titleFa: 'فرمت‌کنندهٔ XML', icon: '📰', category: 'داده و JSON',
  descFa: 'زیباسازی و فشرده‌سازی XML با بررسی تطابق تگ‌ها و خطای فارسی.',
  keywords: 'xml format beautify minify validate فرمت فشرده',
}, (c, tool) => {
  renderConverter(c, tool, {
    prefix: 'xf',
    forwardLabel: 'زیباسازی XML',
    backwardLabel: 'فشرده‌سازی XML',
    controlsHtml: `<label class="small">تورفتگی
      <select class="select" id="xfIndent" style="width:auto">
        <option value="2">۲ فاصله</option><option value="4">۴ فاصله</option><option value="tab">تب</option>
      </select></label>`,
    sample: '<?xml version="1.0" encoding="UTF-8"?><catalog><book id="1"><title>کتاب نمونه</title><price>120</price></book><book id="2"><title>کتاب دوم</title><price>95</price></book></catalog>',
    downloadName: () => 'output.xml',
    convert(dir, input, root) {
      const indent = q(root, '#xfIndent').value;
      return {
        text: formatXml(input, { indent: indent === 'tab' ? 'tab' : Number(indent), minify: dir === 'backward' }),
        status: 'XML معتبر است ✅',
      };
    },
  });
}),

define({
  id: 'curl-builder', titleFa: 'سازندهٔ درخواست HTTP', icon: '📡', category: 'شبکه و سیستم',
  descFa: 'از روی متد، نشانی، سربرگ و بدنه، کد cURL و fetch و axios و Python بسازید.',
  keywords: 'curl fetch axios python requests http api درخواست',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <div style="display:flex;gap:10px">
          <label class="field" style="flex:0 0 130px"><span class="field-label">متد</span>
            <select class="select" id="cbMethod">
              ${['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS']
                .map((m) => `<option ${m === 'POST' ? 'selected' : ''}>${m}</option>`).join('')}
            </select></label>
          <label class="field" style="flex:1"><span class="field-label">نشانی (URL)</span>
            <input class="input mono" id="cbUrl" spellcheck="false" value="https://api.example.com/users"></label>
        </div>
        <label class="field"><span class="field-label">سربرگ‌ها (هر خط: Name: Value)</span>
          <textarea class="code-area" id="cbHeaders" rows="4" spellcheck="false"></textarea></label>
        <label class="field"><span class="field-label">بدنه (Body)</span>
          <textarea class="code-area" id="cbBody" rows="6" spellcheck="false"></textarea></label>
        ${errHtml('cbErr')}
      </div>
      <div>
        ${outHead('cURL', 'cbCurl')}<pre class="output" id="cbCurl"></pre>
        ${outHead('fetch (جاوااسکریپت)', 'cbFetch')}<pre class="output" id="cbFetch"></pre>
        ${outHead('axios', 'cbAxios')}<pre class="output" id="cbAxios"></pre>
        ${outHead('Python (requests)', 'cbPython')}<pre class="output" id="cbPython"></pre>
      </div>
    </div>
  </div>`;
  q(c, '#cbHeaders').value = 'Authorization: Bearer YOUR_TOKEN\nAccept: application/json';
  q(c, '#cbBody').value = JSON.stringify({ name: 'Ali', email: 'ali@example.com' }, null, 2);
  const run = () => {
    showErr(c, 'cbErr', '');
    try {
      const snippets = buildHttpSnippets({
        method: q(c, '#cbMethod').value, url: q(c, '#cbUrl').value,
        headers: q(c, '#cbHeaders').value, body: q(c, '#cbBody').value,
      });
      q(c, '#cbCurl').textContent = snippets.curl;
      q(c, '#cbFetch').textContent = snippets.fetch;
      q(c, '#cbAxios').textContent = snippets.axios;
      q(c, '#cbPython').textContent = snippets.python;
    } catch (e) { showErr(c, 'cbErr', e.message); }
  };
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'og-meta-generator', titleFa: 'تولیدکنندهٔ متا تگ Open Graph', icon: '🔗', category: 'وب و CSS',
  descFa: 'متا تگ‌های اشتراک‌گذاری در شبکه‌های اجتماعی (Open Graph و Twitter Card) بسازید.',
  keywords: 'open graph og meta twitter card social اشتراک متا',
}, (c, tool) => {
  const fields = [
    ['ogTitle', 'عنوان صفحه *', 'کدلند — ابزارهای برنامه‌نویسی'],
    ['ogDesc', 'توضیحات', 'مجموعه‌ای از ابزارهای رایگان و آفلاین برای برنامه‌نویسان فارسی‌زبان.'],
    ['ogUrl', 'نشانی صفحه (URL)', 'https://example.com/'],
    ['ogImage', 'نشانی تصویر (۱۲۰۰×۶۳۰ پیشنهاد می‌شود)', 'https://example.com/og-image.png'],
    ['ogSite', 'نام سایت', 'کدلند'],
    ['ogTwitter', 'حساب توییتر/ایکس', '@codeland'],
  ];
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        ${fields.map(([id, label, val]) =>
          `<label class="field"><span class="field-label">${label}</span>
           <input class="input" id="${id}" value="${escHtml(val)}"></label>`).join('')}
        <div style="display:flex;gap:10px">
          <label class="field" style="flex:1"><span class="field-label">نوع محتوا</span>
            <select class="select" id="ogType">
              <option value="website">website</option><option value="article">article</option>
              <option value="product">product</option><option value="profile">profile</option>
            </select></label>
          <label class="field" style="flex:1"><span class="field-label">کارت توییتر</span>
            <select class="select" id="ogCard">
              <option value="summary_large_image">summary_large_image</option>
              <option value="summary">summary</option>
            </select></label>
        </div>
        ${errHtml('ogErr')}
      </div>
      <div>
        ${outHead('متا تگ‌ها (در <head> بگذارید)', 'ogOut')}
        <textarea class="code-area" id="ogOut" rows="16" readonly spellcheck="false"></textarea>
        <div class="result-box mt" id="ogPreview"></div>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'ogErr', '');
    try {
      const opts = {
        title: q(c, '#ogTitle').value, description: q(c, '#ogDesc').value,
        url: q(c, '#ogUrl').value, image: q(c, '#ogImage').value,
        siteName: q(c, '#ogSite').value, twitterSite: q(c, '#ogTwitter').value,
        type: q(c, '#ogType').value, twitterCard: q(c, '#ogCard').value, locale: 'fa_IR',
      };
      q(c, '#ogOut').value = ogMetaTags(opts);
      q(c, '#ogPreview').innerHTML =
        `<p class="muted small">پیش‌نمایش کارت اشتراک‌گذاری</p>`
        + (opts.image ? `<img src="${escHtml(opts.image)}" alt="" style="width:100%;border-radius:8px" onerror="this.remove()">` : '')
        + `<strong>${escHtml(opts.title)}</strong><p class="muted small">${escHtml(opts.description)}</p>`
        + `<p class="muted small mono">${escHtml(opts.url)}</p>`;
    } catch (e) { q(c, '#ogOut').value = ''; showErr(c, 'ogErr', e.message); }
  };
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'favicon-generator', titleFa: 'تولیدکنندهٔ فاوآیکون', icon: '⭐', category: 'تولیدکننده',
  descFa: 'از یک ایموجی یا حرف، فاوآیکون PNG در اندازه‌های ۱۶، ۳۲ و ۱۸۰ بسازید.',
  keywords: 'favicon icon png emoji apple touch آیکون',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field"><span class="field-label">ایموجی یا حرف</span>
            <input class="input" id="fvChar" value="🚀" maxlength="4" style="width:90px;text-align:center;font-size:1.3rem"></label>
          <label class="field"><span class="field-label">رنگ پس‌زمینه</span>
            <input type="color" id="fvBg" value="#2563eb"></label>
          <label class="field"><span class="field-label">رنگ حرف</span>
            <input type="color" id="fvFg" value="#ffffff"></label>
          <label class="field"><span class="field-label">شکل</span>
            <select class="select" id="fvShape" style="width:auto">
              <option value="rounded">مربع گرد</option><option value="square">مربع</option>
              <option value="circle">دایره</option>
            </select></label>
        </div>
        <div class="toolbar">
          ${['🚀', '💻', '🎨', '🔥', 'ک', 'A'].map((e) =>
            `<button class="chip" data-fv="${e}" style="font-size:1.1rem">${e}</button>`).join('')}
        </div>
        <div class="toolbar">
          <button class="btn btn-primary btn-sm" data-dl="16">⬇ favicon-16x16.png</button>
          <button class="btn btn-primary btn-sm" data-dl="32">⬇ favicon-32x32.png</button>
          <button class="btn btn-primary btn-sm" data-dl="180">⬇ apple-touch-icon.png (۱۸۰)</button>
        </div>
        ${errHtml('fvErr')}
      </div>
      <div>
        <span class="field-label">پیش‌نمایش</span>
        <div class="result-box" style="display:flex;gap:24px;align-items:flex-end">
          <figure style="margin:0;text-align:center"><canvas id="fvPrev180" width="180" height="180" style="width:120px;height:120px"></canvas><figcaption class="muted small">۱۸۰×۱۸۰</figcaption></figure>
          <figure style="margin:0;text-align:center"><canvas id="fvPrev32" width="32" height="32" style="width:32px;height:32px;image-rendering:pixelated"></canvas><figcaption class="muted small">۳۲×۳۲</figcaption></figure>
          <figure style="margin:0;text-align:center"><canvas id="fvPrev16" width="16" height="16" style="width:16px;height:16px;image-rendering:pixelated"></canvas><figcaption class="muted small">۱۶×۱۶</figcaption></figure>
        </div>
        ${outHead('تگ‌های لینک در HTML', 'fvOut')}
        <textarea class="code-area" id="fvOut" rows="4" readonly spellcheck="false"></textarea>
      </div>
    </div>
  </div>`;
  const draw = (canvas, size) => {
    const ctx = canvas.getContext('2d');
    const bg = q(c, '#fvBg').value, fg = q(c, '#fvFg').value;
    const shape = q(c, '#fvShape').value;
    const ch = q(c, '#fvChar').value.trim() || '⭐';
    ctx.clearRect(0, 0, size, size);
    ctx.fillStyle = bg;
    ctx.beginPath();
    if (shape === 'circle') ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
    else if (shape === 'rounded' && ctx.roundRect) ctx.roundRect(0, 0, size, size, size * 0.22);
    else ctx.rect(0, 0, size, size);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = `${Math.round(size * 0.62)}px "Segoe UI Emoji", "Apple Color Emoji", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, size / 2, size / 2 + size * 0.04);
  };
  const run = () => {
    draw(q(c, '#fvPrev180'), 180);
    draw(q(c, '#fvPrev32'), 32);
    draw(q(c, '#fvPrev16'), 16);
    q(c, '#fvOut').value = faviconLinkTags();
  };
  qa(c, '[data-fv]').forEach((b) => b.addEventListener('click', () => {
    q(c, '#fvChar').value = b.dataset.fv; run();
  }));
  qa(c, '[data-dl]').forEach((b) => b.addEventListener('click', () => {
    const size = Number(b.dataset.dl);
    const canvas = document.createElement('canvas');
    canvas.width = size; canvas.height = size;
    draw(canvas, size);
    const name = size === 180 ? 'apple-touch-icon.png' : `favicon-${size}x${size}.png`;
    if (canvas.toBlob) canvas.toBlob((blob) => downloadFile(name, blob, 'image/png'), 'image/png');
    else toastMsg('دانلود در این مرورگر پشتیبانی نمی‌شود.', 'error');
  }));
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'css-animation-builder', titleFa: 'سازندهٔ انیمیشن CSS', icon: '🎬', category: 'وب و CSS',
  descFa: 'انیمیشن @keyframes با پیش‌نمایش زنده: مدت، زمان‌بندی، تکرار و حالت شروع و پایان.',
  keywords: 'css animation keyframes transition انیمیشن حرکت',
}, (c, tool) => {
  const presetOptions = (selected) => Object.entries(ANIM_PRESETS)
    .map(([k, v]) => `<option value="${k}" ${k === selected ? 'selected' : ''}>${v.labelFa}</option>`).join('');
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field" style="flex:1;min-width:140px"><span class="field-label">نام انیمیشن</span>
            <input class="input mono" id="anName" value="fade-slide-up"></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">مدت (ثانیه)</span>
            <input class="input" id="anDuration" type="number" step="0.1" min="0.1" value="0.8"></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">تأخیر (ثانیه)</span>
            <input class="input" id="anDelay" type="number" step="0.1" min="0" value="0"></label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field" style="flex:1;min-width:140px"><span class="field-label">زمان‌بندی</span>
            <select class="select" id="anTiming">
              ${['ease', 'linear', 'ease-in', 'ease-out', 'ease-in-out',
                 'cubic-bezier(0.34, 1.56, 0.64, 1)', 'steps(6, end)']
                .map((t) => `<option>${t}</option>`).join('')}
            </select></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">تکرار</span>
            <select class="select" id="anIteration">
              <option value="1">۱ بار</option><option value="2">۲ بار</option>
              <option value="3">۳ بار</option><option value="infinite">بی‌نهایت</option>
            </select></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">جهت</span>
            <select class="select" id="anDirection">
              <option value="normal">عادی</option><option value="reverse">برعکس</option>
              <option value="alternate">رفت‌وبرگشتی</option><option value="alternate-reverse">برگشتی-رفت</option>
            </select></label>
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field" style="flex:1;min-width:140px"><span class="field-label">حالت شروع (from)</span>
            <select class="select" id="anFrom">${presetOptions('slide-up')}</select></label>
          <label class="field" style="flex:1;min-width:140px"><span class="field-label">حالت پایان (to)</span>
            <select class="select" id="anTo">${presetOptions('none')}</select></label>
        </div>
        ${errHtml('anErr')}
        <button class="btn btn-primary btn-sm" id="anReplay">▶ پخش دوباره</button>
      </div>
      <div>
        <span class="field-label">پیش‌نمایش زنده</span>
        <div class="result-box" style="min-height:150px;display:flex;align-items:center;justify-content:center;overflow:hidden">
          <div id="anBox" style="background:linear-gradient(135deg,#2563eb,#7c3aed);color:#fff;
            padding:22px 34px;border-radius:14px;font-weight:700;font-size:1.1rem">کدلند 🚀</div>
        </div>
        <style id="anStyle"></style>
        ${outHead('کد CSS', 'anOut')}
        <textarea class="code-area" id="anOut" rows="10" readonly spellcheck="false"></textarea>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'anErr', '');
    try {
      const opts = {
        name: q(c, '#anName').value, duration: Number(q(c, '#anDuration').value),
        delay: Number(q(c, '#anDelay').value), timing: q(c, '#anTiming').value,
        iteration: q(c, '#anIteration').value, direction: q(c, '#anDirection').value,
        from: q(c, '#anFrom').value, to: q(c, '#anTo').value,
      };
      const css = cssAnimationCss(opts);
      q(c, '#anOut').value = css;
      const box = q(c, '#anBox');
      q(c, '#anStyle').textContent = css.replace('.animated', '#anBox');
      box.style.animation = 'none';
      void box.offsetWidth; // راه‌اندازی دوبارهٔ انیمیشن
      box.style.animation = '';
    } catch (e) { showErr(c, 'anErr', e.message); }
  };
  q(c, '#anReplay').addEventListener('click', run);
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'clip-path-generator', titleFa: 'تولیدکنندهٔ Clip-Path', icon: '✂️', category: 'وب و CSS',
  descFa: 'برش شکل‌های CSS با clip-path: دایره، مثلث، ستاره، چندضلعی سفارشی و پیش‌نمایش زنده.',
  keywords: 'clip-path css polygon circle shape برش شکل',
}, (c, tool) => {
  const presetLabels = {
    circle: 'دایره', ellipse: 'بیضی', triangle: 'مثلث', diamond: 'لوزی',
    hexagon: 'شش‌ضلعی', star: 'ستاره', trapezoid: 'ذوزنقه',
    parallelogram: 'متوازی‌الاضلاع', arrow: 'پیکان', inset: 'مستطیل گرد (inset)',
    custom: 'چندضلعی سفارشی',
  };
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">شکل</span>
          <select class="select" id="cpPreset">
            ${Object.entries(presetLabels).map(([k, v]) =>
              `<option value="${k}" ${k === 'hexagon' ? 'selected' : ''}>${v}</option>`).join('')}
          </select></label>
        <div id="cpSliders">
          <label class="field"><span class="field-label">شعاع / اندازه: <span id="cpRadiusVal">۵۰٪</span></span>
            <input type="range" id="cpRadius" min="5" max="100" value="50"></label>
          <label class="field"><span class="field-label">موقعیت افقی مرکز: <span id="cpXVal">۵۰٪</span></span>
            <input type="range" id="cpX" min="0" max="100" value="50"></label>
          <label class="field"><span class="field-label">موقعیت عمودی مرکز: <span id="cpYVal">۵۰٪</span></span>
            <input type="range" id="cpY" min="0" max="100" value="50"></label>
          <p class="muted small">اسلایدرها روی دایره، بیضی و inset اثر می‌گذارند.</p>
        </div>
        <label class="field" id="cpCustomWrap" hidden><span class="field-label">نقاط چندضلعی (x,y با درصد، با فاصله جدا کنید)</span>
          <textarea class="code-area" id="cpPoints" rows="3" spellcheck="false">50,0 100,38 82,100 18,100 0,38</textarea></label>
        ${errHtml('cpErr')}
      </div>
      <div>
        <span class="field-label">پیش‌نمایش</span>
        <div class="result-box" style="display:flex;justify-content:center;padding:28px">
          <div id="cpBox" style="width:220px;height:220px;
            background:linear-gradient(135deg,#f59e0b,#ef4444,#7c3aed)"></div>
        </div>
        ${outHead('کد CSS', 'cpOut')}
        <textarea class="code-area" id="cpOut" rows="3" readonly spellcheck="false"></textarea>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'cpErr', '');
    const preset = q(c, '#cpPreset').value;
    const r = q(c, '#cpRadius').value, x = q(c, '#cpX').value, y = q(c, '#cpY').value;
    q(c, '#cpRadiusVal').textContent = faNum(r) + '٪';
    q(c, '#cpXVal').textContent = faNum(x) + '٪';
    q(c, '#cpYVal').textContent = faNum(y) + '٪';
    q(c, '#cpCustomWrap').hidden = preset !== 'custom';
    try {
      let value;
      if (preset === 'custom') value = polygonFromPoints(q(c, '#cpPoints').value);
      else if (preset === 'circle') value = `circle(${r}% at ${x}% ${y}%)`;
      else if (preset === 'ellipse') value = `ellipse(${r}% ${Math.round(r * 0.7)}% at ${x}% ${y}%)`;
      else if (preset === 'inset') {
        const inset = Math.max(0, 50 - r / 2);
        value = `inset(${inset}% ${inset}% ${inset}% ${inset}% round 16px)`;
      } else value = CLIP_PRESETS[preset];
      q(c, '#cpBox').style.clipPath = value;
      q(c, '#cpOut').value = clipPathCss(value);
    } catch (e) { showErr(c, 'cpErr', e.message); }
  };
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'contrast-checker', titleFa: 'بررسی کنتراست رنگ (WCAG)', icon: '👁️', category: 'وب و CSS',
  descFa: 'نسبت کنتراست متن و پس‌زمینه و قبولی در سطح‌های AA و AAA استاندارد WCAG.',
  keywords: 'contrast wcag accessibility color ratio کنتراست دسترس‌پذیری',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <div style="display:flex;gap:16px;flex-wrap:wrap;align-items:flex-end">
          <label class="field"><span class="field-label">رنگ متن</span>
            <span style="display:flex;gap:8px;align-items:center">
              <input type="color" id="ccFgPick" value="#1f2937">
              <input class="input mono" id="ccFg" value="#1f2937" style="width:110px" spellcheck="false">
            </span></label>
          <button class="btn btn-ghost btn-sm" id="ccSwap" title="جابه‌جایی رنگ‌ها">⇅</button>
          <label class="field"><span class="field-label">رنگ پس‌زمینه</span>
            <span style="display:flex;gap:8px;align-items:center">
              <input type="color" id="ccBgPick" value="#ffffff">
              <input class="input mono" id="ccBg" value="#ffffff" style="width:110px" spellcheck="false">
            </span></label>
        </div>
        ${errHtml('ccErr')}
        <div class="result-box" id="ccResult"></div>
      </div>
      <div>
        <span class="field-label">پیش‌نمایش</span>
        <div id="ccPreview" style="border-radius:12px;padding:26px;border:1px solid #8884">
          <p style="font-size:1.5rem;font-weight:800;margin:0 0 8px">عنوان بزرگ نمونه</p>
          <p style="margin:0">این یک متن معمولی نمونه است تا خوانایی ترکیب رنگ‌ها را در عمل ببینید. نسبت کنتراست کافی برای متن‌های کوچک دست‌کم ۴٫۵ به ۱ است.</p>
          <p class="small" style="margin:8px 0 0">متن ریز نمونه — The quick brown fox 123</p>
        </div>
      </div>
    </div>
  </div>`;
  const sync = (pickId, textId) => {
    q(c, pickId).addEventListener('input', () => { q(c, textId).value = q(c, pickId).value; run(); });
    q(c, textId).addEventListener('input', () => {
      try { parseHexColor(q(c, textId).value); q(c, pickId).value = q(c, textId).value.trim(); } catch { /* در run خطا نشان داده می‌شود */ }
      run();
    });
  };
  const badge = (ok, label) =>
    `<span class="badge" style="${ok ? 'background:#14532d;color:#bbf7d0' : 'background:#7f1d1d;color:#fecaca'}">${ok ? '✅' : '❌'} ${label}</span>`;
  const run = () => {
    showErr(c, 'ccErr', '');
    try {
      const fg = q(c, '#ccFg').value.trim(), bg = q(c, '#ccBg').value.trim();
      const info = contrastInfo(fg, bg);
      const preview = q(c, '#ccPreview');
      preview.style.color = fg; preview.style.background = bg;
      q(c, '#ccResult').innerHTML =
        `<p style="font-size:1.6rem;font-weight:800;margin:0" class="mono">${info.ratio.toFixed(2)} : 1</p>`
        + `<p class="muted small">نسبت کنتراست (حداکثر ۲۱ برای سیاه روی سفید)</p>`
        + `<div style="display:flex;gap:8px;flex-wrap:wrap">`
        + badge(info.aaNormal, 'AA متن معمولی (۴٫۵)')
        + badge(info.aaLarge, 'AA متن بزرگ (۳)')
        + badge(info.aaaNormal, 'AAA متن معمولی (۷)')
        + badge(info.aaaLarge, 'AAA متن بزرگ (۴٫۵)')
        + `</div>`;
    } catch (e) { showErr(c, 'ccErr', e.message); }
  };
  sync('#ccFgPick', '#ccFg');
  sync('#ccBgPick', '#ccBg');
  q(c, '#ccSwap').addEventListener('click', () => {
    const fg = q(c, '#ccFg').value;
    q(c, '#ccFg').value = q(c, '#ccBg').value;
    q(c, '#ccBg').value = fg;
    q(c, '#ccFgPick').value = q(c, '#ccFg').value;
    q(c, '#ccBgPick').value = q(c, '#ccBg').value;
    run();
  });
  run();
  bind(c);
}),

define({
  id: 'code39-barcode', titleFa: 'تولیدکنندهٔ بارکد Code 39', icon: '🏷️', category: 'تولیدکننده',
  descFa: 'بارکد خطی Code 39 به‌صورت SVG با رقم کنترلی اختیاری و دانلود فایل.',
  keywords: 'barcode code39 svg label بارکد برچسب',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">متن بارکد (حروف بزرگ انگلیسی، رقم و - . $ / + %)</span>
          <input class="input mono" id="bcText" value="CODELAND-2026" spellcheck="false"></label>
        <label class="small" style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" id="bcChecksum" checked> افزودن رقم کنترلی (Mod 43)</label>
        <label class="small" style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" id="bcShowText" checked> نمایش متن زیر بارکد</label>
        <label class="field mt"><span class="field-label">ارتفاع میله‌ها: <span id="bcHeightVal">۸۰</span> پیکسل</span>
          <input type="range" id="bcHeight" min="40" max="160" value="80"></label>
        ${errHtml('bcErr')}
        <div class="toolbar">
          <button class="btn btn-primary btn-sm" id="bcDownload">⬇ دانلود SVG</button>
        </div>
      </div>
      <div>
        <span class="field-label">پیش‌نمایش</span>
        <div class="result-box" id="bcPreview" style="background:#fff;display:flex;justify-content:center;padding:22px;overflow:auto"></div>
        ${outHead('کد SVG', 'bcOut')}
        <textarea class="code-area" id="bcOut" rows="5" readonly spellcheck="false"></textarea>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'bcErr', '');
    q(c, '#bcHeightVal').textContent = faNum(q(c, '#bcHeight').value);
    try {
      const svg = code39Svg(q(c, '#bcText').value, {
        checksum: q(c, '#bcChecksum').checked,
        showText: q(c, '#bcShowText').checked,
        height: Number(q(c, '#bcHeight').value),
      });
      q(c, '#bcPreview').innerHTML = svg;
      q(c, '#bcOut').value = svg;
    } catch (e) {
      q(c, '#bcPreview').innerHTML = '';
      q(c, '#bcOut').value = '';
      showErr(c, 'bcErr', e.message);
    }
  };
  q(c, '#bcDownload').addEventListener('click', () => {
    if (q(c, '#bcOut').value) downloadFile('barcode-code39.svg', q(c, '#bcOut').value, 'image/svg+xml');
  });
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'jwt-builder', titleFa: 'سازنده و امضاکنندهٔ JWT', icon: '🎫', category: 'رمزنگاری و امنیت',
  descFa: 'ساخت توکن JWT با الگوریتم HS256 و کلید محرمانه، کاملاً در مرورگر شما.',
  keywords: 'jwt sign hs256 token builder توکن امضا',
}, (c, tool) => {
  const now = Math.floor(Date.now() / 1000);
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">سربرگ (Header) — JSON</span>
          <textarea class="code-area" id="jbHeader" rows="4" spellcheck="false"></textarea></label>
        <label class="field"><span class="field-label">بدنه (Payload) — JSON</span>
          <textarea class="code-area" id="jbPayload" rows="7" spellcheck="false"></textarea></label>
        <label class="field"><span class="field-label">کلید محرمانه (Secret)</span>
          <input class="input mono" id="jbSecret" value="my-super-secret-key" spellcheck="false"></label>
        ${errHtml('jbErr')}
        <div class="toolbar">
          <button class="btn btn-primary btn-sm" id="jbSign">🔏 امضا و ساخت توکن</button>
          <button class="btn btn-sm" id="jbNow">تنظیم iat و exp (یک ساعت)</button>
        </div>
        <p class="muted small">امضا با WebCrypto و الگوریتم HS256 در مرورگر انجام می‌شود و کلید جایی ارسال نمی‌شود.
        برای بررسی توکن ساخته‌شده از ابزار «دیکودر JWT» استفاده کنید.</p>
      </div>
      <div>
        ${outHead('توکن JWT', 'jbOut')}
        <textarea class="code-area" id="jbOut" rows="8" readonly spellcheck="false"
          placeholder="توکن امضاشده اینجا نمایش داده می‌شود…"></textarea>
        <p class="success-text" id="jbStatus" role="status"></p>
      </div>
    </div>
  </div>`;
  q(c, '#jbHeader').value = JSON.stringify({ alg: 'HS256', typ: 'JWT' }, null, 2);
  q(c, '#jbPayload').value = JSON.stringify(
    { sub: '1234567890', name: 'Ali', admin: true, iat: now, exp: now + 3600 }, null, 2);
  const sign = async () => {
    showErr(c, 'jbErr', '');
    q(c, '#jbStatus').textContent = '';
    try {
      const header = JSON.parse(q(c, '#jbHeader').value);
      const payload = JSON.parse(q(c, '#jbPayload').value);
      q(c, '#jbOut').value = await signJwtHS256(header, payload, q(c, '#jbSecret').value);
      q(c, '#jbStatus').textContent = 'توکن ساخته شد ✅ در ابزار «دیکودر JWT» می‌توانید آن را بررسی کنید.';
    } catch (e) {
      q(c, '#jbOut').value = '';
      showErr(c, 'jbErr', e instanceof SyntaxError ? 'JSON سربرگ یا بدنه معتبر نیست: ' + e.message : e.message);
    }
  };
  q(c, '#jbSign').addEventListener('click', sign);
  q(c, '#jbNow').addEventListener('click', () => {
    try {
      const payload = JSON.parse(q(c, '#jbPayload').value);
      const t = Math.floor(Date.now() / 1000);
      payload.iat = t; payload.exp = t + 3600;
      q(c, '#jbPayload').value = JSON.stringify(payload, null, 2);
      sign();
    } catch (e) { showErr(c, 'jbErr', 'JSON بدنه معتبر نیست.'); }
  });
  sign();
  bind(c);
}),

define({
  id: 'totp-generator', titleFa: 'تولیدکنندهٔ کد دومرحله‌ای TOTP', icon: '🔐', category: 'رمزنگاری و امنیت',
  descFa: 'کد یک‌بارمصرف زمانی (مثل Google Authenticator) با شمارش معکوس و نشانی otpauth.',
  keywords: 'totp otp 2fa authenticator rfc6238 کد دومرحله‌ای احراز هویت',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">کلید محرمانه (Base32)</span>
          <span style="display:flex;gap:8px">
            <input class="input mono" id="tpSecret" spellcheck="false" style="flex:1">
            <button class="btn btn-sm" id="tpGen">🎲 کلید تازه</button>
          </span></label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field" style="flex:1;min-width:130px"><span class="field-label">صادرکننده (Issuer)</span>
            <input class="input" id="tpIssuer" value="CodeLand"></label>
          <label class="field" style="flex:1;min-width:130px"><span class="field-label">حساب کاربری</span>
            <input class="input" id="tpAccount" value="ali@example.com"></label>
          <label class="field"><span class="field-label">ارقام</span>
            <select class="select" id="tpDigits" style="width:auto">
              <option value="6" selected>۶</option><option value="8">۸</option>
            </select></label>
        </div>
        ${errHtml('tpErr')}
        ${outHead('نشانی otpauth (برای ساخت QR در اپ احراز هویت)', 'tpUri')}
        <textarea class="code-area" id="tpUri" rows="3" readonly spellcheck="false"></textarea>
        <p class="muted small">الگوریتم RFC 6238 با HMAC-SHA1؛ همه‌چیز در مرورگر محاسبه می‌شود.
        کلید محرمانه را مثل رمز عبور نگه دارید.</p>
      </div>
      <div>
        <span class="field-label">کد فعلی</span>
        <div class="result-box" style="text-align:center;padding:30px 16px">
          <p class="mono" id="tpCode" style="font-size:2.6rem;font-weight:800;letter-spacing:.35em;margin:0">------</p>
          <p class="muted small" id="tpNext"></p>
          <div style="height:10px;border-radius:999px;background:#8883;overflow:hidden;margin-top:14px">
            <div id="tpBar" style="height:100%;width:100%;background:linear-gradient(90deg,#2563eb,#16a34a);transition:width .25s linear"></div>
          </div>
          <p class="muted small" id="tpCountdown" role="status"></p>
          <button class="btn btn-ghost btn-sm" data-copy-target="tpCode">📋 کپی کد</button>
        </div>
      </div>
    </div>
  </div>`;
  q(c, '#tpSecret').value = generateTotpSecret();
  let detachedTicks = 0;
  const tick = () => {
    if (!q(c, '#tpSecret')) return; // ابزار عوض شده؛ تایمر را متوقف کن
    if (!c.isConnected && ++detachedTicks > 40) return;
    showErr(c, 'tpErr', '');
    try {
      const secret = q(c, '#tpSecret').value;
      const digits = Number(q(c, '#tpDigits').value);
      const nowSec = Date.now() / 1000;
      const code = totp(secret, Math.floor(nowSec), digits);
      q(c, '#tpCode').textContent = code;
      q(c, '#tpNext').textContent = 'کد بعدی: ' + totp(secret, Math.floor(nowSec) + 30, digits);
      const remain = 30 - (nowSec % 30);
      q(c, '#tpBar').style.width = (remain / 30 * 100) + '%';
      q(c, '#tpCountdown').textContent = `کد بعدی تا ${faNum(Math.ceil(remain))} ثانیهٔ دیگر`;
      q(c, '#tpUri').value = otpauthUri({
        secret, issuer: q(c, '#tpIssuer').value, account: q(c, '#tpAccount').value, digits,
      });
    } catch (e) {
      q(c, '#tpCode').textContent = '------';
      showErr(c, 'tpErr', e.message);
    }
    timer = setTimeout(tick, 250);
  };
  let timer = setTimeout(tick, 0);
  q(c, '#tpGen').addEventListener('click', () => {
    q(c, '#tpSecret').value = generateTotpSecret();
    toastMsg('کلید تازه ساخته شد 🎲', 'info');
  });
  bind(c);
}),

define({
  id: 'semver-checker', titleFa: 'بررسی نسخهٔ SemVer', icon: '🔢', category: 'شبکه و سیستم',
  descFa: 'مقایسهٔ دو نسخهٔ معنایی و بررسی این‌که نسخه‌ای در بازه‌ای مثل ^1.2.0 قرار می‌گیرد یا نه.',
  keywords: 'semver version range npm compare نسخه بازه',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <span class="field-label">مقایسهٔ دو نسخه</span>
        <div style="display:flex;gap:10px;align-items:center">
          <input class="input mono" id="svA" value="1.4.2" spellcheck="false">
          <span class="muted">در برابر</span>
          <input class="input mono" id="svB" value="1.10.0-beta.1" spellcheck="false">
        </div>
        <div class="result-box mt" id="svCompare"></div>
      </div>
      <div>
        <span class="field-label">بررسی بازه</span>
        <div style="display:flex;gap:10px;align-items:center">
          <input class="input mono" id="svVersion" value="1.4.2" spellcheck="false" aria-label="نسخه">
          <span class="muted">در بازهٔ</span>
          <input class="input mono" id="svRange" value="^1.2.0" spellcheck="false" aria-label="بازه">
        </div>
        <div class="toolbar mt">
          ${['^1.2.0', '~1.4.0', '>=1.0.0 <2.0.0', '1.4.x', '1.x', '1.2.3 - 1.5.0', '^0.2.3 || ^1.0.0']
            .map((r) => `<button class="chip mono" data-range="${escHtml(r)}">${escHtml(r)}</button>`).join('')}
        </div>
        <div class="result-box" id="svSatisfies"></div>
      </div>
    </div>
    ${errHtml('svErr')}
    <p class="muted small">پشتیبانی از <span class="mono">^ ~ &gt;= &lt;= &gt; &lt; =</span>،
    وایلدکارد <span class="mono">x</span>، ترکیب <span class="mono">||</span> و بازهٔ خط‌تیره‌ای.
    نسخهٔ نهایی از پیش‌انتشار (مثل <span class="mono">1.0.0-beta</span>) بزرگ‌تر است.</p>
  </div>`;
  const run = () => {
    showErr(c, 'svErr', '');
    try {
      const a = q(c, '#svA').value, b = q(c, '#svB').value;
      const cmp = semverCompare(a, b);
      q(c, '#svCompare').innerHTML = cmp === 0
        ? `<strong>دو نسخه برابرند.</strong> <span class="mono">${escHtml(a)} = ${escHtml(b)}</span>`
        : `<strong><span class="mono">${escHtml(cmp > 0 ? a : b)}</span> بزرگ‌تر است.</strong>
           <span class="mono">${escHtml(a)} ${cmp > 0 ? '&gt;' : '&lt;'} ${escHtml(b)}</span>`;
    } catch (e) { q(c, '#svCompare').textContent = ''; showErr(c, 'svErr', e.message); }
    try {
      const v = q(c, '#svVersion').value, r = q(c, '#svRange').value;
      const ok = semverSatisfies(v, r);
      q(c, '#svSatisfies').innerHTML = ok
        ? `<span class="success-text"><strong>✅ بله</strong> — نسخهٔ <span class="mono">${escHtml(v)}</span> در بازهٔ <span class="mono">${escHtml(r)}</span> قرار می‌گیرد.</span>`
        : `<span class="error-text"><strong>❌ نه</strong> — نسخهٔ <span class="mono">${escHtml(v)}</span> در بازهٔ <span class="mono">${escHtml(r)}</span> قرار نمی‌گیرد.</span>`;
    } catch (e) { q(c, '#svSatisfies').textContent = ''; showErr(c, 'svErr', e.message); }
  };
  qa(c, '[data-range]').forEach((b) => b.addEventListener('click', () => {
    q(c, '#svRange').value = b.dataset.range; run();
  }));
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'docker-compose-generator', titleFa: 'تولیدکنندهٔ Docker Compose', icon: '🐳', category: 'شبکه و سیستم',
  descFa: 'فایل docker-compose.yml برای Nginx و Postgres و Redis و MySQL و Mongo و Node و WordPress بسازید.',
  keywords: 'docker compose yaml container postgres redis mysql mongo wordpress داکر',
}, (c, tool) => {
  const rows = Object.entries(DOCKER_SERVICES).map(([key, s]) => `
    <div style="display:flex;gap:10px;align-items:center;padding:6px 0">
      <label class="small" style="display:flex;align-items:center;gap:8px;flex:1;cursor:pointer">
        <input type="checkbox" data-service="${key}" ${['nginx', 'postgres', 'redis'].includes(key) ? 'checked' : ''}>
        <span>${s.labelFa} <span class="mono muted">(${key})</span></span></label>
      <label class="small muted">پورت میزبان
        <input class="input mono" type="number" data-port="${key}" value="${s.defaultPort}"
          min="1" max="65535" style="width:100px;display:inline-block"></label>
    </div>`).join('');
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <span class="field-label">سرویس‌ها</span>
        ${rows}
        <div style="display:flex;gap:10px;flex-wrap:wrap" class="mt">
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">نام دیتابیس</span>
            <input class="input mono" id="dcDb" value="app_db"></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">کاربر دیتابیس</span>
            <input class="input mono" id="dcUser" value="app_user"></label>
          <label class="field" style="flex:1;min-width:140px"><span class="field-label">رمز دیتابیس</span>
            <input class="input mono" id="dcPass" value="change-me-please"></label>
        </div>
        ${errHtml('dcErr')}
        <p class="muted small">رمز پیش‌فرض را حتماً عوض کنید و فایل را در گیت عمومی نگذارید؛
        برای محیط واقعی رمز را از فایل .env بخوانید.</p>
      </div>
      <div>
        ${outHead('docker-compose.yml', 'dcOut')}
        <textarea class="code-area" id="dcOut" rows="24" readonly spellcheck="false"></textarea>
        <button class="btn btn-primary btn-sm mt" id="dcDownload">⬇ دانلود docker-compose.yml</button>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'dcErr', '');
    try {
      const services = qa(c, '[data-service]').filter((x) => x.checked).map((x) => x.dataset.service);
      const ports = {};
      qa(c, '[data-port]').forEach((x) => { ports[x.dataset.port] = Number(x.value); });
      q(c, '#dcOut').value = dockerCompose({
        services, ports,
        dbName: q(c, '#dcDb').value, dbUser: q(c, '#dcUser').value, dbPassword: q(c, '#dcPass').value,
      });
    } catch (e) { q(c, '#dcOut').value = ''; showErr(c, 'dcErr', e.message); }
  };
  q(c, '#dcDownload').addEventListener('click', () => {
    if (q(c, '#dcOut').value) downloadFile('docker-compose.yml', q(c, '#dcOut').value, 'text/yaml');
  });
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'nginx-config-generator', titleFa: 'تولیدکنندهٔ پیکربندی Nginx', icon: '🖥️', category: 'شبکه و سیستم',
  descFa: 'بلوک server برای ریورس‌پروکسی، سایت استاتیک و HTTPS با ریدایرکت خودکار بسازید.',
  keywords: 'nginx reverse proxy ssl https static server block انجین‌ایکس',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">حالت</span>
          <select class="select" id="ngMode">
            <option value="proxy">ریورس‌پروکسی (به اپ محلی)</option>
            <option value="static">سایت استاتیک</option>
            <option value="proxy-ssl" selected>ریورس‌پروکسی + SSL و ریدایرکت HTTPS</option>
            <option value="static-ssl">سایت استاتیک + SSL و ریدایرکت HTTPS</option>
          </select></label>
        <label class="field"><span class="field-label">دامنه</span>
          <input class="input mono" id="ngDomain" value="example.com" spellcheck="false"></label>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <label class="field" style="flex:1;min-width:130px"><span class="field-label">پورت اپ محلی (پروکسی)</span>
            <input class="input mono" id="ngPort" type="number" value="3000" min="1" max="65535"></label>
          <label class="field" style="flex:1;min-width:130px"><span class="field-label">حداکثر حجم آپلود</span>
            <input class="input mono" id="ngBody" value="10m"></label>
        </div>
        <label class="field"><span class="field-label">مسیر ریشهٔ سایت استاتیک</span>
          <input class="input mono" id="ngRoot" value="/var/www/html" spellcheck="false"></label>
        <label class="small" style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" id="ngGzip" checked> فعال‌کردن gzip</label>
        ${errHtml('ngErr')}
        <p class="muted small">مسیر گواهی‌ها به‌صورت پیش‌فرض از Let's Encrypt فرض شده است؛
        با <span class="mono">certbot --nginx -d example.com</span> می‌توانید آن‌ها را بگیرید.</p>
      </div>
      <div>
        ${outHead('پیکربندی Nginx', 'ngOut')}
        <textarea class="code-area" id="ngOut" rows="26" readonly spellcheck="false"></textarea>
        <button class="btn btn-primary btn-sm mt" id="ngDownload">⬇ دانلود فایل پیکربندی</button>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'ngErr', '');
    try {
      q(c, '#ngOut').value = nginxConfig({
        mode: q(c, '#ngMode').value, domain: q(c, '#ngDomain').value,
        upstreamPort: Number(q(c, '#ngPort').value), root: q(c, '#ngRoot').value,
        clientMaxBodySize: q(c, '#ngBody').value, gzip: q(c, '#ngGzip').checked,
      });
    } catch (e) { q(c, '#ngOut').value = ''; showErr(c, 'ngErr', e.message); }
  };
  q(c, '#ngDownload').addEventListener('click', () => {
    if (q(c, '#ngOut').value) {
      downloadFile((q(c, '#ngDomain').value.trim() || 'site') + '.conf', q(c, '#ngOut').value);
    }
  });
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'env-editor', titleFa: 'ویرایشگر فایل .env', icon: '🗝️', category: 'شبکه و سیستم',
  descFa: 'متغیرهای محیطی را در جدول ویرایش کنید؛ کلید تکراری و نام نامعتبر هشدار می‌گیرد.',
  keywords: 'env dotenv environment variables متغیر محیطی',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">متن .env (برای واردکردن)</span>
          <textarea class="code-area" id="envIn" rows="8" spellcheck="false"></textarea></label>
        <div class="toolbar">
          <button class="btn btn-primary btn-sm" id="envParse">خواندن و ساخت جدول</button>
          <button class="btn btn-sm" id="envAdd">➕ افزودن ردیف</button>
        </div>
        <div id="envRows"></div>
        <div id="envMessages" class="mt"></div>
      </div>
      <div>
        ${outHead('خروجی .env', 'envOut')}
        <textarea class="code-area" id="envOut" rows="16" readonly spellcheck="false"></textarea>
        <button class="btn btn-primary btn-sm mt" id="envDownload">⬇ دانلود .env</button>
      </div>
    </div>
  </div>`;
  q(c, '#envIn').value = [
    '# پیکربندی اپ', 'NODE_ENV=production', 'PORT=3000',
    'DATABASE_URL=postgres://user:pass@localhost:5432/app',
    'API_KEY=secret-123', 'APP_NAME="CodeLand App"',
  ].join('\n');
  let entries = [];
  const renderRows = () => {
    q(c, '#envRows').innerHTML = entries.map((e, i) => `
      <div style="display:flex;gap:8px;margin-bottom:8px;align-items:center">
        <input class="input mono" data-env-key="${i}" value="${escHtml(e.key)}"
          placeholder="KEY" spellcheck="false" style="flex:0 0 38%">
        <span class="muted">=</span>
        <input class="input mono" data-env-value="${i}" value="${escHtml(e.value)}"
          placeholder="value" spellcheck="false" style="flex:1">
        <button class="btn btn-ghost btn-sm" data-env-del="${i}" title="حذف ردیف">🗑️</button>
      </div>`).join('') || '<p class="muted small">ردیفی نیست؛ «افزودن ردیف» را بزنید.</p>';
    qa(c, '[data-env-key]').forEach((el) => el.addEventListener('input', () => {
      entries[Number(el.dataset.envKey)].key = el.value; updateOut();
    }));
    qa(c, '[data-env-value]').forEach((el) => el.addEventListener('input', () => {
      entries[Number(el.dataset.envValue)].value = el.value; updateOut();
    }));
    qa(c, '[data-env-del]').forEach((el) => el.addEventListener('click', () => {
      entries.splice(Number(el.dataset.envDel), 1); renderRows(); updateOut();
    }));
  };
  const updateOut = (extra = { errors: [], warnings: [] }) => {
    q(c, '#envOut').value = stringifyEnv(entries);
    const v = validateEnvEntries(entries);
    const errors = [...extra.errors.map((e) => e.message || e), ...v.errors];
    const warnings = [...extra.warnings.map((w) => w.message || w), ...v.warnings];
    q(c, '#envMessages').innerHTML =
      errors.map((m) => `<p class="error-text">⛔ ${escHtml(m)}</p>`).join('')
      + warnings.map((m) => `<p style="color:#d97706">⚠️ ${escHtml(m)}</p>`).join('')
      + (!errors.length && !warnings.length && entries.length
        ? '<p class="success-text">همه‌چیز معتبر است ✅</p>' : '');
  };
  const parse = () => {
    const result = parseEnv(q(c, '#envIn').value);
    entries = result.entries.map(({ key, value }) => ({ key, value }));
    renderRows();
    updateOut(result);
  };
  q(c, '#envParse').addEventListener('click', parse);
  q(c, '#envAdd').addEventListener('click', () => {
    entries.push({ key: '', value: '' }); renderRows(); updateOut();
  });
  q(c, '#envDownload').addEventListener('click', () => {
    if (q(c, '#envOut').value) downloadFile('.env', q(c, '#envOut').value);
  });
  parse();
  bind(c);
}),

define({
  id: 'header-analyzer', titleFa: 'تحلیل‌گر سربرگ‌های HTTP', icon: '🧐', category: 'شبکه و سیستم',
  descFa: 'سربرگ‌های پاسخ را بچسبانید؛ معنی هرکدام به فارسی و سربرگ‌های امنیتیِ گمشده را ببینید.',
  keywords: 'http headers security csp hsts analyze سربرگ امنیت',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <label class="field"><span class="field-label">سربرگ‌های پاسخ (مثل خروجی curl -I)</span>
      <textarea class="code-area" id="haIn" rows="10" spellcheck="false"></textarea></label>
    ${errHtml('haErr')}
    <div id="haResult"></div>
  </div>`;
  q(c, '#haIn').value = [
    'HTTP/2 200', 'content-type: text/html; charset=utf-8',
    'cache-control: public, max-age=3600', 'etag: "abc123"',
    'server: nginx/1.25.3', 'x-powered-by: Express',
    'set-cookie: session=xyz; Path=/', 'access-control-allow-origin: *',
    'content-encoding: gzip', 'vary: Accept-Encoding',
  ].join('\n');
  const run = () => {
    showErr(c, 'haErr', '');
    if (!q(c, '#haIn').value.trim()) { q(c, '#haResult').innerHTML = ''; return; }
    try {
      const r = analyzeHeaders(q(c, '#haIn').value);
      const rows = r.headers.map((h) => `
        <div style="display:grid;grid-template-columns:minmax(150px,240px) 1fr;gap:10px;
             padding:9px 0;border-bottom:1px solid #8883">
          <div><span class="mono" style="font-weight:700">${escHtml(h.name)}</span>
            ${h.security ? '<span class="badge">🔒 امنیتی</span>' : ''}</div>
          <div><div class="mono small" style="word-break:break-all">${escHtml(h.value)}</div>
            <div class="muted small">${escHtml(h.descriptionFa)}</div></div>
        </div>`).join('');
      q(c, '#haResult').innerHTML =
        (r.statusLine ? `<p><span class="badge mono">${escHtml(r.statusLine)}</span>
          <span class="muted small">${faNum(r.headers.length)} سربرگ</span></p>` : '')
        + (r.missingSecurity.length
          ? `<div class="result-box" style="border-color:#d97706"><strong>⚠️ سربرگ‌های امنیتی گمشده (${faNum(r.missingSecurity.length)})</strong>`
            + r.missingSecurity.map((m) => `<p class="small" style="margin:6px 0">
                <span class="mono">${escHtml(m.name)}</span> — ${escHtml(m.message)}</p>`).join('') + '</div>'
          : '<p class="success-text">همهٔ سربرگ‌های امنیتی اصلی حاضرند ✅</p>')
        + (r.warnings.length
          ? '<div class="mt">' + r.warnings.map((w) =>
              `<p style="color:#d97706">⚠️ ${escHtml(w)}</p>`).join('') + '</div>' : '')
        + `<div class="result-box mt">${rows}</div>`;
    } catch (e) { q(c, '#haResult').innerHTML = ''; showErr(c, 'haErr', e.message); }
  };
  q(c, '#haIn').addEventListener('input', run);
  run();
  bind(c);
}),

define({
  id: 'ua-parser', titleFa: 'تحلیل‌گر User-Agent', icon: '🕵️', category: 'شبکه و سیستم',
  descFa: 'از رشتهٔ User-Agent مرورگر، سیستم‌عامل، نوع دستگاه و موتور رندر را تشخیص دهید.',
  keywords: 'user agent ua browser os device parse مرورگر دستگاه',
}, (c, tool) => {
  const samples = {
    'Chrome / Android': 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.6099.43 Mobile Safari/537.36',
    'Safari / iPhone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
    'Firefox / Windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0',
    'Googlebot': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  };
  c.innerHTML = head(tool) + `<div class="panel">
    <label class="field"><span class="field-label">رشتهٔ User-Agent</span>
      <textarea class="code-area" id="uaIn" rows="4" spellcheck="false"></textarea></label>
    <div class="toolbar">
      <button class="btn btn-primary btn-sm" id="uaMine">📱 UA من</button>
      ${Object.keys(samples).map((k) => `<button class="chip" data-ua="${escHtml(k)}">${escHtml(k)}</button>`).join('')}
    </div>
    ${errHtml('uaErr')}
    <div class="result-box" id="uaResult"></div>
  </div>`;
  q(c, '#uaIn').value = samples['Chrome / Android'];
  const run = () => {
    showErr(c, 'uaErr', '');
    if (!q(c, '#uaIn').value.trim()) { q(c, '#uaResult').innerHTML = ''; return; }
    try {
      const r = parseUserAgent(q(c, '#uaIn').value);
      const item = (label, value) =>
        `<div style="padding:8px 0;border-bottom:1px solid #8883">
           <span class="muted small">${label}: </span><strong>${escHtml(value || 'نامشخص')}</strong></div>`;
      q(c, '#uaResult').innerHTML =
        item('مرورگر', r.browser + (r.browserVersion ? ' ' + r.browserVersion : ''))
        + item('سیستم‌عامل', r.os + (r.osVersion ? ' ' + r.osVersion : ''))
        + item('نوع دستگاه', r.device)
        + item('موتور رندر', r.engine)
        + item('ربات؟', r.isBot ? 'بله 🤖' : 'نه');
    } catch (e) { q(c, '#uaResult').innerHTML = ''; showErr(c, 'uaErr', e.message); }
  };
  q(c, '#uaMine').addEventListener('click', () => {
    q(c, '#uaIn').value = navigator.userAgent; run();
  });
  qa(c, '[data-ua]').forEach((b) => b.addEventListener('click', () => {
    q(c, '#uaIn').value = samples[b.dataset.ua]; run();
  }));
  q(c, '#uaIn').addEventListener('input', run);
  run();
  bind(c);
}),

define({
  id: 'image-resizer', titleFa: 'تغییر اندازه و فشرده‌سازی تصویر', icon: '🖼️', category: 'وب و CSS',
  descFa: 'ابعاد و حجم تصویر را در مرورگر کم کنید و خروجی PNG یا JPEG یا WebP بگیرید.',
  keywords: 'image resize compress png jpeg webp canvas تصویر فشرده',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">انتخاب تصویر (یا روی کادر رها کنید)</span>
          <input class="input" type="file" id="irFile" accept="image/*"></label>
        <div class="result-box" id="irDrop" style="text-align:center;padding:18px">
          <p class="muted" id="irInfo">هنوز تصویری انتخاب نشده است.</p>
          <img id="irPreview" alt="پیش‌نمایش تصویر اصلی"
            style="max-width:100%;max-height:260px;border-radius:8px;display:none">
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap" class="mt">
          <label class="field" style="flex:1;min-width:110px"><span class="field-label">عرض تازه (پیکسل)</span>
            <input class="input mono" id="irWidth" type="number" min="1"></label>
          <label class="field" style="flex:1;min-width:110px"><span class="field-label">ارتفاع تازه (پیکسل)</span>
            <input class="input mono" id="irHeight" type="number" min="1"></label>
          <label class="field" style="flex:1;min-width:120px"><span class="field-label">قالب خروجی</span>
            <select class="select" id="irFormat">
              <option value="image/jpeg">JPEG</option><option value="image/png">PNG</option>
              <option value="image/webp">WebP</option>
            </select></label>
        </div>
        <label class="small" style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" id="irRatio" checked> حفظ نسبت ابعاد</label>
        <label class="field mt"><span class="field-label">کیفیت (JPEG/WebP): <span id="irQualityVal">۸۰٪</span></span>
          <input type="range" id="irQuality" min="10" max="100" value="80"></label>
        ${errHtml('irErr')}
        <div class="toolbar">
          <button class="btn btn-primary btn-sm" id="irRun" disabled>✂️ تغییر اندازه</button>
          <button class="btn btn-sm" id="irDownload" disabled>⬇ دانلود خروجی</button>
        </div>
      </div>
      <div>
        <span class="field-label">خروجی</span>
        <div class="result-box" style="text-align:center;padding:18px">
          <p class="muted" id="irOutInfo">بعد از تغییر اندازه، نتیجه اینجا نمایش داده می‌شود.</p>
          <img id="irOutPreview" alt="پیش‌نمایش خروجی"
            style="max-width:100%;max-height:320px;border-radius:8px;display:none">
        </div>
        <p class="muted small">همهٔ پردازش روی دستگاه شما و با Canvas انجام می‌شود؛
        تصویر جایی ارسال نمی‌شود. کیفیت روی PNG اثر ندارد.</p>
      </div>
    </div>
  </div>`;
  let img = null, originalSize = 0, originalName = 'image', outBlob = null, outUrl = null;
  const loadFile = (file) => {
    showErr(c, 'irErr', '');
    if (!file) return;
    if (!file.type.startsWith('image/')) { showErr(c, 'irErr', 'فایل انتخاب‌شده تصویر نیست.'); return; }
    originalSize = file.size;
    originalName = file.name.replace(/\.[^.]+$/, '') || 'image';
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      img = image;
      const preview = q(c, '#irPreview');
      preview.src = url; preview.style.display = '';
      q(c, '#irInfo').textContent =
        `${file.name} — ${faNum(image.naturalWidth)}×${faNum(image.naturalHeight)} پیکسل — ${formatBytes(originalSize)}`;
      q(c, '#irWidth').value = image.naturalWidth;
      q(c, '#irHeight').value = image.naturalHeight;
      q(c, '#irRun').disabled = false;
    };
    image.onerror = () => showErr(c, 'irErr', 'خواندن تصویر ممکن نشد؛ قالب دیگری را امتحان کنید.');
    image.src = url;
  };
  q(c, '#irFile').addEventListener('change', (e) => loadFile(e.target.files[0]));
  const drop = q(c, '#irDrop');
  drop.addEventListener('dragover', (e) => e.preventDefault());
  drop.addEventListener('drop', (e) => { e.preventDefault(); loadFile(e.dataTransfer.files[0]); });
  q(c, '#irWidth').addEventListener('input', () => {
    if (img && q(c, '#irRatio').checked && q(c, '#irWidth').value) {
      q(c, '#irHeight').value = Math.round(
        Number(q(c, '#irWidth').value) * img.naturalHeight / img.naturalWidth);
    }
  });
  q(c, '#irHeight').addEventListener('input', () => {
    if (img && q(c, '#irRatio').checked && q(c, '#irHeight').value) {
      q(c, '#irWidth').value = Math.round(
        Number(q(c, '#irHeight').value) * img.naturalWidth / img.naturalHeight);
    }
  });
  q(c, '#irQuality').addEventListener('input', () => {
    q(c, '#irQualityVal').textContent = faNum(q(c, '#irQuality').value) + '٪';
  });
  q(c, '#irRun').addEventListener('click', () => {
    showErr(c, 'irErr', '');
    if (!img) { showErr(c, 'irErr', 'اول یک تصویر انتخاب کنید.'); return; }
    try {
      const dims = calcResizeDimensions({
        width: img.naturalWidth, height: img.naturalHeight,
        targetWidth: Number(q(c, '#irWidth').value),
        targetHeight: Number(q(c, '#irHeight').value),
        keepRatio: q(c, '#irRatio').checked,
      });
      const canvas = document.createElement('canvas');
      canvas.width = dims.width; canvas.height = dims.height;
      const ctx = canvas.getContext('2d');
      const format = q(c, '#irFormat').value;
      if (format === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, dims.width, dims.height); }
      ctx.drawImage(img, 0, 0, dims.width, dims.height);
      canvas.toBlob((blob) => {
        if (!blob) { showErr(c, 'irErr', 'ساخت خروجی ممکن نشد؛ قالب دیگری را امتحان کنید.'); return; }
        outBlob = blob;
        if (outUrl) URL.revokeObjectURL(outUrl);
        outUrl = URL.createObjectURL(blob);
        const preview = q(c, '#irOutPreview');
        preview.src = outUrl; preview.style.display = '';
        const diff = originalSize ? Math.round((1 - blob.size / originalSize) * 100) : 0;
        q(c, '#irOutInfo').textContent =
          `${faNum(dims.width)}×${faNum(dims.height)} پیکسل — ${formatBytes(blob.size)}`
          + (originalSize ? ` (قبل: ${formatBytes(originalSize)}، ${diff >= 0 ? faNum(diff) + '٪ کمتر' : faNum(-diff) + '٪ بیشتر'})` : '');
        q(c, '#irDownload').disabled = false;
      }, format, Number(q(c, '#irQuality').value) / 100);
    } catch (e) { showErr(c, 'irErr', e.message); }
  });
  q(c, '#irDownload').addEventListener('click', () => {
    if (!outBlob) return;
    const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[q(c, '#irFormat').value];
    downloadFile(`${originalName}-resized.${ext}`, outBlob, q(c, '#irFormat').value);
  });
  bind(c);
}),

define({
  id: 'systemd-timer', titleFa: 'مبدل Cron به تایمر systemd', icon: '⏲️', category: 'شبکه و سیستم',
  descFa: 'عبارت Cron را به OnCalendar و فایل‌های .timer و .service سیستم‌دی تبدیل کنید.',
  keywords: 'systemd timer cron oncalendar linux service تایمر لینوکس',
}, (c, tool) => {
  c.innerHTML = head(tool) + `<div class="panel">
    <div class="grid-2">
      <div>
        <label class="field"><span class="field-label">عبارت Cron</span>
          <input class="input mono" id="stCron" value="30 9 * * 1-5" spellcheck="false"></label>
        <div class="toolbar">
          ${['*/15 * * * *', '0 2 * * *', '30 9 * * 1-5', '0 0 1 * *', '@daily', '0 */6 * * *']
            .map((e) => `<button class="chip mono" data-cron="${e}">${e}</button>`).join('')}
        </div>
        <label class="field"><span class="field-label">نام واحد (Unit)</span>
          <input class="input mono" id="stName" value="backup-job" spellcheck="false"></label>
        <label class="field"><span class="field-label">توضیح</span>
          <input class="input" id="stDesc" value="پشتیبان‌گیری روزانه"></label>
        <label class="field"><span class="field-label">دستور اجرا (ExecStart)</span>
          <input class="input mono" id="stCmd" value="/usr/local/bin/backup.sh" spellcheck="false"></label>
        <label class="small" style="display:flex;align-items:center;gap:6px">
          <input type="checkbox" id="stPersistent" checked>
          Persistent (اگر سیستم خاموش بود، بعد از روشن‌شدن اجرا شود)</label>
        ${errHtml('stErr')}
        <p class="muted small">توجه: این ابزار <strong>زیرمجموعهٔ رایج Cron</strong> را تبدیل می‌کند
        (مقدار، بازه، فهرست و گام). ترکیب هم‌زمان «روز ماه» و «روز هفته» که در Cron معنای OR دارد
        معادل دقیق systemd ندارد و خطا می‌گیرد.</p>
        <p class="muted small">نصب: فایل‌ها را در <span class="mono">/etc/systemd/system/</span> بگذارید و
        <span class="mono">systemctl enable --now backup-job.timer</span> را اجرا کنید.</p>
      </div>
      <div>
        ${outHead('OnCalendar', 'stCalendar')}
        <pre class="output" id="stCalendar"></pre>
        ${outHead('فایل .timer', 'stTimer')}
        <textarea class="code-area" id="stTimer" rows="11" readonly spellcheck="false"></textarea>
        ${outHead('فایل .service', 'stService')}
        <textarea class="code-area" id="stService" rows="8" readonly spellcheck="false"></textarea>
        <div class="toolbar mt">
          <button class="btn btn-primary btn-sm" id="stDlTimer">⬇ دانلود .timer</button>
          <button class="btn btn-primary btn-sm" id="stDlService">⬇ دانلود .service</button>
        </div>
      </div>
    </div>
  </div>`;
  const run = () => {
    showErr(c, 'stErr', '');
    try {
      const units = systemdUnits({
        expr: q(c, '#stCron').value, name: q(c, '#stName').value,
        description: q(c, '#stDesc').value, command: q(c, '#stCmd').value,
        persistent: q(c, '#stPersistent').checked,
      });
      q(c, '#stCalendar').textContent = 'OnCalendar=' + units.onCalendar;
      q(c, '#stTimer').value = units.timer;
      q(c, '#stService').value = units.service;
    } catch (e) {
      q(c, '#stCalendar').textContent = '';
      q(c, '#stTimer').value = ''; q(c, '#stService').value = '';
      showErr(c, 'stErr', e.message);
    }
  };
  qa(c, '[data-cron]').forEach((b) => b.addEventListener('click', () => {
    q(c, '#stCron').value = b.dataset.cron; run();
  }));
  q(c, '#stDlTimer').addEventListener('click', () => {
    if (q(c, '#stTimer').value) downloadFile((q(c, '#stName').value || 'my-job') + '.timer', q(c, '#stTimer').value);
  });
  q(c, '#stDlService').addEventListener('click', () => {
    if (q(c, '#stService').value) downloadFile((q(c, '#stName').value || 'my-job') + '.service', q(c, '#stService').value);
  });
  wireLive(c, run);
  bind(c);
}),

define({
  id: 'encoding-converter', titleFa: 'مبدل کدگذاری متن', icon: '🔡', category: 'متن',
  descFa: 'متن را به Hex و باینری و اکتال و کدپوینت و Unicode Escape تبدیل کنید و برعکس.',
  keywords: 'hex binary octal unicode escape codepoint encoding هگز باینری',
}, (c, tool) => {
  renderConverter(c, tool, {
    prefix: 'ec',
    forwardLabel: 'متن ← کد',
    backwardLabel: 'کد ← متن',
    controlsHtml: `<label class="small">نوع کدگذاری
      <select class="select" id="ecType" style="width:auto">
        ${Object.entries(ENCODINGS).map(([k, v]) => `<option value="${k}">${v.labelFa}</option>`).join('')}
      </select></label>`,
    sample: 'سلام CodeLand! 👋',
    noteHtml: '<p class="muted small">Hex و باینری و اکتال بر اساس بایت‌های UTF-8 هستند؛ کدپوینت و Unicode Escape بر اساس نویسه‌ها.</p>',
    convert(dir, input, root) {
      const enc = ENCODINGS[q(root, '#ecType').value];
      return dir === 'forward' ? enc.encode(input) : enc.decode(input);
    },
  });
}),

];

/* ============================================================
   ثبت ابزارها در app.js + خروجی ماژول
   ============================================================ */
const Tools2 = {
  // توابع خالص
  jsonPathQuery, parseJsonPath,
  parseYaml, yamlToJson, jsonToYaml,
  parseCsvRows, csvToJson, jsonToCsv,
  formatXml, minifyXml,
  parseHeadersText, buildCurl, buildFetch, buildAxios, buildPythonRequests, buildHttpSnippets,
  ogMetaTags, faviconLinkTags,
  cssAnimationCss, ANIM_PRESETS,
  CLIP_PRESETS, polygonFromPoints, clipPathCss,
  parseHexColor, relativeLuminance, contrastRatio, contrastInfo,
  code39Encode, code39Pattern, code39ChecksumChar, code39Svg,
  base64UrlEncode, jwtUnsigned, signJwtHS256,
  base32Decode, base32Encode, sha1Bytes, hmacSha1, hotp, totp,
  generateTotpSecret, otpauthUri,
  parseSemver, semverCompare, semverSatisfies,
  DOCKER_SERVICES, dockerCompose,
  nginxConfig,
  parseEnv, stringifyEnv, validateEnvEntries,
  HEADER_INFO, analyzeHeaders,
  parseUserAgent,
  formatBytes, calcResizeDimensions,
  cronToSystemd, systemdUnits,
  textToHex, hexToText, textToBinary, binaryToText,
  textToOctal, octalToText, textToCodepoints, codepointsToText,
  textToUnicodeEscape, unicodeEscapeToText, ENCODINGS,
  // تعریف ابزارها
  tools: TOOLS2,
};

let tools2Registered = false;
function registerTools2() {
  if (tools2Registered || !hasWindow) return tools2Registered;
  const api = window.CL;
  if (api && typeof api.addTool === 'function') {
    for (const tool of TOOLS2) api.addTool(tool);
    tools2Registered = true;
    return true;
  }
  if (api && Array.isArray(api.tools)) {
    // نسخهٔ قدیمی‌تر app.js: مستقیم به فهرست ابزارها اضافه کن (بدون تکرار)
    for (const tool of TOOLS2) {
      if (!api.tools.some((t) => t.id === tool.id)) api.tools.push(tool);
    }
    tools2Registered = true;
    return true;
  }
  return false;
}
if (hasWindow) {
  window.CLTools2 = Tools2;
  window.CLTools2Tools = TOOLS2;
  if (!registerTools2() && typeof document !== 'undefined') {
    // اگر tools2.js قبل از app.js بارگذاری شده باشد، بعداً دوباره تلاش کن
    let attempts = 0;
    const retry = () => {
      if (registerTools2() || ++attempts > 50) return;
      setTimeout(retry, 100);
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', retry);
    } else {
      retry();
    }
  }
}

export { Tools2, TOOLS2 };
export default Tools2;
