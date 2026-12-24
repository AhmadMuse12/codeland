// SQLEngine — a tiny in-memory SQL engine in pure JavaScript.
// Supports SELECT / JOIN / GROUP BY / INSERT / UPDATE / DELETE / CREATE /
// DROP / SHOW TABLES / DESCRIBE. No DOM. Persian error & status messages.

function sqlError(message) { return new Error(message); }

// ---------- Database ----------
export function createDatabase() {
  return { tables: {} }; // lowerName -> { name, columns: [{name, type}], rows: [ {col: value} ] }
}

function defineTable(db, name, columns, rows) {
  db.tables[name.toLowerCase()] = { name, columns, rows };
}

export function sampleDatabase() {
  const db = createDatabase();
  defineTable(db, 'users',
    [{ name: 'id', type: 'INTEGER' }, { name: 'name', type: 'TEXT' }, { name: 'city', type: 'TEXT' }, { name: 'age', type: 'INTEGER' }],
    [
      { id: 1, name: 'علی رضایی', city: 'تهران', age: 28 },
      { id: 2, name: 'سارا محمدی', city: 'اصفهان', age: 24 },
      { id: 3, name: 'رضا کریمی', city: 'تهران', age: 35 },
      { id: 4, name: 'مریم احمدی', city: 'شیراز', age: 31 },
      { id: 5, name: 'امیر حسینی', city: 'مشهد', age: 22 },
      { id: 6, name: 'زهرا موسوی', city: 'اصفهان', age: 29 },
      { id: 7, name: 'حسین نجفی', city: 'تبریز', age: 41 },
      { id: 8, name: 'فاطمه صادقی', city: 'تهران', age: 26 },
    ]);
  defineTable(db, 'products',
    [{ name: 'id', type: 'INTEGER' }, { name: 'name', type: 'TEXT' }, { name: 'price', type: 'INTEGER' }, { name: 'stock', type: 'INTEGER' }],
    [
      { id: 1, name: 'لپ‌تاپ', price: 45000000, stock: 12 },
      { id: 2, name: 'گوشی موبایل', price: 18000000, stock: 40 },
      { id: 3, name: 'هدفون', price: 2500000, stock: 120 },
      { id: 4, name: 'کیبورد', price: 1800000, stock: 75 },
      { id: 5, name: 'ماوس', price: 950000, stock: 200 },
      { id: 6, name: 'مانیتور', price: 12000000, stock: 25 },
      { id: 7, name: 'تبلت', price: 15000000, stock: 30 },
    ]);
  defineTable(db, 'orders',
    [{ name: 'id', type: 'INTEGER' }, { name: 'user_id', type: 'INTEGER' }, { name: 'product_id', type: 'INTEGER' }, { name: 'qty', type: 'INTEGER' }],
    [
      { id: 1, user_id: 1, product_id: 1, qty: 1 },
      { id: 2, user_id: 1, product_id: 3, qty: 2 },
      { id: 3, user_id: 2, product_id: 2, qty: 1 },
      { id: 4, user_id: 3, product_id: 6, qty: 2 },
      { id: 5, user_id: 4, product_id: 5, qty: 3 },
      { id: 6, user_id: 5, product_id: 4, qty: 1 },
      { id: 7, user_id: 6, product_id: 7, qty: 1 },
      { id: 8, user_id: 2, product_id: 3, qty: 1 },
      { id: 9, user_id: 8, product_id: 2, qty: 2 },
      { id: 10, user_id: 7, product_id: 1, qty: 1 },
    ]);
  return db;
}

function getTable(db, name) {
  const table = db.tables[String(name).toLowerCase()];
  if (!table) throw sqlError(`خطا: جدول «${name}» وجود ندارد`);
  return table;
}
function findColumn(table, colName) {
  return table.columns.find((c) => c.name.toLowerCase() === String(colName).toLowerCase()) || null;
}

// ---------- Tokenizer ----------
const KEYWORDS = new Set(['SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'ORDER', 'BY', 'ASC', 'DESC',
  'LIMIT', 'OFFSET', 'GROUP', 'HAVING', 'JOIN', 'INNER', 'LEFT', 'RIGHT', 'OUTER', 'CROSS', 'ON',
  'AS', 'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'CREATE', 'TABLE', 'DROP', 'IF',
  'EXISTS', 'SHOW', 'TABLES', 'DESCRIBE', 'DESC', 'LIKE', 'IN', 'IS', 'NULL', 'BETWEEN', 'DISTINCT',
  'PRIMARY', 'KEY', 'UNIQUE', 'DEFAULT', 'REFERENCES', 'CONSTRAINT', 'CHECK', 'AUTOINCREMENT']);

function tokenize(sql) {
  const tokens = [];
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const c = sql[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '-' && sql[i + 1] === '-') { while (i < n && sql[i] !== '\n') i++; continue; }
    if (c === '/' && sql[i + 1] === '*') {
      const end = sql.indexOf('*/', i + 2);
      i = end === -1 ? n : end + 2; continue;
    }
    if (c === "'") {
      let value = ''; i++;
      for (;;) {
        if (i >= n) throw sqlError('خطای نحوی: رشته‌ی متنی بسته نشده است');
        if (sql[i] === "'") {
          if (sql[i + 1] === "'") { value += "'"; i += 2; continue; }
          i++; break;
        }
        value += sql[i++];
      }
      tokens.push({ type: 'STRING', value });
      continue;
    }
    if (c === '"' || c === '`') {
      // quoted identifier
      const end = sql.indexOf(c, i + 1);
      if (end === -1) throw sqlError('خطای نحوی: شناسه‌ی نقل‌قولی بسته نشده است');
      tokens.push({ type: 'IDENT', value: sql.slice(i + 1, end) });
      i = end + 1; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(sql[i + 1] || ''))) {
      const start = i;
      while (i < n && /[0-9]/.test(sql[i])) i++;
      if (sql[i] === '.') { i++; while (i < n && /[0-9]/.test(sql[i])) i++; }
      if (sql[i] === 'e' || sql[i] === 'E') {
        let j = i + 1;
        if (sql[j] === '+' || sql[j] === '-') j++;
        if (/[0-9]/.test(sql[j] || '')) { i = j; while (i < n && /[0-9]/.test(sql[i])) i++; }
      }
      tokens.push({ type: 'NUMBER', value: parseFloat(sql.slice(start, i)) });
      continue;
    }
    if (/[A-Za-z_\u0600-\u06FF]/.test(c)) {
      const start = i;
      while (i < n && /[A-Za-z0-9_$\u0600-\u06FF]/.test(sql[i])) i++;
      const word = sql.slice(start, i);
      const upper = word.toUpperCase();
      if (KEYWORDS.has(upper)) tokens.push({ type: 'KW', value: upper });
      else tokens.push({ type: 'IDENT', value: word });
      continue;
    }
    const two = sql.slice(i, i + 2);
    if (['<=', '>=', '<>', '!=', '||'].includes(two)) { tokens.push({ type: 'OP', value: two }); i += 2; continue; }
    if ('=<>+-*/%,().;'.includes(c)) { tokens.push({ type: 'OP', value: c }); i++; continue; }
    throw sqlError(`خطای نحوی: نویسه‌ی نامعتبر «${c}» در دستور SQL`);
  }
  tokens.push({ type: 'EOF', value: null });
  return tokens;
}

// ---------- Parser ----------
class Parser {
  constructor(tokens) { this.tokens = tokens; this.pos = 0; }
  peek(k) { return this.tokens[Math.min(this.pos + (k || 0), this.tokens.length - 1)]; }
  next() { return this.tokens[this.pos++]; }
  atKw(v) { const t = this.peek(); return t.type === 'KW' && t.value === v; }
  atOp(v) { const t = this.peek(); return t.type === 'OP' && t.value === v; }
  eatKw(v) { if (this.atKw(v)) { this.pos++; return true; } return false; }
  eatOp(v) { if (this.atOp(v)) { this.pos++; return true; } return false; }
  expectKw(v) { if (!this.eatKw(v)) this.fail(`انتظار کلیدواژه‌ی ${v} می‌رفت`); }
  expectOp(v) { if (!this.eatOp(v)) this.fail(`انتظار «${v}» می‌رفت`); }
  fail(msg) {
    const t = this.peek();
    const near = t.type === 'EOF' ? 'پایان دستور' : `«${t.value}»`;
    throw sqlError(`خطای نحوی: ${msg} (نزدیک ${near})`);
  }
  parseIdent(what) {
    const t = this.peek();
    if (t.type === 'IDENT') { this.next(); return t.value; }
    // allow some keywords as identifiers where unambiguous (e.g. column named "name" is IDENT anyway)
    this.fail(`انتظار ${what || 'نام'} می‌رفت`);
  }
  // optional [AS] alias — returns null when absent
  parseOptionalAlias() {
    if (this.eatKw('AS')) {
      const t = this.peek();
      if (t.type === 'IDENT' || t.type === 'STRING') { this.next(); return t.value; }
      this.fail('بعد از AS باید نام مستعار بیاید');
    }
    if (this.peek().type === 'IDENT') return this.next().value;
    return null;
  }

  parseStatement() {
    if (this.atKw('SELECT')) return this.parseSelect();
    if (this.atKw('INSERT')) return this.parseInsert();
    if (this.atKw('UPDATE')) return this.parseUpdate();
    if (this.atKw('DELETE')) return this.parseDelete();
    if (this.atKw('CREATE')) return this.parseCreate();
    if (this.atKw('DROP')) return this.parseDrop();
    if (this.atKw('SHOW')) { this.next(); this.expectKw('TABLES'); return { type: 'show' }; }
    if (this.atKw('DESCRIBE') || this.atKw('DESC')) {
      this.next();
      return { type: 'describe', table: this.parseIdent('نام جدول') };
    }
    this.fail('دستور SQL شناخته نشد؛ با SELECT یا INSERT یا UPDATE یا DELETE یا CREATE شروع کنید');
  }

  parseTableRef() {
    const name = this.parseIdent('نام جدول');
    const alias = this.parseOptionalAlias();
    return { name, alias: alias || name };
  }

  parseSelect() {
    this.expectKw('SELECT');
    const distinct = this.eatKw('DISTINCT');
    const items = [];
    for (;;) {
      if (this.eatOp('*')) {
        items.push({ star: true, table: null });
      } else if (this.peek().type === 'IDENT' && this.peek(1).type === 'OP' && this.peek(1).value === '.' &&
                 this.peek(2).type === 'OP' && this.peek(2).value === '*') {
        const table = this.next().value; this.next(); this.next();
        items.push({ star: true, table });
      } else {
        const expr = this.parseExpr();
        const alias = this.parseOptionalAlias();
        items.push({ expr, alias });
      }
      if (!this.eatOp(',')) break;
    }
    let from = null, join = null, where = null, groupBy = null, having = null, orderBy = null;
    let limit = null, offset = 0;
    if (this.eatKw('FROM')) {
      from = this.parseTableRef();
      // JOINs (inner / left)
      for (;;) {
        let joinType = null;
        if (this.eatKw('JOIN') || (this.eatKw('INNER') && this.eatKw('JOIN'))) joinType = 'inner';
        else if (this.eatKw('LEFT')) { this.eatKw('OUTER'); this.expectKw('JOIN'); joinType = 'left'; }
        else if (this.eatKw('CROSS')) { this.expectKw('JOIN'); joinType = 'cross'; }
        if (!joinType) break;
        const table = this.parseTableRef();
        let on = null;
        if (joinType !== 'cross') { this.expectKw('ON'); on = this.parseExpr(); }
        const newJoin = { joinType, table, on, prev: join };
        join = newJoin;
      }
    }
    if (this.eatKw('WHERE')) where = this.parseExpr();
    if (this.eatKw('GROUP')) {
      this.expectKw('BY');
      groupBy = [this.parseExpr()];
      while (this.eatOp(',')) groupBy.push(this.parseExpr());
    }
    if (this.eatKw('HAVING')) having = this.parseExpr();
    if (this.eatKw('ORDER')) {
      this.expectKw('BY');
      orderBy = [];
      for (;;) {
        const expr = this.parseExpr();
        let dir = 'ASC';
        if (this.eatKw('DESC')) dir = 'DESC'; else this.eatKw('ASC');
        orderBy.push({ expr, dir });
        if (!this.eatOp(',')) break;
      }
    }
    if (this.eatKw('LIMIT')) {
      const t = this.peek();
      if (t.type !== 'NUMBER') this.fail('بعد از LIMIT باید عدد بیاید');
      this.next(); limit = Math.trunc(t.value);
      if (this.eatOp(',')) { // LIMIT offset, count (MySQL style)
        const t2 = this.peek();
        if (t2.type !== 'NUMBER') this.fail('بعد از LIMIT باید عدد بیاید');
        this.next(); offset = limit; limit = Math.trunc(t2.value);
      }
    }
    if (this.eatKw('OFFSET')) {
      const t = this.peek();
      if (t.type !== 'NUMBER') this.fail('بعد از OFFSET باید عدد بیاید');
      this.next(); offset = Math.trunc(t.value);
    }
    return { type: 'select', distinct, items, from, join, where, groupBy, having, orderBy, limit, offset };
  }

  parseInsert() {
    this.expectKw('INSERT');
    this.eatKw('INTO');
    const table = this.parseIdent('نام جدول');
    let columns = null;
    if (this.eatOp('(')) {
      columns = [this.parseIdent('نام ستون')];
      while (this.eatOp(',')) columns.push(this.parseIdent('نام ستون'));
      this.expectOp(')');
    }
    this.expectKw('VALUES');
    const rows = [];
    for (;;) {
      this.expectOp('(');
      const values = [this.parseExpr()];
      while (this.eatOp(',')) values.push(this.parseExpr());
      this.expectOp(')');
      rows.push(values);
      if (!this.eatOp(',')) break;
    }
    return { type: 'insert', table, columns, rows };
  }

  parseUpdate() {
    this.expectKw('UPDATE');
    const table = this.parseIdent('نام جدول');
    const alias = this.parseOptionalAlias();
    this.expectKw('SET');
    const assignments = [];
    for (;;) {
      const col = this.parseIdent('نام ستون');
      this.expectOp('=');
      assignments.push({ col, expr: this.parseExpr() });
      if (!this.eatOp(',')) break;
    }
    let where = null;
    if (this.eatKw('WHERE')) where = this.parseExpr();
    return { type: 'update', table, alias: alias || table, assignments, where };
  }

  parseDelete() {
    this.expectKw('DELETE');
    this.eatKw('FROM');
    const table = this.parseIdent('نام جدول');
    const alias = this.parseOptionalAlias();
    let where = null;
    if (this.eatKw('WHERE')) where = this.parseExpr();
    return { type: 'delete', table, alias: alias || table, where };
  }

  parseCreate() {
    this.expectKw('CREATE');
    this.expectKw('TABLE');
    let ifNotExists = false;
    if (this.eatKw('IF')) { this.expectKw('NOT'); this.expectKw('EXISTS'); ifNotExists = true; }
    const table = this.parseIdent('نام جدول');
    this.expectOp('(');
    const columns = [];
    for (;;) {
      // table-level constraints are skipped
      if (this.atKw('PRIMARY') || this.atKw('UNIQUE') || this.atKw('CONSTRAINT') || this.atKw('CHECK') || this.atKw('FOREIGN') || this.peek().value === 'FOREIGN') {
        let depth = 0;
        while (!(depth === 0 && (this.atOp(',') || this.atOp(')')))) {
          if (this.atOp('(')) depth++;
          if (this.atOp(')')) depth--;
          if (this.peek().type === 'EOF') this.fail('پرانتز CREATE TABLE بسته نشده است');
          this.next();
        }
      } else {
        const colName = this.parseIdent('نام ستون');
        let type = 'TEXT';
        const typeTok = this.peek();
        if (typeTok.type === 'IDENT' || typeTok.type === 'KW') {
          type = String(this.next().value).toUpperCase();
          if (this.eatOp('(')) { // VARCHAR(100)
            const size = this.peek();
            if (size.type === 'NUMBER') { type += '(' + size.value + ')'; this.next(); }
            this.expectOp(')');
          }
        }
        // skip column constraints: PRIMARY KEY, NOT NULL, DEFAULT x, UNIQUE, REFERENCES t(c), AUTOINCREMENT...
        for (;;) {
          if (this.eatKw('PRIMARY')) { this.eatKw('KEY'); continue; }
          if (this.eatKw('NOT')) { this.eatKw('NULL'); continue; }
          if (this.eatKw('NULL') || this.eatKw('UNIQUE') || this.eatKw('AUTOINCREMENT')) continue;
          if (this.eatKw('DEFAULT')) { this.parseUnary(); continue; }
          if (this.eatKw('REFERENCES')) {
            this.parseIdent('نام جدول مرجع');
            if (this.eatOp('(')) { this.parseIdent('نام ستون مرجع'); this.expectOp(')'); }
            continue;
          }
          break;
        }
        columns.push({ name: colName, type });
      }
      if (!this.eatOp(',')) break;
    }
    this.expectOp(')');
    return { type: 'create', table, columns, ifNotExists };
  }

  parseDrop() {
    this.expectKw('DROP');
    this.expectKw('TABLE');
    let ifExists = false;
    if (this.eatKw('IF')) { this.expectKw('EXISTS'); ifExists = true; }
    const table = this.parseIdent('نام جدول');
    return { type: 'drop', table, ifExists };
  }

  // ----- expressions -----
  parseExpr() { return this.parseOr(); }
  parseOr() {
    let left = this.parseAnd();
    while (this.eatKw('OR')) left = { type: 'binop', op: 'OR', left, right: this.parseAnd() };
    return left;
  }
  parseAnd() {
    let left = this.parseNot();
    while (this.eatKw('AND')) left = { type: 'binop', op: 'AND', left, right: this.parseNot() };
    return left;
  }
  parseNot() {
    if (this.eatKw('NOT')) return { type: 'not', operand: this.parseNot() };
    return this.parseComparison();
  }
  parseComparison() {
    let left = this.parseAddSub();
    for (;;) {
      const t = this.peek();
      if (t.type === 'OP' && ['=', '!=', '<>', '<', '<=', '>', '>='].includes(t.value)) {
        this.next();
        left = { type: 'binop', op: t.value, left, right: this.parseAddSub() };
        continue;
      }
      const negated = this.atKw('NOT') && this.peek(1).type === 'KW' && ['LIKE', 'IN', 'BETWEEN'].includes(this.peek(1).value);
      if (negated) this.next();
      if (this.eatKw('LIKE')) {
        left = { type: 'like', left, pattern: this.parseAddSub(), negated };
        continue;
      }
      if (this.eatKw('IN')) {
        this.expectOp('(');
        const values = [this.parseExpr()];
        while (this.eatOp(',')) values.push(this.parseExpr());
        this.expectOp(')');
        left = { type: 'in', left, values, negated };
        continue;
      }
      if (this.eatKw('BETWEEN')) {
        const low = this.parseAddSub();
        this.expectKw('AND');
        const high = this.parseAddSub();
        left = {
          type: 'binop', op: negated ? 'NOT_BETWEEN' : 'BETWEEN',
          left, right: { type: 'betweenRange', low, high },
        };
        continue;
      }
      if (negated) this.fail('بعد از NOT انتظار LIKE یا IN یا BETWEEN می‌رفت');
      if (this.eatKw('IS')) {
        const notNull = this.eatKw('NOT');
        this.expectKw('NULL');
        left = { type: 'isnull', operand: left, negated: notNull };
        continue;
      }
      break;
    }
    return left;
  }
  parseAddSub() {
    let left = this.parseMulDiv();
    while (this.atOp('+') || this.atOp('-') || this.atOp('||')) {
      const op = this.next().value;
      left = { type: 'binop', op, left, right: this.parseMulDiv() };
    }
    return left;
  }
  parseMulDiv() {
    let left = this.parseUnary();
    while (this.atOp('*') || this.atOp('/') || this.atOp('%')) {
      const op = this.next().value;
      left = { type: 'binop', op, left, right: this.parseUnary() };
    }
    return left;
  }
  parseUnary() {
    if (this.eatOp('-')) return { type: 'unary', op: '-', operand: this.parseUnary() };
    if (this.eatOp('+')) return this.parseUnary();
    return this.parsePrimary();
  }
  parsePrimary() {
    const t = this.peek();
    if (t.type === 'NUMBER') { this.next(); return { type: 'literal', value: t.value }; }
    if (t.type === 'STRING') { this.next(); return { type: 'literal', value: t.value }; }
    if (this.eatKw('NULL')) return { type: 'literal', value: null };
    if (this.eatOp('(')) {
      const expr = this.parseExpr();
      this.expectOp(')');
      return expr;
    }
    if (t.type === 'IDENT') {
      const name = this.next().value;
      if (this.eatOp('(')) {
        // function call
        let star = false;
        const args = [];
        const distinct = this.eatKw('DISTINCT');
        if (this.eatOp('*')) star = true;
        else if (!this.atOp(')')) {
          args.push(this.parseExpr());
          while (this.eatOp(',')) args.push(this.parseExpr());
        }
        this.expectOp(')');
        return { type: 'func', name: name.toUpperCase(), args, star, distinct };
      }
      if (this.eatOp('.')) {
        const colTok = this.peek();
        if (colTok.type !== 'IDENT' && colTok.type !== 'KW') this.fail('بعد از «.» نام ستون لازم است');
        this.next();
        return { type: 'column', table: name, name: colTok.value };
      }
      // boolean literals
      if (/^true$/i.test(name)) return { type: 'literal', value: true };
      if (/^false$/i.test(name)) return { type: 'literal', value: false };
      return { type: 'column', table: null, name };
    }
    this.fail('عبارت نامعتبر در دستور SQL');
  }
}

// ---------- Evaluation ----------
const AGGREGATES = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

function containsAggregate(node) {
  if (!node || typeof node !== 'object') return false;
  if (node.type === 'func' && AGGREGATES.has(node.name)) return true;
  return Object.values(node).some((v) =>
    Array.isArray(v) ? v.some(containsAggregate) : containsAggregate(v));
}

function isTruthy(v) { return v !== null && v !== undefined && v !== false && v !== 0 && v !== ''; }

function coercePair(a, b) {
  // numeric string vs number -> compare numerically
  if (typeof a === 'number' && typeof b === 'string' && b.trim() !== '' && !Number.isNaN(Number(b))) return [a, Number(b)];
  if (typeof b === 'number' && typeof a === 'string' && a.trim() !== '' && !Number.isNaN(Number(a))) return [Number(a), b];
  if (typeof a === 'boolean') a = a ? 1 : 0;
  if (typeof b === 'boolean') b = b ? 1 : 0;
  return [a, b];
}
function compareValues(a, b) {
  if (a === null || a === undefined) return (b === null || b === undefined) ? 0 : -1;
  if (b === null || b === undefined) return 1;
  const [x, y] = coercePair(a, b);
  if (typeof x === 'number' && typeof y === 'number') return x < y ? -1 : x > y ? 1 : 0;
  const sx = String(x), sy = String(y);
  return sx < sy ? -1 : sx > sy ? 1 : 0;
}
function valuesEqual(a, b) {
  if (a === null || a === undefined || b === null || b === undefined) return false; // SQL: NULL = x is unknown
  return compareValues(a, b) === 0;
}

function likeToRegExp(pattern) {
  let re = '^';
  for (const ch of String(pattern)) {
    if (ch === '%') re += '.*';
    else if (ch === '_') re += '.';
    else re += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  return new RegExp(re + '$', 'is');
}

// A row context: { aliasLower: { table, row } }
function resolveColumn(ctx, node) {
  if (node.table) {
    const entry = ctx[node.table.toLowerCase()];
    if (!entry) throw sqlError(`خطا: جدول یا نام مستعار «${node.table}» در این پرس‌وجو نیست`);
    const col = findColumn(entry.table, node.name);
    if (!col) throw sqlError(`خطا: ستون «${node.table}.${node.name}» وجود ندارد`);
    return entry.row ? entry.row[col.name] : null;
  }
  let found = null, matches = 0;
  for (const entry of Object.values(ctx)) {
    const col = findColumn(entry.table, node.name);
    if (col) { matches++; found = entry.row ? entry.row[col.name] : null; }
  }
  if (matches === 0) throw sqlError(`خطا: ستون «${node.name}» وجود ندارد`);
  return found; // first match wins for ambiguous names (keeps simple queries working)
}

function evalExpr(node, ctx, groupCtxs) {
  switch (node.type) {
    case 'literal': return node.value;
    case 'column': return resolveColumn(ctx, node);
    case 'not': {
      const v = evalExpr(node.operand, ctx, groupCtxs);
      return v === null ? null : !isTruthy(v);
    }
    case 'isnull': {
      const v = evalExpr(node.operand, ctx, groupCtxs);
      const isNull = v === null || v === undefined;
      return node.negated ? !isNull : isNull;
    }
    case 'like': {
      const value = evalExpr(node.left, ctx, groupCtxs);
      const pattern = evalExpr(node.pattern, ctx, groupCtxs);
      if (value === null || pattern === null) return null;
      const matched = likeToRegExp(pattern).test(String(value));
      return node.negated ? !matched : matched;
    }
    case 'in': {
      const value = evalExpr(node.left, ctx, groupCtxs);
      if (value === null) return null;
      const found = node.values.some((v) => valuesEqual(value, evalExpr(v, ctx, groupCtxs)));
      return node.negated ? !found : found;
    }
    case 'unary': {
      const v = evalExpr(node.operand, ctx, groupCtxs);
      return v === null ? null : -Number(v);
    }
    case 'binop': {
      if (node.op === 'AND') {
        const a = evalExpr(node.left, ctx, groupCtxs);
        const b = evalExpr(node.right, ctx, groupCtxs);
        if (a === false || (a !== null && !isTruthy(a)) || b === false || (b !== null && !isTruthy(b))) return false;
        if (a === null || b === null) return null;
        return true;
      }
      if (node.op === 'OR') {
        const a = evalExpr(node.left, ctx, groupCtxs);
        const b = evalExpr(node.right, ctx, groupCtxs);
        if (isTruthy(a) || isTruthy(b)) return true;
        if (a === null || b === null) return null;
        return false;
      }
      if (node.op === 'BETWEEN' || node.op === 'NOT_BETWEEN') {
        const value = evalExpr(node.left, ctx, groupCtxs);
        const low = evalExpr(node.right.low, ctx, groupCtxs);
        const high = evalExpr(node.right.high, ctx, groupCtxs);
        if (value === null || low === null || high === null) return null;
        const inside = compareValues(value, low) >= 0 && compareValues(value, high) <= 0;
        return node.op === 'BETWEEN' ? inside : !inside;
      }
      const a = evalExpr(node.left, ctx, groupCtxs);
      const b = evalExpr(node.right, ctx, groupCtxs);
      if (['=', '!=', '<>', '<', '<=', '>', '>='].includes(node.op)) {
        if (a === null || b === null || a === undefined || b === undefined) return null;
        const cmp = compareValues(a, b);
        switch (node.op) {
          case '=': return cmp === 0;
          case '!=': case '<>': return cmp !== 0;
          case '<': return cmp < 0;
          case '<=': return cmp <= 0;
          case '>': return cmp > 0;
          case '>=': return cmp >= 0;
        }
      }
      if (node.op === '||') {
        if (a === null || b === null) return null;
        return String(a) + String(b);
      }
      // arithmetic
      if (a === null || b === null) return null;
      const x = Number(a), y = Number(b);
      if (Number.isNaN(x) || Number.isNaN(y)) throw sqlError('خطا: عمل ریاضی روی مقدار غیرعددی ممکن نیست');
      switch (node.op) {
        case '+': return x + y;
        case '-': return x - y;
        case '*': return x * y;
        case '/': return y === 0 ? null : x / y;
        case '%': return y === 0 ? null : x % y;
      }
      throw sqlError(`خطا: عملگر «${node.op}» پشتیبانی نمی‌شود`);
    }
    case 'func': return evalFunction(node, ctx, groupCtxs);
    default: throw sqlError('خطای داخلی: عبارت SQL ناشناخته');
  }
}

function evalFunction(node, ctx, groupCtxs) {
  const name = node.name;
  if (AGGREGATES.has(name)) {
    if (!groupCtxs) throw sqlError(`خطا: تابع تجمیعی ${name} فقط در SELECT گروه‌بندی‌شده مجاز است`);
    if (name === 'COUNT' && node.star) return groupCtxs.length;
    let values = groupCtxs
      .map((c) => evalExpr(node.args[0], c, null))
      .filter((v) => v !== null && v !== undefined);
    if (node.distinct) {
      const seen = new Set();
      values = values.filter((v) => { const k = typeof v + ':' + v; if (seen.has(k)) return false; seen.add(k); return true; });
    }
    if (name === 'COUNT') return values.length;
    if (values.length === 0) return null;
    if (name === 'SUM' || name === 'AVG') {
      const nums = values.map(Number);
      if (nums.some(Number.isNaN)) throw sqlError(`خطا: ${name} فقط روی ستون عددی ممکن است`);
      const sum = nums.reduce((s, v) => s + v, 0);
      return name === 'SUM' ? sum : sum / nums.length;
    }
    // MIN / MAX
    let best = values[0];
    for (const v of values) {
      const cmp = compareValues(v, best);
      if (name === 'MIN' ? cmp < 0 : cmp > 0) best = v;
    }
    return best;
  }
  const args = node.args.map((a) => evalExpr(a, ctx, groupCtxs));
  switch (name) {
    case 'UPPER': return args[0] === null ? null : String(args[0]).toUpperCase();
    case 'LOWER': return args[0] === null ? null : String(args[0]).toLowerCase();
    case 'LENGTH': case 'LEN': return args[0] === null ? null : [...String(args[0])].length;
    case 'ABS': return args[0] === null ? null : Math.abs(Number(args[0]));
    case 'ROUND': {
      if (args[0] === null) return null;
      const digits = args.length > 1 ? Number(args[1]) : 0;
      const factor = Math.pow(10, digits);
      return Math.round(Number(args[0]) * factor) / factor;
    }
    case 'COALESCE': {
      for (const a of args) if (a !== null && a !== undefined) return a;
      return null;
    }
    case 'TRIM': return args[0] === null ? null : String(args[0]).trim();
    default: throw sqlError(`خطا: تابع «${name}» پشتیبانی نمی‌شود`);
  }
}

function exprLabel(node) {
  switch (node.type) {
    case 'column': return node.name;
    case 'func': return node.name + '(' + (node.star ? '*' : node.args.map(exprLabel).join(', ')) + ')';
    case 'literal': return node.value === null ? 'NULL' : String(node.value);
    case 'binop': return exprLabel(node.left) + ' ' + node.op + ' ' + exprLabel(node.right);
    default: return 'expr';
  }
}

// ---------- Statement execution ----------
function execSelect(db, stmt) {
  // Build row contexts
  let contexts;
  let tableRefs = [];
  if (!stmt.from) {
    contexts = [{}];
  } else {
    const baseTable = getTable(db, stmt.from.name);
    tableRefs.push({ ref: stmt.from, table: baseTable });
    contexts = baseTable.rows.map((row) => ({ [stmt.from.alias.toLowerCase()]: { table: baseTable, row } }));

    // flatten join chain (prev links) in order
    const joins = [];
    for (let j = stmt.join; j; j = j.prev) joins.unshift(j);
    for (const join of joins) {
      const joinTable = getTable(db, join.table.name);
      tableRefs.push({ ref: join.table, table: joinTable });
      const aliasKey = join.table.alias.toLowerCase();
      const next = [];
      for (const ctx of contexts) {
        let matched = false;
        for (const row of joinTable.rows) {
          const merged = { ...ctx, [aliasKey]: { table: joinTable, row } };
          if (!join.on || isTruthy(evalExpr(join.on, merged, null))) {
            next.push(merged);
            matched = true;
          }
        }
        if (!matched && join.joinType === 'left') {
          next.push({ ...ctx, [aliasKey]: { table: joinTable, row: null } });
        }
      }
      contexts = next;
    }
  }

  if (stmt.where) {
    if (containsAggregate(stmt.where)) throw sqlError('خطا: تابع تجمیعی در WHERE مجاز نیست؛ از HAVING استفاده کنید');
    contexts = contexts.filter((ctx) => isTruthy(evalExpr(stmt.where, ctx, null)));
  }

  const hasAggregate = stmt.items.some((item) => item.expr && containsAggregate(item.expr)) ||
    (stmt.having && containsAggregate(stmt.having)) ||
    (stmt.orderBy && stmt.orderBy.some((o) => containsAggregate(o.expr)));

  // Grouping: list of { ctx (representative), groupCtxs }
  let groups;
  if (stmt.groupBy) {
    const map = new Map();
    for (const ctx of contexts) {
      const key = stmt.groupBy.map((e) => {
        const v = evalExpr(e, ctx, null);
        return v === null ? 'null:' : typeof v + ':' + v;
      }).join('|');
      if (!map.has(key)) map.set(key, { ctx, groupCtxs: [] });
      map.get(key).groupCtxs.push(ctx);
    }
    groups = [...map.values()];
  } else if (hasAggregate) {
    groups = [{ ctx: contexts[0] || emptyContext(tableRefs), groupCtxs: contexts }];
  } else {
    groups = contexts.map((ctx) => ({ ctx, groupCtxs: null }));
  }

  if (stmt.having) {
    groups = groups.filter((g) => isTruthy(evalExpr(stmt.having, g.ctx, g.groupCtxs || [g.ctx])));
  }

  // Expand select items (stars)
  const expanded = [];
  for (const item of stmt.items) {
    if (item.star) {
      const refs = item.table
        ? tableRefs.filter((r) => r.ref.alias.toLowerCase() === item.table.toLowerCase() || r.table.name.toLowerCase() === item.table.toLowerCase())
        : tableRefs;
      if (refs.length === 0) throw sqlError(`خطا: جدول «${item.table}» در این پرس‌وجو نیست`);
      for (const { ref, table } of refs) {
        for (const col of table.columns) {
          expanded.push({
            expr: { type: 'column', table: ref.alias, name: col.name },
            alias: col.name,
          });
        }
      }
    } else {
      expanded.push({ expr: item.expr, alias: item.alias || defaultColumnName(item.expr, tableRefs) });
    }
  }
  const columns = expanded.map((e) => e.alias);

  let projected = groups.map((g) => ({
    values: expanded.map((e) => {
      const v = evalExpr(e.expr, g.ctx, g.groupCtxs);
      return v === undefined ? null : v;
    }),
    group: g,
  }));

  if (stmt.distinct) {
    const seen = new Set();
    projected = projected.filter((p) => {
      const key = p.values.map((v) => (v === null ? 'null:' : typeof v + ':' + v)).join('|');
      if (seen.has(key)) return false;
      seen.add(key); return true;
    });
  }

  if (stmt.orderBy) {
    const decorated = projected.map((p, idx) => ({
      p, idx,
      keys: stmt.orderBy.map(({ expr }) => {
        // ORDER BY output-alias / column position
        if (expr.type === 'literal' && typeof expr.value === 'number') {
          return p.values[Math.trunc(expr.value) - 1];
        }
        if (expr.type === 'column' && !expr.table) {
          const colIdx = columns.findIndex((c) => c.toLowerCase() === expr.name.toLowerCase());
          if (colIdx !== -1) return p.values[colIdx];
        }
        return evalExpr(expr, p.group.ctx, p.group.groupCtxs);
      }),
    }));
    decorated.sort((a, b) => {
      for (let i = 0; i < stmt.orderBy.length; i++) {
        const cmp = compareValues(a.keys[i], b.keys[i]);
        if (cmp !== 0) return stmt.orderBy[i].dir === 'DESC' ? -cmp : cmp;
      }
      return a.idx - b.idx; // stable
    });
    projected = decorated.map((d) => d.p);
  }

  let rows = projected.map((p) => p.values);
  if (stmt.offset > 0) rows = rows.slice(stmt.offset);
  if (stmt.limit !== null) rows = rows.slice(0, Math.max(0, stmt.limit));

  return {
    columns,
    rows,
    message: rows.length === 0 ? 'هیچ ردیفی پیدا نشد.' : `${rows.length} ردیف برگردانده شد.`,
  };
}

function emptyContext(tableRefs) {
  const ctx = {};
  for (const { ref, table } of tableRefs) ctx[ref.alias.toLowerCase()] = { table, row: null };
  return ctx;
}

function defaultColumnName(expr, tableRefs) {
  if (expr.type === 'column') {
    // use the column's canonical case from its table when possible
    for (const { ref, table } of tableRefs) {
      if (expr.table && ref.alias.toLowerCase() !== expr.table.toLowerCase()) continue;
      const col = findColumn(table, expr.name);
      if (col) return col.name;
    }
    return expr.name;
  }
  return exprLabel(expr);
}

function execInsert(db, stmt) {
  const table = getTable(db, stmt.table);
  const targetColumns = stmt.columns
    ? stmt.columns.map((name) => {
        const col = findColumn(table, name);
        if (!col) throw sqlError(`خطا: ستون «${name}» در جدول «${table.name}» وجود ندارد`);
        return col;
      })
    : table.columns;
  let inserted = 0;
  for (const valueExprs of stmt.rows) {
    if (valueExprs.length !== targetColumns.length) {
      throw sqlError(`خطا: تعداد مقدارها (${valueExprs.length}) با تعداد ستون‌ها (${targetColumns.length}) برابر نیست`);
    }
    const row = {};
    for (const col of table.columns) row[col.name] = null;
    valueExprs.forEach((expr, i) => {
      const v = evalExpr(expr, {}, null);
      row[targetColumns[i].name] = v === undefined ? null : v;
    });
    // auto-increment an omitted integer id
    const idCol = findColumn(table, 'id');
    if (idCol && row[idCol.name] === null && !targetColumns.includes(idCol)) {
      const maxId = table.rows.reduce((m, r) => Math.max(m, typeof r[idCol.name] === 'number' ? r[idCol.name] : 0), 0);
      row[idCol.name] = maxId + 1;
    }
    table.rows.push(row);
    inserted++;
  }
  return { columns: [], rows: [], message: `${inserted} ردیف به جدول «${table.name}» اضافه شد.` };
}

function execUpdate(db, stmt) {
  const table = getTable(db, stmt.table);
  const assignments = stmt.assignments.map(({ col, expr }) => {
    const column = findColumn(table, col);
    if (!column) throw sqlError(`خطا: ستون «${col}» در جدول «${table.name}» وجود ندارد`);
    return { column, expr };
  });
  let updated = 0;
  for (const row of table.rows) {
    const ctx = { [stmt.alias.toLowerCase()]: { table, row } };
    if (!stmt.where || isTruthy(evalExpr(stmt.where, ctx, null))) {
      for (const { column, expr } of assignments) {
        const v = evalExpr(expr, ctx, null);
        row[column.name] = v === undefined ? null : v;
      }
      updated++;
    }
  }
  return { columns: [], rows: [], message: `${updated} ردیف در جدول «${table.name}» به‌روزرسانی شد.` };
}

function execDelete(db, stmt) {
  const table = getTable(db, stmt.table);
  const before = table.rows.length;
  table.rows = table.rows.filter((row) => {
    const ctx = { [stmt.alias.toLowerCase()]: { table, row } };
    return stmt.where ? !isTruthy(evalExpr(stmt.where, ctx, null)) : false;
  });
  const deleted = before - table.rows.length;
  return { columns: [], rows: [], message: `${deleted} ردیف از جدول «${table.name}» حذف شد.` };
}

/**
 * Execute one (or several ;-separated) SQL statement(s) against db.
 * Mutates db for INSERT/UPDATE/DELETE/CREATE/DROP.
 * @returns {{columns: string[], rows: any[][], message: string}}
 * @throws {Error} with a Persian message on invalid SQL
 */
export function executeSQL(db, sql) {
  if (!db || typeof db !== 'object' || !db.tables) {
    throw sqlError('خطا: پایگاه داده معتبر نیست؛ با createDatabase() یا sampleDatabase() بسازید');
  }
  const text = String(sql ?? '').trim();
  if (!text) throw sqlError('خطا: دستور SQL خالی است');
  const parser = new Parser(tokenize(text));
  let result = null;
  let executed = 0;
  while (parser.peek().type !== 'EOF') {
    if (parser.eatOp(';')) continue;
    const stmt = parser.parseStatement();
    // a following statement must be separated by ';' (or be the end)
    if (parser.peek().type !== 'EOF' && !parser.atOp(';')) {
      parser.fail('بعد از پایان دستور، متن اضافه‌ای آمده است');
    }
    parser.eatOp(';');
    switch (stmt.type) {
      case 'select': result = execSelect(db, stmt); break;
      case 'insert': result = execInsert(db, stmt); break;
      case 'update': result = execUpdate(db, stmt); break;
      case 'delete': result = execDelete(db, stmt); break;
      case 'create': {
        const key = stmt.table.toLowerCase();
        if (db.tables[key]) {
          if (stmt.ifNotExists) { result = { columns: [], rows: [], message: `جدول «${stmt.table}» از قبل وجود دارد.` }; break; }
          throw sqlError(`خطا: جدول «${stmt.table}» از قبل وجود دارد`);
        }
        if (stmt.columns.length === 0) throw sqlError('خطا: جدول باید دست‌کم یک ستون داشته باشد');
        const seen = new Set();
        for (const col of stmt.columns) {
          if (seen.has(col.name.toLowerCase())) throw sqlError(`خطا: ستون «${col.name}» دوبار تعریف شده است`);
          seen.add(col.name.toLowerCase());
        }
        db.tables[key] = { name: stmt.table, columns: stmt.columns, rows: [] };
        result = { columns: [], rows: [], message: `جدول «${stmt.table}» ساخته شد.` };
        break;
      }
      case 'drop': {
        const key = stmt.table.toLowerCase();
        if (!db.tables[key]) {
          if (stmt.ifExists) { result = { columns: [], rows: [], message: `جدول «${stmt.table}» وجود نداشت.` }; break; }
          throw sqlError(`خطا: جدول «${stmt.table}» وجود ندارد`);
        }
        delete db.tables[key];
        result = { columns: [], rows: [], message: `جدول «${stmt.table}» حذف شد.` };
        break;
      }
      case 'show': {
        const names = Object.values(db.tables).map((t) => t.name);
        result = {
          columns: ['table_name'],
          rows: names.map((name) => [name]),
          message: names.length ? `${names.length} جدول در پایگاه داده هست.` : 'هنوز جدولی ساخته نشده است.',
        };
        break;
      }
      case 'describe': {
        const table = getTable(db, stmt.table);
        result = {
          columns: ['column', 'type'],
          rows: table.columns.map((c) => [c.name, c.type]),
          message: `ساختار جدول «${table.name}» (${table.columns.length} ستون، ${table.rows.length} ردیف).`,
        };
        break;
      }
      default: throw sqlError('خطای داخلی: دستور ناشناخته');
    }
    executed++;
  }
  if (executed === 0) throw sqlError('خطا: دستور SQL خالی است');
  return result;
}

export const SQLEngine = { createDatabase, executeSQL, sampleDatabase };

if (typeof window !== 'undefined') {
  window.SQLEngine = SQLEngine;
}

export default SQLEngine;
