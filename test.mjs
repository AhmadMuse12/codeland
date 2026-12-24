import { test } from 'node:test';
import assert from 'node:assert/strict';
import CLTools from './js/tools.js';

const T = CLTools;

test('b64 Persian round-trip', () => {
  const s = 'سلام دنیا! کدینو ۱۲۳';
  assert.equal(T.b64decode(T.b64encode(s)), s);
  assert.equal(T.b64encode('hi'), 'aGk=');
  assert.throws(() => T.b64decode('!!!'));
});

test('url + html escape round-trip', () => {
  assert.equal(T.urlDecode(T.urlEncode('سلام ?a=b&c')), 'سلام ?a=b&c');
  assert.equal(T.htmlEscape('<b>"x"</b>'), '&lt;b&gt;&quot;x&quot;&lt;/b&gt;');
  assert.equal(T.htmlUnescape('&lt;b&gt;&amp;&#39;'), "<b>&'");
});

test('jwt decode + expiry', () => {
  const enc = (o) => T.b64encode(JSON.stringify(o)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const future = Math.floor(Date.now() / 1000) + 3600;
  const tok = `${enc({ alg: 'HS256', typ: 'JWT' })}.${enc({ sub: '42', name: 'احمد', exp: future })}.sig123`;
  const d = T.decodeJWT(tok);
  assert.equal(d.header.alg, 'HS256');
  assert.equal(d.payload.name, 'احمد');
  assert.equal(d.signature, 'sig123');
  assert.equal(d.expired, false);
  assert.equal(d.expiresAt.getTime(), future * 1000);
  const old = `${enc({ alg: 'none' })}.${enc({ exp: 1000000000 })}.x`;
  assert.equal(T.decodeJWT(old).expired, true);
  assert.equal(T.decodeJWT(`${enc({})}.${enc({ a: 1 })}.x`).expired, null);
  assert.throws(() => T.decodeJWT('not-a-jwt'));
});

test('cron next runs (known case) + explain', () => {
  // every day at 09:30, starting 2024-01-01 10:00 local
  const runs = T.cronNext('30 9 * * *', new Date(2024, 0, 1, 10, 0), 3);
  assert.deepEqual(runs.map((d) => [d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]),
    [[2024, 0, 2, 9, 30], [2024, 0, 3, 9, 30], [2024, 0, 4, 9, 30]]);
  // every 15 minutes
  const q = T.cronNext('*/15 * * * *', new Date(2024, 0, 1, 0, 7), 3);
  assert.deepEqual(q.map((d) => d.getMinutes()), [15, 30, 45]);
  // dom/dow OR semantics: 1st of month OR Monday, at midnight.
  // 2024-01-01 is a Monday and the 1st; next matches: Mon Jan 8, Mon 15, Mon 22, Mon 29, Thu Feb 1.
  const or = T.cronNext('0 0 1 * 1', new Date(2024, 0, 1, 0, 0), 5);
  assert.deepEqual(or.map((d) => [d.getMonth(), d.getDate()]), [[0, 8], [0, 15], [0, 22], [0, 29], [1, 1]]);
  assert.match(T.cronExplain('30 9 * * 1'), /دوشنبه/);
  assert.throws(() => T.cronNext('61 * * * *'));
  assert.throws(() => T.cronNext('* * * *'));
});

test('subnet calc', () => {
  const s = T.subnetCalc('192.168.1.130', 24);
  assert.equal(s.network, '192.168.1.0');
  assert.equal(s.broadcast, '192.168.1.255');
  assert.equal(s.firstHost, '192.168.1.1');
  assert.equal(s.lastHost, '192.168.1.254');
  assert.equal(s.totalHosts, 256);
  assert.equal(s.usableHosts, 254);
  assert.equal(s.mask, '255.255.255.0');
  assert.equal(s.wildcard, '0.0.0.255');
  assert.equal(s.ipClass, 'C');
  assert.equal(s.isPrivate, true);
  assert.equal(T.subnetCalc('10.0.0.5', '255.255.255.0').network, '10.0.0.0');
  assert.equal(T.subnetCalc('8.8.8.8', '/32').usableHosts, 1);
  assert.throws(() => T.subnetCalc('999.1.1.1', 24));
});

test('chmod both ways', () => {
  const perms = { owner: { r: true, w: true, x: true }, group: { r: true, w: false, x: true }, other: { r: true, w: false, x: false } };
  assert.deepEqual(T.chmodCalc(perms), { octal: '754', symbolic: 'rwxr-xr--' });
  assert.deepEqual(T.chmodParse('754'), perms);
  assert.deepEqual(T.chmodParse('rwxr-xr--'), perms);
  assert.deepEqual(T.chmodParse('-rwxr-xr-x'), T.chmodParse('755'));
  assert.throws(() => T.chmodParse('888'));
});

test('diff lines', () => {
  const d = T.diffLines('a\nb\nc', 'a\nx\nc\nd');
  assert.deepEqual(d, [
    { type: 'same', text: 'a' }, { type: 'del', text: 'b' },
    { type: 'add', text: 'x' }, { type: 'same', text: 'c' }, { type: 'add', text: 'd' },
  ]);
  assert.deepEqual(T.diffLines('', ''), []);
});

test('slug Persian + English', () => {
  assert.equal(T.slugify('سلام دنیا! این یک تست است'), 'سلام-دنیا-این-یک-تست-است');
  assert.equal(T.slugify('Hello World_2024'), 'hello-world-2024');
  assert.equal(T.slugify('  --چند   فاصله-- '), 'چند-فاصله');
});

test('case modes', () => {
  assert.equal(T.caseConvert('hello world foo', 'camel'), 'helloWorldFoo');
  assert.equal(T.caseConvert('hello world', 'pascal'), 'HelloWorld');
  assert.equal(T.caseConvert('helloWorld', 'snake'), 'hello_world');
  assert.equal(T.caseConvert('hello_world', 'kebab'), 'hello-world');
  assert.equal(T.caseConvert('hello world', 'constant'), 'HELLO_WORLD');
  assert.equal(T.caseConvert('hello world', 'title'), 'Hello World');
  assert.equal(T.caseConvert('Hello', 'upper'), 'HELLO');
  assert.equal(T.caseConvert('Hello', 'lower'), 'hello');
  assert.equal(T.caseConvert('hELLO WORLD', 'sentence'), 'Hello world');
  assert.throws(() => T.caseConvert('x', 'nope'));
});

test('json -> typescript nested + optional in arrays', () => {
  const ts = T.jsonToTypeScript(JSON.stringify({
    id: 1, name: 'علی', tags: ['a'],
    address: { city: 'تهران', zip: '123' },
    items: [{ sku: 'a', qty: 2 }, { sku: 'b' }],
  }), 'User');
  assert.match(ts, /export interface User \{/);
  assert.match(ts, /id: number;/);
  assert.match(ts, /tags: string\[\];/);
  assert.match(ts, /address: Address;/);
  assert.match(ts, /export interface Address \{/);
  assert.match(ts, /qty\?: number;/);
  assert.throws(() => T.jsonToTypeScript('{bad'));
});

test('gradient + palette + css helpers', () => {
  assert.equal(T.gradientCSS(['#ff0000', '#0000ff'], 45), 'background: linear-gradient(45deg, #ff0000, #0000ff);');
  assert.match(T.gradientCSS(['#fff', '#000'], 0, 'radial'), /radial-gradient/);
  assert.ok(T.colorPalette('#3366cc').length >= 5);
  assert.ok(T.colorPalette('#3366cc').every((c) => /^#[0-9a-f]{6}$/.test(c)));
  assert.match(T.boxShadowCSS({ x: 2, y: 4, blur: 8, spread: 0, color: '#000' }), /box-shadow: 2px 4px 8px 0px #000;/);
  assert.equal(T.borderRadiusCSS({ tl: 8, tr: 8, br: 0, bl: 0 }), 'border-radius: 8px 8px 0px 0px;');
  assert.match(T.flexboxCSS({ justify: 'center', gap: 12 }), /justify-content: center;/);
});

test('fake data shape + CSV + JSON', () => {
  const rows = T.fakeData(5);
  assert.equal(rows.length, 5);
  for (const r of rows) {
    assert.match(r.phone, /^09\d{9}$/);
    assert.match(r.email, /@example\.com$/);
    assert.ok(r.firstName && r.lastName && r.city && r.job && r.company && r.username);
    assert.ok(r.age >= 18 && r.age <= 65);
  }
  const csv = T.toCSV([{ a: 1, b: 'x,y' }, { a: 2, b: 'z"q' }]);
  assert.equal(csv, 'a,b\n1,"x,y"\n2,"z""q"');
  assert.equal(JSON.parse(T.toJSON(rows)).length, 5);
});

test('all 4 sorts correctness + steps', () => {
  const input = [5, 2, 9, 1, 7, 2, 8, 3];
  for (const fn of [T.bubbleSortSteps, T.insertionSortSteps, T.mergeSortSteps, T.quickSortSteps]) {
    const r = fn(input);
    assert.deepEqual(r.sorted, [1, 2, 2, 3, 5, 7, 8, 9]);
    assert.ok(r.comparisons > 0);
    assert.ok(Array.isArray(r.steps) && r.steps.length > 0);
    assert.ok(r.steps.every((s) => Array.isArray(s.array)));
  }
  assert.deepEqual(input, [5, 2, 9, 1, 7, 2, 8, 3]); // not mutated
  assert.deepEqual(T.bubbleSortSteps([]).sorted, []);
  const bs = T.binarySearchSteps([1, 3, 5, 7, 9], 7);
  assert.equal(bs.index, 3);
  assert.equal(T.binarySearchSteps([1, 3, 5], 4).index, -1);
});

test('pathfinding shortest, wall detour, bfs = astar length', () => {
  const grid = [
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [0, 0, 0, 1, 0],
    [0, 1, 0, 0, 0],
    [0, 1, 1, 1, 0],
  ];
  const bfs = T.findPath(grid, [0, 0], [4, 4], 'bfs');
  const astar = T.findPath(grid, [0, 0], [4, 4], 'astar');
  const dijkstra = T.findPath(grid, [0, 0], [4, 4], 'dijkstra');
  assert.equal(bfs.found, true);
  assert.equal(bfs.path.length, astar.path.length);
  assert.equal(bfs.path.length, dijkstra.path.length);
  assert.deepEqual(bfs.path[0], [0, 0]);
  assert.deepEqual(bfs.path[bfs.path.length - 1], [4, 4]);
  for (let i = 1; i < bfs.path.length; i++) {
    const [r1, c1] = bfs.path[i - 1], [r2, c2] = bfs.path[i];
    assert.equal(Math.abs(r2 - r1) + Math.abs(c2 - c1), 1);
    assert.equal(grid[r2][c2], 0);
  }
  assert.equal(T.findPath([[0, 1], [1, 0]], [0, 0], [1, 1], 'bfs').found, false);
});

test('markdown headings/bold/table/code + XSS escape', () => {
  const html = T.markdownToHtml('# عنوان\n\nمتن **پررنگ** و `code` و [لینک](https://example.com)\n\n- یک\n- دو\n\n```js\nconst x = 1 < 2;\n```\n\n| نام | سن |\n| --- | --- |\n| علی | ۳۰ |');
  assert.match(html, /<h1>عنوان<\/h1>/);
  assert.match(html, /<strong>پررنگ<\/strong>/);
  assert.match(html, /<code>code<\/code>/);
  assert.match(html, /<a href="https:\/\/example\.com">لینک<\/a>/);
  assert.match(html, /<ul><li>یک<\/li><li>دو<\/li><\/ul>/);
  assert.match(html, /1 &lt; 2/);
  assert.match(html, /<table>.*<th>نام<\/th>.*<td>علی<\/td>/s);
  const xss = T.markdownToHtml('<script>alert(1)</script> [x](javascript:alert(1))');
  assert.ok(!xss.includes('<script>'));
  assert.ok(!xss.includes('javascript:'));
  assert.match(T.markdownToHtml('> نقل‌قول\n\n---'), /<blockquote>/);
  assert.match(T.markdownToHtml('---'), /<hr>/);
});

test('jalali known dates', () => {
  assert.deepEqual(T.gregorianToJalali(2024, 3, 20), { jy: 1403, jm: 1, jd: 1 });
  assert.deepEqual(T.jalaliToGregorian(1403, 1, 1), { gy: 2024, gm: 3, gd: 20 });
  assert.deepEqual(T.gregorianToJalali(2025, 3, 21), { jy: 1404, jm: 1, jd: 1 });
  assert.deepEqual(T.jalaliToGregorian(1400, 12, 29), { gy: 2022, gm: 3, gd: 20 });
  assert.match(T.formatJalali(new Date(2024, 2, 20)), /فروردین/);
  assert.throws(() => T.jalaliToGregorian(1402, 12, 30)); // 1402 not leap
});

test('unix time auto-detect', () => {
  assert.equal(T.unixToDate(1700000000).getTime(), 1700000000000);
  assert.equal(T.unixToDate(1700000000000).getTime(), 1700000000000);
  assert.deepEqual(T.dateToUnix(new Date(1700000000000)), { seconds: 1700000000, ms: 1700000000000 });
});

test('base convert big integers', () => {
  assert.equal(T.baseConvert('255', 10, 16), 'FF');
  assert.equal(T.baseConvert('ff', 16, 2), '11111111');
  const big = '123456789012345678901234567890';
  assert.equal(T.baseConvert(T.baseConvert(big, 10, 36), 36, 10), big);
  assert.equal(T.baseConvert('-10', 10, 2), '-1010');
  assert.throws(() => T.baseConvert('12', 2, 10));
});

test('bytes + unit conversion', () => {
  const b = T.bytesConvert(1, 'MB');
  assert.equal(b.B, 1048576);
  assert.equal(b.KB, 1024);
  assert.equal(b.MB, 1);
  assert.equal(T.convertUnit(1, 'km', 'm'), 1000);
  assert.equal(T.convertUnit(100, 'c', 'f'), 212);
  assert.equal(T.convertUnit(1, 'h', 'min'), 60);
  assert.throws(() => T.convertUnit(1, 'km', 'kg'));
});

test('password length/classes + strength', () => {
  const pw = T.generatePassword({ length: 20, lower: true, upper: true, digits: true, symbols: true });
  assert.equal(pw.length, 20);
  assert.match(pw, /[a-z]/); assert.match(pw, /[A-Z]/); assert.match(pw, /\d/); assert.match(pw, /[^A-Za-z0-9]/);
  assert.match(T.generatePassword({ length: 12, lower: false, upper: false, digits: true, symbols: false }), /^\d{12}$/);
  assert.equal(T.passwordStrength('123456').score, 0);
  assert.ok(T.passwordStrength('Xk9#mQ2$vL8pZw!4').score >= 3);
  assert.ok(T.passwordStrength('Xk9#mQ2$vL8pZw!4').entropyBits > 60);
});

test('regex groups + empty-match guard', () => {
  const r = T.regexTest('(\\d+)-(\\d+)', '', 'a 12-34 b 56-78');
  assert.equal(r.count, 2);
  assert.deepEqual(r.matches[0].groups, ['12', '34']);
  assert.equal(r.matches[1].index, 10);
  assert.ok(T.regexTest('a*', '', 'bbb').count >= 1); // terminates
  assert.throws(() => T.regexTest('(', '', 'x'));
});

test('morse round-trip + roman', () => {
  assert.equal(T.morseEncode('SOS'), '... --- ...');
  assert.equal(T.morseDecode(T.morseEncode('hello world 123')), 'hello world 123');
  assert.equal(T.romanNumeral(2024), 'MMXXIV');
  assert.equal(T.fromRoman('MMXXIV'), 2024);
  assert.equal(T.fromRoman(T.romanNumeral(3999)), 3999);
  assert.throws(() => T.fromRoman('IIII'));
});

test('color conversions round-trip', () => {
  assert.deepEqual(T.hexToRgb('#3366cc'), { r: 51, g: 102, b: 204 });
  assert.equal(T.rgbToHex(51, 102, 204), '#3366cc');
  assert.equal(T.rgbToHex(T.hexToRgb('#f80')), '#ff8800');
  const hsl = T.rgbToHsl(51, 102, 204);
  assert.deepEqual(T.hslToRgb(hsl.h, hsl.s, hsl.l), { r: 51, g: 102, b: 204 });
  assert.deepEqual(T.parseColor('rgb(51, 102, 204)'), { r: 51, g: 102, b: 204, a: 1 });
  assert.deepEqual(T.parseColor('#3366cc'), { r: 51, g: 102, b: 204, a: 1 });
  assert.equal(T.parseColor('hsl(0, 100%, 50%)').r, 255);
});

test('sql format', () => {
  const out = T.formatSQL("select id, name from users where age > 18 and city = 'tehran' order by name limit 10");
  assert.match(out, /^SELECT\n {2}id,\n {2}name\nFROM users\nWHERE age > 18\n {2}AND city = 'tehran'\nORDER BY name\nLIMIT 10$/);
});

test('uuid format + bulk', () => {
  assert.match(T.uuidv4(), /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  const bulk = T.uuidBulk(10);
  assert.equal(new Set(bulk).size, 10);
});

test('text stats + lorem', () => {
  const s = T.textStats('سلام دنیا. سلام کدینو!\n\nپاراگراف دوم اینجاست');
  assert.equal(s.words, 7);
  assert.equal(s.sentences, 2);
  assert.equal(s.paragraphs, 2);
  assert.equal(s.topWords[0].word, 'سلام');
  assert.equal(s.topWords[0].count, 2);
  assert.equal(T.loremIpsum('fa', 2, 3).split('\n\n').length, 2);
  assert.match(T.loremIpsum('en', 1, 2), /\./);
});

test('git / badge / table / svg / keycode / percent', () => {
  assert.equal(T.gitCommand('commit', { message: 'fix bug' }), "git commit -m 'fix bug'");
  assert.equal(T.gitCommand('undo-last-commit'), 'git reset --soft HEAD~1');
  assert.equal(T.gitCommand('checkout', { branch: 'feature/x', create: true }), 'git checkout -b feature/x');
  assert.match(T.badgeMarkdown({ label: 'build', message: 'passing', color: 'green' }), /img\.shields\.io\/badge\/build-passing-green/);
  assert.equal(T.markdownTable(['a', 'b'], [[1, 'x|y']]), '| a | b |\n| --- | --- |\n| 1 | x\\|y |');
  assert.match(T.svgToDataUri('<svg></svg>'), /^data:image\/svg\+xml/);
  assert.equal(T.optimizeSVG('<svg> <!-- c --> <metadata>x</metadata> <rect/> </svg>'), '<svg><rect/></svg>');
  assert.equal(T.keycodeInfo({ key: 'Enter', code: 'Enter' }).keyCode, 13);
  assert.equal(T.percentOf(25, 200), 12.5);
  assert.equal(T.percentageChange(100, 150), 50);
});

test('hashText sha-256 known vector', async () => {
  assert.equal(await T.hashText('abc', 'SHA-256'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  assert.equal((await T.hashText('سلام', 'sha512')).length, 128);
});
