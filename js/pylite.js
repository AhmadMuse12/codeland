// PyLite — a small Python-subset interpreter written in pure JavaScript.
// Tokenizer -> recursive-descent parser -> tree-walking interpreter.
// No DOM, no eval. Persian error messages for learners.

const STEP_LIMIT = 200000;

class PyError extends Error {
  constructor(message, line) {
    super(message);
    this.line = line || 1;
    this.isPyError = true;
  }
}
class ReturnSignal { constructor(value) { this.value = value; } }
class BreakSignal {}
class ContinueSignal {}

// ---------- Value wrappers (to keep Python semantics JS lacks) ----------
class PyFloat { constructor(v) { this.v = v; } }
class PyTuple { constructor(items) { this.items = items; } }
class PyRange {
  constructor(start, stop, step) { this.start = start; this.stop = stop; this.step = step; }
  toArray() {
    const out = [];
    if (this.step > 0) for (let i = this.start; i < this.stop; i += this.step) out.push(i);
    else for (let i = this.start; i > this.stop; i += this.step) out.push(i);
    return out;
  }
}
class PyDict {
  constructor() { this.map = new Map(); } // encodedKey -> {key, value}
  static encode(k) {
    if (k === null) return 'none:';
    if (typeof k === 'boolean') return 'bool:' + k;
    if (k instanceof PyFloat) return 'num:' + k.v;
    if (typeof k === 'number') return 'num:' + k;
    if (typeof k === 'string') return 'str:' + k;
    if (k instanceof PyTuple) return 'tuple:' + k.items.map(PyDict.encode).join('|');
    return null; // unhashable
  }
  set(k, v, line) {
    const e = PyDict.encode(k);
    if (e === null) throw new PyError(`خطای نوع: نوع «${typeName(k)}» قابل هش شدن نیست و نمی‌تواند کلید دیکشنری باشد`, line);
    const existing = this.map.get(e);
    if (existing) existing.value = v; else this.map.set(e, { key: k, value: v });
  }
  get(k) { const e = PyDict.encode(k); const ent = e === null ? undefined : this.map.get(e); return ent ? ent.value : undefined; }
  has(k) { const e = PyDict.encode(k); return e !== null && this.map.has(e); }
  delete(k) { const e = PyDict.encode(k); return e !== null && this.map.delete(e); }
  keys() { return [...this.map.values()].map((e) => e.key); }
  values() { return [...this.map.values()].map((e) => e.value); }
  entries() { return [...this.map.values()].map((e) => [e.key, e.value]); }
}
class PyFunction {
  constructor(name, params, defaults, body, closure, vararg, kwarg) {
    this.name = name; this.params = params; this.defaults = defaults;
    this.body = body; this.closure = closure; this.vararg = vararg; this.kwarg = kwarg;
    this.isLambda = false;
  }
}
class BuiltinFunction {
  constructor(name, fn) { this.name = name; this.fn = fn; }
}

function typeName(v) {
  if (v === null) return 'NoneType';
  if (typeof v === 'boolean') return 'bool';
  if (v instanceof PyFloat) return 'float';
  if (typeof v === 'number') return 'int';
  if (typeof v === 'string') return 'str';
  if (Array.isArray(v)) return 'list';
  if (v instanceof PyTuple) return 'tuple';
  if (v instanceof PyDict) return 'dict';
  if (v instanceof PyRange) return 'range';
  if (v instanceof PyFunction || v instanceof BuiltinFunction) return 'function';
  return typeof v;
}
function isNumber(v) { return typeof v === 'number' || v instanceof PyFloat || typeof v === 'boolean'; }
function numVal(v) { if (v instanceof PyFloat) return v.v; if (typeof v === 'boolean') return v ? 1 : 0; return v; }
function isFloatVal(v) { return v instanceof PyFloat; }
function makeNum(v, asFloat) { return asFloat ? new PyFloat(v) : v; }

function truthy(v) {
  if (v === null || v === false) return false;
  if (isNumber(v)) return numVal(v) !== 0;
  if (typeof v === 'string') return v.length > 0;
  if (Array.isArray(v)) return v.length > 0;
  if (v instanceof PyTuple) return v.items.length > 0;
  if (v instanceof PyDict) return v.map.size > 0;
  if (v instanceof PyRange) return v.toArray().length > 0;
  return true;
}

function floatStr(v) {
  if (Number.isNaN(v)) return 'nan';
  if (v === Infinity) return 'inf';
  if (v === -Infinity) return '-inf';
  let s = String(v);
  if (!/[.eE]/.test(s)) s += '.0';
  return s;
}
function pyStr(v) {
  if (v === null) return 'None';
  if (v === true) return 'True';
  if (v === false) return 'False';
  if (v instanceof PyFloat) return floatStr(v.v);
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) return '[' + v.map(pyRepr).join(', ') + ']';
  if (v instanceof PyTuple) {
    if (v.items.length === 1) return '(' + pyRepr(v.items[0]) + ',)';
    return '(' + v.items.map(pyRepr).join(', ') + ')';
  }
  if (v instanceof PyDict) return '{' + v.entries().map(([k, val]) => pyRepr(k) + ': ' + pyRepr(val)).join(', ') + '}';
  if (v instanceof PyRange) return v.step === 1 ? `range(${v.start}, ${v.stop})` : `range(${v.start}, ${v.stop}, ${v.step})`;
  if (v instanceof PyFunction || v instanceof BuiltinFunction) return `<function ${v.name}>`;
  return String(v);
}
function pyRepr(v) {
  if (typeof v === 'string') return "'" + v.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\t/g, '\\t') + "'";
  return pyStr(v);
}

function pyEquals(a, b) {
  if (isNumber(a) && isNumber(b)) return numVal(a) === numVal(b);
  if (a === null || b === null) return a === b;
  if (typeof a === 'string' || typeof b === 'string') return a === b;
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => pyEquals(x, b[i]));
  if (a instanceof PyTuple && b instanceof PyTuple) return a.items.length === b.items.length && a.items.every((x, i) => pyEquals(x, b.items[i]));
  if (a instanceof PyDict && b instanceof PyDict) {
    if (a.map.size !== b.map.size) return false;
    return a.entries().every(([k, v]) => b.has(k) && pyEquals(v, b.get(k)));
  }
  return a === b;
}

// Returns -1/0/1 or throws a Persian TypeError.
function pyCompare(a, b, line) {
  if (isNumber(a) && isNumber(b)) { const x = numVal(a), y = numVal(b); return x < y ? -1 : x > y ? 1 : 0; }
  if (typeof a === 'string' && typeof b === 'string') return a < b ? -1 : a > b ? 1 : 0;
  const seqA = Array.isArray(a) ? a : a instanceof PyTuple ? a.items : null;
  const seqB = Array.isArray(b) ? b : b instanceof PyTuple ? b.items : null;
  if (seqA && seqB && ((Array.isArray(a) && Array.isArray(b)) || (a instanceof PyTuple && b instanceof PyTuple))) {
    const n = Math.min(seqA.length, seqB.length);
    for (let i = 0; i < n; i++) {
      if (!pyEquals(seqA[i], seqB[i])) return pyCompare(seqA[i], seqB[i], line);
    }
    return seqA.length < seqB.length ? -1 : seqA.length > seqB.length ? 1 : 0;
  }
  throw new PyError(`خطای نوع: مقایسه‌ی «${typeName(a)}» و «${typeName(b)}» ممکن نیست`, line);
}

function toIterable(v, line) {
  if (Array.isArray(v)) return v.slice();
  if (v instanceof PyTuple) return v.items.slice();
  if (typeof v === 'string') return [...v];
  if (v instanceof PyDict) return v.keys();
  if (v instanceof PyRange) return v.toArray();
  throw new PyError(`خطای نوع: نوع «${typeName(v)}» قابل پیمایش نیست`, line);
}

// ---------- Tokenizer ----------
const KEYWORDS = new Set(['if', 'elif', 'else', 'for', 'while', 'def', 'return', 'break',
  'continue', 'pass', 'and', 'or', 'not', 'in', 'is', 'True', 'False', 'None',
  'lambda', 'global', 'import', 'from', 'class', 'try', 'except', 'finally', 'with', 'as', 'raise', 'del']);

function tokenize(code) {
  const tokens = [];
  const indentStack = [0];
  let i = 0, line = 1, bracketDepth = 0, atLineStart = true;
  const n = code.length;
  const push = (type, value, ln) => tokens.push({ type, value, line: ln || line });

  function readString(quote, startLine, isF) {
    // i points just after the opening quote(s)
    const triple = code.startsWith(quote.repeat(3), i - 1) && code[i - 1] === quote;
    let out = '';
    if (triple) {
      i += 2; // consume remaining two quotes of the opener
      while (i < n && !code.startsWith(quote.repeat(3), i)) {
        if (code[i] === '\n') line++;
        if (code[i] === '\\' && i + 1 < n) { out += readEscape(); continue; }
        out += code[i++];
      }
      if (i >= n) throw new PyError('خطای نحوی: رشته بسته نشده است', startLine);
      i += 3;
      return out;
    }
    while (i < n) {
      const c = code[i];
      if (c === quote) { i++; return out; }
      if (c === '\n') throw new PyError('خطای نحوی: رشته در پایان خط بسته نشده است', startLine);
      if (c === '\\') { out += readEscape(); continue; }
      out += c; i++;
    }
    throw new PyError('خطای نحوی: رشته بسته نشده است', startLine);
  }
  function readEscape() {
    // code[i] === '\\'
    const c = code[i + 1];
    const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', '0': '\0' };
    if (c === '\n') { i += 2; line++; return ''; }
    if (c in map) { i += 2; return map[c]; }
    i += 2; return '\\' + (c || '');
  }

  while (i < n) {
    if (atLineStart && bracketDepth === 0) {
      let indent = 0, j = i;
      while (j < n && (code[j] === ' ' || code[j] === '\t')) { indent += code[j] === '\t' ? 8 : 1; j++; }
      if (j >= n) { i = j; break; }
      if (code[j] === '\n' || code[j] === '\r' || code[j] === '#') {
        // blank / comment-only line: skip entirely, no indent change
        while (j < n && code[j] !== '\n') j++;
        if (j < n) { j++; line++; }
        i = j; continue;
      }
      i = j;
      const top = indentStack[indentStack.length - 1];
      if (indent > top) { indentStack.push(indent); push('INDENT', indent); }
      else if (indent < top) {
        while (indentStack.length > 1 && indentStack[indentStack.length - 1] > indent) {
          indentStack.pop(); push('DEDENT', null);
        }
        if (indentStack[indentStack.length - 1] !== indent) {
          throw new PyError('خطای تورفتگی: تورفتگی این خط با بلوک‌های قبلی هم‌خوانی ندارد', line);
        }
      }
      atLineStart = false;
      continue;
    }
    const c = code[i];
    if (c === '\n') {
      i++; line++;
      if (bracketDepth === 0) {
        const last = tokens[tokens.length - 1];
        if (last && last.type !== 'NEWLINE' && last.type !== 'INDENT') push('NEWLINE', null, line - 1);
        atLineStart = true;
      }
      continue;
    }
    if (c === ' ' || c === '\t' || c === '\r') { i++; continue; }
    if (c === '#') { while (i < n && code[i] !== '\n') i++; continue; }
    if (c === '\\' && code[i + 1] === '\n') { i += 2; line++; continue; }
    if (c === ';') { i++; if (bracketDepth === 0) push('NEWLINE', null); continue; }

    // strings / f-strings
    const isF = (c === 'f' || c === 'F') && (code[i + 1] === '"' || code[i + 1] === "'");
    if (isF || c === '"' || c === "'") {
      const startLine = line;
      if (isF) i++;
      const quote = code[i]; i++;
      // For f-strings we need the RAW inner text (escapes mostly literal),
      // so read raw until the matching quote, honouring {{ }} and {expr}.
      if (isF) {
        let raw = '';
        const triple = code.startsWith(quote.repeat(2), i);
        if (triple) i += 2;
        while (i < n) {
          if (triple && code.startsWith(quote.repeat(3), i)) { i += 3; break; }
          if (!triple && code[i] === quote) { i++; break; }
          if (!triple && code[i] === '\n') throw new PyError('خطای نحوی: رشته‌ی f-string بسته نشده است', startLine);
          if (code[i] === '\n') line++;
          if (code[i] === '\\' && i + 1 < n) { raw += code[i] + code[i + 1]; i += 2; continue; }
          raw += code[i++];
        }
        push('FSTRING', raw, startLine);
      } else {
        push('STRING', readString(quote, startLine, false), startLine);
      }
      continue;
    }

    // numbers
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(code[i + 1] || ''))) {
      const start = i;
      let isFloat = false;
      while (i < n && /[0-9_]/.test(code[i])) i++;
      if (code[i] === '.' && !code.startsWith('..', i)) {
        // only a float dot if not attribute access on int literal ambiguity: Python allows 1.5 / 1.
        isFloat = true; i++;
        while (i < n && /[0-9_]/.test(code[i])) i++;
      }
      if (code[i] === 'e' || code[i] === 'E') {
        let j = i + 1;
        if (code[j] === '+' || code[j] === '-') j++;
        if (/[0-9]/.test(code[j] || '')) { isFloat = true; i = j; while (i < n && /[0-9_]/.test(code[i])) i++; }
      }
      const text = code.slice(start, i).replace(/_/g, '');
      push('NUMBER', isFloat ? new PyFloat(parseFloat(text)) : parseInt(text, 10));
      continue;
    }

    // names / keywords (allow Persian letters in identifiers)
    if (/[A-Za-z_\u0600-\u06FF]/.test(c)) {
      const start = i;
      while (i < n && /[A-Za-z0-9_\u0600-\u06FF]/.test(code[i])) i++;
      const word = code.slice(start, i);
      push(KEYWORDS.has(word) ? 'KW' : 'NAME', word);
      continue;
    }

    // operators
    const three = code.slice(i, i + 3), two = code.slice(i, i + 2);
    if (three === '**=' || three === '//=') { push('OP', three); i += 3; continue; }
    if (['**', '//', '+=', '-=', '*=', '/=', '%=', '==', '!=', '<=', '>=', '->'].includes(two)) {
      push('OP', two); i += 2; continue;
    }
    if ('+-*/%<>=()[]{},:.'.includes(c)) {
      if ('([{'.includes(c)) bracketDepth++;
      if (')]}'.includes(c)) bracketDepth = Math.max(0, bracketDepth - 1);
      push('OP', c); i++; continue;
    }
    throw new PyError(`خطای نحوی: نویسه‌ی نامعتبر «${c}»`, line);
  }
  const last = tokens[tokens.length - 1];
  if (last && last.type !== 'NEWLINE') push('NEWLINE', null);
  while (indentStack.length > 1) { indentStack.pop(); push('DEDENT', null); }
  push('EOF', null);
  return tokens;
}

// ---------- Parser ----------
class Parser {
  constructor(tokens) { this.tokens = tokens; this.pos = 0; }
  peek(k) { return this.tokens[Math.min(this.pos + (k || 0), this.tokens.length - 1)]; }
  next() { return this.tokens[this.pos++]; }
  at(type, value) { const t = this.peek(); return t.type === type && (value === undefined || t.value === value); }
  atOp(v) { return this.at('OP', v); }
  atKw(v) { return this.at('KW', v); }
  eat(type, value) { if (this.at(type, value)) { this.pos++; return true; } return false; }
  expect(type, value, what) {
    const t = this.peek();
    if (!this.at(type, value)) {
      throw new PyError(`خطای نحوی: انتظار ${what || ('«' + (value || type) + '»')} می‌رفت`, t.line);
    }
    return this.next();
  }
  syntax(msg, line) { throw new PyError('خطای نحوی: ' + msg, line || this.peek().line); }

  parseProgram() {
    const body = [];
    while (!this.at('EOF')) {
      if (this.eat('NEWLINE')) continue;
      body.push(this.parseStatement());
    }
    return body;
  }

  parseBlock() {
    // after ':'
    if (this.eat('NEWLINE')) {
      this.expect('INDENT', undefined, 'تورفتگی (بلوک کد)');
      const body = [];
      while (!this.at('DEDENT') && !this.at('EOF')) {
        if (this.eat('NEWLINE')) continue;
        body.push(this.parseStatement());
      }
      this.expect('DEDENT', undefined, 'پایان بلوک');
      if (body.length === 0) this.syntax('بلوک خالی است؛ از pass استفاده کنید');
      return body;
    }
    // inline suite:  if x: print(x)
    const stmt = this.parseSimpleStatement();
    this.expect('NEWLINE', undefined, 'پایان خط');
    return [stmt];
  }

  parseStatement() {
    if (this.atKw('if')) return this.parseIf();
    if (this.atKw('for')) return this.parseFor();
    if (this.atKw('while')) return this.parseWhile();
    if (this.atKw('def')) return this.parseDef();
    if (this.atKw('import') || this.atKw('from') || this.atKw('class') || this.atKw('try') || this.atKw('with')) {
      const kw = this.peek().value;
      this.syntax(`دستور «${kw}» در PyLite پشتیبانی نمی‌شود`);
    }
    const stmt = this.parseSimpleStatement();
    this.expect('NEWLINE', undefined, 'پایان خط');
    return stmt;
  }

  parseSimpleStatement() {
    const t = this.peek();
    if (this.eat('KW', 'pass')) return { type: 'pass', line: t.line };
    if (this.eat('KW', 'break')) return { type: 'break', line: t.line };
    if (this.eat('KW', 'continue')) return { type: 'continue', line: t.line };
    if (this.eat('KW', 'return')) {
      if (this.at('NEWLINE') || this.at('DEDENT') || this.at('EOF')) return { type: 'return', value: null, line: t.line };
      const values = this.parseExprList();
      return { type: 'return', value: values.length === 1 ? values[0] : { type: 'tuple', items: values, line: t.line }, line: t.line };
    }
    if (this.eat('KW', 'global')) {
      const names = [this.expect('NAME', undefined, 'نام متغیر').value];
      while (this.eat('OP', ',')) names.push(this.expect('NAME', undefined, 'نام متغیر').value);
      return { type: 'global', names, line: t.line };
    }
    // expression / assignment
    const first = this.parseExprList();
    const opTok = this.peek();
    if (opTok.type === 'OP' && ['=', '+=', '-=', '*=', '/=', '//=', '%=', '**='].includes(opTok.value)) {
      this.next();
      if (first.length !== 1 && opTok.value !== '=') this.syntax('انتساب ترکیبی روی چند هدف ممکن نیست', opTok.line);
      const target = first.length === 1 ? first[0] : { type: 'tuple', items: first, line: t.line };
      if (!['name', 'index', 'tuple', 'list'].includes(target.type)) this.syntax('هدف انتساب نامعتبر است', opTok.line);
      // chained assignment a = b = 1
      let value;
      const rhsFirst = this.parseExprList();
      if (opTok.value === '=' && this.atOp('=')) {
        // rewind trick: treat rhs as target of another assignment
        const innerTarget = rhsFirst.length === 1 ? rhsFirst[0] : { type: 'tuple', items: rhsFirst, line: t.line };
        this.next();
        const innerValue = this.parseExprList();
        value = { type: 'assignExpr', target: innerTarget, value: innerValue.length === 1 ? innerValue[0] : { type: 'tuple', items: innerValue, line: t.line }, line: t.line };
      } else {
        value = rhsFirst.length === 1 ? rhsFirst[0] : { type: 'tuple', items: rhsFirst, line: t.line };
      }
      return { type: 'assign', op: opTok.value, target, value, line: t.line };
    }
    const expr = first.length === 1 ? first[0] : { type: 'tuple', items: first, line: t.line };
    return { type: 'expr', expr, line: t.line };
  }

  parseIf() {
    const t = this.expect('KW', 'if');
    const branches = [];
    const cond = this.parseExpr();
    this.expect('OP', ':', '«:» بعد از شرط');
    branches.push({ cond, body: this.parseBlock() });
    let elseBody = null;
    while (this.atKw('elif')) {
      this.next();
      const c = this.parseExpr();
      this.expect('OP', ':', '«:» بعد از شرط');
      branches.push({ cond: c, body: this.parseBlock() });
    }
    if (this.eat('KW', 'else')) {
      this.expect('OP', ':', '«:» بعد از else');
      elseBody = this.parseBlock();
    }
    return { type: 'if', branches, elseBody, line: t.line };
  }

  parseFor() {
    const t = this.expect('KW', 'for');
    const targets = [this.parseTargetName()];
    while (this.eat('OP', ',')) {
      if (this.atKw('in')) break;
      targets.push(this.parseTargetName());
    }
    this.expect('KW', 'in', '«in» در حلقه‌ی for');
    const iter = this.parseExpr();
    this.expect('OP', ':', '«:» بعد از حلقه‌ی for');
    const body = this.parseBlock();
    let elseBody = null;
    if (this.eat('KW', 'else')) { this.expect('OP', ':'); elseBody = this.parseBlock(); }
    return { type: 'for', targets, iter, body, elseBody, line: t.line };
  }
  parseTargetName() {
    const t = this.expect('NAME', undefined, 'نام متغیر حلقه');
    return { type: 'name', name: t.value, line: t.line };
  }

  parseWhile() {
    const t = this.expect('KW', 'while');
    const cond = this.parseExpr();
    this.expect('OP', ':', '«:» بعد از شرط while');
    const body = this.parseBlock();
    let elseBody = null;
    if (this.eat('KW', 'else')) { this.expect('OP', ':'); elseBody = this.parseBlock(); }
    return { type: 'while', cond, body, elseBody, line: t.line };
  }

  parseParams() {
    this.expect('OP', '(');
    const params = [], defaults = {};
    let vararg = null, kwarg = null;
    if (!this.atOp(')')) {
      for (;;) {
        if (this.eat('OP', '*')) {
          if (this.eat('OP', '*')) { kwarg = this.expect('NAME', undefined, 'نام **kwargs').value; }
          else if (this.at('NAME')) { vararg = this.next().value; }
          // bare * = keyword-only marker, ignored
        } else {
          const nameTok = this.expect('NAME', undefined, 'نام پارامتر');
          params.push(nameTok.value);
          if (this.eat('OP', '=')) defaults[nameTok.value] = this.parseExpr();
        }
        if (!this.eat('OP', ',')) break;
        if (this.atOp(')')) break;
      }
    }
    this.expect('OP', ')', '«)»');
    return { params, defaults, vararg, kwarg };
  }

  parseDef() {
    const t = this.expect('KW', 'def');
    const name = this.expect('NAME', undefined, 'نام تابع').value;
    const { params, defaults, vararg, kwarg } = this.parseParams();
    this.expect('OP', ':', '«:» بعد از تعریف تابع');
    const body = this.parseBlock();
    return { type: 'def', name, params, defaults, vararg, kwarg, body, line: t.line };
  }

  parseExprList() {
    const items = [this.parseExpr()];
    while (this.atOp(',')) {
      // trailing comma before newline/operator ends the list
      const after = this.peek(1);
      if (after.type === 'NEWLINE' || after.type === 'EOF' || after.type === 'DEDENT' ||
          (after.type === 'OP' && ['=', '+=', '-=', '*=', ')', ']', '}'].includes(after.value))) {
        this.next(); break;
      }
      this.next();
      items.push(this.parseExpr());
    }
    return items;
  }

  // Expression grammar (lowest -> highest precedence)
  parseExpr() {
    const expr = this.parseOr();
    if (this.atKw('if')) {
      const t = this.next();
      const cond = this.parseOr();
      this.expect('KW', 'else', '«else» در عبارت شرطی');
      const other = this.parseExpr();
      return { type: 'ifexpr', cond, then: expr, other, line: t.line };
    }
    return expr;
  }
  parseOr() {
    let left = this.parseAnd();
    while (this.atKw('or')) { const t = this.next(); left = { type: 'or', left, right: this.parseAnd(), line: t.line }; }
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.atKw('and')) { const t = this.next(); left = { type: 'and', left, right: this.parseNot(), line: t.line }; }
    return left;
  }
  parseNot() {
    if (this.atKw('not')) {
      const t = this.next();
      return { type: 'not', operand: this.parseNot(), line: t.line };
    }
    return this.parseComparison();
  }
  parseComparison() {
    let left = this.parseAddSub();
    const ops = [];
    for (;;) {
      const t = this.peek();
      let op = null;
      if (t.type === 'OP' && ['==', '!=', '<', '<=', '>', '>='].includes(t.value)) { op = t.value; this.next(); }
      else if (this.atKw('in')) { op = 'in'; this.next(); }
      else if (this.atKw('not') && this.peek(1).type === 'KW' && this.peek(1).value === 'in') { op = 'not in'; this.next(); this.next(); }
      else if (this.atKw('is')) {
        this.next();
        if (this.eat('KW', 'not')) op = 'is not'; else op = 'is';
      } else break;
      ops.push({ op, right: this.parseAddSub(), line: t.line });
    }
    if (ops.length === 0) return left;
    return { type: 'compare', left, ops, line: ops[0].line };
  }
  parseAddSub() {
    let left = this.parseMulDiv();
    while (this.atOp('+') || this.atOp('-')) {
      const t = this.next();
      left = { type: 'binop', op: t.value, left, right: this.parseMulDiv(), line: t.line };
    }
    return left;
  }
  parseMulDiv() {
    let left = this.parseUnary();
    while (this.peek().type === 'OP' && ['*', '/', '//', '%'].includes(this.peek().value)) {
      const t = this.next();
      left = { type: 'binop', op: t.value, left, right: this.parseUnary(), line: t.line };
    }
    return left;
  }
  parseUnary() {
    if (this.atOp('-') || this.atOp('+')) {
      const t = this.next();
      return { type: 'unary', op: t.value, operand: this.parseUnary(), line: t.line };
    }
    return this.parsePower();
  }
  parsePower() {
    const base = this.parsePostfix();
    if (this.atOp('**')) {
      const t = this.next();
      // exponent may carry a unary sign; ** is right-associative
      const exp = this.parseUnary();
      return { type: 'binop', op: '**', left: base, right: exp, line: t.line };
    }
    return base;
  }
  parsePostfix() {
    let expr = this.parsePrimary();
    for (;;) {
      if (this.atOp('(')) {
        const t = this.next();
        const args = [], kwargs = {};
        let starArg = null, kwStarArg = null;
        if (!this.atOp(')')) {
          for (;;) {
            if (this.eat('OP', '*')) {
              if (this.eat('OP', '*')) kwStarArg = this.parseExpr();
              else starArg = this.parseExpr();
            } else if (this.at('NAME') && this.peek(1).type === 'OP' && this.peek(1).value === '=') {
              const name = this.next().value; this.next();
              kwargs[name] = this.parseExpr();
            } else {
              const arg = this.parseExpr();
              // generator expression: sum(x for x in xs)
              if (this.atKw('for')) {
                args.push(this.finishComprehension(arg, 'list'));
              } else args.push(arg);
            }
            if (!this.eat('OP', ',')) break;
            if (this.atOp(')')) break;
          }
        }
        this.expect('OP', ')', '«)»');
        expr = { type: 'call', func: expr, args, kwargs, starArg, kwStarArg, line: t.line };
      } else if (this.atOp('[')) {
        const t = this.next();
        let lower = null, upper = null, step = null, isSlice = false;
        if (!this.atOp(':')) lower = this.parseExpr();
        if (this.eat('OP', ':')) {
          isSlice = true;
          if (!this.atOp(':') && !this.atOp(']')) upper = this.parseExpr();
          if (this.eat('OP', ':')) { if (!this.atOp(']')) step = this.parseExpr(); }
        }
        this.expect('OP', ']', '«]»');
        expr = isSlice
          ? { type: 'slice', obj: expr, lower, upper, step, line: t.line }
          : { type: 'index', obj: expr, index: lower, line: t.line };
      } else if (this.atOp('.')) {
        const t = this.next();
        const nameTok = this.peek();
        if (nameTok.type !== 'NAME' && nameTok.type !== 'KW') this.syntax('نام ویژگی بعد از «.» لازم است', t.line);
        this.next();
        expr = { type: 'attr', obj: expr, name: nameTok.value, line: t.line };
      } else break;
    }
    return expr;
  }

  finishComprehension(elt, kind) {
    // current token is 'for'
    const clauses = [];
    while (this.atKw('for') || this.atKw('if')) {
      if (this.eat('KW', 'for')) {
        const targets = [this.parseTargetName()];
        while (this.eat('OP', ',')) { if (this.atKw('in')) break; targets.push(this.parseTargetName()); }
        this.expect('KW', 'in', '«in» در comprehension');
        clauses.push({ kind: 'for', targets, iter: this.parseOr() });
      } else {
        this.next();
        clauses.push({ kind: 'if', cond: this.parseOr() });
      }
    }
    return { type: 'comprehension', elt, clauses, line: elt.line };
  }

  parsePrimary() {
    const t = this.peek();
    if (t.type === 'NUMBER' || t.type === 'STRING') { this.next(); return { type: 'literal', value: t.value, line: t.line }; }
    if (t.type === 'FSTRING') { this.next(); return { type: 'fstring', raw: t.value, line: t.line }; }
    if (this.eat('KW', 'True')) return { type: 'literal', value: true, line: t.line };
    if (this.eat('KW', 'False')) return { type: 'literal', value: false, line: t.line };
    if (this.eat('KW', 'None')) return { type: 'literal', value: null, line: t.line };
    if (this.atKw('lambda')) {
      this.next();
      const params = [], defaults = {};
      if (!this.atOp(':')) {
        for (;;) {
          const nameTok = this.expect('NAME', undefined, 'نام پارامتر lambda');
          params.push(nameTok.value);
          if (this.eat('OP', '=')) defaults[nameTok.value] = this.parseExpr();
          if (!this.eat('OP', ',')) break;
        }
      }
      this.expect('OP', ':', '«:» در lambda');
      const bodyExpr = this.parseExpr();
      return { type: 'lambda', params, defaults, bodyExpr, line: t.line };
    }
    if (t.type === 'NAME') { this.next(); return { type: 'name', name: t.value, line: t.line }; }
    if (this.eat('OP', '(')) {
      if (this.eat('OP', ')')) return { type: 'tuple', items: [], line: t.line };
      const first = this.parseExpr();
      if (this.atKw('for')) {
        const comp = this.finishComprehension(first, 'list');
        this.expect('OP', ')', '«)»');
        return comp;
      }
      if (this.eat('OP', ',')) {
        const items = [first];
        while (!this.atOp(')')) {
          items.push(this.parseExpr());
          if (!this.eat('OP', ',')) break;
        }
        this.expect('OP', ')', '«)»');
        return { type: 'tuple', items, line: t.line };
      }
      this.expect('OP', ')', '«)»');
      return first;
    }
    if (this.eat('OP', '[')) {
      if (this.eat('OP', ']')) return { type: 'list', items: [], line: t.line };
      const first = this.parseExpr();
      if (this.atKw('for')) {
        const comp = this.finishComprehension(first, 'list');
        this.expect('OP', ']', '«]»');
        return comp;
      }
      const items = [first];
      while (this.eat('OP', ',')) {
        if (this.atOp(']')) break;
        items.push(this.parseExpr());
      }
      this.expect('OP', ']', '«]»');
      return { type: 'list', items, line: t.line };
    }
    if (this.eat('OP', '{')) {
      if (this.eat('OP', '}')) return { type: 'dict', pairs: [], line: t.line };
      const firstKey = this.parseExpr();
      if (this.eat('OP', ':')) {
        const pairs = [[firstKey, this.parseExpr()]];
        while (this.eat('OP', ',')) {
          if (this.atOp('}')) break;
          const k = this.parseExpr();
          this.expect('OP', ':', '«:» در دیکشنری');
          pairs.push([k, this.parseExpr()]);
        }
        this.expect('OP', '}', '«}»');
        return { type: 'dict', pairs, line: t.line };
      }
      // set literal -> represented as a list with unique items
      const items = [firstKey];
      while (this.eat('OP', ',')) {
        if (this.atOp('}')) break;
        items.push(this.parseExpr());
      }
      this.expect('OP', '}', '«}»');
      return { type: 'set', items, line: t.line };
    }
    this.syntax(t.type === 'EOF' ? 'کد ناگهان تمام شد' : `عبارت نامعتبر نزدیک «${t.value ?? t.type}»`, t.line);
  }
}

// Parse an f-string's raw text into literal / expression parts.
function parseFString(raw, line) {
  const parts = [];
  let buf = '', i = 0;
  const flush = () => { if (buf) { parts.push({ text: buf }); buf = ''; } };
  while (i < raw.length) {
    const c = raw[i];
    if (c === '{' && raw[i + 1] === '{') { buf += '{'; i += 2; continue; }
    if (c === '}' && raw[i + 1] === '}') { buf += '}'; i += 2; continue; }
    if (c === '\\' && i + 1 < raw.length) {
      const map = { n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"' };
      buf += map[raw[i + 1]] !== undefined ? map[raw[i + 1]] : '\\' + raw[i + 1];
      i += 2; continue;
    }
    if (c === '{') {
      flush();
      let depth = 1, j = i + 1, exprSrc = '';
      while (j < raw.length && depth > 0) {
        const ch = raw[j];
        if (ch === '{') depth++;
        if (ch === '}') { depth--; if (depth === 0) break; }
        exprSrc += ch; j++;
      }
      if (depth !== 0) throw new PyError('خطای نحوی: آکولاد f-string بسته نشده است', line);
      // split format spec at a top-level ':' (not inside brackets/strings)
      let spec = null, src = exprSrc, d = 0, inStr = null;
      for (let k = 0; k < exprSrc.length; k++) {
        const ch = exprSrc[k];
        if (inStr) { if (ch === inStr) inStr = null; continue; }
        if (ch === '"' || ch === "'") inStr = ch;
        else if ('([{'.includes(ch)) d++;
        else if (')]}'.includes(ch)) d--;
        else if (ch === ':' && d === 0) { src = exprSrc.slice(0, k); spec = exprSrc.slice(k + 1); break; }
        else if (ch === '!' && d === 0 && (exprSrc[k + 1] === 'r' || exprSrc[k + 1] === 's')) {
          src = exprSrc.slice(0, k);
          const conv = exprSrc[k + 1];
          const rest = exprSrc.slice(k + 2);
          spec = rest.startsWith(':') ? rest.slice(1) : null;
          parts.push({ exprSrc: src, spec, conv });
          src = null; break;
        }
      }
      if (src !== null) parts.push({ exprSrc: src, spec, conv: null });
      i = j + 1;
      continue;
    }
    buf += c; i++;
  }
  flush();
  return parts;
}

function formatWithSpec(value, spec, line) {
  if (!spec) return pyStr(value);
  // Support common specs: .2f  .1%  10d  05d  >10  <10  ^10  ,  +.2f  e  g  s
  const m = spec.match(/^([<>=^])?([+\- ])?(#)?(0)?(\d+)?(,)?(?:\.(\d+))?([fFeEgG%ds])?$/);
  if (!m) {
    // alignment-only specs like >10s handled below; otherwise fall back
    const alignOnly = spec.match(/^([<>^])(\d+)$/);
    if (alignOnly) {
      const s = pyStr(value), width = parseInt(alignOnly[2], 10);
      if (s.length >= width) return s;
      const pad = ' '.repeat(width - s.length);
      if (alignOnly[1] === '>') return pad + s;
      if (alignOnly[1] === '<') return s + pad;
      const left = Math.floor(pad.length / 2);
      return ' '.repeat(left) + s + ' '.repeat(pad.length - left);
    }
    throw new PyError(`خطای قالب‌بندی: مشخصه‌ی «${spec}» پشتیبانی نمی‌شود`, line);
  }
  const [, align, sign, , zeroPad, widthStr, comma, precStr, kind] = m;
  const width = widthStr ? parseInt(widthStr, 10) : 0;
  const prec = precStr !== undefined ? parseInt(precStr, 10) : undefined;
  let s;
  if (kind === 's' || (kind === undefined && typeof value === 'string')) {
    s = pyStr(value);
    if (prec !== undefined) s = s.slice(0, prec);
  } else if (isNumber(value)) {
    let num = numVal(value);
    if (kind === '%') { num *= 100; s = num.toFixed(prec !== undefined ? prec : 6) + '%'; }
    else if (kind === 'f' || kind === 'F') s = num.toFixed(prec !== undefined ? prec : 6);
    else if (kind === 'e' || kind === 'E') { s = num.toExponential(prec !== undefined ? prec : 6); if (kind === 'E') s = s.toUpperCase(); }
    else if (kind === 'g' || kind === 'G') { s = String(parseFloat(num.toPrecision(prec !== undefined ? prec : 6))); if (kind === 'G') s = s.toUpperCase(); }
    else if (kind === 'd' || kind === undefined) {
      if (prec !== undefined && kind === undefined) s = num.toFixed(prec);
      else s = String(Math.trunc(num));
    } else s = pyStr(value);
    if (comma && kind !== '%') {
      const [intPart, ...rest] = s.split('.');
      const neg = intPart.startsWith('-');
      const digits = neg ? intPart.slice(1) : intPart;
      s = (neg ? '-' : '') + digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (rest.length ? '.' + rest.join('.') : '');
    }
    if (sign === '+' && !s.startsWith('-')) s = '+' + s;
    else if (sign === ' ' && !s.startsWith('-')) s = ' ' + s;
  } else {
    s = pyStr(value);
  }
  if (s.length < width) {
    if (zeroPad && isNumber(value) && !align) {
      const neg = s.startsWith('-') || s.startsWith('+') || s.startsWith(' ');
      s = (neg ? s[0] : '') + '0'.repeat(width - s.length) + (neg ? s.slice(1) : s);
    } else {
      const pad = ' '.repeat(width - s.length);
      const a = align || (isNumber(value) ? '>' : '<');
      if (a === '>') s = pad + s;
      else if (a === '<') s = s + pad;
      else { const left = Math.floor(pad.length / 2); s = ' '.repeat(left) + s + ' '.repeat(pad.length - left); }
    }
  }
  return s;
}

// ---------- Environments ----------
class Env {
  constructor(parent) { this.vars = new Map(); this.parent = parent || null; this.globals = new Set(); }
  lookup(name) {
    let env = this;
    while (env) { if (env.vars.has(name)) return env.vars.get(name); env = env.parent; }
    return undefined;
  }
  has(name) { return this.lookup(name) !== undefined || this.lookupExists(name); }
  lookupExists(name) {
    let env = this;
    while (env) { if (env.vars.has(name)) return true; env = env.parent; }
    return false;
  }
  root() { let env = this; while (env.parent) env = env.parent; return env; }
  set(name, value) {
    if (this.globals.has(name)) { this.root().vars.set(name, value); return; }
    this.vars.set(name, value);
  }
}

// ---------- Interpreter ----------
class Interpreter {
  constructor() {
    this.output = [];
    this.steps = 0;
    this.globalEnv = new Env(null);
    this.installBuiltins();
  }
  step(line) {
    if (++this.steps > STEP_LIMIT) {
      throw new PyError('خطای اجرا: برنامه بیش از حد طولانی شد؛ شاید حلقه‌ی بی‌نهایت دارید؟ (محدودیت گام اجرا)', line);
    }
  }

  installBuiltins() {
    const B = (name, fn) => this.globalEnv.vars.set(name, new BuiltinFunction(name, fn));
    const interp = this;

    B('print', (args, kwargs, line) => {
      const sep = kwargs.sep !== undefined ? pyStr(kwargs.sep) : ' ';
      const end = kwargs.end !== undefined ? pyStr(kwargs.end) : '\n';
      interp.output.push(args.map(pyStr).join(sep) + end);
      return null;
    });
    B('input', () => {
      throw new PyError('خطای اجرا: تابع input() در این محیط پشتیبانی نمی‌شود؛ مقدارها را مستقیم در کد بنویسید', 1);
    });
    B('len', (args, kwargs, line) => {
      const v = args[0];
      if (typeof v === 'string') return [...v].length;
      if (Array.isArray(v)) return v.length;
      if (v instanceof PyTuple) return v.items.length;
      if (v instanceof PyDict) return v.map.size;
      if (v instanceof PyRange) return v.toArray().length;
      throw new PyError(`خطای نوع: نوع «${typeName(v)}» طول ندارد`, line);
    });
    B('range', (args, kwargs, line) => {
      const nums = args.map((a) => {
        if (!isNumber(a) || isFloatVal(a)) throw new PyError('خطای نوع: آرگومان‌های range باید عدد صحیح باشند', line);
        return numVal(a);
      });
      if (nums.length === 1) return new PyRange(0, nums[0], 1);
      if (nums.length === 2) return new PyRange(nums[0], nums[1], 1);
      if (nums.length === 3) {
        if (nums[2] === 0) throw new PyError('خطای مقدار: گام range نمی‌تواند صفر باشد', line);
        return new PyRange(nums[0], nums[1], nums[2]);
      }
      throw new PyError('خطای نوع: range یک تا سه آرگومان می‌گیرد', line);
    });
    B('int', (args, kwargs, line) => {
      const v = args.length ? args[0] : 0;
      if (typeof v === 'boolean') return v ? 1 : 0;
      if (typeof v === 'number') return v;
      if (v instanceof PyFloat) return Math.trunc(v.v);
      if (typeof v === 'string') {
        const s = v.trim();
        if (!/^[+-]?\d+$/.test(s)) throw new PyError(`خطای مقدار: رشته‌ی «${v}» به عدد صحیح تبدیل نمی‌شود`, line);
        return parseInt(s, 10);
      }
      throw new PyError(`خطای نوع: تبدیل «${typeName(v)}» به int ممکن نیست`, line);
    });
    B('float', (args, kwargs, line) => {
      const v = args.length ? args[0] : 0;
      if (isNumber(v)) return new PyFloat(numVal(v));
      if (typeof v === 'string') {
        const num = Number(v.trim());
        if (v.trim() === '' || Number.isNaN(num)) throw new PyError(`خطای مقدار: رشته‌ی «${v}» به عدد اعشاری تبدیل نمی‌شود`, line);
        return new PyFloat(num);
      }
      throw new PyError(`خطای نوع: تبدیل «${typeName(v)}» به float ممکن نیست`, line);
    });
    B('str', (args) => (args.length ? pyStr(args[0]) : ''));
    B('bool', (args) => (args.length ? truthy(args[0]) : false));
    B('abs', (args, kwargs, line) => {
      if (!isNumber(args[0])) throw new PyError('خطای نوع: abs عدد می‌خواهد', line);
      return makeNum(Math.abs(numVal(args[0])), isFloatVal(args[0]));
    });
    B('round', (args, kwargs, line) => {
      if (!isNumber(args[0])) throw new PyError('خطای نوع: round عدد می‌خواهد', line);
      const x = numVal(args[0]);
      const ndigits = args.length > 1 ? numVal(args[1]) : null;
      const factor = Math.pow(10, ndigits === null ? 0 : ndigits);
      // Python rounds half to even
      const scaled = x * factor;
      const floor = Math.floor(scaled);
      const diff = scaled - floor;
      let rounded;
      if (diff > 0.5) rounded = floor + 1;
      else if (diff < 0.5) rounded = floor;
      else rounded = floor % 2 === 0 ? floor : floor + 1;
      const result = rounded / factor;
      return ndigits === null ? Math.round(result) : new PyFloat(result);
    });
    B('sorted', (args, kwargs, line) => {
      const items = toIterable(args[0], line);
      const reverse = kwargs.reverse !== undefined ? truthy(kwargs.reverse) : false;
      const keyFn = kwargs.key;
      const decorated = items.map((item) => ({ item, key: keyFn ? interp.callValue(keyFn, [item], {}, line) : item }));
      decorated.sort((a, b) => pyCompare(a.key, b.key, line));
      const out = decorated.map((d) => d.item);
      if (reverse) out.reverse();
      return out;
    });
    B('reversed', (args, kwargs, line) => toIterable(args[0], line).reverse());
    B('sum', (args, kwargs, line) => {
      const items = toIterable(args[0], line);
      let total = args.length > 1 ? args[1] : 0;
      for (const item of items) total = interp.arith('+', total, item, line);
      return total;
    });
    const minMax = (isMin) => (args, kwargs, line) => {
      const items = args.length === 1 ? toIterable(args[0], line) : args;
      if (items.length === 0) throw new PyError(`خطای مقدار: ${isMin ? 'min' : 'max'} روی مجموعه‌ی خالی ممکن نیست`, line);
      const keyFn = kwargs.key;
      let best = items[0], bestKey = keyFn ? interp.callValue(keyFn, [best], {}, line) : best;
      for (let i = 1; i < items.length; i++) {
        const k = keyFn ? interp.callValue(keyFn, [items[i]], {}, line) : items[i];
        const cmp = pyCompare(k, bestKey, line);
        if (isMin ? cmp < 0 : cmp > 0) { best = items[i]; bestKey = k; }
      }
      return best;
    };
    B('min', minMax(true));
    B('max', minMax(false));
    B('list', (args, kwargs, line) => (args.length ? toIterable(args[0], line) : []));
    B('tuple', (args, kwargs, line) => new PyTuple(args.length ? toIterable(args[0], line) : []));
    B('dict', (args, kwargs, line) => {
      const d = new PyDict();
      if (args.length && args[0] instanceof PyDict) for (const [k, v] of args[0].entries()) d.set(k, v, line);
      for (const [k, v] of Object.entries(kwargs)) d.set(k, v, line);
      return d;
    });
    B('set', (args, kwargs, line) => {
      const out = [];
      if (args.length) for (const item of toIterable(args[0], line)) if (!out.some((x) => pyEquals(x, item))) out.push(item);
      return out;
    });
    B('enumerate', (args, kwargs, line) => {
      const start = args.length > 1 ? numVal(args[1]) : (kwargs.start !== undefined ? numVal(kwargs.start) : 0);
      return toIterable(args[0], line).map((item, i) => new PyTuple([start + i, item]));
    });
    B('zip', (args, kwargs, line) => {
      const lists = args.map((a) => toIterable(a, line));
      const n = Math.min(...lists.map((l) => l.length));
      const out = [];
      for (let i = 0; i < n; i++) out.push(new PyTuple(lists.map((l) => l[i])));
      return out;
    });
    B('type', (args) => typeName(args[0]));
    B('chr', (args) => String.fromCodePoint(numVal(args[0])));
    B('ord', (args, kwargs, line) => {
      if (typeof args[0] !== 'string' || [...args[0]].length !== 1) throw new PyError('خطای نوع: ord یک نویسه می‌خواهد', line);
      return args[0].codePointAt(0);
    });
    B('pow', (args, kwargs, line) => interp.arith('**', args[0], args[1], line));
    B('divmod', (args, kwargs, line) => new PyTuple([
      interp.arith('//', args[0], args[1], line),
      interp.arith('%', args[0], args[1], line),
    ]));
  }

  run(body) { this.execBlock(body, this.globalEnv); }

  execBlock(stmts, env) { for (const stmt of stmts) this.execStmt(stmt, env); }

  execStmt(node, env) {
    this.step(node.line);
    switch (node.type) {
      case 'pass': return;
      case 'break': throw new BreakSignal();
      case 'continue': throw new ContinueSignal();
      case 'global': for (const name of node.names) env.globals.add(name); return;
      case 'return': throw new ReturnSignal(node.value ? this.evalExpr(node.value, env) : null);
      case 'expr': this.evalExpr(node.expr, env); return;
      case 'assign': {
        let value = this.evalExpr(node.value, env);
        if (node.op !== '=') {
          const current = this.evalTarget(node.target, env);
          value = this.arith(node.op.slice(0, -1), current, value, node.line);
        }
        this.assignTarget(node.target, value, env, node.line);
        return;
      }
      case 'if': {
        for (const branch of node.branches) {
          if (truthy(this.evalExpr(branch.cond, env))) { this.execBlock(branch.body, env); return; }
        }
        if (node.elseBody) this.execBlock(node.elseBody, env);
        return;
      }
      case 'while': {
        let broke = false;
        while (truthy(this.evalExpr(node.cond, env))) {
          this.step(node.line);
          try { this.execBlock(node.body, env); }
          catch (e) {
            if (e instanceof BreakSignal) { broke = true; break; }
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        if (!broke && node.elseBody) this.execBlock(node.elseBody, env);
        return;
      }
      case 'for': {
        const items = toIterable(this.evalExpr(node.iter, env), node.line);
        let broke = false;
        for (const item of items) {
          this.step(node.line);
          this.assignLoopTargets(node.targets, item, env, node.line);
          try { this.execBlock(node.body, env); }
          catch (e) {
            if (e instanceof BreakSignal) { broke = true; break; }
            if (e instanceof ContinueSignal) continue;
            throw e;
          }
        }
        if (!broke && node.elseBody) this.execBlock(node.elseBody, env);
        return;
      }
      case 'def': {
        const defaults = {};
        for (const [name, expr] of Object.entries(node.defaults)) defaults[name] = this.evalExpr(expr, env);
        env.set(node.name, new PyFunction(node.name, node.params, defaults, node.body, env, node.vararg, node.kwarg));
        return;
      }
      default: throw new PyError('خطای داخلی: دستور ناشناخته', node.line);
    }
  }

  assignLoopTargets(targets, item, env, line) {
    if (targets.length === 1) { env.set(targets[0].name, item); return; }
    const values = toIterable(item, line);
    if (values.length !== targets.length) {
      throw new PyError(`خطای مقدار: انتظار ${targets.length} مقدار می‌رفت ولی ${values.length} مقدار داده شد`, line);
    }
    targets.forEach((t, i) => env.set(t.name, values[i]));
  }

  evalTarget(target, env) {
    if (target.type === 'name') return this.evalExpr(target, env);
    if (target.type === 'index') return this.evalExpr(target, env);
    throw new PyError('خطای نحوی: هدف انتساب نامعتبر است', target.line);
  }

  assignTarget(target, value, env, line) {
    if (target.type === 'name') { env.set(target.name, value); return; }
    if (target.type === 'tuple' || target.type === 'list') {
      const values = toIterable(value, line);
      if (values.length !== target.items.length) {
        throw new PyError(values.length > target.items.length
          ? 'خطای مقدار: مقدارهای زیادی برای باز کردن (unpack) داده شده است'
          : 'خطای مقدار: مقدار کافی برای باز کردن (unpack) داده نشده است', line);
      }
      target.items.forEach((t, i) => this.assignTarget(t, values[i], env, line));
      return;
    }
    if (target.type === 'index') {
      const obj = this.evalExpr(target.obj, env);
      const index = this.evalExpr(target.index, env);
      if (Array.isArray(obj)) {
        const idx = this.normalizeIndex(index, obj.length, line);
        obj[idx] = value; return;
      }
      if (obj instanceof PyDict) { obj.set(index, value, line); return; }
      if (typeof obj === 'string') throw new PyError('خطای نوع: رشته‌ها تغییرناپذیرند؛ نمی‌توانید نویسه‌ای از رشته را عوض کنید', line);
      if (obj instanceof PyTuple) throw new PyError('خطای نوع: تاپل‌ها تغییرناپذیرند', line);
      throw new PyError(`خطای نوع: روی نوع «${typeName(obj)}» نمی‌توان انتساب شاخصی انجام داد`, line);
    }
    throw new PyError('خطای نحوی: هدف انتساب نامعتبر است', line);
  }

  normalizeIndex(index, length, line) {
    if (!isNumber(index) || isFloatVal(index)) throw new PyError('خطای نوع: شاخص باید عدد صحیح باشد', line);
    let idx = numVal(index);
    if (idx < 0) idx += length;
    if (idx < 0 || idx >= length) throw new PyError('خطای شاخص: شاخص خارج از محدوده است', line);
    return idx;
  }

  arith(op, a, b, line) {
    // string / sequence operations
    if (op === '+' && typeof a === 'string' && typeof b === 'string') return a + b;
    if (op === '+' && Array.isArray(a) && Array.isArray(b)) return a.concat(b);
    if (op === '+' && a instanceof PyTuple && b instanceof PyTuple) return new PyTuple(a.items.concat(b.items));
    if (op === '*') {
      const seq = typeof a === 'string' || Array.isArray(a) || a instanceof PyTuple ? a
        : typeof b === 'string' || Array.isArray(b) || b instanceof PyTuple ? b : null;
      const other = seq === a ? b : a;
      if (seq !== null && isNumber(other) && !isFloatVal(other)) {
        const count = Math.max(0, numVal(other));
        if (typeof seq === 'string') return seq.repeat(count);
        const items = Array.isArray(seq) ? seq : seq.items;
        const out = [];
        for (let i = 0; i < count; i++) out.push(...items);
        return Array.isArray(seq) ? out : new PyTuple(out);
      }
    }
    if (op === '%' && typeof a === 'string') {
      // minimal %-formatting: %s %d %f %.2f %%
      const values = b instanceof PyTuple ? b.items : [b];
      let vi = 0;
      return a.replace(/%(\.\d+)?([sdf%])/g, (whole, prec, kind) => {
        if (kind === '%') return '%';
        const v = values[vi++];
        if (kind === 's') return pyStr(v);
        if (kind === 'd') return String(Math.trunc(numVal(v)));
        return numVal(v).toFixed(prec ? parseInt(prec.slice(1), 10) : 6);
      });
    }
    if (!isNumber(a) || !isNumber(b)) {
      throw new PyError(`خطای نوع: عملگر «${op}» بین «${typeName(a)}» و «${typeName(b)}» پشتیبانی نمی‌شود`, line);
    }
    const x = numVal(a), y = numVal(b);
    const bothInt = !isFloatVal(a) && !isFloatVal(b);
    switch (op) {
      case '+': return makeNum(x + y, !bothInt);
      case '-': return makeNum(x - y, !bothInt);
      case '*': return makeNum(x * y, !bothInt);
      case '/':
        if (y === 0) throw new PyError('خطای تقسیم بر صفر: تقسیم بر صفر ممکن نیست', line);
        return new PyFloat(x / y);
      case '//':
        if (y === 0) throw new PyError('خطای تقسیم بر صفر: تقسیم بر صفر ممکن نیست', line);
        return makeNum(Math.floor(x / y), !bothInt);
      case '%': {
        if (y === 0) throw new PyError('خطای تقسیم بر صفر: باقی‌مانده‌ی تقسیم بر صفر ممکن نیست', line);
        return makeNum(((x % y) + y) % y, !bothInt);
      }
      case '**': {
        if (x === 0 && y < 0) throw new PyError('خطای تقسیم بر صفر: صفر به توان منفی ممکن نیست', line);
        const result = Math.pow(x, y);
        return makeNum(result, !bothInt || y < 0);
      }
      default: throw new PyError(`خطای داخلی: عملگر ناشناخته «${op}»`, line);
    }
  }

  callValue(fn, args, kwargs, line) {
    this.step(line);
    if (fn instanceof BuiltinFunction) return fn.fn(args, kwargs, line);
    if (fn instanceof PyFunction) {
      const env = new Env(fn.closure);
      const params = fn.params;
      if (args.length > params.length && !fn.vararg) {
        throw new PyError(`خطای نوع: تابع «${fn.name}» ${params.length} آرگومان می‌گیرد ولی ${args.length} آرگومان داده شد`, line);
      }
      params.forEach((param, i) => {
        if (i < args.length) env.vars.set(param, args[i]);
        else if (kwargs[param] !== undefined) env.vars.set(param, kwargs[param]);
        else if (param in fn.defaults) env.vars.set(param, fn.defaults[param]);
        else throw new PyError(`خطای نوع: آرگومان اجباری «${param}» برای تابع «${fn.name}» داده نشده است`, line);
      });
      for (const key of Object.keys(kwargs)) {
        if (!params.includes(key)) {
          if (fn.kwarg) {
            let d = env.vars.get(fn.kwarg);
            if (!d) { d = new PyDict(); env.vars.set(fn.kwarg, d); }
            d.set(key, kwargs[key], line);
          } else {
            throw new PyError(`خطای نوع: تابع «${fn.name}» آرگومان نام‌دار «${key}» را نمی‌پذیرد`, line);
          }
        }
      }
      if (fn.vararg) env.vars.set(fn.vararg, new PyTuple(args.slice(params.length)));
      if (fn.kwarg && !env.vars.has(fn.kwarg)) env.vars.set(fn.kwarg, new PyDict());
      if (fn.isLambda) return this.evalExpr(fn.body, env);
      try {
        this.execBlock(fn.body, env);
      } catch (e) {
        if (e instanceof ReturnSignal) return e.value;
        if (e instanceof BreakSignal || e instanceof ContinueSignal) {
          throw new PyError('خطای نحوی: «break»/«continue» بیرون از حلقه مجاز نیست', line);
        }
        throw e;
      }
      return null;
    }
    throw new PyError(`خطای نوع: نوع «${typeName(fn)}» قابل فراخوانی نیست`, line);
  }

  getAttr(obj, name, line) {
    const bound = (fn) => new BuiltinFunction(name, fn);
    if (typeof obj === 'string') {
      const s = obj;
      const methods = {
        upper: () => s.toUpperCase(),
        lower: () => s.toLowerCase(),
        strip: (args) => (args.length && typeof args[0] === 'string' ? s.replace(new RegExp('^[' + escapeRegExp(args[0]) + ']+|[' + escapeRegExp(args[0]) + ']+$', 'g'), '') : s.trim()),
        lstrip: () => s.replace(/^\s+/, ''),
        rstrip: () => s.replace(/\s+$/, ''),
        split: (args) => {
          if (!args.length || args[0] === null) return s.trim() === '' ? [] : s.trim().split(/\s+/);
          if (args[0] === '') throw new PyError('خطای مقدار: جداکننده‌ی split نمی‌تواند خالی باشد', line);
          return s.split(pyStr(args[0]));
        },
        rsplit: (args) => {
          if (!args.length || args[0] === null) return s.trim() === '' ? [] : s.trim().split(/\s+/);
          return s.split(pyStr(args[0]));
        },
        join: (args) => toIterable(args[0], line).map((item) => {
          if (typeof item !== 'string') throw new PyError('خطای نوع: join فقط رشته‌ها را به هم می‌چسباند', line);
          return item;
        }).join(s),
        replace: (args) => s.split(pyStr(args[0])).join(pyStr(args[1])),
        startswith: (args) => s.startsWith(pyStr(args[0])),
        endswith: (args) => s.endsWith(pyStr(args[0])),
        find: (args) => s.indexOf(pyStr(args[0])),
        index: (args) => {
          const idx = s.indexOf(pyStr(args[0]));
          if (idx === -1) throw new PyError('خطای مقدار: زیررشته پیدا نشد', line);
          return idx;
        },
        count: (args) => (args[0] === '' ? [...s].length + 1 : s.split(pyStr(args[0])).length - 1),
        title: () => s.replace(/\S+/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase()),
        capitalize: () => (s ? s[0].toUpperCase() + s.slice(1).toLowerCase() : s),
        isdigit: () => /^\d+$/.test(s),
        isalpha: () => /^[\p{L}]+$/u.test(s),
        isalnum: () => /^[\p{L}\p{N}]+$/u.test(s),
        isupper: () => s === s.toUpperCase() && /[\p{L}]/u.test(s),
        islower: () => s === s.toLowerCase() && /[\p{L}]/u.test(s),
        zfill: (args) => s.padStart(numVal(args[0]), '0'),
        center: (args) => {
          const width = numVal(args[0]); const fill = args.length > 1 ? pyStr(args[1])[0] : ' ';
          if (s.length >= width) return s;
          const total = width - s.length, left = Math.floor(total / 2);
          return fill.repeat(left) + s + fill.repeat(total - left);
        },
        format: (args, kwargs) => s.replace(/\{(\w*)(?::([^}]*))?\}/g, (whole, key, spec) => {
          const v = key === '' ? args.shift() : (/^\d+$/.test(key) ? args[parseInt(key, 10)] : kwargs[key]);
          return formatWithSpec(v, spec, line);
        }),
      };
      if (methods[name]) return bound(methods[name]);
    }
    if (Array.isArray(obj)) {
      const list = obj;
      const methods = {
        append: (args) => { list.push(args[0]); return null; },
        extend: (args) => { list.push(...toIterable(args[0], line)); return null; },
        insert: (args) => {
          let idx = numVal(args[0]);
          if (idx < 0) idx = Math.max(0, list.length + idx);
          list.splice(Math.min(idx, list.length), 0, args[1]); return null;
        },
        pop: (args) => {
          if (list.length === 0) throw new PyError('خطای شاخص: pop از لیست خالی ممکن نیست', line);
          const idx = args.length ? this.normalizeIndex(args[0], list.length, line) : list.length - 1;
          return list.splice(idx, 1)[0];
        },
        remove: (args) => {
          const idx = list.findIndex((x) => pyEquals(x, args[0]));
          if (idx === -1) throw new PyError('خطای مقدار: این مقدار در لیست نیست', line);
          list.splice(idx, 1); return null;
        },
        index: (args) => {
          const idx = list.findIndex((x) => pyEquals(x, args[0]));
          if (idx === -1) throw new PyError('خطای مقدار: این مقدار در لیست نیست', line);
          return idx;
        },
        count: (args) => list.filter((x) => pyEquals(x, args[0])).length,
        sort: (args, kwargs) => {
          const reverse = kwargs.reverse !== undefined ? truthy(kwargs.reverse) : false;
          const keyFn = kwargs.key;
          const decorated = list.map((item) => ({ item, key: keyFn ? this.callValue(keyFn, [item], {}, line) : item }));
          decorated.sort((a, b) => pyCompare(a.key, b.key, line));
          const sortedItems = decorated.map((d) => d.item);
          if (reverse) sortedItems.reverse();
          list.splice(0, list.length, ...sortedItems);
          return null;
        },
        reverse: () => { list.reverse(); return null; },
        clear: () => { list.length = 0; return null; },
        copy: () => list.slice(),
      };
      if (methods[name]) return bound(methods[name]);
    }
    if (obj instanceof PyDict) {
      const d = obj;
      const methods = {
        keys: () => d.keys(),
        values: () => d.values(),
        items: () => d.entries().map(([k, v]) => new PyTuple([k, v])),
        get: (args) => (d.has(args[0]) ? d.get(args[0]) : (args.length > 1 ? args[1] : null)),
        pop: (args) => {
          if (d.has(args[0])) { const v = d.get(args[0]); d.delete(args[0]); return v; }
          if (args.length > 1) return args[1];
          throw new PyError(`خطای کلید: کلید ${pyRepr(args[0])} در دیکشنری نیست`, line);
        },
        update: (args, kwargs) => {
          if (args.length && args[0] instanceof PyDict) for (const [k, v] of args[0].entries()) d.set(k, v, line);
          for (const [k, v] of Object.entries(kwargs)) d.set(k, v, line);
          return null;
        },
        clear: () => { d.map.clear(); return null; },
        copy: () => { const copy = new PyDict(); for (const [k, v] of d.entries()) copy.set(k, v, line); return copy; },
        setdefault: (args) => {
          if (!d.has(args[0])) d.set(args[0], args.length > 1 ? args[1] : null, line);
          return d.get(args[0]);
        },
      };
      if (methods[name]) return bound(methods[name]);
    }
    if (obj instanceof PyTuple) {
      const items = obj.items;
      const methods = {
        index: (args) => {
          const idx = items.findIndex((x) => pyEquals(x, args[0]));
          if (idx === -1) throw new PyError('خطای مقدار: این مقدار در تاپل نیست', line);
          return idx;
        },
        count: (args) => items.filter((x) => pyEquals(x, args[0])).length,
      };
      if (methods[name]) return bound(methods[name]);
    }
    throw new PyError(`خطای ویژگی: نوع «${typeName(obj)}» ویژگی «${name}» ندارد`, line);
  }

  evalExpr(node, env) {
    switch (node.type) {
      case 'literal': return node.value;
      case 'name': {
        if (env.lookupExists(node.name)) return env.lookup(node.name);
        throw new PyError(`خطای نام: نام «${node.name}» تعریف نشده است`, node.line);
      }
      case 'list': return node.items.map((item) => this.evalExpr(item, env));
      case 'tuple': return new PyTuple(node.items.map((item) => this.evalExpr(item, env)));
      case 'set': {
        const out = [];
        for (const itemNode of node.items) {
          const v = this.evalExpr(itemNode, env);
          if (!out.some((x) => pyEquals(x, v))) out.push(v);
        }
        return out;
      }
      case 'dict': {
        const d = new PyDict();
        for (const [kNode, vNode] of node.pairs) d.set(this.evalExpr(kNode, env), this.evalExpr(vNode, env), node.line);
        return d;
      }
      case 'fstring': {
        const parts = parseFString(node.raw, node.line);
        let out = '';
        for (const part of parts) {
          if (part.text !== undefined) { out += part.text; continue; }
          const subParser = new Parser(tokenize(part.exprSrc.trim()));
          const expr = subParser.parseExpr();
          let value = this.evalExpr(expr, env);
          // re-tag errors from the sub-expression with the f-string's line
          if (part.conv === 'r') value = pyRepr(value);
          else if (part.conv === 's') value = pyStr(value);
          out += formatWithSpec(value, part.spec, node.line);
        }
        return out;
      }
      case 'lambda': {
        const defaults = {};
        for (const [name, expr] of Object.entries(node.defaults)) defaults[name] = this.evalExpr(expr, env);
        const fn = new PyFunction('<lambda>', node.params, defaults, node.bodyExpr, env, null, null);
        fn.isLambda = true;
        return fn;
      }
      case 'comprehension': {
        const out = [];
        const childEnv = new Env(env);
        const runClause = (idx) => {
          if (idx === node.clauses.length) { out.push(this.evalExpr(node.elt, childEnv)); return; }
          const clause = node.clauses[idx];
          if (clause.kind === 'if') {
            if (truthy(this.evalExpr(clause.cond, childEnv))) runClause(idx + 1);
          } else {
            for (const item of toIterable(this.evalExpr(clause.iter, childEnv), node.line)) {
              this.step(node.line);
              this.assignLoopTargets(clause.targets, item, childEnv, node.line);
              runClause(idx + 1);
            }
          }
        };
        runClause(0);
        return out;
      }
      case 'ifexpr':
        return truthy(this.evalExpr(node.cond, env)) ? this.evalExpr(node.then, env) : this.evalExpr(node.other, env);
      case 'or': {
        const left = this.evalExpr(node.left, env);
        return truthy(left) ? left : this.evalExpr(node.right, env);
      }
      case 'and': {
        const left = this.evalExpr(node.left, env);
        return truthy(left) ? this.evalExpr(node.right, env) : left;
      }
      case 'not': return !truthy(this.evalExpr(node.operand, env));
      case 'unary': {
        const v = this.evalExpr(node.operand, env);
        if (!isNumber(v)) throw new PyError(`خطای نوع: عملگر «${node.op}» روی «${typeName(v)}» ممکن نیست`, node.line);
        return makeNum(node.op === '-' ? -numVal(v) : numVal(v), isFloatVal(v));
      }
      case 'binop':
        return this.arith(node.op, this.evalExpr(node.left, env), this.evalExpr(node.right, env), node.line);
      case 'compare': {
        let left = this.evalExpr(node.left, env);
        for (const { op, right: rightNode, line } of node.ops) {
          const right = this.evalExpr(rightNode, env);
          let ok;
          switch (op) {
            case '==': ok = pyEquals(left, right); break;
            case '!=': ok = !pyEquals(left, right); break;
            case '<': ok = pyCompare(left, right, line) < 0; break;
            case '<=': ok = pyCompare(left, right, line) <= 0; break;
            case '>': ok = pyCompare(left, right, line) > 0; break;
            case '>=': ok = pyCompare(left, right, line) >= 0; break;
            case 'in': ok = this.contains(right, left, line); break;
            case 'not in': ok = !this.contains(right, left, line); break;
            case 'is': ok = left === right || (left === null && right === null); break;
            case 'is not': ok = !(left === right || (left === null && right === null)); break;
            default: ok = false;
          }
          if (!ok) return false;
          left = right;
        }
        return true;
      }
      case 'index': {
        const obj = this.evalExpr(node.obj, env);
        const index = this.evalExpr(node.index, env);
        if (Array.isArray(obj)) return obj[this.normalizeIndex(index, obj.length, node.line)];
        if (obj instanceof PyTuple) return obj.items[this.normalizeIndex(index, obj.items.length, node.line)];
        if (typeof obj === 'string') {
          const chars = [...obj];
          return chars[this.normalizeIndex(index, chars.length, node.line)];
        }
        if (obj instanceof PyDict) {
          if (!obj.has(index)) throw new PyError(`خطای کلید: کلید ${pyRepr(index)} در دیکشنری نیست`, node.line);
          return obj.get(index);
        }
        if (obj instanceof PyRange) {
          const arr = obj.toArray();
          return arr[this.normalizeIndex(index, arr.length, node.line)];
        }
        throw new PyError(`خطای نوع: نوع «${typeName(obj)}» شاخص‌پذیر نیست`, node.line);
      }
      case 'slice': {
        const obj = this.evalExpr(node.obj, env);
        const get = (n) => (n ? numVal(this.evalExpr(n, env)) : null);
        const lower = get(node.lower), upper = get(node.upper), step = get(node.step) || 1;
        if (step === 0) throw new PyError('خطای مقدار: گام برش (slice) نمی‌تواند صفر باشد', node.line);
        const sliceItems = (items) => {
          const len = items.length;
          const norm = (v, def) => {
            if (v === null) return def;
            let idx = v < 0 ? v + len : v;
            if (step > 0) idx = Math.max(0, Math.min(len, idx));
            else idx = Math.max(-1, Math.min(len - 1, idx));
            return idx;
          };
          const start = norm(lower, step > 0 ? 0 : len - 1);
          const stop = norm(upper, step > 0 ? len : -1);
          const out = [];
          if (step > 0) for (let i = start; i < stop; i += step) out.push(items[i]);
          else for (let i = start; i > stop; i += step) out.push(items[i]);
          return out;
        };
        if (typeof obj === 'string') return sliceItems([...obj]).join('');
        if (Array.isArray(obj)) return sliceItems(obj);
        if (obj instanceof PyTuple) return new PyTuple(sliceItems(obj.items));
        throw new PyError(`خطای نوع: نوع «${typeName(obj)}» برش‌پذیر نیست`, node.line);
      }
      case 'attr': {
        const obj = this.evalExpr(node.obj, env);
        return this.getAttr(obj, node.name, node.line);
      }
      case 'call': {
        const fn = this.evalExpr(node.func, env);
        const args = node.args.map((a) => this.evalExpr(a, env));
        if (node.starArg) args.push(...toIterable(this.evalExpr(node.starArg, env), node.line));
        const kwargs = {};
        for (const [key, expr] of Object.entries(node.kwargs)) kwargs[key] = this.evalExpr(expr, env);
        if (node.kwStarArg) {
          const d = this.evalExpr(node.kwStarArg, env);
          if (d instanceof PyDict) for (const [k, v] of d.entries()) kwargs[pyStr(k)] = v;
        }
        // input() gets the call-site line for its error
        if (fn instanceof BuiltinFunction && fn.name === 'input') {
          throw new PyError('خطای اجرا: تابع input() در این محیط پشتیبانی نمی‌شود؛ مقدارها را مستقیم در کد بنویسید', node.line);
        }
        return this.callValue(fn, args, kwargs, node.line);
      }
      case 'assignExpr': {
        const value = this.evalExpr(node.value, env);
        this.assignTarget(node.target, value, env, node.line);
        return value;
      }
      default:
        throw new PyError('خطای داخلی: عبارت ناشناخته', node.line || 1);
    }
  }

  contains(container, item, line) {
    if (typeof container === 'string') {
      if (typeof item !== 'string') throw new PyError('خطای نوع: سمت چپ «in» برای رشته باید رشته باشد', line);
      return container.includes(item);
    }
    if (Array.isArray(container)) return container.some((x) => pyEquals(x, item));
    if (container instanceof PyTuple) return container.items.some((x) => pyEquals(x, item));
    if (container instanceof PyDict) return container.has(item);
    if (container instanceof PyRange) return container.toArray().some((x) => pyEquals(x, item));
    throw new PyError(`خطای نوع: عملگر «in» روی «${typeName(container)}» ممکن نیست`, line);
  }
}

function escapeRegExp(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/**
 * Run Python-subset source code.
 * @param {string} code
 * @param {object} [opts] reserved for future options
 * @returns {{output: string, error: null | {message: string, line: number}}}
 */
export function runPython(code, opts = {}) {
  const interp = new Interpreter();
  try {
    const tokens = tokenize(String(code ?? ''));
    const body = new Parser(tokens).parseProgram();
    interp.run(body);
    return { output: interp.output.join(''), error: null };
  } catch (e) {
    if (e instanceof PyError) {
      return { output: interp.output.join(''), error: { message: e.message, line: e.line } };
    }
    if (e instanceof BreakSignal || e instanceof ContinueSignal) {
      return { output: interp.output.join(''), error: { message: 'خطای نحوی: «break»/«continue» بیرون از حلقه مجاز نیست', line: 1 } };
    }
    if (e instanceof ReturnSignal) {
      return { output: interp.output.join(''), error: { message: 'خطای نحوی: «return» بیرون از تابع مجاز نیست', line: 1 } };
    }
    if (e instanceof RangeError) {
      return { output: interp.output.join(''), error: { message: 'خطای اجرا: عمق فراخوانی بازگشتی بیش از حد شد', line: 1 } };
    }
    return { output: interp.output.join(''), error: { message: 'خطای داخلی: ' + (e && e.message ? e.message : String(e)), line: 1 } };
  }
}

export const PyLite = { runPython };

if (typeof window !== 'undefined') {
  window.PyLite = PyLite;
}

export default PyLite;
