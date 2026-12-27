// Shared by the VS Code extension and cli.js. No dependencies.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

const HARNESS = path.join(__dirname, '..', 'harness');
const LANGS = {
  java: { file: 'Solution.java', slug: 'java', label: 'Java' },
  cpp: { file: 'solution.cpp', slug: 'cpp', label: 'C++' },
  python: { file: 'solution.py', slug: 'python3', label: 'Python' }
};
const START = '@lc code=start';
const END = '@lc code=end';

// ---------- LeetCode public GraphQL (no login needed) ----------
async function gql(query, variables = {}) {
  const res = await fetch('https://leetcode.com/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Referer: 'https://leetcode.com/problemset/' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`LeetCode answered ${res.status}. Try again in a minute.`);
  const json = await res.json();
  if (json.errors) throw new Error('LeetCode: ' + json.errors[0].message);
  return json.data;
}
async function listProblems({ skip = 0, limit = 50, filters = {} } = {}) {
  const d = await gql(`query l($c:String,$l:Int,$s:Int,$f:QuestionListFilterInput){list:questionList(categorySlug:$c,limit:$l,skip:$s,filters:$f){total:totalNum questions:data{id:questionFrontendId title slug:titleSlug difficulty acRate paidOnly:isPaidOnly topicTags{name slug}}}}`,
    { c: '', l: limit, s: skip, f: filters });
  return d.list;
}
async function daily() {
  const d = await gql('{activeDailyCodingChallengeQuestion{date question{id:questionFrontendId title slug:titleSlug difficulty}}}');
  return { date: d.activeDailyCodingChallengeQuestion.date, ...d.activeDailyCodingChallengeQuestion.question };
}
async function fetchProblem(slug) {
  const d = await gql(`query q($s:String!){question(titleSlug:$s){questionId id:questionFrontendId title slug:titleSlug difficulty isPaidOnly content exampleTestcaseList metaData hints topicTags{name slug} codeSnippets{langSlug code}}}`, { s: slug });
  if (!d.question) throw new Error(`No LeetCode problem called "${slug}".`);
  if (!d.question.content) throw new Error(`"${d.question.title}" is a LeetCode Premium problem, so its statement is not public.`);
  return d.question;
}

// ---------- text helpers ----------
const ENT = { nbsp: ' ', lt: '<', gt: '>', amp: '&', quot: '"', apos: "'", le: '≤', ge: '≥', minus: '-', times: '×', hellip: '…', rarr: '→', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”' };
function htmlToText(html) {
  return html
    .replace(/\r/g, '').replace(/<sup>(.*?)<\/sup>/gs, '^$1').replace(/<sub>(.*?)<\/sub>/gs, '_$1')
    .replace(/<img[^>]*>/g, '[image]').replace(/<li[^>]*>/g, '- ').replace(/<\/(p|div|pre|ul|ol|li|h\d)>|<br\s*\/?>/g, '\n')
    .replace(/<\/?code>/g, '`').replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/g, (m, n) => ENT[n] ?? m)
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
function expectedOutputs(html) {
  const text = htmlToText(html).replace(/`/g, '');
  return [...text.matchAll(/^\s*Output:?\s*\n?\s*([^\n]+)/gm)].map((m) => m[1].trim().replace(/^(-?\d+), \w+ = \[.*$/, '$1')); // "2, nums = [1,2,_]": the returned count
}
const pkg = (id, slug) => `p${/^\d+$/.test(id) ? id.padStart(4, '0') : id.replace(/\W+/g, '_')}_${slug.replace(/-/g, '_')}`;

// ---------- creating a problem folder ----------
const TESTS_HELP = `# One case = the input lines exactly as LeetCode shows them, then "=> expected".
# Use "=> ?" when you only want to see the output. Lines starting with # are ignored.
`;
function header(lang, q) {
  const line = `${q.id}. ${q.title} [${q.difficulty}]  https://leetcode.com/problems/${q.slug}/`;
  if (lang === 'java') return `package ${pkg(q.id, q.slug)};\n\nimport java.util.*;\nimport java.util.function.*;\nimport java.util.stream.*;\nimport lc.*;\n\n// ${line}\n// ${START}\n`;
  if (lang === 'cpp') return `#include "lc.hpp"\nusing namespace std;\n\n// ${line}\n// ${START}\n`;
  return `import bisect, collections, functools, heapq, itertools, math, string\nfrom bisect import *\nfrom collections import *\nfrom functools import *\nfrom heapq import *\nfrom itertools import *\nfrom math import *\nfrom typing import *\nfrom lc import ListNode, TreeNode\n\n# ${line}\n# ${START}\n`;
}
const footer = (lang) => (lang === 'python' ? `\n# ${END}\n` : `\n// ${END}\n`);

/** Creates files that do not exist yet. Never overwrites a solution or tests.txt. */
function scaffold(root, q, lang) {
  const dir = path.join(root, pkg(q.id, q.slug));
  const info = path.join(dir, '.lc');
  fs.mkdirSync(info, { recursive: true });
  const meta = JSON.parse(q.metaData);
  fs.writeFileSync(path.join(info, 'problem.json'), JSON.stringify({
    id: q.id, slug: q.slug, title: q.title, difficulty: q.difficulty, tags: q.topicTags, hints: q.hints, url: `https://leetcode.com/problems/${q.slug}/`, meta, snippets: Object.fromEntries(q.codeSnippets.map((s) => [s.langSlug, s.code]))
  }, null, 1));
  fs.writeFileSync(path.join(info, 'statement.html'), q.content);
  const tests = path.join(dir, 'tests.txt');
  if (!fs.existsSync(tests)) {
    const exp = expectedOutputs(q.content);
    fs.writeFileSync(tests, TESTS_HELP + q.exampleTestcaseList.map((t, i) => `\n# example ${i + 1}\n${t.trim()}\n=> ${parseJson(exp[i]) === undefined ? '?' : exp[i]}\n`).join(''));
  }
  syncHelpers(root);
  return { dir, file: addLanguage(dir, lang) };
}
function addLanguage(dir, lang) {
  const p = readProblem(dir), file = path.join(dir, LANGS[lang].file);
  if (!fs.existsSync(file)) {
    const code = p.snippets[LANGS[lang].slug];
    if (!code) throw new Error(`LeetCode has no ${LANGS[lang].label} version of this problem.`);
    fs.writeFileSync(file, header(lang, p) + code.trimEnd() + (lang === 'python' && /:\s*$/.test(code.trimEnd()) ? '\n        pass' : '') + footer(lang));
  }
  return file;
}
function syncHelpers(root) {
  const from = path.join(HARNESS, 'java', 'lc'), to = path.join(root, 'lc');
  fs.mkdirSync(to, { recursive: true });
  for (const f of fs.readdirSync(from)) {
    const text = fs.readFileSync(path.join(from, f)), dest = path.join(to, f);
    if (!fs.existsSync(dest) || !text.equals(fs.readFileSync(dest))) fs.writeFileSync(dest, text);
  }
}
const readProblem = (dir) => JSON.parse(fs.readFileSync(path.join(dir, '.lc', 'problem.json'), 'utf8'));
function problemDir(file) {
  for (let d = file; d !== path.dirname(d); d = path.dirname(d)) if (fs.existsSync(path.join(d, '.lc', 'problem.json'))) return d;
  return null;
}
const langOf = (file) => Object.keys(LANGS).find((k) => LANGS[k].file === path.basename(file));
/** Only the part LeetCode wants: between the two markers. */
function submission(source) {
  const lines = source.split(/\r?\n/);
  const a = lines.findIndex((l) => l.includes(START)), b = lines.findIndex((l) => l.includes(END));
  if (a < 0 || b <= a) throw new Error(`The "${START}" and "${END}" comment lines are missing from this file.`);
  return lines.slice(a + 1, b).join('\n').trim() + '\n';
}

// ---------- tests ----------
function parseJson(s) { try { return JSON.parse(s); } catch { return undefined; } }
function readTests(dir) {
  const cases = []; let input = [];
  for (const raw of fs.readFileSync(path.join(dir, 'tests.txt'), 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('=>')) { cases.push({ input, expected: line.slice(2).trim() }); input = []; } else input.push(line);
  }
  if (input.length) cases.push({ input, expected: '?' });
  return cases;
}
const isObj = (v) => Array.isArray(v);
// `exact`: both sides print whole numbers only, so there is no rounding to allow for.
function same(a, b, exact) {
  if (isObj(a) && isObj(b)) return a.length === b.length && a.every((x, i) => same(x, b[i], exact));
  if (typeof a === 'number' && typeof b === 'number') return a === b || (!exact && Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)));
  return a === b;
}
const canon = (v) => (isObj(v) ? '[' + v.map(canon).sort().join(',') + ']' : JSON.stringify(v));
function judge(actual, expected) {
  if (expected === '?' || expected === '') return 'shown';
  const text = /"(?:[^"\\]|\\.)*"/g;
  const exact = ![actual, expected].some((s) => /\d[.eE]/.test(String(s).replace(text, '')));
  // Whole numbers of 16 digits or more do not fit a JavaScript number, so they are compared as text.
  const read = (s) => parseJson(exact ? String(s).replace(/"(?:[^"\\]|\\.)*"|-?\d{16,}/g, (m) => (m[0] === '"' ? m : '"' + m + '"')) : s);
  const a = read(actual), b = read(expected);
  if (b === undefined) return 'shown';
  if (same(a, b, exact)) return 'pass';
  return isObj(a) && isObj(b) && canon(a) === canon(b) ? 'order' : 'fail';
}

// ---------- building and running ----------
function exec(cmd, args, { cwd, env, timeout = 60000, onOut } = {}) {
  return new Promise((resolve) => {
    let p; try { p = spawn(cmd, args, { cwd, env: { ...process.env, ...env }, windowsHide: true }); } catch (e) { return resolve({ code: -1, out: '', err: `Could not start ${cmd}: ${e.message}`, timedOut: false }); } // not a program at all
    let out = '', err = '', timedOut = false;
    const timer = setTimeout(() => { timedOut = true; p.kill(); }, timeout);
    const cap = (s, d) => (s.length > 4e6 ? s : s + d);
    p.stdout.on('data', (d) => { out = cap(out, d); onOut?.(d); });
    p.stderr.on('data', (d) => { err = cap(err, d); });
    p.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out, err: `Could not start ${cmd}: ${e.message}`, timedOut }); });
    p.on('close', (code) => { clearTimeout(timer); resolve({ code, out, err, timedOut }); });
  });
}
function cppCompiler(configured) {
  if (configured && fs.existsSync(configured)) return configured;
  const jb = 'C:\\Program Files\\JetBrains';
  if (fs.existsSync(jb)) for (const d of fs.readdirSync(jb).filter((x) => x.startsWith('CLion')).sort().reverse()) {
    const g = path.join(jb, d, 'bin', 'mingw', 'bin', 'g++.exe');
    if (fs.existsSync(g)) return g;
  }
  // The usual places when the compiler is installed but not on PATH. On a Mac, plain g++ is Apple's clang, which has no <bits/stdc++.h>.
  const usual = process.platform === 'win32' ? ['ucrt64', 'mingw64'].map((d) => `C:\\msys64\\${d}\\bin\\g++.exe`)
    : process.platform === 'darwin' ? ['/opt/homebrew/bin', '/usr/local/bin'].flatMap((d) => (fs.existsSync(d) ? fs.readdirSync(d).filter((x) => /^g\+\+-\d+$/.test(x)).sort((a, b) => b.slice(4) - a.slice(4)).map((x) => path.join(d, x)) : [])) : [];
  return usual.find((f) => fs.existsSync(f)) || 'g++';
}
/** A missing or too old compiler is a setup step, not a mistake in the user's code. */
const SETUP = {
  cpp: { text: 'C++ needs GCC 11 or newer (g++).', url: `https://code.visualstudio.com/docs/cpp/config-${process.platform === 'linux' ? 'linux' : 'mingw'}` },
  java: { text: 'Java needs JDK 21 or newer.', url: 'https://adoptium.net/' },
  python: { text: 'Python 3 was not found.', url: 'https://www.python.org/downloads/' }
};
if (process.platform === 'darwin') SETUP.cpp = { text: 'C++ needs GCC 11 or newer. On a Mac: "brew install gcc".', url: 'https://formulae.brew.sh/formula/gcc' };
const setupError = (lang) => Object.assign(new Error(`${SETUP[lang].text} Install it, or solve in another language.`), { setup: { lang, url: SETUP[lang].url } });
const noProgram = (r) => r.code === -1 && /^Could not start/.test(r.err);
const oldCompiler = (r) => /unrecognized command[- ]line option .*-std=|invalid value 'c\+\+23'|bits\/stdc\+\+\.h.*(not found|No such file)/.test(r.err);
let pythonOk;
/** Windows has a "python" that only opens the Store, so the command is tried once before it is used. */
async function python() {
  if (pythonOk) return pythonOk;
  for (const cmd of process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python']) if (/^Python 3/.test((await exec(cmd, ['--version'], { timeout: 15000 })).out)) return (pythonOk = cmd);
  throw setupError('python');
}
function gdbPath(configured) {
  if (configured && fs.existsSync(configured)) return configured;
  const gdb = path.resolve(path.dirname(cppCompiler()), '..', '..', 'gdb', 'win', 'x64', 'bin', 'gdb.exe');
  return fs.existsSync(gdb) ? gdb : 'gdb';
}
function target(meta) {
  if (meta.classname) return { cls: meta.classname, method: '@design', out: -1, types: [] };
  const out = meta.return?.type === 'void' ? meta.output?.paramindex ?? 0 : -1;
  return { cls: 'Solution', method: meta.name, out, types: meta.params.map((p) => p.type) };
}
/** Compiles if needed and returns the command that runs all cases. */
async function build(dir, lang, opts = {}) {
  const p = readProblem(dir), t = target(p.meta), root = path.dirname(dir), work = path.join(dir, '.lc');
  const cases = readTests(dir);
  if (!cases.length) throw new Error('tests.txt has no cases.');
  // LeetCode's own "manual" flag is set on plenty of ordinary problems, so look at the shape instead.
  if (!p.meta.classname && specialShape(p)) throw new Error('LeetCode builds a special structure for this problem (a cycle, shared nodes or a graph object), so it cannot be run from plain input lines. Use "DSA: Submit" to run it on LeetCode.');
  const casesFile = path.join(work, 'cases.txt');
  fs.writeFileSync(casesFile, cases.map((c) => '#CASE\n' + c.input.join('\n') + '\n').join(''));
  if (lang === 'java') {
    const out = path.join(work, 'java');
    const lib = await javaHelpers(root);
    if (!lib) throw setupError('java');
    const r = await exec('javac', [...JAVAC, '-cp', lib, '-d', out, path.join(dir, LANGS.java.file)]);
    if (r.code) throw Object.assign(new Error('Compile error'), { detail: clean(r.err || r.out) });
    return { cases, cmd: 'java', args: ['-XX:TieredStopAtLevel=1', '-XX:+UseSerialGC', '-Xshare:auto', '-cp', out + path.delimiter + lib, 'lc.Runner', `${path.basename(dir)}.${t.cls}`, t.method, String(t.out), casesFile], main: 'lc.Runner', classPath: [out, lib] };
  }
  if (lang === 'python') return { cases, cmd: await python(), args: [path.join(HARNESS, 'python', 'lc.py'), path.join(dir, LANGS.python.file), t.cls, t.method, String(t.out), casesFile, JSON.stringify(t.types)], env: { PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' } };
  const inc = path.join(HARNESS, 'cpp'), main = path.join(work, 'main.cpp'), exe = path.join(work, 'main.exe');
  const body = p.meta.classname
    ? `    return lc::run(argv[1], [](const lc::Lines& in) {
        auto ops = std::vector<std::string>(); { lc::Reader r(in.at(0)); lc::read(r, ops); }
        auto args = lc::split2(in.at(1)); std::string out = "[null";
        std::vector<int> z; ${ctor(p.meta)}
        for (size_t k = 1; k < ops.size(); ++k) {
            out += ",";
${p.meta.methods.map((m) => `            if (ops[k] == ${JSON.stringify(m.name)}) { out += lc::call(*obj, &${t.cls}::${m.name}, args[k], -1); continue; }`).join('\n')}
        }
        return out + "]";
    });`
    : `    return lc::run(argv[1], [](const lc::Lines& in) { Solution s; return lc::call(s, &Solution::${t.method}, in, ${t.out}); });`;
  fs.writeFileSync(main, `#include "lc.hpp"\n#include "../solution.cpp"\nint main(int, char** argv) {\n${body}\n}\n`);
  const cxx = cppCompiler(opts.cppCompiler), env = { PATH: path.dirname(cxx) + path.delimiter + process.env.PATH };
  const flags = ['-std=c++23', '-g', opts.debug ? '-O0' : '-O1', '-Wall', '-Wno-unused-variable'];
  const pch = opts.debug ? inc : await cppHeader(root, cxx, flags, env);
  const r = await exec(cxx, [...flags, '-I', pch, '-I', inc, main, '-o', exe, ...(process.platform === 'darwin' ? [] : ['-static'])], { env, timeout: 120000 });
  if (noProgram(r) || oldCompiler(r)) throw setupError('cpp');
  if (r.code) throw Object.assign(new Error('Compile error'), { detail: clean(r.err || r.out) });
  return { cases, cmd: exe, args: [casesFile] };
}
const JAVAC = ['-J-XX:TieredStopAtLevel=1', '-J-XX:+UseSerialGC', '-g', '-proc:none', '--release', '21', '-encoding', 'UTF-8'];
const mtime = (f) => { try { return fs.statSync(f).mtimeMs; } catch { return 0; } };
/** Compiles ListNode, TreeNode and the runner once, then reuses them. */
async function javaHelpers(root) {
  syncHelpers(root);
  const src = fs.readdirSync(path.join(HARNESS, 'java', 'lc')).map((f) => path.join(HARNESS, 'java', 'lc', f));
  const out = path.join(root, 'lc', '.classes'), stamp = path.join(out, 'lc', 'Runner.class');
  if (mtime(stamp) > Math.max(...src.map(mtime))) return out;
  return (await exec('javac', [...JAVAC, '-d', out, ...src])).code ? null : out;
}
/** Precompiled copy of lc.hpp (it pulls in the whole standard library). Falls back to the plain header. */
async function cppHeader(root, cxx, flags, env) {
  const src = path.join(HARNESS, 'cpp', 'lc.hpp'), dir = path.join(root, 'lc', '.cpp'), h = path.join(dir, 'lc.hpp'), gch = h + '.gch';
  if (mtime(gch) > mtime(src)) return dir;
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(src, h);
  const r = await exec(cxx, [...flags, '-x', 'c++-header', h, '-o', gch], { env, timeout: 120000 });
  if (r.code) fs.rmSync(gch, { force: true });
  return dir;
}
/** True when the real method signature does not match the plain input lines (cycles, shared nodes, graph objects). */
function specialShape(p) {
  const m = new RegExp(`(\\S+)\\s+${p.meta.name}\\s*\\(([^)]*)\\)`).exec(p.snippets.java || '');
  if (!m) return false;
  const types = m[2].split(/,(?![^<]*>)/).map((x) => x.trim().replace(/\s+\w+$/, '')).filter(Boolean);
  const nodeLike = (t) => /Node/.test(t);
  return types.length !== p.meta.params.length || nodeLike(m[1]) !== nodeLike(p.meta.return?.type || '') || /\bNode\b/.test([m[1], ...types].join(' ')) || types.some((t, i) => nodeLike(t) !== nodeLike(p.meta.params[i].type));
}
const CPP_TYPES = { integer: 'int', string: 'std::string', boolean: 'bool', double: 'double', long: 'long long', character: 'char', TreeNode: 'TreeNode*', ListNode: 'ListNode*' };
const cppType = (t) => (t.endsWith('[]') ? `std::vector<${cppType(t.slice(0, -2))}>` : /^list<(.*)>$/.test(t) ? `std::vector<${cppType(t.slice(5, -1))}>` : CPP_TYPES[t] || t);
const ctor = (meta) => {
  const ps = meta.constructor?.params || [];
  return ps.map((q, i) => `${cppType(q.type)} c${i}{}; { lc::Reader r(args[0].at(${i})); lc::read(r, c${i}); }`).join(' ') + ` auto obj = std::make_unique<${meta.classname}>(${ps.map((_, i) => 'c' + i).join(', ')});`;
};
const clean = (s) => s.replace(/\r/g, '').split('\n').filter((l) => !/^Note: /.test(l)).slice(0, 40).join('\n').trim();

async function runTests(dir, lang, opts = {}) {
  const b = await build(dir, lang, opts);
  const r = await exec(b.cmd, b.args, { cwd: dir, env: b.env, timeout: opts.timeout || 10000 });
  const results = b.cases.map((c) => ({ ...c, status: r.timedOut ? 'timeout' : 'crash', actual: '', ms: null, log: '' }));
  // An empty list or tree comes back as null; LeetCode writes it as [].
  const p = readProblem(dir), node = !p.meta.classname && /^(ListNode|TreeNode)$/.test(p.meta.return?.type || '');
  let log = [];
  for (const line of r.out.replace(/\r/g, '').split('\n')) {
    const m = /^@@CASE (\d+) ([\d.]+) (OK|ERR) (.*)$/.exec(line);
    if (!m) { log.push(line); continue; }
    const x = results[+m[1]];
    x.ms = +m[2]; x.log = log.join('\n').trim(); log = [];
    if (m[3] === 'ERR') { x.status = 'error'; x.actual = parseJson(m[4]) ?? m[4]; } else { x.actual = node && m[4] === 'null' ? '[]' : m[4]; x.status = judge(x.actual, x.expected); }
  }
  const crash = results.find((x) => x.status === 'crash' || x.status === 'timeout');
  if (crash) { crash.log = log.join('\n').trim(); crash.actual = crash.status === 'timeout' ? 'Time limit exceeded' : clean(r.err) || `The program stopped with exit code ${r.code} (often a bad index, null pointer or stack overflow).`; }
  return { lang, results, stderr: r.err, ok: results.every((x) => ['pass', 'order', 'shown'].includes(x.status)) };
}

const MARK = { pass: 'PASS', order: 'PASS?', shown: 'SHOWN', fail: 'FAIL', error: 'ERROR', crash: 'CRASH', timeout: 'TIMEOUT' };
function report(run) {
  const count = (s) => run.results.filter((x) => x.status === s).length;
  const lines = [`${LANGS[run.lang].label}: ${count('pass') + count('order')} of ${run.results.length} passed`];
  run.results.forEach((x, i) => {
    lines.push('', `${MARK[x.status]}  case ${i + 1}${x.ms != null ? `  ${x.ms.toFixed(2)} ms` : ''}`);
    if (x.status !== 'pass') lines.push(...x.input.map((l) => '  in   ' + (l.length > 300 ? l.slice(0, 300) + '…' : l)), '  want ' + x.expected, '  got  ' + x.actual);
    if (x.status === 'order') lines.push('  Same items in a different order. Fine only if the problem accepts any order.');
    if (x.log) lines.push(...x.log.split('\n').map((l) => '  log  ' + l));
  });
  return lines.join('\n');
}

module.exports = { LANGS, HARNESS, START, END, listProblems, daily, fetchProblem, htmlToText, expectedOutputs, pkg, scaffold, addLanguage, readProblem, problemDir, langOf, submission, readTests, judge, build, runTests, report, gdbPath, cppCompiler, target, exec };
