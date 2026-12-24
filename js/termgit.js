/* ============================================================
   CodeLand «کدلند» — termgit.js
   ترمینال لینوکس مجازی + شبیه‌ساز Git (برنچ/مرج تصویری)
   - Pure cores (createShell / createGitSim) are DOM-free and
     importable from Node for tests.
   - Browser views register via window.CL.registerView when present.
   - UI text is Persian; terminal/git output is English, like the
     real tools.
   ============================================================ */

/* ============================ shared helpers ============================ */

const clone = (v) => JSON.parse(JSON.stringify(v));
const HOME = '/home/user';
const USER = 'user';
const HOST = 'codeland';

/** Escape HTML; prefer the host app's esc() when available. */
function esc(s) {
  if (typeof window !== 'undefined' && window.CL && typeof window.CL.esc === 'function') {
    return window.CL.esc(String(s ?? ''));
  }
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/**
 * Tokenize a shell line.
 * Returns [{value, quoted} | {op}] where op is | > >> ; &&
 * Handles single/double quotes, backslash escapes, $VAR / ${VAR}
 * expansion (not inside single quotes), ~ at word start, # comments.
 */
function tokenize(line, env = {}) {
  const tokens = [];
  let cur = null; // {value, quoted}
  const push = () => { if (cur) { tokens.push(cur); cur = null; } };
  const start = () => { if (!cur) cur = { value: '', quoted: false }; return cur; };
  const expandVar = (src, i) => {
    // src[i] === '$'; returns [replacement, nextIndex]
    if (src[i + 1] === '{') {
      const end = src.indexOf('}', i + 2);
      if (end !== -1) return [String(env[src.slice(i + 2, end)] ?? ''), end + 1];
    }
    const m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(src.slice(i + 1));
    if (m) return [String(env[m[0]] ?? ''), i + 1 + m[0].length];
    if (src[i + 1] === '?') return ['0', i + 2];
    return ['$', i + 1];
  };

  let i = 0;
  while (i < line.length) {
    const ch = line[i];
    if (ch === ' ' || ch === '\t') { push(); i++; continue; }
    if (ch === '#' && !cur) break; // comment to end of line
    if (ch === '|' || ch === ';') { push(); tokens.push({ op: ch }); i++; continue; }
    if (ch === '&' && line[i + 1] === '&') { push(); tokens.push({ op: '&&' }); i += 2; continue; }
    if (ch === '>') {
      push();
      if (line[i + 1] === '>') { tokens.push({ op: '>>' }); i += 2; }
      else { tokens.push({ op: '>' }); i++; }
      continue;
    }
    if (ch === "'") {
      const t = start(); t.quoted = true; i++;
      while (i < line.length && line[i] !== "'") { t.value += line[i]; i++; }
      i++; // closing quote (or EOF)
      continue;
    }
    if (ch === '"') {
      const t = start(); t.quoted = true; i++;
      while (i < line.length && line[i] !== '"') {
        if (line[i] === '\\' && '"\\$`'.includes(line[i + 1] || '')) { t.value += line[i + 1]; i += 2; }
        else if (line[i] === '$') { const [v, n] = expandVar(line, i); t.value += v; i = n; }
        else { t.value += line[i]; i++; }
      }
      i++;
      continue;
    }
    if (ch === '\\' && i + 1 < line.length) { start().value += line[i + 1]; i += 2; continue; }
    if (ch === '$') { const [v, n] = expandVar(line, i); start().value += v; i = n; continue; }
    if (ch === '~' && !cur && (line[i + 1] === '/' || line[i + 1] === undefined || ' \t|>;'.includes(line[i + 1]))) {
      start().value += env.HOME || HOME; i++; continue;
    }
    start().value += ch; i++;
  }
  push();
  return tokens;
}

/** Glob pattern (* ?) -> RegExp anchored to a basename. */
function globRe(pattern) {
  const body = String(pattern).replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*').replace(/\?/g, '.');
  return new RegExp('^' + body + '$');
}

const splitLines = (s) => {
  if (!s) return [];
  const lines = String(s).split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
};

/* ============================ default filesystem ============================ */

const dir = (children = {}) => ({ type: 'dir', children });
const file = (content = '') => ({ type: 'file', content });

function makeDefaultFS() {
  return dir({
    home: dir({
      user: dir({
        'README.md': file([
          '# Welcome to CodeLand Terminal',
          '',
          'This is a tiny Linux-like shell that runs in your browser.',
          'Try these commands:',
          '',
          '  ls -la',
          '  tree',
          '  cat notes.txt',
          '  grep -n hello projects/hello.py',
          '  find . -name "*.py"',
          '',
          'Everything you create here is saved in your browser.',
          'Type `help` to see every command.',
          '',
        ].join('\n')),
        'notes.txt': file([
          'CodeLand notes',
          '--------------',
          'hello terminal, hello linux',
          'todo: practice pipes and grep',
          'todo: learn git branch and merge',
          'remember: Tab completes, Ctrl+L clears',
          '',
        ].join('\n')),
        '.bashrc': file([
          '# ~/.bashrc — CodeLand shell config',
          'export PS1="user@codeland:~$ "',
          'export EDITOR=vim',
          'alias ll="ls -la"',
          '',
        ].join('\n')),
        projects: dir({
          'hello.py': file([
            '# hello.py — your first Python file',
            'def greet(name):',
            '    return f"hello, {name}!"',
            '',
            'print(greet("codeland"))',
            '',
          ].join('\n')),
          codeland: dir({
            'index.html': file([
              '<!DOCTYPE html>',
              '<html lang="fa" dir="rtl">',
              '<head><meta charset="utf-8"><title>کدلند</title></head>',
              '<body>',
              '  <h1>سلام کد‌لند!</h1>',
              '  <script src="app.js"></script>',
              '</body>',
              '</html>',
              '',
            ].join('\n')),
            'app.js': file([
              '// app.js — CodeLand demo',
              'console.log("hello from codeland");',
              '',
              'function add(a, b) { return a + b; }',
              'console.log(add(2, 3));',
              '',
            ].join('\n')),
          }),
        }),
        documents: dir({}),
      }),
    }),
  });
}

/** The default virtual filesystem tree (root node). Treat as read-only;
 *  createShell() deep-clones it. */
const defaultFS = makeDefaultFS();

/* ============================ shell core ============================ */

const SHELL_COMMANDS = [
  'cat', 'cd', 'clear', 'cp', 'date', 'echo', 'env', 'export', 'find',
  'grep', 'head', 'help', 'history', 'ls', 'mkdir', 'mv', 'pwd', 'rm',
  'sort', 'tail', 'touch', 'tree', 'uname', 'wc', 'whoami',
];

const SHELL_HELP = [
  'CodeLand shell — available commands:',
  '',
  '  ls [-la] [path]        list directory contents',
  '  cd [dir]               change directory (cd, cd .., cd ~, cd -)',
  '  pwd                    print working directory',
  '  cat <file...>          print file contents',
  '  echo <text> [> file]   print text; > writes, >> appends to a file',
  '  mkdir [-p] <dir...>    create directories',
  '  touch <file...>        create empty files',
  '  rm [-r] [-f] <path...> remove files / directories',
  '  cp [-r] <src> <dst>    copy a file or directory',
  '  mv <src> <dst>         move or rename',
  '  grep [-i] [-n] <pat> <file...>   search lines matching a pattern',
  '  find [path] [-name <pattern>]    find files recursively',
  '  tree [path]            show the directory tree',
  '  head/tail [-n N] <file>          first / last N lines',
  '  wc [-lwc] <file>       count lines, words and bytes',
  '  sort [-r] [-n] <file>  sort lines',
  '  env                    show environment variables',
  '  export NAME=value      set an environment variable ($NAME expands)',
  '  history                show command history',
  '  whoami / date / uname [-a] / clear / help',
  '',
  'Pipes work too:   cat notes.txt | grep hello | wc -l',
  '💡 راهنما: با Tab نام فایل‌ها کامل می‌شود، با ↑/↓ در تاریخچه حرکت می‌کنید و Ctrl+L صفحه را پاک می‌کند. فایل‌هایتان در مرورگر ذخیره می‌شوند.',
].join('\n');

function createShell(savedState) {
  let fs = makeDefaultFS();
  let cwd = HOME;
  let history = [];
  let env = {
    HOME, USER, HOSTNAME: HOST, SHELL: '/bin/bash', PWD: HOME,
    PATH: '/usr/local/bin:/usr/bin:/bin', LANG: 'en_US.UTF-8', TERM: 'xterm-256color',
  };

  // Restore a previous serialize() snapshot (object or JSON string).
  try {
    let saved = savedState;
    if (typeof saved === 'string') saved = JSON.parse(saved);
    if (saved && typeof saved === 'object') {
      if (saved.type === 'dir' && saved.children) fs = clone(saved);
      else if (saved.fs && saved.fs.type === 'dir') fs = clone(saved.fs);
      if (typeof saved.cwd === 'string') cwd = saved.cwd;
      if (Array.isArray(saved.history)) history = saved.history.filter((h) => typeof h === 'string');
      if (saved.env && typeof saved.env === 'object') env = { ...env, ...saved.env };
    }
  } catch (e) { /* corrupt saved state: start fresh */ }

  /* ---------- path helpers ---------- */
  function normalize(abs) {
    const parts = [];
    for (const p of String(abs).split('/')) {
      if (!p || p === '.') continue;
      if (p === '..') parts.pop();
      else parts.push(p);
    }
    return '/' + parts.join('/');
  }
  function resolve(path) {
    let p = String(path ?? '');
    if (p === '~') p = HOME;
    else if (p.startsWith('~/')) p = HOME + p.slice(1);
    if (!p) p = cwd;
    if (!p.startsWith('/')) p = cwd.replace(/\/$/, '') + '/' + p;
    return normalize(p);
  }
  function getNode(abs) {
    if (abs === '/') return fs;
    let node = fs;
    for (const part of abs.split('/').filter(Boolean)) {
      if (!node || node.type !== 'dir' || !node.children[part]) return null;
      node = node.children[part];
    }
    return node;
  }
  function getParent(abs) {
    const idx = abs.lastIndexOf('/');
    const parentPath = idx <= 0 ? '/' : abs.slice(0, idx);
    return { parent: getNode(parentPath), parentPath, name: abs.slice(idx + 1) };
  }
  if (!getNode(cwd) || getNode(cwd).type !== 'dir') cwd = HOME;
  env.PWD = cwd; env.HOME = env.HOME || HOME;

  const noSuch = (cmd, p) => `${cmd}: cannot access '${p}': No such file or directory`;
  const sortedNames = (node, all) => Object.keys(node.children)
    .filter((n) => all || !n.startsWith('.'))
    .sort((a, b) => a.localeCompare(b));

  function writeFile(abs, content, append) {
    const { parent, name } = getParent(abs);
    if (!parent || parent.type !== 'dir') return `bash: ${abs}: No such file or directory`;
    const existing = parent.children[name];
    if (existing && existing.type === 'dir') return `bash: ${abs}: Is a directory`;
    if (existing && append) existing.content += content;
    else parent.children[name] = file(content);
    return null;
  }

  /* ---------- commands: (args, stdin, ctx) -> string | {output, raw} ---------- */
  const commands = {
    pwd: () => cwd,
    whoami: () => USER,
    date: () => new Date().toString().replace(/\s*\(.*\)$/, ''),
    uname: (args) => (args.some((a) => a.startsWith('-') && a.includes('a'))
      ? 'Linux codeland 6.8.0-codeland x86_64 GNU/Linux' : 'Linux'),
    clear: () => ({ output: '', clear: true }),
    help: () => SHELL_HELP,
    history: () => history.map((h, i) => `${String(i + 1).padStart(5)}  ${h}`).join('\n'),
    env: () => Object.entries(env).map(([k, v]) => `${k}=${v}`).join('\n'),

    export(args) {
      if (!args.length) return Object.entries(env).map(([k, v]) => `declare -x ${k}="${v}"`).join('\n');
      const errors = [];
      for (const a of args) {
        const m = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(a);
        if (m) env[m[1]] = m[2];
        else if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(a)) env[a] = env[a] ?? '';
        else errors.push(`bash: export: '${a}': not a valid identifier`);
      }
      return errors.join('\n');
    },

    echo(args) {
      let newline = true;
      const rest = [...args];
      while (rest[0] === '-n') { newline = false; rest.shift(); }
      return { output: rest.join(' '), raw: !newline };
    },

    cd(args) {
      let target = args[0];
      if (!target) target = HOME;
      else if (target === '-') {
        if (!env.OLDPWD) return 'bash: cd: OLDPWD not set';
        target = env.OLDPWD;
      }
      const abs = resolve(target);
      const node = getNode(abs);
      if (!node) return `bash: cd: ${args[0]}: No such file or directory`;
      if (node.type !== 'dir') return `bash: cd: ${args[0]}: Not a directory`;
      env.OLDPWD = cwd;
      cwd = abs; env.PWD = cwd;
      return args[0] === '-' ? cwd : '';
    },

    ls(args, stdin, ctx) {
      let all = false, long = false;
      const paths = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a)) { if (a.includes('a')) all = true; if (a.includes('l')) long = true; }
        else paths.push(a);
      }
      if (!paths.length) paths.push('.');
      const out = [];
      const stamp = (() => {
        const d = new Date();
        const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()];
        return `${mon} ${String(d.getDate()).padStart(2)} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
      })();
      const longLine = (name, node) => {
        const isDir = node.type === 'dir';
        const size = isDir ? 4096 : (node.content || '').length;
        return `${isDir ? 'drwxr-xr-x' : '-rw-r--r--'} ${isDir ? 2 : 1} ${USER} ${USER} ${String(size).padStart(6)} ${stamp} ${name}${isDir ? '/' : ''}`;
      };
      for (const p of paths) {
        const abs = resolve(p);
        const node = getNode(abs);
        if (!node) { out.push(noSuch('ls', p)); continue; }
        if (paths.length > 1) out.push(`${p}:`);
        if (node.type === 'file') { out.push(long ? longLine(p, node) : p); continue; }
        let names = sortedNames(node, all);
        if (all) names = ['.', '..', ...names];
        if (long) {
          out.push(`total ${names.length * 4}`);
          for (const n of names) {
            const child = n === '.' || n === '..' ? dir({}) : node.children[n];
            out.push(longLine(n, child));
          }
        } else if (ctx.pipeOut) {
          out.push(...names.map((n) => (node.children[n] && node.children[n].type === 'dir' ? n + '/' : n)));
        } else if (names.length) {
          out.push(names.map((n) => (node.children[n] && node.children[n].type === 'dir' ? n + '/' : n)).join('  '));
        }
        if (paths.length > 1) out.push('');
      }
      return out.join('\n').replace(/\n+$/, '');
    },

    cat(args) {
      if (!args.length) return 'cat: missing file operand\nTry \'help\' for more information.';
      const out = [];
      for (const p of args) {
        const node = getNode(resolve(p));
        if (!node) out.push(`cat: ${p}: No such file or directory`);
        else if (node.type === 'dir') out.push(`cat: ${p}: Is a directory`);
        else out.push((node.content || '').replace(/\n$/, ''));
      }
      return out.join('\n');
    },

    mkdir(args) {
      let parents = false;
      const paths = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a)) { if (a.includes('p')) parents = true; }
        else paths.push(a);
      }
      if (!paths.length) return 'mkdir: missing operand';
      const errors = [];
      for (const p of paths) {
        const abs = resolve(p);
        if (getNode(abs)) {
          if (!parents || getNode(abs).type !== 'dir') {
            errors.push(`mkdir: cannot create directory '${p}': File exists`);
          }
          continue;
        }
        const parts = abs.split('/').filter(Boolean);
        let node = fs; let ok = true;
        for (let i = 0; i < parts.length; i++) {
          const child = node.children[parts[i]];
          if (!child) {
            if (i < parts.length - 1 && !parents) {
              errors.push(`mkdir: cannot create directory '${p}': No such file or directory`);
              ok = false; break;
            }
            node.children[parts[i]] = dir({});
          } else if (child.type !== 'dir') {
            errors.push(`mkdir: cannot create directory '${p}': Not a directory`);
            ok = false; break;
          }
          node = node.children[parts[i]];
        }
        void ok;
      }
      return errors.join('\n');
    },

    touch(args) {
      if (!args.length) return 'touch: missing file operand';
      const errors = [];
      for (const p of args) {
        const abs = resolve(p);
        if (getNode(abs)) continue;
        const { parent, name } = getParent(abs);
        if (!parent || parent.type !== 'dir') errors.push(`touch: cannot touch '${p}': No such file or directory`);
        else parent.children[name] = file('');
      }
      return errors.join('\n');
    },

    rm(args) {
      let recursive = false, force = false;
      const paths = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a)) {
          if (a.includes('r') || a.includes('R')) recursive = true;
          if (a.includes('f')) force = true;
        } else paths.push(a);
      }
      if (!paths.length) return force ? '' : 'rm: missing operand';
      const errors = [];
      for (const p of paths) {
        const abs = resolve(p);
        if (abs === '/' || abs === HOME) {
          errors.push(`rm: it is dangerous to operate recursively on '${p}'`);
          continue;
        }
        const node = getNode(abs);
        if (!node) {
          if (!force) errors.push(`rm: cannot remove '${p}': No such file or directory`);
          continue;
        }
        if (node.type === 'dir' && !recursive) {
          errors.push(`rm: cannot remove '${p}': Is a directory`);
          continue;
        }
        const { parent, name } = getParent(abs);
        delete parent.children[name];
        if (cwd === abs || cwd.startsWith(abs + '/')) { cwd = HOME; env.PWD = cwd; }
      }
      return errors.join('\n');
    },

    cp(args) { return copyMove(args, false); },
    mv(args) { return copyMove(args, true); },

    grep(args, stdin) {
      let insensitive = false, lineNo = false, invert = false, countOnly = false;
      const rest = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a) && !rest.length) {
          if (a.includes('i')) insensitive = true;
          if (a.includes('n')) lineNo = true;
          if (a.includes('v')) invert = true;
          if (a.includes('c')) countOnly = true;
        } else rest.push(a);
      }
      if (!rest.length) return 'Usage: grep [-i] [-n] PATTERN [FILE...]';
      const [pattern, ...files] = rest;
      let re;
      try { re = new RegExp(pattern, insensitive ? 'i' : ''); }
      catch (e) { re = new RegExp(pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), insensitive ? 'i' : ''); }
      const scan = (text, label) => {
        const hits = [];
        splitLines(text).forEach((line, idx) => {
          if (re.test(line) !== invert) {
            hits.push(`${label ? label + ':' : ''}${lineNo ? (idx + 1) + ':' : ''}${line}`);
          }
        });
        return countOnly ? [`${label ? label + ':' : ''}${hits.length}`] : hits;
      };
      if (!files.length) {
        if (stdin === undefined) return 'Usage: grep [-i] [-n] PATTERN [FILE...]';
        return scan(stdin, '').join('\n');
      }
      const out = [];
      for (const p of files) {
        const node = getNode(resolve(p));
        if (!node) out.push(`grep: ${p}: No such file or directory`);
        else if (node.type === 'dir') out.push(`grep: ${p}: Is a directory`);
        else out.push(...scan(node.content || '', files.length > 1 ? p : ''));
      }
      return out.join('\n');
    },

    find(args) {
      let start = '.';
      let namePattern = null, typeFilter = null;
      for (let i = 0; i < args.length; i++) {
        if (args[i] === '-name') namePattern = args[++i];
        else if (args[i] === '-type') typeFilter = args[++i];
        else if (!args[i].startsWith('-')) start = args[i];
      }
      const abs = resolve(start);
      const node = getNode(abs);
      if (!node) return `find: '${start}': No such file or directory`;
      const re = namePattern ? globRe(namePattern) : null;
      const out = [];
      const walk = (n, display, base) => {
        const typeOk = !typeFilter || (typeFilter === 'd' ? n.type === 'dir' : n.type === 'file');
        if (typeOk && (!re || re.test(base))) out.push(display);
        if (n.type === 'dir') {
          for (const name of sortedNames(n, true)) {
            walk(n.children[name], display.replace(/\/$/, '') + '/' + name, name);
          }
        }
      };
      walk(node, start, abs.split('/').filter(Boolean).pop() || '/');
      return out.join('\n');
    },

    tree(args) {
      let all = false;
      const paths = args.filter((a) => {
        if (/^-[a-zA-Z]+$/.test(a)) { if (a.includes('a')) all = true; return false; }
        return true;
      });
      const start = paths[0] || '.';
      const node = getNode(resolve(start));
      if (!node) return `${start} [error opening dir]\n\n0 directories, 0 files`;
      if (node.type === 'file') return `${start}\n\n0 directories, 1 file`;
      const out = [start];
      let dirs = 0, files = 0;
      const walk = (n, prefix) => {
        const names = sortedNames(n, all);
        names.forEach((name, idx) => {
          const child = n.children[name];
          const last = idx === names.length - 1;
          out.push(prefix + (last ? '└── ' : '├── ') + name + (child.type === 'dir' ? '/' : ''));
          if (child.type === 'dir') { dirs++; walk(child, prefix + (last ? '    ' : '│   ')); }
          else files++;
        });
      };
      walk(node, '');
      out.push('', `${dirs} ${dirs === 1 ? 'directory' : 'directories'}, ${files} ${files === 1 ? 'file' : 'files'}`);
      return out.join('\n');
    },

    head(args, stdin) { return headTail(args, stdin, false); },
    tail(args, stdin) { return headTail(args, stdin, true); },

    wc(args, stdin) {
      const flags = { l: false, w: false, c: false };
      const files = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a)) {
          for (const f of 'lwc') if (a.includes(f)) flags[f] = true;
        } else files.push(a);
      }
      const anyFlag = flags.l || flags.w || flags.c;
      const count = (text) => ({
        l: splitLines(text).length,
        w: text.trim() ? text.trim().split(/\s+/).length : 0,
        c: text.length,
      });
      const format = (text, label) => {
        const n = count(text);
        const parts = [];
        if (!anyFlag || flags.l) parts.push(n.l);
        if (!anyFlag || flags.w) parts.push(n.w);
        if (!anyFlag || flags.c) parts.push(n.c);
        return parts.join(' ') + (label ? ' ' + label : '');
      };
      if (!files.length) {
        if (stdin === undefined) return 'Usage: wc [-lwc] [FILE...]';
        return format(stdin, '');
      }
      const out = [];
      for (const p of files) {
        const node = getNode(resolve(p));
        if (!node) out.push(`wc: ${p}: No such file or directory`);
        else if (node.type === 'dir') out.push(`wc: ${p}: Is a directory`);
        else out.push(format(node.content || '', p));
      }
      return out.join('\n');
    },

    sort(args, stdin) {
      let reverse = false, numeric = false;
      const files = [];
      for (const a of args) {
        if (/^-[a-zA-Z]+$/.test(a)) {
          if (a.includes('r')) reverse = true;
          if (a.includes('n')) numeric = true;
        } else files.push(a);
      }
      let text = stdin;
      if (files.length) {
        const chunks = [];
        for (const p of files) {
          const node = getNode(resolve(p));
          if (!node) return `sort: cannot read: ${p}: No such file or directory`;
          if (node.type === 'dir') return `sort: read failed: ${p}: Is a directory`;
          chunks.push(node.content || '');
        }
        text = chunks.join('\n');
      }
      if (text === undefined) return 'Usage: sort [-r] [-n] [FILE...]';
      const lines = splitLines(text).sort(numeric
        ? (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0)
        : (a, b) => a.localeCompare(b));
      if (reverse) lines.reverse();
      return lines.join('\n');
    },
  };

  function copyMove(args, move) {
    const cmd = move ? 'mv' : 'cp';
    let recursive = false;
    const paths = [];
    for (const a of args) {
      if (/^-[a-zA-Z]+$/.test(a)) { if (a.includes('r') || a.includes('R')) recursive = true; }
      else paths.push(a);
    }
    if (paths.length < 2) return `${cmd}: missing ${paths.length ? 'destination' : 'file operand'}`;
    const [src, dst] = paths;
    const srcAbs = resolve(src);
    const srcNode = getNode(srcAbs);
    if (!srcNode) return `${cmd}: cannot stat '${src}': No such file or directory`;
    if (!move && srcNode.type === 'dir' && !recursive) return `cp: -r not specified; omitting directory '${src}'`;
    let dstAbs = resolve(dst);
    const dstNode = getNode(dstAbs);
    if (dstNode && dstNode.type === 'dir') {
      dstAbs = normalize(dstAbs + '/' + srcAbs.split('/').pop());
    }
    if (dstAbs === srcAbs) return `${cmd}: '${src}' and '${dst}' are the same file`;
    if (srcNode.type === 'dir' && dstAbs.startsWith(srcAbs + '/')) {
      return `${cmd}: cannot move '${src}' to a subdirectory of itself, '${dst}'`;
    }
    const { parent, name } = getParent(dstAbs);
    if (!parent || parent.type !== 'dir') return `${cmd}: cannot create regular file '${dst}': No such file or directory`;
    if (parent.children[name] && parent.children[name].type === 'dir' && srcNode.type === 'file') {
      return `${cmd}: cannot overwrite directory '${dst}' with non-directory`;
    }
    parent.children[name] = clone(srcNode);
    if (move) {
      const sp = getParent(srcAbs);
      delete sp.parent.children[sp.name];
      if (cwd === srcAbs) { cwd = dstAbs; env.PWD = cwd; }
    }
    return '';
  }

  function headTail(args, stdin, isTail) {
    const cmd = isTail ? 'tail' : 'head';
    let n = 10;
    const files = [];
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-n') n = parseInt(args[++i], 10);
      else if (/^-n\d+$/.test(a)) n = parseInt(a.slice(2), 10);
      else if (/^-\d+$/.test(a)) n = parseInt(a.slice(1), 10);
      else files.push(a);
    }
    if (!Number.isFinite(n) || n < 0) n = 10;
    const pick = (text) => {
      const lines = splitLines(text);
      return (isTail ? lines.slice(-n) : lines.slice(0, n)).join('\n');
    };
    if (!files.length) {
      if (stdin === undefined) return `Usage: ${cmd} [-n N] [FILE...]`;
      return pick(stdin);
    }
    const out = [];
    for (const p of files) {
      const node = getNode(resolve(p));
      if (!node) out.push(`${cmd}: cannot open '${p}' for reading: No such file or directory`);
      else if (node.type === 'dir') out.push(`${cmd}: error reading '${p}': Is a directory`);
      else {
        if (files.length > 1) out.push(`==> ${p} <==`);
        out.push(pick(node.content || ''));
      }
    }
    return out.join('\n');
  }

  /** Expand unquoted globs (* ?) against the cwd; no match keeps literal. */
  function expandGlobs(tokens) {
    const out = [];
    tokens.forEach((tok, idx) => {
      if (idx === 0 || tok.quoted || !/[*?]/.test(tok.value)) { out.push(tok.value); return; }
      const slash = tok.value.lastIndexOf('/');
      const dirPart = slash === -1 ? '' : tok.value.slice(0, slash + 1);
      const base = slash === -1 ? tok.value : tok.value.slice(slash + 1);
      const node = getNode(resolve(dirPart || '.'));
      if (!node || node.type !== 'dir') { out.push(tok.value); return; }
      const re = globRe(base);
      const matches = Object.keys(node.children)
        .filter((name) => (base.startsWith('.') || !name.startsWith('.')) && re.test(name))
        .sort((a, b) => a.localeCompare(b));
      if (!matches.length) out.push(tok.value);
      else out.push(...matches.map((m) => dirPart + m));
    });
    return out;
  }

  function runCommand(tokens, stdin, ctx) {
    if (!tokens.length) return { output: '' };
    const words = expandGlobs(tokens);
    const [name, ...args] = words;
    // Bare assignment: FOO=bar
    const assign = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(name);
    if (assign && !args.length) { env[assign[1]] = assign[2]; return { output: '' }; }
    const fn = commands[name];
    if (!fn) return { output: `bash: ${name}: command not found` };
    const result = fn(args, stdin, ctx);
    if (typeof result === 'string') return { output: result };
    return result || { output: '' };
  }

  function runPipeline(stageTokens) {
    let stdin;
    let clear = false;
    let output = '';
    stageTokens.forEach((tokens, idx) => {
      // Extract redirects (> / >>) from this stage.
      const cmdTokens = [];
      let redirect = null;
      for (let i = 0; i < tokens.length; i++) {
        if (tokens[i].op === '>' || tokens[i].op === '>>') {
          const target = tokens[i + 1];
          if (!target || target.op) {
            output = 'bash: syntax error near unexpected token `newline\'';
            redirect = { error: true };
            break;
          }
          redirect = { append: tokens[i].op === '>>', path: target.value };
          i++;
        } else cmdTokens.push(tokens[i]);
      }
      if (redirect && redirect.error) { stdin = ''; return; }
      const result = runCommand(cmdTokens, stdin, { pipeOut: idx < stageTokens.length - 1 });
      if (result.clear) clear = true;
      let text = result.output || '';
      if (redirect) {
        const content = text === '' ? '' : (text.endsWith('\n') || result.raw ? text : text + '\n');
        const err = writeFile(resolve(redirect.path), content, redirect.append);
        text = err || '';
      }
      stdin = text;
      output = text;
    });
    return { output, clear };
  }

  function exec(line) {
    const raw = String(line ?? '');
    if (!raw.trim()) return { output: '' };
    history.push(raw.trim());
    const tokens = tokenize(raw, env);
    // Split into sequences (; and &&), each a pipeline (|).
    const sequences = [[]];
    for (const tok of tokens) {
      if (tok.op === ';' || tok.op === '&&') sequences.push([]);
      else sequences[sequences.length - 1].push(tok);
    }
    const outputs = [];
    let clear = false;
    for (const seq of sequences) {
      if (!seq.length) continue;
      const stages = [[]];
      for (const tok of seq) {
        if (tok.op === '|') stages.push([]);
        else stages[stages.length - 1].push(tok);
      }
      const result = runPipeline(stages);
      if (result.clear) { clear = true; outputs.length = 0; }
      if (result.output) outputs.push(result.output.replace(/\n$/, ''));
    }
    const out = { output: outputs.join('\n') };
    if (clear) out.clear = true;
    return out;
  }

  function complete(word, line) {
    let w = word;
    if (w === undefined || w === null) {
      const text = String(line ?? '');
      w = text.split(/\s+/).pop() || '';
    }
    w = String(w);
    const text = String(line ?? '');
    // Completing the first word -> command names.
    const before = text.slice(0, text.length - w.length);
    if (!text || !/[\s|;]/.test(before.trimEnd().slice(-1) || '') && before.trim() === '') {
      if (!w.includes('/')) return SHELL_COMMANDS.filter((c) => c.startsWith(w));
    }
    // Path completion.
    const slash = w.lastIndexOf('/');
    const dirPart = slash === -1 ? '' : w.slice(0, slash + 1);
    const base = slash === -1 ? w : w.slice(slash + 1);
    const node = getNode(resolve(dirPart || '.'));
    if (!node || node.type !== 'dir') return [];
    return Object.keys(node.children)
      .filter((name) => (base.startsWith('.') || !name.startsWith('.')) && name.startsWith(base))
      .sort((a, b) => a.localeCompare(b))
      .map((name) => dirPart + name + (node.children[name].type === 'dir' ? '/' : ''));
  }

  function prompt() {
    let disp = cwd;
    if (cwd === HOME) disp = '~';
    else if (cwd.startsWith(HOME + '/')) disp = '~' + cwd.slice(HOME.length);
    return `${USER}@${HOST}:${disp}$ `;
  }

  const shell = {
    exec,
    complete,
    prompt,
    serialize: () => clone({ version: 1, fs, cwd, history, env }),
  };
  Object.defineProperty(shell, 'cwd', { get: () => cwd, enumerable: true });
  Object.defineProperty(shell, 'history', { get: () => [...history], enumerable: true });
  return shell;
}

/* ============================ git core ============================ */

const GIT_HELP = [
  'usage: git <command> [<args>]',
  '',
  'These are common Git commands used in various situations:',
  '',
  '   init        Create an empty Git repository',
  '   status      Show the working tree status',
  '   add         Add file contents to the index',
  '   commit      Record changes to the repository',
  '   branch      List, create, or delete branches',
  '   checkout    Switch branches (checkout -b <name> creates one)',
  '   switch      Switch branches (switch -c <name> creates one)',
  '   merge       Join two or more development histories together',
  '   log         Show commit logs (--oneline, --graph)',
  '   diff        Show changes (--staged for the index)',
  '',
  'File commands: echo "text" > file, echo "more" >> file, touch file, ls, cat file',
  '💡 راهنما: اول git init، بعد فایل بسازید، git add . و git commit -m "پیام". برای برنچ: git checkout -b feature و در پایان git merge feature.',
].join('\n');

function createGitSim() {
  let initialized = false;
  let head = null;                 // current branch name
  let branches = {};               // name -> commitId | null
  let commits = [];                // internal: + snapshot, seq
  let files = {};                  // working tree: name -> content
  let index = {};                  // staged snapshot: name -> content
  let seq = 0;

  const byId = (id) => commits.find((c) => c.id === id) || null;
  const headId = () => (head ? branches[head] : null);
  const headTree = () => {
    const c = byId(headId());
    return c ? c.snapshot : {};
  };

  function makeId(seedText) {
    let n = 0;
    for (;;) {
      const seed = seedText + '|' + (seq + n);
      let h1 = 0x811c9dc5, h2 = 0x01000193;
      for (let i = 0; i < seed.length; i++) {
        h1 = Math.imul(h1 ^ seed.charCodeAt(i), 0x01000193) >>> 0;
        h2 = Math.imul(h2 + seed.charCodeAt(i) * (i + 7), 0x85ebca6b) >>> 0;
      }
      const id = ((h1 ^ h2) >>> 0).toString(16).padStart(8, '0').slice(0, 7);
      if (!byId(id)) return id;
      n++;
    }
  }

  function ancestors(id) {
    const seen = new Set();
    const stack = id ? [id] : [];
    while (stack.length) {
      const cur = stack.pop();
      if (!cur || seen.has(cur)) continue;
      seen.add(cur);
      const c = byId(cur);
      if (c) stack.push(...c.parents);
    }
    return seen;
  }
  const isAncestor = (maybeAncestor, id) => !!maybeAncestor && ancestors(id).has(maybeAncestor);

  function stagedNames() {
    const base = headTree();
    const names = new Set([...Object.keys(index), ...Object.keys(base)]);
    return [...names].filter((n) => index[n] !== base[n]).sort();
  }
  function modifiedNames() {
    // Tracked (in index) files whose working copy differs from the index.
    return Object.keys(index).filter((n) => files[n] !== index[n]).sort();
  }
  function untrackedNames() {
    return Object.keys(files).filter((n) => !(n in index)).sort();
  }

  function state() {
    return {
      initialized,
      head,
      branches: { ...branches },
      commits: commits.map((c) => ({
        id: c.id, parents: [...c.parents], message: c.message, branch: c.branch, time: c.time,
      })),
      files: { ...files },
      staged: stagedNames(),
      modified: modifiedNames(),
    };
  }

  const notRepo = () => 'fatal: not a git repository (or any of the parent directories): .git\n'
    + '💡 راهنما: اول با git init مخزن را بسازید.';

  function recordCommit(message, parents, snapshot) {
    const time = Date.now();
    const commit = {
      id: makeId(message + '|' + parents.join(',') + '|' + time + '|' + JSON.stringify(snapshot)),
      parents, message, branch: head, time, snapshot: clone(snapshot), seq: seq++,
    };
    commits.push(commit);
    branches[head] = commit.id;
    index = clone(snapshot);
    return commit;
  }

  /* ---------- file commands ---------- */
  function fileCommand(words, tokens) {
    const [name, ...args] = words;
    if (name === 'ls') {
      const all = args.some((a) => /^-[a-z]+$/.test(a) && a.includes('a'));
      const names = Object.keys(files).sort();
      if (all && initialized) names.unshift('.git/');
      return names.join('  ');
    }
    if (name === 'cat') {
      if (!args.length) return 'cat: missing file operand';
      return args.map((p) => (p in files ? files[p].replace(/\n$/, '') : `cat: ${p}: No such file or directory`)).join('\n');
    }
    if (name === 'touch') {
      if (!args.length) return 'touch: missing file operand';
      for (const p of args) if (!(p in files)) files[p] = '';
      return '';
    }
    if (name === 'rm') {
      const paths = args.filter((a) => !a.startsWith('-'));
      const errors = [];
      for (const p of paths) {
        if (p in files) delete files[p];
        else errors.push(`rm: cannot remove '${p}': No such file or directory`);
      }
      return errors.join('\n');
    }
    if (name === 'echo') {
      // Redirect is handled by the caller via tokens; plain echo prints.
      void tokens;
      return args.join(' ');
    }
    if (name === 'pwd') return '/home/user/project';
    if (name === 'help') return GIT_HELP;
    if (name === 'clear') return { output: '', clear: true };
    return null; // not a file command
  }

  /* ---------- git subcommands ---------- */
  function gitInit() {
    if (initialized) return 'Reinitialized existing Git repository in /home/user/project/.git/';
    initialized = true;
    head = 'main';
    branches = { main: null };
    index = {};
    return 'Initialized empty Git repository in /home/user/project/.git/';
  }

  function gitStatus() {
    const out = [`On branch ${head}`];
    if (!headId()) out.push('', 'No commits yet');
    const staged = stagedNames();
    const modified = modifiedNames();
    const untracked = untrackedNames();
    const base = headTree();
    if (staged.length) {
      out.push('', 'Changes to be committed:', '  (use "git restore --staged <file>..." to unstage)');
      for (const n of staged) {
        const kind = !(n in base) ? 'new file' : (n in index ? 'modified' : 'deleted');
        out.push(`\t${kind}:   ${n}`);
      }
    }
    if (modified.length) {
      out.push('', 'Changes not staged for commit:', '  (use "git add <file>..." to update what will be committed)');
      for (const n of modified) out.push(`\t${n in files ? 'modified' : 'deleted'}:   ${n}`);
    }
    if (untracked.length) {
      out.push('', 'Untracked files:', '  (use "git add <file>..." to include in what will be committed)');
      for (const n of untracked) out.push(`\t${n}`);
    }
    if (!staged.length && !modified.length && !untracked.length) {
      out.push('', 'nothing to commit, working tree clean');
    } else if (!staged.length) {
      out.push('', 'no changes added to commit (use "git add" and/or "git commit -a")');
    }
    return out.join('\n');
  }

  function gitAdd(args) {
    const paths = args.filter((a) => a !== '-A' && a !== '--all');
    const all = args.includes('-A') || args.includes('--all') || paths.includes('.');
    if (!args.length) return 'Nothing specified, nothing added.\nhint: Maybe you wanted to say \'git add .\'?';
    if (all) {
      index = { ...files };
      return '';
    }
    const errors = [];
    for (const p of paths) {
      if (p in files) index[p] = files[p];
      else if (p in index) delete index[p]; // staging a deletion
      else errors.push(`fatal: pathspec '${p}' did not match any files`);
    }
    return errors.join('\n');
  }

  function gitCommit(args) {
    let message = null;
    let stageTracked = false;
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      if (a === '-m' || a === '--message') message = args.slice(i + 1).join(' ');
      else if (a.startsWith('-m') && a.length > 2) message = a.slice(2);
      else if (a.startsWith('--message=')) message = a.slice('--message='.length);
      else if (/^-[a-z]+$/.test(a) && a.includes('a')) stageTracked = true;
      if (message !== null) break;
    }
    if (stageTracked) {
      for (const n of Object.keys(index)) {
        if (n in files) index[n] = files[n];
        else delete index[n];
      }
    }
    if (!message) {
      return 'error: switch `m\' requires a value\n'
        + '💡 راهنما: پیام کامیت را بنویسید؛ مثال: git commit -m "first commit"';
    }
    const staged = stagedNames();
    if (!staged.length) {
      const dirty = modifiedNames().length || untrackedNames().length;
      return dirty
        ? 'no changes added to commit (use "git add" and/or "git commit -a")\n💡 راهنما: اول فایل‌ها را با git add . به مرحله‌ی بعد ببرید.'
        : 'nothing to commit, working tree clean';
    }
    const parent = headId();
    const commit = recordCommit(message, parent ? [parent] : [], index);
    const insertions = staged.reduce((sum, n) => sum + splitLines(index[n] || '').length, 0);
    return `[${head}${parent ? '' : ' (root-commit)'} ${commit.id}] ${message}\n`
      + ` ${staged.length} file${staged.length === 1 ? '' : 's'} changed, ${insertions} insertion${insertions === 1 ? '' : 's'}(+)`;
  }

  const validBranch = (name) => /^[A-Za-z0-9][A-Za-z0-9._/-]*$/.test(name)
    && !name.includes('..') && !name.endsWith('/') && name !== 'HEAD';

  function gitBranch(args) {
    const delIdx = args.findIndex((a) => a === '-d' || a === '-D' || a === '--delete');
    if (delIdx !== -1) {
      const force = args[delIdx] === '-D';
      const name = args[delIdx + 1];
      if (!name) return 'error: branch name required';
      if (!(name in branches)) return `error: branch '${name}' not found.`;
      if (name === head) return `error: cannot delete branch '${name}' checked out at '/home/user/project'`;
      if (!force && branches[name] && !isAncestor(branches[name], headId())) {
        return `error: the branch '${name}' is not fully merged.\n`
          + `hint: If you are sure you want to delete it, run 'git branch -D ${name}'.\n`
          + '💡 راهنما: این برنچ هنوز مرج نشده است؛ اول آن را مرج کنید.';
      }
      const was = branches[name];
      delete branches[name];
      return `Deleted branch ${name} (was ${was || '0000000'}).`;
    }
    const names = args.filter((a) => !a.startsWith('-'));
    if (!names.length) {
      if (!headId() && Object.keys(branches).length === 1) return '';
      return Object.keys(branches).sort()
        .map((n) => `${n === head ? '* ' : '  '}${n}`).join('\n');
    }
    const name = names[0];
    if (!validBranch(name)) return `fatal: '${name}' is not a valid branch name.`;
    if (name in branches) return `fatal: a branch named '${name}' already exists.`;
    if (!headId()) return `fatal: not a valid object name: '${head}'.\n💡 راهنما: اول یک کامیت بسازید، بعد برنچ.`;
    branches[name] = headId();
    return '';
  }

  function switchTo(name, create) {
    if (create) {
      if (!validBranch(name)) return `fatal: '${name}' is not a valid branch name.`;
      if (name in branches) return `fatal: a branch named '${name}' already exists.`;
      branches[name] = headId();
    } else if (!(name in branches)) {
      return `error: pathspec '${name}' did not match any file(s) known to git\n`
        + `💡 راهنما: برنچ «${name}» وجود ندارد؛ با git branch فهرست برنچ‌ها را ببینید یا با git checkout -b ${name} بسازیدش.`;
    }
    if (name === head && !create) return `Already on '${name}'`;
    const targetId = branches[name];
    if (targetId === headId()) {
      // Same commit: keep working tree / index exactly as they are.
      head = name;
      return `Switched to ${create ? 'a new ' : ''}branch '${name}'`;
    }
    const targetTree = targetId ? byId(targetId).snapshot : {};
    const dirty = [...new Set([...stagedNames(), ...modifiedNames()])];
    const conflicts = dirty.filter((n) => files[n] !== targetTree[n]);
    const untrackedClash = untrackedNames().filter((n) => n in targetTree && files[n] !== targetTree[n]);
    if (conflicts.length || untrackedClash.length) {
      const list = [...conflicts, ...untrackedClash].map((n) => `\t${n}`).join('\n');
      return 'error: Your local changes to the following files would be overwritten by checkout:\n'
        + list + '\nPlease commit your changes or stash them before you switch branches.\nAborting\n'
        + '💡 راهنما: اول تغییرات را کامیت کنید، بعد برنچ را عوض کنید.';
    }
    const preserved = {};
    for (const n of untrackedNames()) preserved[n] = files[n];
    files = { ...clone(targetTree), ...preserved };
    index = clone(targetTree);
    head = name;
    return `Switched to ${create ? 'a new ' : ''}branch '${name}'`;
  }

  function gitCheckout(args, isSwitch) {
    const createFlag = isSwitch ? '-c' : '-b';
    const idx = args.indexOf(createFlag);
    if (idx !== -1) {
      const name = args[idx + 1];
      if (!name) return `error: switch \`${createFlag.slice(1)}' requires a value`;
      return switchTo(name, true);
    }
    if (args[0] === '--' && args[1]) {
      const p = args[1];
      if (p in index) { files[p] = index[p]; return ''; }
      return `error: pathspec '${p}' did not match any file(s) known to git`;
    }
    const name = args.find((a) => !a.startsWith('-'));
    if (!name) return isSwitch ? 'fatal: missing branch or commit argument' : gitStatus();
    return switchTo(name, false);
  }

  function mergeBase(a, b) {
    const ancA = ancestors(a);
    // BFS from b so the nearest common ancestor wins.
    const queue = [b];
    const seen = new Set();
    while (queue.length) {
      const cur = queue.shift();
      if (!cur || seen.has(cur)) continue;
      seen.add(cur);
      if (ancA.has(cur)) return cur;
      const c = byId(cur);
      if (c) queue.push(...c.parents);
    }
    return null;
  }

  /** Conflict-free content merge: union of lines, head order first. */
  function mergeContent(ours, theirs) {
    if (ours === theirs) return ours;
    const lines = splitLines(ours);
    for (const line of splitLines(theirs)) if (!lines.includes(line)) lines.push(line);
    return lines.join('\n') + '\n';
  }

  function gitMerge(args) {
    const name = args.find((a) => !a.startsWith('-'));
    if (!name) return 'fatal: No commit specified and merge.defaultToUpstream not set.\n💡 راهنما: نام برنچ را بنویسید؛ مثال: git merge feature';
    if (!(name in branches)) return `merge: ${name} - not something we can merge\n💡 راهنما: برنچ «${name}» وجود ندارد.`;
    if (!branches[name]) return `merge: ${name} - not something we can merge`;
    if (name === head) return 'Already up to date.';
    const targetId = branches[name];
    const currentId = headId();
    if (currentId && isAncestor(targetId, currentId)) return 'Already up to date.';
    if (stagedNames().length || modifiedNames().length) {
      return 'error: Your local changes would be overwritten by merge.\n'
        + 'Please commit your changes or stash them before you merge.\nAborting\n'
        + '💡 راهنما: اول تغییرات فعلی را کامیت کنید، بعد مرج کنید.';
    }
    const preserved = {};
    for (const n of untrackedNames()) preserved[n] = files[n];

    if (!currentId || isAncestor(currentId, targetId)) {
      // Fast-forward.
      const targetTree = byId(targetId).snapshot;
      const changed = Object.keys({ ...headTree(), ...targetTree })
        .filter((n) => headTree()[n] !== targetTree[n]);
      branches[head] = targetId;
      files = { ...clone(targetTree), ...preserved };
      index = clone(targetTree);
      return `Updating ${currentId || '0000000'}..${targetId}\nFast-forward\n`
        + changed.map((n) => ` ${n} | ${splitLines(targetTree[n] || '').length} +`).join('\n')
        + (changed.length ? `\n ${changed.length} file${changed.length === 1 ? '' : 's'} changed` : '');
    }

    // True merge: three-way against the merge base, never conflicts.
    const baseId = mergeBase(currentId, targetId);
    const base = baseId ? byId(baseId).snapshot : {};
    const ours = headTree();
    const theirs = byId(targetId).snapshot;
    const merged = {};
    const names = new Set([...Object.keys(base), ...Object.keys(ours), ...Object.keys(theirs)]);
    for (const n of names) {
      if (ours[n] === theirs[n]) { if (n in ours) merged[n] = ours[n]; }
      else if (base[n] === ours[n]) { if (n in theirs) merged[n] = theirs[n]; }
      else if (base[n] === theirs[n]) { if (n in ours) merged[n] = ours[n]; }
      else if (n in ours && n in theirs) merged[n] = mergeContent(ours[n], theirs[n]);
      else merged[n] = (n in ours ? ours : theirs)[n]; // delete vs modify: keep modified
    }
    const changed = [...names].filter((n) => ours[n] !== merged[n]);
    const commit = recordCommit(`Merge branch '${name}'`, [currentId, targetId], merged);
    files = { ...clone(merged), ...preserved };
    return `Merge made by the 'ort' strategy.\n`
      + changed.map((n) => ` ${n} | ${splitLines(merged[n] || '').length} +`).join('\n')
      + (changed.length ? `\n ${changed.length} file${changed.length === 1 ? '' : 's'} changed` : '')
      + `\n[${head} ${commit.id}] Merge branch '${name}'`;
  }

  function decorations(commit) {
    const tips = Object.keys(branches).filter((n) => branches[n] === commit.id);
    if (!tips.length) return '';
    const parts = tips.map((n) => (n === head && commit.id === headId() ? `HEAD -> ${n}` : n));
    return ` (${parts.join(', ')})`;
  }

  function reachableCommits() {
    const ids = ancestors(headId());
    return commits.filter((c) => ids.has(c.id)).sort((a, b) => b.seq - a.seq);
  }

  function gitLog(args) {
    if (!headId()) {
      return `fatal: your current branch '${head}' does not have any commits yet\n💡 راهنما: اول یک کامیت بسازید.`;
    }
    const oneline = args.includes('--oneline');
    const graph = args.includes('--graph');
    const list = reachableCommits();
    const lanes = new Map([[head, 0]]);
    const laneOf = (branch) => {
      if (!lanes.has(branch)) lanes.set(branch, lanes.size);
      return lanes.get(branch);
    };
    const out = [];
    list.forEach((c, idx) => {
      const lane = graph ? laneOf(c.branch) : 0;
      const prefix = graph ? (lane === 0 ? '* ' : '| '.repeat(lane) + '* ') : '';
      if (oneline) {
        out.push(`${prefix}${c.id}${decorations(c)} ${c.message}`);
      } else {
        out.push(`${prefix}commit ${c.id}${decorations(c)}`);
        if (c.parents.length > 1) out.push(`${graph ? '| ' : ''}Merge: ${c.parents.join(' ')}`);
        out.push(`${graph && lane ? '| ' : ''}Author: CodeLand User <user@codeland.dev>`);
        out.push(`${graph && lane ? '| ' : ''}Date:   ${new Date(c.time).toString().replace(/\s*\(.*\)$/, '')}`);
        out.push('', `    ${c.message}`, '');
      }
      if (graph && c.parents.length > 1) out.push('|\\');
      const next = list[idx + 1];
      if (graph && next && lane > 0 && laneOf(next.branch) === 0) out.push('|/');
    });
    return out.join('\n').replace(/\n+$/, '');
  }

  /** Simple LCS line diff for one file. */
  function diffFile(name, before, after) {
    const a = splitLines(before || '');
    const b = splitLines(after || '');
    const dp = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
    for (let i = a.length - 1; i >= 0; i--) {
      for (let j = b.length - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const lines = [`diff --git a/${name} b/${name}`, `--- a/${name}`, `+++ b/${name}`,
      `@@ -1,${a.length} +1,${b.length} @@`];
    let i = 0, j = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { lines.push(' ' + a[i]); i++; j++; }
      else if (dp[i + 1][j] >= dp[i][j + 1]) { lines.push('-' + a[i]); i++; }
      else { lines.push('+' + b[j]); j++; }
    }
    while (i < a.length) lines.push('-' + a[i++]);
    while (j < b.length) lines.push('+' + b[j++]);
    return lines.join('\n');
  }

  function gitDiff(args) {
    const staged = args.includes('--staged') || args.includes('--cached');
    const only = args.find((a) => !a.startsWith('-'));
    const before = staged ? headTree() : index;
    const after = staged ? index : files;
    const names = [...new Set([...Object.keys(before), ...Object.keys(after)])]
      .filter((n) => before[n] !== after[n] && (!only || n === only))
      .filter((n) => staged || n in index) // plain diff: tracked files only
      .sort();
    return names.map((n) => diffFile(n, before[n], after[n])).join('\n');
  }

  function exec(cmdLine) {
    const raw = String(cmdLine ?? '').trim();
    if (!raw) return { output: '' };
    const tokens = tokenize(raw, { HOME });
    const words = tokens.filter((t) => !t.op).map((t) => t.value);

    // echo with redirect: echo "text" > file / >> file
    const redirIdx = tokens.findIndex((t) => t.op === '>' || t.op === '>>');
    if (redirIdx !== -1) {
      const target = tokens[redirIdx + 1];
      const cmdWords = tokens.slice(0, redirIdx).filter((t) => !t.op).map((t) => t.value);
      if (!target || target.op) return { output: 'bash: syntax error near unexpected token `newline\'' };
      if (cmdWords[0] !== 'echo') return { output: `bash: ${cmdWords[0] || ''}: command not found` };
      const text = cmdWords.slice(1).join(' ') + '\n';
      if (tokens[redirIdx].op === '>>') files[target.value] = (files[target.value] || '') + text;
      else files[target.value] = text;
      return { output: '' };
    }

    const [name, ...args] = words;
    if (name !== 'git') {
      const result = fileCommand(words, tokens);
      if (result === null) {
        return { output: `bash: ${name}: command not found\n💡 راهنما: دستورهای فایل: echo, touch, ls, cat — و برای گیت با git شروع کنید؛ git help را ببینید.` };
      }
      return typeof result === 'string' ? { output: result } : result;
    }

    const [sub, ...subArgs] = args;
    if (!sub || sub === 'help' || sub === '--help' || sub === '-h') return { output: GIT_HELP };
    if (sub === 'init') return { output: gitInit() };
    if (!initialized) return { output: notRepo() };
    switch (sub) {
      case 'status': return { output: gitStatus() };
      case 'add': return { output: gitAdd(subArgs) };
      case 'commit': return { output: gitCommit(subArgs) };
      case 'branch': return { output: gitBranch(subArgs) };
      case 'checkout': return { output: gitCheckout(subArgs, false) };
      case 'switch': return { output: gitCheckout(subArgs, true) };
      case 'merge': return { output: gitMerge(subArgs) };
      case 'log': return { output: gitLog(subArgs) };
      case 'diff': return { output: gitDiff(subArgs) };
      default:
        return {
          output: `git: '${sub}' is not a git command. See 'git --help'.\n`
            + '💡 راهنما: دستورهای پشتیبانی‌شده: init, status, add, commit, branch, checkout, switch, merge, log, diff',
        };
    }
  }

  function reset() {
    initialized = false; head = null; branches = {}; commits = [];
    files = {}; index = {}; seq = 0;
  }

  /** Preset demo: init → commits → feature branch → commits → merge. */
  function loadScenario() {
    reset();
    const steps = [
      'git init',
      'echo "# My Project" > README.md',
      'echo "A tiny demo project built with CodeLand." >> README.md',
      'git add README.md',
      'git commit -m "initial commit"',
      'echo "console.log(\'hello from main\');" > app.js',
      'git add app.js',
      'git commit -m "add app entry point"',
      'git checkout -b feature',
      'echo "export function greet(name) { return \'hello \' + name; }" > feature.js',
      'git add feature.js',
      'git commit -m "add greet feature"',
      'echo "export const version = \'1.0.0\';" >> feature.js',
      'git add feature.js',
      'git commit -m "export version from feature"',
      'git checkout main',
      'echo "console.log(\'main keeps moving\');" >> app.js',
      'git add app.js',
      'git commit -m "log a message on main"',
      'git merge feature',
      'git log --oneline --graph',
    ];
    const log = [];
    for (const step of steps) {
      const { output } = exec(step);
      log.push('$ ' + step + (output ? '\n' + output : ''));
    }
    return { output: log.join('\n'), state: state() };
  }

  return {
    exec,
    state,
    loadScenario,
    reset,
    // Extra detail for the view's status panel (state() stays spec-shaped).
    statusInfo: () => ({
      initialized, head,
      staged: stagedNames(), modified: modifiedNames(), untracked: untrackedNames(),
    }),
  };
}

/* ============================ browser views ============================ */

function injectStyle() {
  if (typeof document === 'undefined' || document.getElementById('cl-tg-style')) return;
  const st = document.createElement('style');
  st.id = 'cl-tg-style';
  st.textContent = [
    '.cl-tg{direction:rtl}',
    '.cl-tg-head{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}',
    '.cl-tg-chips{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}',
    '.cl-tg-chips .chip{font-family:var(--mono,ui-monospace,monospace);direction:ltr;font-size:.82rem;cursor:pointer}',
    '.cl-tg-term{direction:ltr;text-align:left;background:#0a0e14;color:#c9d1d9;border:1px solid #30363d;border-radius:12px;padding:14px 16px;font:13.5px/1.65 var(--mono,ui-monospace,Menlo,Consolas,monospace);box-shadow:var(--shadow-sm,0 2px 8px rgba(0,0,0,.35));cursor:text}',
    '.cl-tg-out{white-space:pre-wrap;word-break:break-word;max-height:460px;overflow:auto;min-height:240px}',
    '.cl-tg-out .cl-tg-prompt{color:#3fb950;font-weight:700}',
    '.cl-tg-out .cl-tg-cmd{color:#e6edf3}',
    '.cl-tg-out .cl-tg-welcome{color:#8b949e}',
    '.cl-tg-line{display:flex;align-items:center;gap:8px;margin-top:4px}',
    '.cl-tg-line .cl-tg-prompt{color:#3fb950;font-weight:700;white-space:nowrap}',
    '.cl-tg-input{flex:1;min-width:0;background:transparent;border:0;outline:0;color:#e6edf3;font:inherit;caret-color:#3fb950;padding:0}',
    '.cl-tg-input::placeholder{color:#6e7681}',
    '.cl-tg-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:14px;align-items:start}',
    '@media(max-width:900px){.cl-tg-grid{grid-template-columns:1fr}}',
    '.cl-tg-graph{direction:ltr;overflow:auto}',
    '.cl-tg-graph svg{display:block;min-width:100%}',
    '.cl-tg-graph text{font:12px var(--mono,ui-monospace,monospace);fill:var(--text,#e6edf3)}',
    '.cl-tg-graph .cl-tg-hash{fill:var(--yellow,#d29922);font-weight:700}',
    '.cl-tg-graph .cl-tg-branch-label{font-weight:700}',
    '.cl-tg-files{direction:ltr;text-align:left;font:13px/1.7 var(--mono,ui-monospace,monospace)}',
    '.cl-tg-file{display:flex;gap:8px;align-items:center;justify-content:space-between;padding:3px 0;border-bottom:1px solid var(--border-soft,#21262d);cursor:pointer;background:none;border-top:0;border-left:0;border-right:0;width:100%;color:inherit;font:inherit;text-align:left}',
    '.cl-tg-file:hover{opacity:.8}',
    '.cl-tg-tag{font-size:.72rem;border-radius:999px;padding:0 8px;border:1px solid var(--border,#30363d);white-space:nowrap}',
    '.cl-tg-tag-staged{color:var(--green,#3fb950);border-color:var(--green,#3fb950)}',
    '.cl-tg-tag-modified{color:var(--yellow,#d29922);border-color:var(--yellow,#d29922)}',
    '.cl-tg-tag-untracked{color:var(--red,#f85149);border-color:var(--red,#f85149)}',
    '.cl-tg-tag-committed{color:var(--muted,#8b949e)}',
    '.cl-tg-run{display:flex;gap:8px;margin-top:10px}',
    '.cl-tg-run input{flex:1;min-width:0;direction:ltr;text-align:left;font-family:var(--mono,ui-monospace,monospace)}',
    '.cl-tg-legend{display:flex;flex-wrap:wrap;gap:12px;margin-top:8px}',
    '.cl-tg-legend span{display:inline-flex;gap:6px;align-items:center;direction:ltr;font-family:var(--mono,ui-monospace,monospace);font-size:.82rem}',
    '.cl-tg-dot{width:10px;height:10px;border-radius:50%;display:inline-block}',
  ].join('\n');
  document.head.appendChild(st);
}

const store = {
  get(key, def) {
    try {
      if (typeof window !== 'undefined' && window.CL && window.CL.store) {
        const v = window.CL.store.get(key, def);
        return v == null ? def : v;
      }
      const raw = localStorage.getItem('codeland-' + key);
      return raw == null ? def : JSON.parse(raw);
    } catch (e) { return def; }
  },
  set(key, value) {
    try {
      if (typeof window !== 'undefined' && window.CL && window.CL.store) {
        window.CL.store.set(key, value);
        return;
      }
      localStorage.setItem('codeland-' + key, JSON.stringify(value));
    } catch (e) { /* ignore */ }
  },
};

function chipsHtml(commands) {
  return commands.map((c) => `<button type="button" class="chip" data-cl-tg-cmd="${esc(c)}">${esc(c)}</button>`).join('');
}

/* ---------- terminal view ---------- */

function renderTerminal(container) {
  injectStyle();
  let shell = createShell(store.get('terminal-fs', null));
  let histIdx = -1;
  let draft = '';

  container.innerHTML = `
    <div class="cl-tg">
      <div class="cl-tg-head">
        <h2 class="section-title" style="margin:0">🖥️ ترمینال لینوکس</h2>
        <button type="button" class="btn btn-ghost btn-sm" data-role="reset">↺ بازنشانی فایل‌سیستم</button>
      </div>
      <p class="muted">یک شل واقعی‌نما با فایل‌سیستم مجازی: پوشه بسازید، فایل بنویسید، با پایپ و <span class="ltr">grep</span> جست‌وجو کنید. تغییراتتان در مرورگر ذخیره می‌شود. کلیدها: <span class="kbd">Tab</span> تکمیل خودکار، <span class="kbd">↑</span>/<span class="kbd">↓</span> تاریخچه، <span class="kbd">Ctrl+L</span> پاک کردن صفحه.</p>
      <div class="cl-tg-chips">${chipsHtml(['ls', 'ls -la', 'tree', 'pwd', 'cat README.md', 'cat notes.txt | grep hello', 'find . -name "*.py"', 'help', 'clear'])}</div>
      <div class="cl-tg-term" data-role="term">
        <div class="cl-tg-out" data-role="out" aria-live="polite"></div>
        <div class="cl-tg-line">
          <span class="cl-tg-prompt" data-role="prompt"></span>
          <input class="cl-tg-input" data-role="input" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false"
            aria-label="دستور ترمینال" placeholder="type a command, e.g. ls -la">
        </div>
      </div>
      <p class="muted small mt-sm">💡 برای شروع <span class="ltr">help</span> را اجرا کنید؛ مثلاً <span class="ltr">mkdir demo && cd demo</span> و بعد <span class="ltr">echo "salam" &gt; hi.txt</span>.</p>
    </div>`;

  const q = (role) => container.querySelector(`[data-role="${role}"]`);
  const out = q('out'), input = q('input'), promptEl = q('prompt');

  function print(text, cls) {
    if (!text) return;
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = text;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }
  function printCommand(line) {
    const div = document.createElement('div');
    const p = document.createElement('span');
    p.className = 'cl-tg-prompt'; p.textContent = shell.prompt();
    const c = document.createElement('span');
    c.className = 'cl-tg-cmd'; c.textContent = line;
    div.append(p, c);
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }
  function welcome() {
    print('CodeLand Linux 6.8.0 (browser edition)\n'
      + 'Type \'help\' to list commands, \'tree\' to explore your files.\n', 'cl-tg-welcome');
  }
  function syncPrompt() { promptEl.textContent = shell.prompt(); }

  function run(line) {
    printCommand(line);
    const result = shell.exec(line);
    if (result.clear) out.innerHTML = '';
    else print(result.output);
    store.set('terminal-fs', shell.serialize());
    histIdx = -1; draft = '';
    syncPrompt();
    out.scrollTop = out.scrollHeight;
  }

  welcome();
  syncPrompt();
  setTimeout(() => input.focus(), 0);

  q('term').addEventListener('click', () => input.focus());
  container.querySelectorAll('[data-cl-tg-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => { run(btn.getAttribute('data-cl-tg-cmd')); input.focus(); });
  });
  q('reset').addEventListener('click', () => {
    shell = createShell();
    store.set('terminal-fs', shell.serialize());
    out.innerHTML = '';
    welcome();
    print('Filesystem reset to defaults.');
    syncPrompt();
    input.focus();
  });

  input.addEventListener('keydown', (e) => {
    const hist = shell.history;
    if (e.key === 'Enter') {
      const line = input.value;
      input.value = '';
      if (line.trim()) run(line);
      else { printCommand(''); }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hist.length) return;
      if (histIdx === -1) { draft = input.value; histIdx = hist.length - 1; }
      else histIdx = Math.max(0, histIdx - 1);
      input.value = hist[histIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      histIdx++;
      input.value = histIdx >= hist.length ? draft : hist[histIdx];
      if (histIdx >= hist.length) histIdx = -1;
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const line = input.value;
      const word = line.split(/[\s|;]/).pop() || '';
      const options = shell.complete(word, line);
      if (options.length === 1) {
        input.value = line.slice(0, line.length - word.length) + options[0]
          + (options[0].endsWith('/') ? '' : ' ');
      } else if (options.length > 1) {
        // Extend to the common prefix, then list candidates like bash.
        let prefix = options[0];
        for (const o of options) while (!o.startsWith(prefix)) prefix = prefix.slice(0, -1);
        if (prefix.length > word.length) {
          input.value = line.slice(0, line.length - word.length) + prefix;
        }
        printCommand(line);
        print(options.join('  '));
      }
    } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) {
      e.preventDefault();
      out.innerHTML = '';
    } else if (e.key.toLowerCase() === 'c' && e.ctrlKey) {
      e.preventDefault();
      printCommand(input.value + '^C');
      input.value = '';
      histIdx = -1;
    } else if (e.key.toLowerCase() === 'u' && e.ctrlKey) {
      e.preventDefault();
      input.value = '';
    }
  });
}

/* ---------- git view ---------- */

const LANE_COLORS = ['#3fb950', '#58a6ff', '#bc8cff', '#ffa657', '#39c5cf', '#f85149', '#d29922'];

function gitGraphSvg(simState) {
  const commits = simState.commits;
  if (!commits.length) {
    return '<p class="muted">هنوز کامیتی نیست. با <span class="ltr">git init</span> شروع کنید یا سناریوی آماده را اجرا کنید تا گراف برنچ‌ها اینجا کشیده شود.</p>';
  }
  // Lane per branch: main first, then order of first appearance.
  const laneOf = new Map();
  const lane = (branch) => {
    if (!laneOf.has(branch)) laneOf.set(branch, laneOf.size);
    return laneOf.get(branch);
  };
  lane('main');
  commits.forEach((c) => lane(c.branch));
  const laneCount = Math.max(1, laneOf.size);
  const rowH = 44, laneW = 34, padX = 26, padY = 26;
  const labelX = padX + laneCount * laneW + 14;
  const width = Math.max(520, labelX + 380);
  const height = padY * 2 + (commits.length - 1) * rowH;
  // Newest commit on top.
  const pos = new Map();
  commits.forEach((c, i) => {
    pos.set(c.id, {
      x: padX + lane(c.branch) * laneW,
      y: padY + (commits.length - 1 - i) * rowH,
      lane: lane(c.branch),
    });
  });
  const color = (branch) => LANE_COLORS[lane(branch) % LANE_COLORS.length];
  const tips = {};
  Object.entries(simState.branches).forEach(([name, id]) => {
    if (id) (tips[id] = tips[id] || []).push(name);
  });

  const edges = [];
  for (const c of commits) {
    const from = pos.get(c.id);
    c.parents.forEach((parentId, pi) => {
      const to = pos.get(parentId);
      if (!to) return;
      const parent = commits.find((x) => x.id === parentId);
      const stroke = color(pi === 0 ? c.branch : (parent ? parent.branch : c.branch));
      if (from.x === to.x) {
        edges.push(`<line x1="${from.x}" y1="${from.y}" x2="${to.x}" y2="${to.y}" stroke="${stroke}" stroke-width="2.5"/>`);
      } else {
        const midY = (from.y + to.y) / 2;
        edges.push(`<path d="M ${from.x} ${from.y} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${to.y}" fill="none" stroke="${stroke}" stroke-width="2.5"/>`);
      }
    });
  }
  const nodes = commits.map((c) => {
    const p = pos.get(c.id);
    const isHead = simState.branches[simState.head] === c.id;
    const badges = (tips[c.id] || []).map((name) =>
      `<tspan class="cl-tg-branch-label" fill="${color(name)}"> [${esc(name)}${name === simState.head ? ' ← HEAD' : ''}]</tspan>`).join('');
    const msg = c.message.length > 44 ? c.message.slice(0, 43) + '…' : c.message;
    return `<g><title>${esc(c.id)} — ${esc(c.message)} (${esc(c.branch)})</title>`
      + `<circle cx="${p.x}" cy="${p.y}" r="${isHead ? 8 : 6.5}" fill="${color(c.branch)}" stroke="var(--surface,#161b22)" stroke-width="2"/>`
      + (c.parents.length > 1 ? `<circle cx="${p.x}" cy="${p.y}" r="2.6" fill="#0a0e14"/>` : '')
      + `<text x="${labelX}" y="${p.y + 4}"><tspan class="cl-tg-hash">${esc(c.id)}</tspan> ${esc(msg)}${badges}</text></g>`;
  });
  const legend = [...laneOf.keys()].map((name) =>
    `<span><i class="cl-tg-dot" style="background:${color(name)}"></i>${esc(name)}${name === simState.head ? ' (HEAD)' : ''}</span>`).join('');

  return `<div class="cl-tg-graph"><svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="گراف کامیت‌ها و برنچ‌های گیت">${edges.join('')}${nodes.join('')}</svg></div>`
    + `<div class="cl-tg-legend">${legend}</div>`;
}

function renderGit(container) {
  injectStyle();
  let sim = createGitSim();
  const cmdHistory = [];
  let histIdx = -1;

  container.innerHTML = `
    <div class="cl-tg">
      <div class="cl-tg-head">
        <h2 class="section-title" style="margin:0">🌿 شبیه‌ساز Git</h2>
        <span>
          <button type="button" class="btn btn-primary btn-sm" data-role="scenario">▶ سناریوی آماده: برنچ و مرج</button>
          <button type="button" class="btn btn-ghost btn-sm" data-role="reset">↺ از اول</button>
        </span>
      </div>
      <p class="muted">دستورهای واقعی گیت را تمرین کنید؛ گراف کامیت‌ها و وضعیت فایل‌ها زنده به‌روز می‌شود. برای ساخت فایل از <span class="ltr">echo "hello" &gt; file.txt</span> استفاده کنید.</p>
      <div class="cl-tg-chips">${chipsHtml(['git init', 'git status', 'echo "hello git" > hello.txt', 'git add .', 'git commit -m "first commit"', 'git branch feature', 'git checkout feature', 'git log --oneline --graph', 'git merge feature', 'git diff'])}</div>
      <div class="cl-tg-grid">
        <div>
          <div class="cl-tg-term">
            <div class="cl-tg-out" data-role="out" aria-live="polite" style="min-height:200px"></div>
          </div>
          <form class="cl-tg-run" data-role="form">
            <input class="input" data-role="input" dir="ltr" autocomplete="off" autocapitalize="off" spellcheck="false"
              aria-label="دستور گیت" placeholder='git commit -m "my message"'>
            <button type="submit" class="btn btn-primary">اجرا</button>
          </form>
        </div>
        <div>
          <div class="panel">
            <strong>🌳 گراف برنچ‌ها</strong>
            <div data-role="graph" class="mt-sm"></div>
          </div>
          <div class="panel">
            <strong>📁 فایل‌ها و وضعیت</strong>
            <div data-role="files" class="mt-sm"></div>
          </div>
        </div>
      </div>
    </div>`;

  const q = (role) => container.querySelector(`[data-role="${role}"]`);
  const out = q('out'), input = q('input');

  function print(text, cls) {
    if (!text) return;
    const div = document.createElement('div');
    if (cls) div.className = cls;
    div.textContent = text;
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }
  function printCommand(line) {
    const div = document.createElement('div');
    const p = document.createElement('span');
    p.className = 'cl-tg-prompt'; p.textContent = '$ ';
    const c = document.createElement('span');
    c.className = 'cl-tg-cmd'; c.textContent = line;
    div.append(p, c);
    out.appendChild(div);
    out.scrollTop = out.scrollHeight;
  }

  function refreshPanels() {
    const st = sim.state();
    const info = sim.statusInfo();
    q('graph').innerHTML = gitGraphSvg(st);
    const names = Object.keys(st.files).sort();
    const tagFor = (name) => {
      if (info.staged.includes(name)) return ['staged', 'آماده‌ی کامیت'];
      if (info.modified.includes(name)) return ['modified', 'تغییرکرده'];
      if (info.untracked.includes(name)) return ['untracked', 'ردیابی‌نشده'];
      return ['committed', 'کامیت‌شده'];
    };
    const headLine = st.initialized
      ? `<div class="muted small" dir="ltr" style="text-align:left">On branch <strong>${esc(st.head)}</strong>${st.branches[st.head] ? ' @ ' + esc(st.branches[st.head]) : ' (no commits yet)'}</div>`
      : '<div class="muted small">هنوز مخزنی ساخته نشده است؛ <span class="ltr">git init</span> را اجرا کنید.</div>';
    q('files').innerHTML = headLine + (names.length
      ? `<div class="cl-tg-files mt-sm">${names.map((name) => {
        const [kind, label] = tagFor(name);
        return `<button type="button" class="cl-tg-file" data-cl-tg-file="${esc(name)}" title="نمایش محتوا: cat ${esc(name)}">`
          + `<span>📄 ${esc(name)} <span class="muted">${st.files[name].length} B</span></span>`
          + `<span class="cl-tg-tag cl-tg-tag-${kind}">${label}</span></button>`;
      }).join('')}</div>`
      : '<p class="muted small mt-sm">فایلی نیست؛ با <span class="ltr">echo "hello" &gt; hello.txt</span> یکی بسازید.</p>');
    q('files').querySelectorAll('[data-cl-tg-file]').forEach((btn) => {
      btn.addEventListener('click', () => run('cat ' + btn.getAttribute('data-cl-tg-file')));
    });
  }

  function run(line) {
    printCommand(line);
    const result = sim.exec(line);
    if (result.clear) out.innerHTML = '';
    else print(result.output);
    if (cmdHistory[cmdHistory.length - 1] !== line) cmdHistory.push(line);
    histIdx = -1;
    refreshPanels();
  }

  print('Git simulator — type \'git help\' or press the scenario button above.\n'
    + 'Start: git init → echo "hello" > hello.txt → git add . → git commit -m "first"', 'cl-tg-welcome');
  refreshPanels();
  setTimeout(() => input.focus(), 0);

  q('form').addEventListener('submit', (e) => {
    e.preventDefault();
    const line = input.value.trim();
    if (!line) return;
    input.value = '';
    run(line);
    input.focus();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!cmdHistory.length) return;
      histIdx = histIdx === -1 ? cmdHistory.length - 1 : Math.max(0, histIdx - 1);
      input.value = cmdHistory[histIdx];
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (histIdx === -1) return;
      histIdx++;
      input.value = histIdx >= cmdHistory.length ? '' : cmdHistory[histIdx];
      if (histIdx >= cmdHistory.length) histIdx = -1;
    } else if (e.key === 'Tab') {
      e.preventDefault();
      const line = input.value;
      const word = line.split(/\s+/).pop() || '';
      const st = sim.state();
      const pool = line.trim().startsWith('git') && line.trim().split(/\s+/).length <= 2
        ? ['init', 'status', 'add', 'commit', 'branch', 'checkout', 'switch', 'merge', 'log', 'diff', 'help']
        : [...Object.keys(st.branches), ...Object.keys(st.files)];
      const options = pool.filter((o) => o.startsWith(word));
      if (options.length === 1) {
        input.value = line.slice(0, line.length - word.length) + options[0] + ' ';
      } else if (options.length > 1) {
        printCommand(line);
        print(options.join('  '));
      }
    }
  });
  container.querySelectorAll('[data-cl-tg-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => { run(btn.getAttribute('data-cl-tg-cmd')); input.focus(); });
  });
  q('scenario').addEventListener('click', () => {
    const { output } = sim.loadScenario();
    out.innerHTML = '';
    print(output);
    refreshPanels();
    input.focus();
  });
  q('reset').addEventListener('click', () => {
    sim = createGitSim();
    out.innerHTML = '';
    print('Repository reset. Start again with: git init', 'cl-tg-welcome');
    refreshPanels();
    input.focus();
  });
}

/* ============================ registration / exports ============================ */

if (typeof window !== 'undefined') {
  window.CLTermGit = { createShell, createGitSim, defaultFS, renderTerminal, renderGit };
  const register = () => {
    if (!window.CL || typeof window.CL.registerView !== 'function') return false;
    window.CL.registerView('terminal', renderTerminal);
    window.CL.registerView('git', renderGit);
    return true;
  };
  if (!register() && typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', register);
    } else {
      let tries = 0;
      const iv = setInterval(() => { if (register() || ++tries > 50) clearInterval(iv); }, 100);
    }
  }
}

export { createShell, createGitSim, defaultFS };
export default { createShell, createGitSim, defaultFS };
