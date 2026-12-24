// CodeLand — pure logic library (browser + Node, no dependencies, no DOM)
const faNum = (n) => String(n).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);
const err = (m) => { throw new Error(m); };
const needStr = (v, name = 'ورودی') => { if (typeof v !== 'string') err(`${name} باید متن باشد.`); return v; };
const clampInt = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
function randInt(max) { // unbiased, crypto when available
  if (globalThis.crypto?.getRandomValues) {
    const a = new Uint32Array(1); const limit = Math.floor(0x100000000 / max) * max;
    do { crypto.getRandomValues(a); } while (a[0] >= limit);
    return a[0] % max;
  }
  return Math.floor(Math.random() * max);
}
const pick = (arr) => arr[randInt(arr.length)];

/* ---------- Base64 / URL / HTML ---------- */
function b64encode(str) {
  needStr(str);
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function b64decode(str) {
  needStr(str);
  const clean = str.trim().replace(/-/g, '+').replace(/_/g, '/');
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean) || clean.length % 4 === 1) err('رشتهٔ Base64 معتبر نیست.');
  try {
    const padded = clean + '='.repeat((4 - (clean.length % 4)) % 4);
    const bin = atob(padded);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch { err('رشتهٔ Base64 معتبر نیست.'); }
}
function urlEncode(str) { needStr(str); return encodeURIComponent(str); }
function urlDecode(str) { needStr(str); try { return decodeURIComponent(str.replace(/\+/g, '%20')); } catch { err('رشتهٔ URL معتبر نیست.'); } }
const HTML_ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function htmlEscape(str) { needStr(str); return str.replace(/[&<>"']/g, (c) => HTML_ESC[c]); }
function htmlUnescape(str) {
  needStr(str);
  return str.replace(/&(#x?[0-9a-fA-F]+|[a-zA-Z]+);/g, (m, e) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' }[e] ?? m;
  });
}

/* ---------- JWT ---------- */
function decodeJWT(token) {
  needStr(token, 'توکن');
  const parts = token.trim().split('.');
  if (parts.length !== 3) err('توکن JWT باید سه بخش داشته باشد.');
  let header, payload;
  try { header = JSON.parse(b64decode(parts[0])); payload = JSON.parse(b64decode(parts[1])); }
  catch { err('توکن JWT معتبر نیست.'); }
  const expiresAt = typeof payload.exp === 'number' ? new Date(payload.exp * 1000) : null;
  return { header, payload, signature: parts[2], expired: expiresAt ? expiresAt.getTime() <= Date.now() : null, expiresAt };
}

/* ---------- UUID / Password ---------- */
function uuidv4() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID();
  const b = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(b); else for (let i = 0; i < 16; i++) b[i] = randInt(256);
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
function uuidBulk(n) {
  if (!Number.isInteger(n) || n < 1 || n > 10000) err('تعداد باید عدد صحیحی بین ۱ تا ۱۰۰۰۰ باشد.');
  return Array.from({ length: n }, () => uuidv4());
}
const PW_SETS = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()-_=+[]{}<>?' };
function generatePassword(opts = {}) {
  const { length = 16, lower = true, upper = true, digits = true, symbols = true } = opts || {};
  const sets = Object.entries({ lower, upper, digits, symbols }).filter(([, v]) => v).map(([k]) => PW_SETS[k]);
  if (!sets.length) err('حداقل یک نوع نویسه را انتخاب کنید.');
  if (!Number.isInteger(length) || length < sets.length || length > 256) err('طول رمز عبور معتبر نیست.');
  const all = sets.join('');
  const chars = sets.map((s) => s[randInt(s.length)]);
  while (chars.length < length) chars.push(all[randInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
  return chars.join('');
}
function passwordStrength(pw) {
  needStr(pw, 'رمز عبور');
  let pool = 0;
  if (/[a-z]/.test(pw)) pool += 26;
  if (/[A-Z]/.test(pw)) pool += 26;
  if (/\d/.test(pw)) pool += 10;
  if (/[^A-Za-z0-9]/.test(pw)) pool += 33;
  const entropyBits = pool ? Math.round(pw.length * Math.log2(pool) * 10) / 10 : 0;
  let score = entropyBits < 28 ? 0 : entropyBits < 36 ? 1 : entropyBits < 60 ? 2 : entropyBits < 80 ? 3 : 4;
  if (['123456', 'password', '123456789', 'qwerty', '111111', 'abc123'].includes(pw.toLowerCase())) score = 0;
  return { score, labelFa: ['خیلی ضعیف', 'ضعیف', 'متوسط', 'قوی', 'خیلی قوی'][score], entropyBits };
}

/* ---------- Cron ---------- */
const CRON_RANGES = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];
const CRON_NAMES = [{}, {}, {}, { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 },
  { sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6 }];
function parseCronField(field, idx) {
  const [lo, hi] = CRON_RANGES[idx];
  const values = new Set();
  const val = (s) => {
    const named = CRON_NAMES[idx][s.toLowerCase()];
    const n = named !== undefined ? named : Number(s);
    if (!Number.isInteger(n) || n < lo || n > hi) err(`مقدار «${s}» در عبارت کرون معتبر نیست.`);
    return n;
  };
  for (const part of field.split(',')) {
    if (!part) err('عبارت کرون معتبر نیست.');
    const [range, stepStr] = part.split('/');
    const step = stepStr === undefined ? 1 : Number(stepStr);
    if (!Number.isInteger(step) || step < 1) err('گام (step) در عبارت کرون معتبر نیست.');
    let a, b;
    if (range === '*') { a = lo; b = idx === 4 ? 6 : hi; }
    else if (range.includes('-')) { const [x, y] = range.split('-'); a = val(x); b = val(y); if (a > b) err('بازه در عبارت کرون معتبر نیست.'); }
    else { a = val(range); b = stepStr === undefined ? a : (idx === 4 ? 6 : hi); }
    for (let v = a; v <= b; v += step) values.add(idx === 4 && v === 7 ? 0 : v);
  }
  if (!values.size) err('عبارت کرون معتبر نیست.');
  return values;
}
function parseCron(expr) {
  needStr(expr, 'عبارت کرون');
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) err('عبارت کرون باید پنج بخش داشته باشد (دقیقه ساعت روز ماه روز هفته).');
  return { fields, sets: fields.map((f, i) => parseCronField(f, i)) };
}
function cronExplain(expr) {
  const { fields } = parseCron(expr);
  const units = ['دقیقه', 'ساعت', 'روز ماه', 'ماه', 'روز هفته'];
  const dowNames = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
  const monthNames = ['ژانویه','فوریه','مارس','آوریل','مه','ژوئن','ژوئیه','اوت','سپتامبر','اکتبر','نوامبر','دسامبر'];
  const describe = (f, i) => {
    const name = (v) => i === 4 ? dowNames[Number(v) % 7] : i === 3 ? monthNames[Number(v) - 1] : faNum(v);
    if (f === '*') return `هر ${units[i]}`;
    if (f.startsWith('*/')) return `هر ${faNum(f.slice(2))} ${units[i]}`;
    return f.split(',').map((p) => {
      const [r, s] = p.split('/');
      let base;
      if (r === '*') base = `هر ${units[i]}`;
      else if (r.includes('-')) { const [a, b] = r.split('-'); base = `${units[i]} از ${name(a)} تا ${name(b)}`; }
      else base = i >= 3 ? name(r) : `${units[i]}ٔ ${name(r)}`;
      return s ? `${base} با گام ${faNum(s)}` : base;
    }).join(' و ');
  };
  let out = fields.map(describe).join('، ');
  if (fields[2] !== '*' && fields[4] !== '*') out += ' (روز ماه یا روز هفته، هرکدام که برسد)';
  return out;
}
function cronNext(expr, fromDate = new Date(), count = 5) {
  const { fields, sets } = parseCron(expr);
  const from = fromDate instanceof Date ? fromDate : new Date(fromDate);
  if (isNaN(from)) err('تاریخ شروع معتبر نیست.');
  if (!Number.isInteger(count) || count < 1 || count > 100) err('تعداد اجرا باید بین ۱ تا ۱۰۰ باشد.');
  const domRestricted = fields[2] !== '*', dowRestricted = fields[4] !== '*';
  const results = [];
  const d = new Date(from); d.setSeconds(0, 0); d.setMinutes(d.getMinutes() + 1);
  const limit = 60 * 24 * 366 * 5; // up to ~5 years of minutes
  for (let i = 0; i < limit && results.length < count; i++, d.setMinutes(d.getMinutes() + 1)) {
    if (!sets[0].has(d.getMinutes()) || !sets[1].has(d.getHours()) || !sets[3].has(d.getMonth() + 1)) continue;
    const domOk = sets[2].has(d.getDate()), dowOk = sets[4].has(d.getDay());
    const dayOk = domRestricted && dowRestricted ? (domOk || dowOk) : domRestricted ? domOk : dowRestricted ? dowOk : true;
    if (dayOk) results.push(new Date(d));
  }
  if (results.length < count) err('در پنج سال آینده اجرای کافی برای این عبارت کرون پیدا نشد.');
  return results;
}

/* ---------- Time & Jalali ---------- */
function unixToDate(v) {
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  if (typeof n !== 'number' || !Number.isFinite(n)) err('مقدار یونیکس معتبر نیست.');
  const d = new Date(Math.abs(n) < 1e11 ? n * 1000 : n);
  if (isNaN(d)) err('مقدار یونیکس معتبر نیست.');
  return d;
}
function dateToUnix(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) err('تاریخ معتبر نیست.');
  return { seconds: Math.floor(d.getTime() / 1000), ms: d.getTime() };
}
const jdiv = (a, b) => Math.trunc(a / b), jmod = (a, b) => a - jdiv(a, b) * b;
function jalCal(jy) {
  const breaks = [-61,9,38,199,426,686,756,818,1111,1181,1210,1635,2060,2097,2192,2262,2324,2394,2456,3178];
  if (jy < breaks[0] || jy >= breaks[breaks.length - 1]) err('سال جلالی خارج از بازهٔ پشتیبانی است.');
  let leapJ = -14, jp = breaks[0], jump = 0;
  for (let i = 1; i < breaks.length; i++) {
    const jm = breaks[i]; jump = jm - jp;
    if (jy < jm) break;
    leapJ += jdiv(jump, 33) * 8 + jdiv(jmod(jump, 33), 4); jp = jm;
  }
  let n = jy - jp;
  leapJ += jdiv(n, 33) * 8 + jdiv(jmod(n, 33) + 3, 4);
  if (jmod(jump, 33) === 4 && jump - n === 4) leapJ++;
  const gy = jy + 621;
  const leapG = jdiv(gy, 4) - jdiv((jdiv(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;
  if (jump - n < 6) n = n - jump + jdiv(jump + 4, 33) * 33;
  let leap = jmod(jmod(n + 1, 33) - 1, 4); if (leap === -1) leap = 4;
  return { leap, gy, march };
}
const g2d = (gy, gm, gd) => {
  let d = jdiv((gy + jdiv(gm - 8, 6) + 100100) * 1461, 4) + jdiv(153 * jmod(gm + 9, 12) + 2, 5) + gd - 34840408;
  return d - jdiv(jdiv(gy + 100100 + jdiv(gm - 8, 6), 100) * 3, 4) + 752;
};
function d2g(jdn) {
  let j = 4 * jdn + 139361631;
  j += jdiv(jdiv(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = jdiv(jmod(j, 1461), 4) * 5 + 308;
  const gd = jdiv(jmod(i, 153), 5) + 1, gm = jmod(jdiv(i, 153), 12) + 1;
  return { gy: jdiv(j, 1461) - 100100 + jdiv(8 - gm, 6), gm, gd };
}
const j2d = (jy, jm, jd) => { const r = jalCal(jy); return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - jdiv(jm, 7) * (jm - 7) + jd - 1; };
function d2j(jdn) {
  const { gy } = d2g(jdn);
  let jy = gy - 621;
  const r = jalCal(jy);
  let k = jdn - g2d(gy, 3, r.march);
  if (k >= 0) {
    if (k <= 185) return { jy, jm: 1 + jdiv(k, 31), jd: jmod(k, 31) + 1 };
    k -= 186;
  } else { jy--; k += 179; if (r.leap === 1) k++; }
  return { jy, jm: 7 + jdiv(k, 30), jd: jmod(k, 30) + 1 };
}
function gregorianToJalali(gy, gm, gd) {
  if (![gy, gm, gd].every(Number.isInteger) || gm < 1 || gm > 12 || gd < 1 || gd > 31) err('تاریخ میلادی معتبر نیست.');
  const check = new Date(Date.UTC(gy, gm - 1, gd));
  if (check.getUTCFullYear() !== gy || check.getUTCMonth() !== gm - 1 || check.getUTCDate() !== gd) err('تاریخ میلادی معتبر نیست.');
  return d2j(g2d(gy, gm, gd));
}
function jalaliToGregorian(jy, jm, jd) {
  if (![jy, jm, jd].every(Number.isInteger) || jm < 1 || jm > 12 || jd < 1) err('تاریخ جلالی معتبر نیست.');
  const maxDay = jm <= 6 ? 31 : jm <= 11 ? 30 : (jalCal(jy).leap === 0 ? 30 : 29);
  if (jd > maxDay) err('تاریخ جلالی معتبر نیست.');
  return d2g(j2d(jy, jm, jd));
}
const JALALI_MONTHS = ['فروردین','اردیبهشت','خرداد','تیر','مرداد','شهریور','مهر','آبان','آذر','دی','بهمن','اسفند'];
function formatJalali(date) {
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d)) err('تاریخ معتبر نیست.');
  const { jy, jm, jd } = gregorianToJalali(d.getFullYear(), d.getMonth() + 1, d.getDate());
  return `${faNum(jd)} ${JALALI_MONTHS[jm - 1]} ${faNum(jy)}`;
}
function timestampNow() {
  const now = new Date();
  return { seconds: Math.floor(now.getTime() / 1000), ms: now.getTime(), iso: now.toISOString(), jalali: formatJalali(now) };
}

/* ---------- Colors ---------- */
function hexToRgb(hex) {
  needStr(hex, 'رنگ');
  let h = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3,4}$/.test(h)) h = [...h].map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(h)) err('کد رنگ هگز معتبر نیست.');
  return { r: parseInt(h.slice(0, 2), 16), g: parseInt(h.slice(2, 4), 16), b: parseInt(h.slice(4, 6), 16),
    ...(h.length === 8 ? { a: Math.round(parseInt(h.slice(6, 8), 16) / 255 * 100) / 100 } : {}) };
}
function rgbToHex(r, g, b) {
  if (r && typeof r === 'object') ({ r, g, b } = r);
  if (![r, g, b].every((v) => Number.isFinite(v))) err('مقادیر RGB معتبر نیستند.');
  return '#' + [r, g, b].map((v) => clampInt(v, 0, 255).toString(16).padStart(2, '0')).join('');
}
function rgbToHsl(r, g, b) {
  if (r && typeof r === 'object') ({ r, g, b } = r);
  if (![r, g, b].every((v) => Number.isFinite(v))) err('مقادیر RGB معتبر نیستند.');
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l: Math.round(l * 100) };
  const d = max - min, s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round(h * 60) % 360, s: Math.round(s * 100), l: Math.round(l * 100) };
}
function hslToRgb(h, s, l) {
  if (h && typeof h === 'object') ({ h, s, l } = h);
  if (![h, s, l].every((v) => Number.isFinite(v))) err('مقادیر HSL معتبر نیستند.');
  h = ((h % 360) + 360) % 360 / 360; s = clampInt(s, 0, 100) / 100; l = clampInt(l, 0, 100) / 100;
  if (s === 0) { const v = Math.round(l * 255); return { r: v, g: v, b: v }; }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = ((t % 1) + 1) % 1;
    return Math.round(255 * (t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p)); };
  return { r: f(h + 1/3), g: f(h), b: f(h - 1/3) };
}
function parseColor(str) {
  needStr(str, 'رنگ');
  const s = str.trim().toLowerCase();
  if (s.startsWith('#')) { const { r, g, b, a = 1 } = hexToRgb(s); return { r, g, b, a }; }
  let m = s.match(/^rgba?\(\s*(\d+(?:\.\d+)?%?)\s*,\s*(\d+(?:\.\d+)?%?)\s*,\s*(\d+(?:\.\d+)?%?)(?:\s*,\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const conv = (v) => v.endsWith('%') ? Math.round(parseFloat(v) * 2.55) : clampInt(parseFloat(v), 0, 255);
    return { r: conv(m[1]), g: conv(m[2]), b: conv(m[3]), a: m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) };
  }
  m = s.match(/^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*,\s*(\d+(?:\.\d+)?)%\s*,\s*(\d+(?:\.\d+)?)%(?:\s*,\s*([\d.]+%?))?\s*\)$/);
  if (m) { const { r, g, b } = hslToRgb(+m[1], +m[2], +m[3]);
    return { r, g, b, a: m[4] === undefined ? 1 : (m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4])) }; }
  err('قالب رنگ شناخته نشد؛ از #hex یا rgb() یا hsl() استفاده کنید.');
}
function colorPalette(baseHex) {
  const { r, g, b } = parseColor(baseHex);
  const { h, s, l } = rgbToHsl(r, g, b);
  const hex = (hh, ss, ll) => rgbToHex(hslToRgb(hh, ss, ll));
  const colors = [rgbToHex(r, g, b),
    hex(h, s, Math.min(95, l + 30)), hex(h, s, Math.min(90, l + 15)),
    hex(h, s, Math.max(5, l - 15)), hex(h, s, Math.max(5, l - 30)),
    hex(h + 180, s, l), hex(h + 30, s, l), hex(h - 30, s, l),
    hex(h + 120, s, l), hex(h + 240, s, l), hex(h, Math.max(0, s - 30), l), hex(h, Math.min(100, s + 20), l)];
  return [...new Set(colors)];
}
function gradientCSS(colors, angle = 90, type = 'linear') {
  if (!Array.isArray(colors) || colors.length < 2) err('برای گرادیان دست‌کم دو رنگ لازم است.');
  colors.forEach((c) => parseColor(c));
  const list = colors.map((c) => c.trim()).join(', ');
  if (type === 'radial') return `background: radial-gradient(circle, ${list});`;
  if (type === 'conic') return `background: conic-gradient(from ${Number(angle) || 0}deg, ${list});`;
  if (type !== 'linear') err('نوع گرادیان باید linear یا radial یا conic باشد.');
  return `background: linear-gradient(${Number(angle) || 0}deg, ${list});`;
}

/* ---------- Diff ---------- */
function diffLines(a, b) {
  needStr(a); needStr(b);
  const A = a === '' ? [] : a.split('\n'), B = b === '' ? [] : b.split('\n');
  const dp = Array.from({ length: A.length + 1 }, () => new Uint32Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--)
    dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < A.length && j < B.length) {
    if (A[i] === B[j]) { out.push({ type: 'same', text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { out.push({ type: 'del', text: A[i++] }); }
    else out.push({ type: 'add', text: B[j++] });
  }
  while (i < A.length) out.push({ type: 'del', text: A[i++] });
  while (j < B.length) out.push({ type: 'add', text: B[j++] });
  return out;
}

/* ---------- Markdown (XSS-safe mini parser) ---------- */
function mdInline(text) {
  const codes = [];
  let s = htmlEscape(text).replace(/`([^`]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  const safeUrl = (u) => /^(https?:|mailto:|#|\/|\.)/i.test(u.trim()) ? u.trim() : '#';
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => `<img src="${safeUrl(src)}" alt="${alt}">`);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, href) => `<a href="${safeUrl(href)}">${t}</a>`);
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
  s = s.replace(/\*([^*]+)\*/g, '<em>$1</em>').replace(/(?<![\w])_([^_]+)_(?![\w])/g, '<em>$1</em>');
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[+i]}</code>`);
}
function markdownToHtml(md) {
  needStr(md, 'متن مارک‌داون');
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const out = []; let i = 0;
  const splitRow = (line) => line.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
  while (i < lines.length) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { i++; continue; }
    const fence = line.match(/^```(\w*)\s*$/);
    if (fence) {
      const buf = []; i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push(`<pre><code${fence[1] ? ` class="language-${fence[1]}"` : ''}>${htmlEscape(buf.join('\n'))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{1,6})\s+(.*)$/);
    if (h) { out.push(`<h${h[1].length}>${mdInline(h[2].trim())}</h${h[1].length}>`); i++; continue; }
    if (/^\s*(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(line)) {
      const buf = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''));
      out.push(`<blockquote><p>${mdInline(buf.join(' '))}</p></blockquote>`);
      continue;
    }
    if (line.includes('|') && i + 1 < lines.length && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) && lines[i + 1].includes('-')) {
      const headers = splitRow(line); i += 2; const rows = [];
      while (i < lines.length && lines[i].includes('|') && lines[i].trim()) rows.push(splitRow(lines[i++]));
      out.push('<table><thead><tr>' + headers.map((c) => `<th>${mdInline(c)}</th>`).join('') + '</tr></thead><tbody>' +
        rows.map((r) => '<tr>' + headers.map((_, k) => `<td>${mdInline(r[k] ?? '')}</td>`).join('') + '</tr>').join('') + '</tbody></table>');
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*+]\s+/, ''));
      out.push('<ul>' + items.map((t) => `<li>${mdInline(t)}</li>`).join('') + '</ul>');
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ''));
      out.push('<ol>' + items.map((t) => `<li>${mdInline(t)}</li>`).join('') + '</ol>');
      continue;
    }
    const buf = [line.trim()]; i++;
    while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|```|\s*>|\s*[-*+]\s|\s*\d+[.)]\s)/.test(lines[i])) buf.push(lines[i++].trim());
    out.push(`<p>${mdInline(buf.join(' '))}</p>`);
  }
  return out.join('\n');
}

/* ---------- SQL ---------- */
function formatSQL(sql) {
  needStr(sql, 'کوئری SQL');
  if (!sql.trim()) err('کوئری SQL خالی است.');
  const keywords = ['SELECT','FROM','WHERE','GROUP BY','ORDER BY','HAVING','LIMIT','OFFSET','INSERT INTO','VALUES','UPDATE','SET','DELETE FROM','CREATE TABLE','DROP TABLE','ALTER TABLE','LEFT JOIN','RIGHT JOIN','INNER JOIN','FULL JOIN','CROSS JOIN','JOIN','ON','UNION ALL','UNION','AND','OR','NOT','NULL','AS','IN','IS','LIKE','BETWEEN','EXISTS','CASE','WHEN','THEN','ELSE','END','DISTINCT','COUNT','SUM','AVG','MIN','MAX','PRIMARY KEY','REFERENCES','DEFAULT','INTO','RETURNING'];
  // protect quoted strings
  const strings = [];
  let s = sql.replace(/'[^']*'/g, (m) => { strings.push(m); return `\u0001${strings.length - 1}\u0001`; });
  s = s.replace(/\s+/g, ' ').trim();
  for (const kw of [...keywords].sort((a, b) => b.length - a.length))
    s = s.replace(new RegExp(`\\b${kw.replace(/ /g, '\\s+')}\\b`, 'gi'), kw);
  const clauses = ['SELECT','FROM','WHERE','GROUP BY','ORDER BY','HAVING','LIMIT','OFFSET','INSERT INTO','VALUES','UPDATE','SET','DELETE FROM','LEFT JOIN','RIGHT JOIN','INNER JOIN','FULL JOIN','CROSS JOIN','JOIN','UNION ALL','UNION','RETURNING'];
  for (const c of clauses) s = s.replace(new RegExp(`\\s+${c}\\b`, 'g'), `\n${c}`);
  s = s.replace(/\s+(AND|OR)\b/g, '\n  $1');
  // indent SELECT column list
  s = s.replace(/^SELECT (.+?)(?=\n|$)/, (_, cols) => 'SELECT\n  ' + cols.split(/,\s*/).join(',\n  '));
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => strings[+i]);
  return s.trim();
}

/* ---------- Slug / Case / Stats ---------- */
function slugify(text) {
  needStr(text);
  return text.trim().toLowerCase().replace(/ي/g, 'ی').replace(/ك/g, 'ک')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-').replace(/^-|-$/g, '');
}
function splitWords(text) {
  return needStr(text).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}
function caseConvert(text, mode) {
  needStr(text);
  const words = splitWords(text);
  const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
  switch (mode) {
    case 'camel': return words.map((w, i) => i === 0 ? w.toLowerCase() : cap(w)).join('');
    case 'pascal': return words.map(cap).join('');
    case 'snake': return words.map((w) => w.toLowerCase()).join('_');
    case 'kebab': return words.map((w) => w.toLowerCase()).join('-');
    case 'constant': return words.map((w) => w.toUpperCase()).join('_');
    case 'title': return words.map(cap).join(' ');
    case 'upper': return text.toUpperCase();
    case 'lower': return text.toLowerCase();
    case 'sentence': { const t = text.trim().toLowerCase(); return t.charAt(0).toUpperCase() + t.slice(1); }
    default: err('حالت تبدیل نامعتبر است؛ یکی از camel, pascal, snake, kebab, constant, title, upper, lower, sentence را انتخاب کنید.');
  }
}
function textStats(text) {
  needStr(text);
  const wordsArr = text.trim() ? text.trim().split(/\s+/) : [];
  const freq = new Map();
  for (const w of wordsArr) {
    const clean = w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
    if (clean) freq.set(clean, (freq.get(clean) || 0) + 1);
  }
  return {
    chars: text.length,
    charsNoSpace: text.replace(/\s/g, '').length,
    words: wordsArr.length,
    lines: text === '' ? 0 : text.split('\n').length,
    sentences: (text.match(/[.!?؟۔]+/g) || []).length,
    paragraphs: text.trim() ? text.trim().split(/\n\s*\n/).filter((p) => p.trim()).length : 0,
    readingMinutes: wordsArr.length ? Math.ceil(wordsArr.length / 200) : 0,
    topWords: [...freq.entries()].map(([word, count]) => ({ word, count }))
      .sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)).slice(0, 10),
  };
}

/* ---------- Network / chmod / bases / units ---------- */
const ipToInt = (ip) => {
  const parts = String(ip).trim().split('.');
  if (parts.length !== 4 || parts.some((p) => !/^\d{1,3}$/.test(p) || +p > 255)) err('نشانی IP معتبر نیست.');
  return parts.reduce((acc, p) => ((acc << 8) | +p) >>> 0, 0);
};
const intToIp = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join('.');
function subnetCalc(ip, prefixOrMask) {
  const ipInt = ipToInt(ip);
  let prefix;
  if (typeof prefixOrMask === 'string' && prefixOrMask.includes('.')) {
    const maskInt = ipToInt(prefixOrMask);
    prefix = 0; let seenZero = false;
    for (let i = 31; i >= 0; i--) { const bit = (maskInt >>> i) & 1; if (bit) { if (seenZero) err('ماسک زیرشبکه معتبر نیست.'); prefix++; } else seenZero = true; }
  } else {
    prefix = Number(String(prefixOrMask).replace(/^\//, ''));
    if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) err('پیشوند (prefix) باید بین ۰ تا ۳۲ باشد.');
  }
  const mask = prefix === 0 ? 0 : (0xFFFFFFFF << (32 - prefix)) >>> 0;
  const network = (ipInt & mask) >>> 0, broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalHosts = 2 ** (32 - prefix);
  const usableHosts = prefix >= 31 ? totalHosts : totalHosts - 2;
  const first = prefix >= 31 ? network : network + 1;
  const last = prefix >= 31 ? broadcast : broadcast - 1;
  const o1 = ipInt >>> 24, o2 = (ipInt >>> 16) & 255;
  return {
    network: intToIp(network), broadcast: intToIp(broadcast),
    firstHost: intToIp(first >>> 0), lastHost: intToIp(last >>> 0),
    totalHosts, usableHosts, mask: intToIp(mask), wildcard: intToIp((~mask) >>> 0), prefix,
    ipClass: o1 < 128 ? 'A' : o1 < 192 ? 'B' : o1 < 224 ? 'C' : o1 < 240 ? 'D' : 'E',
    isPrivate: o1 === 10 || (o1 === 172 && o2 >= 16 && o2 <= 31) || (o1 === 192 && o2 === 168),
  };
}
function chmodCalc(perms) {
  if (!perms || typeof perms !== 'object') err('دسترسی‌ها باید به صورت شیء داده شوند.');
  let octal = '', symbolic = '';
  for (const who of ['owner', 'group', 'other']) {
    const p = perms[who] || {};
    octal += String((p.r ? 4 : 0) + (p.w ? 2 : 0) + (p.x ? 1 : 0));
    symbolic += (p.r ? 'r' : '-') + (p.w ? 'w' : '-') + (p.x ? 'x' : '-');
  }
  return { octal, symbolic };
}
function chmodParse(input) {
  const s = String(input).trim();
  const fromDigit = (d) => ({ r: !!(d & 4), w: !!(d & 2), x: !!(d & 1) });
  if (/^[0-7]{3,4}$/.test(s)) {
    const digits = s.slice(-3).split('').map(Number);
    return { owner: fromDigit(digits[0]), group: fromDigit(digits[1]), other: fromDigit(digits[2]) };
  }
  const sym = s.length === 10 ? s.slice(1) : s;
  if (/^[rwx-]{9}$/.test(sym)) {
    const part = (t) => ({ r: t[0] === 'r', w: t[1] === 'w', x: t[2] === 'x' });
    return { owner: part(sym.slice(0, 3)), group: part(sym.slice(3, 6)), other: part(sym.slice(6, 9)) };
  }
  err('قالب دسترسی معتبر نیست؛ مثل 755 یا rwxr-xr-x وارد کنید.');
}
function baseConvert(valueStr, fromBase, toBase) {
  const v = String(valueStr).trim();
  if (!Number.isInteger(fromBase) || !Number.isInteger(toBase) || fromBase < 2 || fromBase > 36 || toBase < 2 || toBase > 36)
    err('مبنا باید عدد صحیحی بین ۲ تا ۳۶ باشد.');
  let s = v.replace(/^0[xX]/, '').replace(/^0[bB]/, '').replace(/^0[oO]/, '');
  const neg = s.startsWith('-'); if (neg || s.startsWith('+')) s = s.slice(1);
  if (!s) err('عدد ورودی خالی است.');
  let n = 0n; const B = BigInt(fromBase);
  for (const ch of s.toLowerCase()) {
    const d = '0123456789abcdefghijklmnopqrstuvwxyz'.indexOf(ch);
    if (d < 0 || d >= fromBase) err(`نویسهٔ «${ch}» در مبنای ${faNum(fromBase)} معتبر نیست.`);
    n = n * B + BigInt(d);
  }
  const out = n.toString(toBase).toUpperCase();
  return neg && n !== 0n ? '-' + out : out;
}
const BYTE_UNITS = { B: 1, KB: 1024, MB: 1024 ** 2, GB: 1024 ** 3, TB: 1024 ** 4 };
function bytesConvert(value, unit = 'B') {
  const u = String(unit).toUpperCase();
  if (!(u in BYTE_UNITS) || !Number.isFinite(Number(value))) err('مقدار یا واحد بایت معتبر نیست.');
  const bytes = Number(value) * BYTE_UNITS[u];
  return Object.fromEntries(Object.entries(BYTE_UNITS).map(([k, f]) => [k, bytes / f]));
}
const UNIT_TABLE = {
  length: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, in: 0.0254, ft: 0.3048, foot: 0.3048, yd: 0.9144, mile: 1609.344, mi: 1609.344 },
  mass: { mg: 0.001, g: 1, kg: 1000, t: 1e6, ton: 1e6, lb: 453.59237, oz: 28.349523125 },
  time: { ms: 0.001, s: 1, sec: 1, min: 60, h: 3600, hour: 3600, day: 86400, d: 86400, week: 604800, year: 31557600 },
  data: { b: 1, kb: 1024, mb: 1024 ** 2, gb: 1024 ** 3, tb: 1024 ** 4 },
};
function convertUnit(value, from, to) {
  const v = Number(value);
  if (!Number.isFinite(v)) err('مقدار عددی معتبر نیست.');
  const f = String(from).toLowerCase(), t = String(to).toLowerCase();
  const temp = { c: 'c', celsius: 'c', f: 'f', fahrenheit: 'f', k: 'k', kelvin: 'k' };
  if (temp[f] && temp[t]) {
    const c = temp[f] === 'c' ? v : temp[f] === 'f' ? (v - 32) * 5 / 9 : v - 273.15;
    return temp[t] === 'c' ? c : temp[t] === 'f' ? c * 9 / 5 + 32 : c + 273.15;
  }
  for (const table of Object.values(UNIT_TABLE))
    if (f in table && t in table) return v * table[f] / table[t];
  err('واحدها با هم سازگار نیستند یا شناخته نشدند.');
}

/* ---------- JSON -> TypeScript ---------- */
function jsonToTypeScript(jsonStr, rootName = 'Root') {
  let data;
  try { data = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr; }
  catch { err('JSON معتبر نیست.'); }
  const interfaces = new Map();
  const pascal = (s) => { const p = String(s).split(/[^\p{L}\p{N}]+/u).filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(''); return /^[A-Za-z_$]/.test(p) ? p : 'Item' + p; };
  const singular = (s) => s.endsWith('ies') ? s.slice(0, -3) + 'y' : s.endsWith('s') && !s.endsWith('ss') ? s.slice(0, -1) : s;
  function typeOf(value, nameHint) {
    if (value === null) return 'null';
    if (Array.isArray(value)) {
      if (!value.length) return 'any[]';
      const types = [...new Set(value.map((v) => typeOf(v, singular(nameHint))))];
      // merge object shapes: typeOf already merged via interface generation below for arrays of objects
      return types.length === 1 ? `${types[0]}[]` : `(${types.join(' | ')})[]`;
    }
    if (typeof value === 'object') return makeInterface([value], pascal(nameHint));
    return typeof value; // string | number | boolean
  }
  function makeInterface(objects, name) {
    // merge keys across objects; keys missing in some are optional
    const keys = [];
    for (const o of objects) for (const k of Object.keys(o)) if (!keys.includes(k)) keys.push(k);
    const lines = keys.map((k) => {
      const present = objects.filter((o) => k in o);
      const optional = present.length < objects.length;
      const vals = present.map((o) => o[k]);
      let type;
      if (vals.every((v) => v && typeof v === 'object' && !Array.isArray(v)))
        type = makeInterface(vals, pascal(singular(k)));
      else if (vals.every((v) => Array.isArray(v))) {
        const items = vals.flat();
        if (items.length && items.every((v) => v && typeof v === 'object' && !Array.isArray(v)))
          type = `${makeInterface(items, pascal(singular(k)))}[]`;
        else type = typeOf(vals[0], k);
      } else type = [...new Set(vals.map((v) => typeOf(v, k)))].join(' | ');
      const prop = /^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k);
      return `  ${prop}${optional ? '?' : ''}: ${type};`;
    });
    let finalName = name, suffix = 2;
    const body = `export interface ${finalName} {\n${lines.join('\n')}\n}`;
    while (interfaces.has(finalName) && interfaces.get(finalName) !== body.replace(finalName, finalName)) {
      // same name, different shape -> suffix (regenerate body with new name)
      finalName = name + suffix++;
      const b2 = `export interface ${finalName} {\n${lines.join('\n')}\n}`;
      if (!interfaces.has(finalName) || interfaces.get(finalName) === b2) { interfaces.set(finalName, b2); return finalName; }
    }
    interfaces.set(finalName, body);
    return finalName;
  }
  let rootType;
  if (Array.isArray(data) && data.length && data.every((v) => v && typeof v === 'object' && !Array.isArray(v)))
    rootType = `${makeInterface(data, pascal(singular(rootName)))}[]`;
  else rootType = typeOf(data, rootName);
  const decls = [...interfaces.values()].reverse();
  if (rootType === pascal(rootName) || (Array.isArray(data) && decls.length))
    return decls.join('\n\n') + (Array.isArray(data) ? `\n\nexport type ${pascal(rootName)} = ${rootType};` : '') + '\n';
  return (decls.length ? decls.join('\n\n') + '\n\n' : '') + `export type ${pascal(rootName)} = ${rootType};\n`;
}

/* ---------- Regex / Lorem / Fake data ---------- */
function regexTest(pattern, flags, text) {
  needStr(pattern, 'الگو'); needStr(text, 'متن');
  let re;
  try { re = new RegExp(pattern, [...new Set(((flags || '') + 'g').split(''))].join('')); }
  catch (e) { err(`عبارت منظم معتبر نیست: ${e.message}`); }
  const matches = []; let m, guard = 0;
  while ((m = re.exec(text)) !== null && guard++ < 100000) {
    matches.push({ match: m[0], index: m.index, groups: m.slice(1), namedGroups: m.groups ? { ...m.groups } : {} });
    if (m[0] === '') re.lastIndex++;
  }
  return { matches, count: matches.length };
}
const LOREM_FA = ['لورم ایپسوم متن ساختگی با تولید سادگی نامفهوم از صنعت چاپ است','با استفاده از طراحان گرافیک است','چاپگرها و متون بلکه روزنامه و مجله در ستون و سطرآنچنان که لازم است','برای شرایط فعلی تکنولوژی مورد نیاز و کاربردهای متنوع با هدف بهبود ابزارهای کاربردی می‌باشد','کتاب‌های زیادی در شصت و سه درصد گذشته حال و آینده شناخت فراوان جامعه و متخصصان را می‌طلبد','تا با نرم‌افزارها شناخت بیشتری را برای طراحان رایانه‌ای علی‌الخصوص طراحان خلاقی و فرهنگ پیشرو در زبان فارسی ایجاد کرد'];
const LOREM_EN = ['Lorem ipsum dolor sit amet, consectetur adipiscing elit','Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua','Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris','Duis aute irure dolor in reprehenderit in voluptate velit esse cillum','Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia','Curabitur pretium tincidunt lacus, nulla gravida orci a odio'];
function loremIpsum(lang = 'fa', paragraphs = 3, sentencesPerPara = 5) {
  if (!['fa', 'en'].includes(lang)) err('زبان باید fa یا en باشد.');
  if (!Number.isInteger(paragraphs) || paragraphs < 1 || paragraphs > 100) err('تعداد پاراگراف معتبر نیست.');
  if (!Number.isInteger(sentencesPerPara) || sentencesPerPara < 1 || sentencesPerPara > 50) err('تعداد جمله معتبر نیست.');
  const pool = lang === 'fa' ? LOREM_FA : LOREM_EN;
  return Array.from({ length: paragraphs }, () =>
    Array.from({ length: sentencesPerPara }, () => pick(pool)).join(lang === 'fa' ? '۔ ' : '. ') + (lang === 'fa' ? '۔' : '.')
  ).join('\n\n');
}
const FA_FIRST = ['علی','مریم','رضا','فاطمه','محمد','زهرا','امیر','سارا','حسین','نگار','مهدی','الهه','کیان','درسا','آرش','نیلوفر','پارسا','ترانه','سینا','یاسمن'];
const FA_LAST = ['محمدی','حسینی','احمدی','رضایی','کریمی','موسوی','جعفری','صادقی','رحیمی','عزیزی','قاسمی','نجفی','مرادی','اکبری','حیدری'];
const FA_CITIES = ['تهران','مشهد','اصفهان','شیراز','تبریز','کرج','اهواز','قم','کرمانشاه','رشت','یزد','کرمان','ارومیه','زاهدان','همدان'];
const FA_JOBS = ['برنامه‌نویس','طراح گرافیک','معلم','پزشک','مهندس عمران','مدیر پروژه','تحلیل‌گر داده','نویسنده','معمار','حسابدار'];
const FA_COMPANIES = ['فناوری پارس','داده‌پردازان ایران','نوین‌تک','سامانه‌های هوشمند آوا','گروه صنعتی بهار','دیجیتال مارکتینگ موج'];
function fakeData(count = 10) {
  if (!Number.isInteger(count) || count < 1 || count > 10000) err('تعداد باید بین ۱ تا ۱۰۰۰۰ باشد.');
  return Array.from({ length: count }, (_, i) => {
    const firstName = pick(FA_FIRST), lastName = pick(FA_LAST);
    const username = `user${1000 + randInt(9000)}_${i + 1}`;
    return {
      id: i + 1, firstName, lastName,
      email: `${username}@example.com`,
      phone: '09' + String(randInt(1000000000)).padStart(9, '0'),
      city: pick(FA_CITIES), job: pick(FA_JOBS), company: pick(FA_COMPANIES),
      age: 18 + randInt(48), username,
    };
  });
}
function toCSV(rows) {
  if (!Array.isArray(rows)) err('داده باید آرایه باشد.');
  if (!rows.length) return '';
  const headers = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  const esc = (v) => { const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return [headers.join(','), ...rows.map((r) => headers.map((h) => esc(r[h])).join(','))].join('\n');
}
function toJSON(data) { return JSON.stringify(data, null, 2); }

/* ---------- Sorting & searching (with steps) ---------- */
function checkNumArr(arr) {
  if (!Array.isArray(arr) || arr.some((v) => typeof v !== 'number' || Number.isNaN(v))) err('آرایه باید شامل عدد باشد.');
  return [...arr];
}
const MAX_STEPS = 5000;
function bubbleSortSteps(input) {
  const a = checkNumArr(input); let comparisons = 0, swaps = 0; const steps = [];
  const record = (c, s) => { if (steps.length < MAX_STEPS) steps.push({ array: [...a], comparing: c, swapping: s }); };
  for (let end = a.length - 1; end > 0; end--) {
    let swapped = false;
    for (let i = 0; i < end; i++) {
      comparisons++; record([i, i + 1], []);
      if (a[i] > a[i + 1]) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; swaps++; swapped = true; record([], [i, i + 1]); }
    }
    if (!swapped) break;
  }
  return { sorted: a, comparisons, swaps, steps };
}
function insertionSortSteps(input) {
  const a = checkNumArr(input); let comparisons = 0, swaps = 0; const steps = [];
  const record = (c, s) => { if (steps.length < MAX_STEPS) steps.push({ array: [...a], comparing: c, swapping: s }); };
  for (let i = 1; i < a.length; i++) {
    const key = a[i]; let j = i - 1;
    while (j >= 0) {
      comparisons++; record([j, i], []);
      if (a[j] <= key) break;
      a[j + 1] = a[j]; swaps++; record([], [j, j + 1]); j--;
    }
    a[j + 1] = key;
  }
  return { sorted: a, comparisons, swaps, steps };
}
function mergeSortSteps(input) {
  const a = checkNumArr(input); let comparisons = 0, swaps = 0; const steps = [];
  const record = (c, s) => { if (steps.length < MAX_STEPS) steps.push({ array: [...a], comparing: c, swapping: s }); };
  function sort(lo, hi) { // [lo, hi)
    if (hi - lo < 2) return;
    const mid = (lo + hi) >> 1; sort(lo, mid); sort(mid, hi);
    const left = a.slice(lo, mid), right = a.slice(mid, hi);
    let i = 0, j = 0, k = lo;
    while (i < left.length && j < right.length) {
      comparisons++; record([lo + i, mid + j], []);
      a[k] = left[i] <= right[j] ? left[i++] : right[j++];
      swaps++; record([], [k, k]); k++;
    }
    while (i < left.length) { a[k] = left[i++]; swaps++; record([], [k, k]); k++; }
    while (j < right.length) { a[k] = right[j++]; swaps++; record([], [k, k]); k++; }
  }
  sort(0, a.length);
  return { sorted: a, comparisons, swaps, steps };
}
function quickSortSteps(input) {
  const a = checkNumArr(input); let comparisons = 0, swaps = 0; const steps = [];
  const record = (c, s) => { if (steps.length < MAX_STEPS) steps.push({ array: [...a], comparing: c, swapping: s }); };
  const swap = (i, j) => { if (i !== j) { [a[i], a[j]] = [a[j], a[i]]; swaps++; record([], [i, j]); } };
  function sort(lo, hi) { // inclusive
    if (lo >= hi) return;
    const pivot = a[hi]; let i = lo;
    for (let j = lo; j < hi; j++) {
      comparisons++; record([j, hi], []);
      if (a[j] < pivot) swap(i++, j);
    }
    swap(i, hi);
    sort(lo, i - 1); sort(i + 1, hi);
  }
  sort(0, a.length - 1);
  return { sorted: a, comparisons, swaps, steps };
}
function binarySearchSteps(sortedArr, target) {
  const a = checkNumArr(sortedArr);
  let lo = 0, hi = a.length - 1; const steps = [];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    steps.push({ lo, hi, mid });
    if (a[mid] === target) return { index: mid, steps };
    if (a[mid] < target) lo = mid + 1; else hi = mid - 1;
  }
  return { index: -1, steps };
}

/* ---------- Pathfinding ---------- */
function findPath(grid, start, end, algo = 'bfs') {
  if (!Array.isArray(grid) || !grid.length || !Array.isArray(grid[0])) err('شبکه (grid) معتبر نیست.');
  if (!['bfs', 'dijkstra', 'astar'].includes(algo)) err('الگوریتم باید bfs یا dijkstra یا astar باشد.');
  const rows = grid.length, cols = grid[0].length;
  const valid = (p) => Array.isArray(p) && p.length === 2 && p[0] >= 0 && p[0] < rows && p[1] >= 0 && p[1] < cols;
  if (!valid(start) || !valid(end)) err('نقطهٔ شروع یا پایان خارج از شبکه است.');
  if (grid[start[0]][start[1]] === 1 || grid[end[0]][end[1]] === 1) return { path: [], visited: [], found: false };
  const key = (r, c) => r * cols + c;
  const parent = new Map(), dist = new Map([[key(...start), 0]]), visited = [], done = new Set();
  const h = (r, c) => Math.abs(r - end[0]) + Math.abs(c - end[1]);
  // simple binary heap on priority
  const heap = [[algo === 'astar' ? h(...start) : 0, start[0], start[1]]];
  const push = (item) => { heap.push(item); let i = heap.length - 1;
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop();
    if (heap.length) { heap[0] = last; let i = 0;
      for (;;) { let l = 2 * i + 1, r = l + 1, m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } }
    return top; };
  let found = false;
  while (heap.length) {
    const [, r, c] = algo === 'bfs' ? heap.shift() : pop();
    const k = key(r, c);
    if (done.has(k)) continue;
    done.add(k); visited.push([r, c]);
    if (r === end[0] && c === end[1]) { found = true; break; }
    for (const [dr, dc] of [[-1,0],[1,0],[0,-1],[0,1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] === 1) continue;
      const nk = key(nr, nc), nd = dist.get(k) + 1;
      if (nd < (dist.get(nk) ?? Infinity)) {
        dist.set(nk, nd); parent.set(nk, [r, c]);
        const prio = algo === 'astar' ? nd + h(nr, nc) : nd;
        if (algo === 'bfs') heap.push([prio, nr, nc]); else push([prio, nr, nc]);
      }
    }
  }
  if (!found) return { path: [], visited, found: false };
  const path = []; let cur = end;
  while (cur) { path.unshift(cur); if (cur[0] === start[0] && cur[1] === start[1]) break; cur = parent.get(key(...cur)); }
  return { path, visited, found: true };
}

/* ---------- Morse / Roman / Percent / Hash ---------- */
const MORSE = { a:'.-',b:'-...',c:'-.-.',d:'-..',e:'.',f:'..-.',g:'--.',h:'....',i:'..',j:'.---',k:'-.-',l:'.-..',m:'--',n:'-.',o:'---',p:'.--.',q:'--.-',r:'.-.',s:'...',t:'-',u:'..-',v:'...-',w:'.--',x:'-..-',y:'-.--',z:'--..',
  '0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.',
  '.':'.-.-.-',',':'--..--','?':'..--..',"'":'.----.','!':'-.-.--','/':'-..-.','(':'-.--.',')':'-.--.-','&':'.-...',':':'---...',';':'-.-.-.','=':'-...-','+':'.-.-.','-':'-....-','_':'..--.-','"':'.-..-.','$':'...-..-','@':'.--.-.' };
const MORSE_REV = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));
function morseEncode(text) {
  needStr(text);
  return text.toLowerCase().trim().split(/\s+/).filter(Boolean)
    .map((word) => [...word].map((ch) => MORSE[ch] ?? err(`نویسهٔ «${ch}» کد مورس ندارد.`)).join(' ')).join(' / ');
}
function morseDecode(code) {
  needStr(code);
  return code.trim().split(/\s*\/\s*/).filter(Boolean)
    .map((word) => word.trim().split(/\s+/).filter(Boolean)
      .map((sym) => MORSE_REV[sym] ?? err(`کد مورس «${sym}» شناخته نشد.`)).join('')).join(' ');
}
function romanNumeral(n) {
  if (!Number.isInteger(n) || n < 1 || n > 3999) err('عدد رومی فقط برای ۱ تا ۳۹۹۹ تعریف شده است.');
  const table = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
  let out = '';
  for (const [v, s] of table) while (n >= v) { out += s; n -= v; }
  return out;
}
function fromRoman(s) {
  needStr(s);
  const t = s.trim().toUpperCase();
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(t) || !t) err('عدد رومی معتبر نیست.');
  const vals = { I:1, V:5, X:10, L:50, C:100, D:500, M:1000 };
  let total = 0;
  for (let i = 0; i < t.length; i++) total += vals[t[i]] < (vals[t[i + 1]] || 0) ? -vals[t[i]] : vals[t[i]];
  return total;
}
function percentOf(part, total) {
  if (!Number.isFinite(part) || !Number.isFinite(total) || total === 0) err('مقادیر درصد معتبر نیستند.');
  return part / total * 100;
}
function percentageChange(oldVal, newVal) {
  if (!Number.isFinite(oldVal) || !Number.isFinite(newVal) || oldVal === 0) err('مقادیر تغییر درصد معتبر نیستند.');
  return (newVal - oldVal) / Math.abs(oldVal) * 100;
}
function applyPercentage(value, percent) {
  if (!Number.isFinite(value) || !Number.isFinite(percent)) err('مقادیر درصد معتبر نیستند.');
  return value * (1 + percent / 100);
}
async function hashText(text, algo = 'SHA-256') {
  needStr(text);
  const name = String(algo).toUpperCase().replace(/^SHA(\d)/, 'SHA-$1');
  if (!['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].includes(name)) err('الگوریتم هش باید SHA-1 یا SHA-256 یا SHA-384 یا SHA-512 باشد.');
  if (!globalThis.crypto?.subtle) err('Web Crypto در این محیط در دسترس نیست.');
  const buf = await crypto.subtle.digest(name, new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------- Git / Badge / Markdown table ---------- */
const shellQuote = (v) => { const s = String(v); return /^[A-Za-z0-9_@%+=:,./-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`; };
function gitCommand(action, params = {}) {
  const p = typeof params === 'string' ? { value: params } : (params || {});
  const v = (k, alt) => p[k] ?? p[alt] ?? p.value;
  const need = (val, fa) => val ? shellQuote(val) : err(`${fa} را مشخص کنید.`);
  switch (action) {
    case 'clone': return `git clone ${need(v('url'), 'نشانی مخزن')}${p.dir ? ' ' + shellQuote(p.dir) : ''}`;
    case 'init': return `git init${p.dir ? ' ' + shellQuote(p.dir) : ''}`;
    case 'add': return `git add ${p.files ? [].concat(p.files).map(shellQuote).join(' ') : '.'}`;
    case 'commit': return `git commit -m ${need(v('message', 'msg'), 'پیام کامیت')}`;
    case 'push': return `git push ${shellQuote(p.remote || 'origin')} ${shellQuote(p.branch || 'main')}`;
    case 'pull': return `git pull ${shellQuote(p.remote || 'origin')} ${shellQuote(p.branch || 'main')}`;
    case 'branch': return p.name ? `git branch ${shellQuote(p.name)}` : 'git branch';
    case 'checkout': return `git checkout ${p.create ? '-b ' : ''}${need(v('branch', 'name'), 'نام شاخه')}`;
    case 'merge': return `git merge ${need(v('branch', 'name'), 'نام شاخه')}`;
    case 'rebase': return `git rebase ${need(v('branch', 'onto'), 'شاخهٔ مقصد')}`;
    case 'stash': return p.pop ? 'git stash pop' : p.list ? 'git stash list' : 'git stash push' + (p.message ? ` -m ${shellQuote(p.message)}` : '');
    case 'log': return `git log --oneline${p.count ? ` -n ${Number(p.count) || 10}` : ''}`;
    case 'reset-soft': return `git reset --soft ${shellQuote(p.ref || 'HEAD~1')}`;
    case 'reset-hard': return `git reset --hard ${shellQuote(p.ref || 'HEAD~1')}`;
    case 'cherry-pick': return `git cherry-pick ${need(v('commit', 'ref'), 'هش کامیت')}`;
    case 'tag': return `git tag ${p.message ? `-a ${need(v('name'), 'نام تگ')} -m ${shellQuote(p.message)}` : need(v('name'), 'نام تگ')}`;
    case 'remote-add': return `git remote add ${shellQuote(p.name || 'origin')} ${need(v('url'), 'نشانی مخزن')}`;
    case 'undo-last-commit': return 'git reset --soft HEAD~1';
    case 'amend': return p.message ? `git commit --amend -m ${shellQuote(p.message)}` : 'git commit --amend --no-edit';
    default: err('عملیات گیت شناخته نشد.');
  }
}
function badgeMarkdown({ label, message, color = 'blue', style, link } = {}) {
  if (!label || !message) err('برچسب و پیام نشان (badge) لازم است.');
  const enc = (s) => encodeURIComponent(String(s).replace(/-/g, '--').replace(/_/g, '__').replace(/ /g, '_'));
  const url = `https://img.shields.io/badge/${enc(label)}-${enc(message)}-${enc(color)}${style ? `?style=${encodeURIComponent(style)}` : ''}`;
  const img = `![${label}](${url})`;
  return link ? `[${img}](${link})` : img;
}
function markdownTable(headers, rows) {
  if (!Array.isArray(headers) || !headers.length || !Array.isArray(rows)) err('سرستون و ردیف‌های جدول لازم است.');
  const esc = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>');
  return ['| ' + headers.map(esc).join(' | ') + ' |',
    '| ' + headers.map(() => '---').join(' | ') + ' |',
    ...rows.map((r) => '| ' + headers.map((_, i) => esc(r[i])).join(' | ') + ' |')].join('\n');
}

/* ---------- CSS helpers ---------- */
const px = (v) => typeof v === 'number' ? `${v}px` : String(v ?? 0);
function boxShadowCSS({ x = 0, y = 4, blur = 12, spread = 0, color = 'rgba(0,0,0,0.2)', inset = false } = {}) {
  return `box-shadow: ${inset ? 'inset ' : ''}${px(x)} ${px(y)} ${px(blur)} ${px(spread)} ${color};`;
}
function borderRadiusCSS({ tl = 0, tr = 0, br = 0, bl = 0 } = {}) {
  return `border-radius: ${px(tl)} ${px(tr)} ${px(br)} ${px(bl)};`;
}
function flexboxCSS({ direction = 'row', justify = 'flex-start', align = 'stretch', wrap = 'nowrap', gap = 0 } = {}) {
  return ['display: flex;', `flex-direction: ${direction};`, `justify-content: ${justify};`,
    `align-items: ${align};`, `flex-wrap: ${wrap};`, `gap: ${px(gap)};`].join('\n');
}

/* ---------- SVG / keycode ---------- */
function svgToDataUri(svg) {
  needStr(svg, 'SVG');
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.trim());
}
function optimizeSVG(svg) {
  needStr(svg, 'SVG');
  return svg.replace(/<\?xml[\s\S]*?\?>/g, '').replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '').replace(/<title>[\s\S]*?<\/title>/gi, '')
    .replace(/<desc>[\s\S]*?<\/desc>/gi, '')
    .replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
}
function keycodeInfo(eventLike = {}) {
  const { key = '', code = '', keyCode, which, altKey = false, ctrlKey = false, shiftKey = false, metaKey = false } = eventLike || {};
  const known = { Enter: 13, Escape: 27, ' ': 32, Tab: 9, Backspace: 8, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Shift: 16, Control: 17, Alt: 18 };
  const kc = keyCode ?? which ?? known[key] ?? (key && key.length === 1 ? key.toUpperCase().charCodeAt(0) : null);
  return { key, code, keyCode: kc, which: which ?? kc,
    charCode: key && key.length === 1 ? key.charCodeAt(0) : 0,
    altKey: !!altKey, ctrlKey: !!ctrlKey, shiftKey: !!shiftKey, metaKey: !!metaKey,
    isPrintable: !!(key && key.length === 1) };
}

const CLTools = {
  b64encode, b64decode, urlEncode, urlDecode, htmlEscape, htmlUnescape,
  decodeJWT, uuidv4, uuidBulk, generatePassword, passwordStrength,
  cronExplain, cronNext, unixToDate, dateToUnix,
  gregorianToJalali, jalaliToGregorian, formatJalali, timestampNow,
  hexToRgb, rgbToHex, rgbToHsl, hslToRgb, parseColor, colorPalette, gradientCSS,
  diffLines, markdownToHtml, formatSQL, slugify, caseConvert, textStats,
  subnetCalc, chmodCalc, chmodParse, baseConvert, bytesConvert, convertUnit,
  jsonToTypeScript, regexTest, loremIpsum, fakeData, toCSV, toJSON,
  bubbleSortSteps, insertionSortSteps, mergeSortSteps, quickSortSteps, binarySearchSteps,
  findPath, morseEncode, morseDecode, romanNumeral, fromRoman,
  percentOf, percentageChange, applyPercentage, percentageCalc: percentOf, hashText,
  gitCommand, badgeMarkdown, markdownTable,
  boxShadowCSS, borderRadiusCSS, flexboxCSS, svgToDataUri, optimizeSVG, keycodeInfo,
};
if (typeof window !== 'undefined') window.CLTools = CLTools;
export default CLTools;
export { CLTools };
