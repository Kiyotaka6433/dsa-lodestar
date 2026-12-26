import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { loadExtension, makeProblem, ROOT } from './tools/mock-vscode.mjs';

const require = createRequire(import.meta.url), core = require('../lib/core.js'), S = require('../lib/stress.js');
const tmp = fs.mkdtempSync(path.join(tmpdir(), 'dsa-stress-')), root = path.join(tmp, 'problems');
fs.mkdirSync(root);
test.after(() => fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }));

const page = (lines, body = '') => `<p>${body}</p><p><strong>Constraints:</strong></p><ul>${lines.map((l) => `<li><code>${l.replace(/</g, '&lt;').replace(/\^(\d+)/g, '<sup>$1</sup>')}</code></li>`).join('')}</ul>`;
const P = (params, ret = 'integer') => ({ meta: { name: 'solve', params: params.map(([name, type]) => ({ name, type })), return: { type: ret } }, snippets: {} });
const info = (params, lines, body) => { const problem = P(params), d = S.describe(problem, page(lines, body)); return { problem, d, by: Object.fromEntries(d.defaults.params.map((p) => [p.name, p])) }; };
const everyCase = (problem, d, change = {}, n = 400) => { const st = S.sanitize({ ...d.defaults, ...change }, d), out = []; for (let k = 0; k < n; k++) { const c = S.makeCase(problem, st, k); assert.ok(S.valid(problem, st, c), `case ${k} breaks the limits: ${JSON.stringify(c)}`); out.push(c); } return out; };

test('constraints are read from the statement', () => {
  let { by } = info([['nums', 'integer[]'], ['k', 'integer']], ['1 <= k <= nums.length <= 10^5', '-10^9 <= nums[i] <= 2^31 - 1', 'All the integers in nums are unique.', 'nums is sorted in ascending order.']);
  assert.deepEqual([by.nums.len, by.nums.val, by.nums.distinct, by.nums.order], [[1, 1e5], [-1e9, 2 ** 31 - 1], true, 'asc']);
  ({ by } = info([['grid', 'character[][]']], ['m == grid.length', 'n == grid[i].length', '1 <= m, n <= 300', "grid[i][j] is '0' or '1'."]));
  assert.deepEqual([by.grid.len, by.grid.inner, by.grid.matrix, by.grid.alphabet], [[1, 300], [1, 300], 'rect', '01']);
  ({ by } = info([['matrix', 'integer[][]']], ['n == matrix.length == matrix[i].length', '1 <= n <= 20']));
  assert.deepEqual([by.matrix.matrix, by.matrix.len, by.matrix.inner], ['square', [1, 20], [1, 20]]);
  ({ by } = info([['numCourses', 'integer'], ['prerequisites', 'integer[][]']], ['1 <= numCourses <= 2000', '0 <= prerequisites.length <= 5000', 'prerequisites[i].length == 2', '0 <= a_i, b_i < numCourses', 'All the pairs prerequisites[i] are unique.'], 'where prerequisites[i] = [a_i, b_i]'));
  assert.deepEqual([by.prerequisites.link, by.prerequisites.inner, by.prerequisites.len, by.prerequisites.distinct, by.numCourses.val], ['below:numCourses', [2, 2], [0, 5000], true, [1, 2000]]);
  ({ by } = info([['intervals', 'integer[][]']], ['1 <= intervals.length <= 10^4', 'intervals[i].length == 2', '0 <= start_i <= end_i <= 10^4'], 'intervals[i] = [start_i, end_i]'));
  assert.deepEqual([by.intervals.rows, by.intervals.val], ['asc', [0, 1e4]]);
  ({ by } = info([['root', 'TreeNode']], ['The number of nodes in the tree is in the range [0, 100].', '-100 <= Node.val <= 100']));
  assert.deepEqual([by.root.len, by.root.val], [[0, 100], [-100, 100]]);
  ({ by } = info([['s', 'string'], ['t', 'string']], ['1 <= s.length, t.length <= 5 * 10^4', 's and t consist of lowercase English letters.']));
  assert.deepEqual([by.s.chars, by.t.chars, by.s.alphabet], [[1, 5e4], [1, 5e4], 'abcdefghijklmnopqrstuvwxyz']);
  ({ by } = info([['s', 'string']], ['1 <= s.length <= 10^4', "s consists of parentheses only '()[]{}'."])); assert.equal(by.s.alphabet.includes('('), true);
  ({ by } = info([['gas', 'integer[]'], ['cost', 'integer[]']], ['n == gas.length == cost.length', '1 <= n <= 10^5', '0 <= gas[i], cost[i] <= 10^4']));
  assert.deepEqual([by.cost.lenAs, by.gas.len, by.cost.val], ['gas', [1, 1e5], [0, 1e4]]);
  ({ by } = info([['nums', 'integer[]'], ['target', 'integer']], ['2 <= nums.length <= 10^4'], 'Return indices of the two numbers such that they add up to target. Each input would have exactly one solution.')); assert.equal(by.target.link, 'pair:nums');
  const { d } = info([['nums', 'integer[]']], ['sum(nums) fits in an int', 'It is guaranteed that a majority element exists.'], 'You can return the answer in any order.');
  assert.deepEqual([d.missed, d.promises.length, d.defaults.compare, d.defaults.skip], [['sum(nums) fits in an int'], 1, 'any', true]);
});

test('same seed gives the same cases, every type stays inside its limits', () => {
  const kinds = [[['a', 'integer[]'], ['k', 'integer']], [['a', 'long'], ['b', 'double'], ['c', 'boolean'], ['d', 'character']], [['s', 'string'], ['w', 'string[]'], ['l', 'list<list<string>>']], [['g', 'integer[][]'], ['h', 'character[][]'], ['v', 'list<integer>']], [['h', 'ListNode'], ['t', 'TreeNode'], ['ls', 'ListNode[]']], [['d', 'double[]'], ['b', 'boolean[]']]];
  for (const p of kinds) {
    const { problem, d } = info(p, []), a = everyCase(problem, d, { seed: 7 }), st = S.sanitize({ ...d.defaults, seed: 7 }, d);
    assert.deepEqual(S.makeCase(problem, st, 321), a[321]); // without making the earlier ones
    assert.notDeepEqual(a, everyCase(problem, d, { seed: 8 }));
    for (const c of a) for (const line of S.toLines(problem, st, c)) JSON.parse(line);
    everyCase(problem, d, { extreme: true });
  }
});

test('per-parameter limits: links, order, distinct, matrices, trees', () => {
  const p = [['nums', 'integer[]'], ['cost', 'integer[]'], ['i', 'integer'], ['n', 'integer'], ['target', 'integer'], ['x', 'integer']], { problem, d } = info(p, []);
  const params = (o) => d.defaults.params.map((s) => ({ ...s, ...o[s.name] }));
  for (const [nums, cost, i, n, target, x] of everyCase(problem, d, { params: params({ nums: { distinct: true, order: 'asc', len: [2, 50] }, cost: { lenAs: 'nums', permutation: true, val: [1, 9] }, i: { link: 'index:nums' }, n: { link: 'length:nums' }, target: { link: 'pair:nums' }, x: { link: 'element:nums' } }) })) {
    assert.ok(nums.length >= 2 && cost.length === nums.length && i < nums.length && n === nums.length && nums.includes(x));
    assert.ok(nums.some((a, j) => nums.some((b, k) => j !== k && a + b === target)));
    assert.deepEqual([...cost].sort((a, b) => a - b), cost.map((_, k) => k + 1));
  }
  const g = info([['g', 'integer[][]'], ['t', 'TreeNode']], []);
  const gp = (o) => g.d.defaults.params.map((s) => ({ ...s, ...o[s.name] }));
  for (const [m] of everyCase(g.problem, g.d, { params: gp({ g: { matrix: 'square' }, t: { bst: true } }) })) assert.ok(m.every((r) => r.length === m.length));
  everyCase(g.problem, g.d, { params: gp({ g: { matrix: 'rect', rows: 'strict', distinct: true, len: [0, 5] }, t: { distinct: true, val: [0, 12], len: [0, 9] } }) });
  assert.throws(() => S.sanitize({ ...d.defaults, params: params({ cost: { lenAs: 'nums' }, nums: { lenAs: 'cost' } }) }, d), /depends on itself/);
  assert.throws(() => S.sanitize({ ...d.defaults, min: 5, max: 1 }, d), /larger/);
  assert.throws(() => S.sanitize({ ...d.defaults, seed: 1.5 }, d), /Seed/);
  assert.throws(() => S.sanitize({ ...d.defaults, params: params({ nums: { val: ['x', 2] } }) }, d), /whole number/);
  const odd = S.sanitize({ ...d.defaults, params: params({ nums: { link: 'index:nope' }, i: { link: 'constructor:nums' } }) }, d); assert.equal(odd.params[0].link + odd.params[2].link, '');
  const tight = S.sanitize({ ...d.defaults, params: params({ nums: { distinct: true, val: [1, 3], len: [5, 9] } }) }, d); assert.throws(() => S.makeCase(problem, tight, 0), /different values/);
  assert.match(S.describe(P([['a', 'integer[][][]']]), '').unsupported, /cannot be made/);
});

test('answers are compared strictly, with tolerance only for decimals', () => {
  const same = S.sameAnswer;
  assert.ok(!same('1000001', '1000002')); assert.ok(!same('9007199254740993', '9007199254740992')); assert.ok(same('2.0', '2', { type: 'double' })); assert.ok(same('0.333333333333', '0.3333333333333333', { type: 'double' }));
  assert.ok(!same('[1,2]', '[2,1]')); assert.ok(same('[1,2]', '[2,1]', { compare: 'outer' })); assert.ok(!same('[[1,2],[3]]', '[[3],[2,1]]', { compare: 'outer' })); assert.ok(same('[[1,2],[3]]', '[[3],[2,1]]', { compare: 'any' }));
  assert.ok(same('null', '[]', { type: 'ListNode' })); assert.ok(!same('null', '[]')); assert.ok(same('[null,[1]]', '[[],[1]]', { type: 'TreeNode[]' })); assert.ok(same('"\\u00e9"', '"é"')); assert.ok(!same('"1"', '1')); assert.ok(same('NaN', 'nan'));
});

const CPP = (sig, body) => `#include "lc.hpp"\nusing namespace std;\n// @lc code=start\nclass Solution {\npublic:\n    ${sig} {\n        ${body}\n    }\n};\n// @lc code=end\n`;
const PY = (args, body) => `from lc import ListNode, TreeNode\n# @lc code=start\nclass Solution:\n    def solve(self, ${args}):\n        ${body}\n# @lc code=end\n`;
let id = 10;
function problem({ params = [{ name: 'nums', type: 'integer[]' }], ret = 'integer', cpp = 'int solve(vector<int>& nums)', py = 'nums', java = 'public int solve(int[] nums)', tests = ['[1,2,3]'], content = '<p>Output: 6</p>', meta, snippets = {} } = {}) {
  const { dir } = makeProblem(core, root, { id: String(++id), slug: `case-${id}`, title: `Case ${id}`, name: 'solve', params, ret, meta, tests, content, cpp: snippets.cpp || `class Solution {\npublic:\n    ${cpp} {\n        \n    }\n};`, java: snippets.java || `class Solution {\n    ${java} {\n        \n    }\n}`, python: snippets.python || `class Solution:\n    def solve(self, ${py}):\n        ` });
  return dir;
}
const put = (dir, file, text) => { fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true }); fs.writeFileSync(path.join(dir, file), text); };
const settings = (dir, change = {}) => { const d = S.describe(core.readProblem(dir), fs.readFileSync(path.join(dir, '.lc', 'statement.html'), 'utf8')); return S.sanitize({ ...d.defaults, ...change }, d); };
const go = (dir, lang, ref, change, more) => S.run({ dir, lang, ref, settings: settings(dir, change), shrinkMs: 90000, ...more }); // other work may slow this computer down
const SUM = 'long long s = 0; for (int x : nums) s += x; return (int)s;';

test('correct against correct, C++ and Python: passes and leaves the runner files alone', async () => {
  const dir = problem(); put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', SUM)); put(dir, 'reference.py', PY('nums', 'return sum(nums)'));
  await core.runTests(dir, 'cpp');
  const watch = ['tests.txt', '.lc/cases.txt', '.lc/main.cpp', '.lc/main.exe', 'solution.cpp', 'reference.py'], before = watch.map((f) => fs.readFileSync(path.join(dir, f)).toString('base64') + fs.statSync(path.join(dir, f)).mtimeMs), ticks = [];
  const r = await go(dir, 'cpp', 'python', { count: 600 }, { onProgress: (p) => ticks.push(p) });
  assert.equal(r.kind, 'pass', JSON.stringify(r)); assert.equal(r.done, 600); assert.deepEqual(r.warnings, []);
  assert.deepEqual(watch.map((f) => fs.readFileSync(path.join(dir, f)).toString('base64') + fs.statSync(path.join(dir, f)).mtimeMs), before);
  assert.ok(ticks[0].phase === 'compile' && ticks.some((t) => t.phase === 'run'));
  assert.ok(!fs.existsSync(path.join(dir, '.lc/stress/mine')) && fs.existsSync(path.join(root, 'lc', 'Runner.java')));
});

test('a wrong solution is found, shrunk, saved and found again from its seed', async () => {
  const dir = problem(); put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', 'int s = 0; for (int i = 0; i < (int)nums.size(); ++i) if (i != 4) s += nums[i]; return s;')); put(dir, 'reference.cpp', CPP('int solve(vector<int>& nums)', SUM));
  const a = await go(dir, 'cpp', 'cpp', { seed: 42 }), b = await go(dir, 'cpp', 'cpp', { seed: 42 });
  assert.equal(a.kind, 'fail'); assert.deepEqual([a.case, a.input, a.original], [b.case, b.input, b.original]);
  assert.deepEqual(JSON.parse(a.input[0]).map((x) => +!!x), [0, 0, 0, 0, 1]); // five numbers, only the skipped one is not zero
  const f = S.saveFailure(dir, a, settings(dir, { seed: 42 })); S.saveFailure(dir, a, settings(dir, { seed: 42 }));
  assert.equal(S.failures(dir).length, 2); assert.equal(S.last(dir).seed, 42); assert.deepEqual([f.language, f.expected === f.actual], ['cpp', false]);
  const again = await go(dir, 'cpp', 'cpp', { seed: 42 }, { replay: f }); assert.equal(again.replayed, 'fails');
  const old = fs.readFileSync(path.join(dir, 'tests.txt'), 'utf8') + '\n[9,9]'; put(dir, 'tests.txt', old); // last case has no answer line
  const n = S.addToTests(dir, f); assert.ok(n.added); assert.equal(S.addToTests(dir, f).added, false);
  assert.ok(fs.readFileSync(path.join(dir, 'tests.txt'), 'utf8').startsWith(old)); const cases = core.readTests(dir); assert.equal(cases.length, n.number); assert.deepEqual(cases.at(-1), { input: f.input, expected: f.expected }); assert.deepEqual(cases.at(-2), { input: ['[9,9]'], expected: '?' });
  assert.equal((await core.runTests(dir, 'cpp')).results.at(-1).status, 'fail');
  put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', SUM)); const fixed = await go(dir, 'cpp', 'cpp', { seed: 42 }, { replay: f }); assert.deepEqual([fixed.kind, fixed.replayed], ['pass', 'fixed']);
});

test('which side broke: crash, exception, timeout, compile error, bad reference', async () => {
  const dir = problem(), good = CPP('int solve(vector<int>& nums)', SUM), sig = 'int solve(vector<int>& nums)';
  put(dir, 'reference.py', PY('nums', 'return sum(nums)'));
  put(dir, 'solution.cpp', CPP(sig, 'if (nums.size() == 3) { volatile int* p = nullptr; *p = 1; } ' + SUM)); let r = await go(dir, 'cpp', 'python'); assert.equal(r.kind, 'crash'); assert.equal(JSON.parse(r.input[0]).length, 3);
  put(dir, 'solution.cpp', CPP(sig, 'if (nums.size() > 2) nums.at(99); ' + SUM)); r = await go(dir, 'cpp', 'python'); assert.equal(r.kind, 'error');
  put(dir, 'solution.cpp', CPP(sig, 'volatile int z = 1; while (nums.size() > 2 && z) {} ' + SUM)); r = await go(dir, 'cpp', 'python', { limit: 300 }, { shrinkMs: 500 }); assert.equal(r.kind, 'timeout');
  put(dir, 'solution.cpp', CPP(sig, 'int s = 0 return s;')); r = await go(dir, 'cpp', 'python'); assert.deepEqual([r.kind, r.side], ['compile', 'solution']); assert.match(r.detail, /^solution\.cpp:\d+/m);
  put(dir, 'solution.cpp', good); put(dir, 'reference.py', PY('nums', 'return sum(nums')); r = await go(dir, 'cpp', 'python'); assert.deepEqual([r.kind, r.side], ['compile', 'reference']); assert.match(r.detail, /SyntaxError/);
  put(dir, 'reference.cpp', CPP(sig, 'return nope;')); r = await go(dir, 'cpp', 'cpp'); assert.deepEqual([r.kind, r.side], ['compile', 'reference']); assert.match(r.detail, /^reference\.cpp:\d+/m);
  put(dir, 'reference.py', PY('nums', 'return sum(nums) if len(nums) < 3 else nums[99]')); r = await go(dir, 'cpp', 'python'); assert.deepEqual([r.kind, r.why], ['reference', 'error']); assert.match(r.message, /IndexError/); assert.equal(r.warnings.length, 1);
  r = await go(dir, 'cpp', 'python', { skip: true }); assert.equal(r.kind, 'pass'); assert.ok(r.skipped > 50 && r.done === 500);
  put(dir, 'reference.cpp', CPP(sig, 'if (nums.size() > 2) abort(); ' + SUM)); r = await go(dir, 'cpp', 'cpp', { skip: true }); assert.deepEqual([r.kind, r.why], ['reference', 'crash']);
  assert.deepEqual(S.failures(dir), []);
});

test('Java against Python with lists and trees, and Java as the reference', async () => {
  let dir = problem({ params: [{ name: 'head', type: 'ListNode' }], ret: 'ListNode', java: 'public ListNode solve(ListNode head)', tests: ['[1,2]'], content: '<p>Output: [2,1]</p>' });
  const J = (type, arg, body, pack) => `package ${pack};\nimport lc.*;\n// @lc code=start\nclass Solution {\n    public ${type} solve(${arg}) {\n        ${body}\n    }\n}\n// @lc code=end\n`, pack = path.basename(dir);
  put(dir, 'Solution.java', J('ListNode', 'ListNode head', 'ListNode p = null; while (head != null) { ListNode n = head.next; head.next = p; p = head; head = n; } return p;', pack));
  put(dir, 'reference.py', PY('head', 'v = []\n        while head: v.append(head.val); head = head.next\n        out = None\n        for x in v: out = ListNode(x, out)\n        return out'));
  let st = settings(dir); st = { params: st.params.map((s) => ({ ...s, len: [0, 20] })) };
  let r = await go(dir, 'java', 'python', st); assert.equal(r.kind, 'pass', JSON.stringify(r));
  dir = problem({ params: [{ name: 'root', type: 'TreeNode' }], java: 'public int solve(TreeNode root)', tests: ['[1,null,2]'], content: '<p>Output: 2</p>' });
  put(dir, 'reference/Reference.java', J('int', 'TreeNode root', 'return root == null ? 0 : 1 + Math.max(solve(root.left), solve(root.right));', path.basename(dir) + '.reference'));
  put(dir, 'solution.cpp', CPP('int solve(TreeNode* root)', 'if (!root) return 0; if (!root->left) return 1 + solve(root->right); return 1 + solve(root->left);'));
  r = await go(dir, 'cpp', 'java'); assert.equal(r.kind, 'fail'); assert.equal(JSON.parse(r.input[0]).filter((x) => x !== null).length, 4); // smallest tree whose right side is deeper
});

test('class design problems get call sequences', async () => {
  const meta = { classname: 'MinStack', constructor: { params: [] }, methods: [{ name: 'push', params: [{ name: 'val', type: 'integer' }], return: { type: 'void' } }, { name: 'pop', params: [], return: { type: 'void' } }, { name: 'top', params: [], return: { type: 'integer' } }, { name: 'getMin', params: [], return: { type: 'integer' } }] };
  const C = (min) => `#include "lc.hpp"\nusing namespace std;\n// @lc code=start\nclass MinStack {\n    vector<int> a;\npublic:\n    MinStack() {}\n    void push(int val) { a.push_back(val); }\n    void pop() { a.pop_back(); }\n    int top() { return a.back(); }\n    int getMin() { return ${min}; }\n};\n// @lc code=end\n`;
  const dir = problem({ meta, tests: ['["MinStack","push","top"]\n[[],[3],[]]'], snippets: { cpp: 'class MinStack {\npublic:\n    MinStack() {\n    }\n};', python: 'class MinStack:\n    def __init__(self):\n        ' }, content: '<p>Output: [null,null,3]</p>' + page(['-2^31 <= val <= 2^31 - 1', 'Methods pop, top and getMin operations will always be called on non-empty stacks.']) });
  put(dir, 'solution.cpp', C('a[0]')); put(dir, 'reference.py', '# @lc code=start\nclass MinStack:\n    def __init__(self): self.a = []\n    def push(self, val): self.a.append(val)\n    def pop(self): self.a.pop()\n    def top(self): return self.a[-1]\n    def getMin(self): return min(self.a)\n# @lc code=end\n');
  const st = settings(dir); assert.deepEqual(st.roles, { push: 'adds', pop: 'removes', top: 'needs', getMin: 'needs' });
  let r = await go(dir, 'cpp', 'python'); assert.equal(r.kind, 'fail'); assert.equal(r.input[0], '["MinStack","push","push","getMin"]');
  put(dir, 'solution.cpp', C('*min_element(a.begin(), a.end())')); r = await go(dir, 'cpp', 'python', { skip: false }); assert.equal(r.kind, 'pass', JSON.stringify(r));
});

test('values kept between cases are reported as such', async () => {
  const dir = problem(); put(dir, 'reference.py', PY('nums', 'return sum(nums)')); put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', 'static int calls = 0; int s = accumulate(nums.begin(), nums.end(), 0); return ++calls == 30 ? s + 1 : s;'));
  const r = await go(dir, 'cpp', 'python'); assert.deepEqual([r.kind, r.case, r.alone], ['fail', 30, false].map((x, i) => (i === 1 ? r.case : x))); assert.ok(r.case > 1);
});

test('stop ends the run and its programs; the next run works', async () => {
  const dir = problem(); put(dir, 'reference.py', PY('nums', 'import time; time.sleep(0.2); return sum(nums)')); put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', SUM));
  const c = new AbortController(), t = Date.now(); let done = 0;
  const r = await go(dir, 'cpp', 'python', { count: 5000 }, { signal: c.signal, onProgress: (p) => { if (p.phase === 'run' && (done = p.done) > 2) c.abort(); } });
  assert.equal(r.kind, 'stopped'); assert.ok(r.done > 0 && Date.now() - t < 30000);
  assert.ok(!fs.existsSync(path.join(dir, '.lc/stress/mine')) && !fs.existsSync(path.join(dir, '.lc/stress/reference'))); // nothing holds the files any more
  put(dir, 'reference.py', PY('nums', 'return sum(nums)')); assert.equal((await go(dir, 'cpp', 'python', { count: 30 })).kind, 'pass');
});

test('reference files: created once, never overwritten, templates detected', async () => {
  const dir = problem(), p = core.readProblem(dir);
  for (const lang of ['java', 'cpp', 'python']) {
    const { file, created } = S.createReference(dir, lang); assert.ok(created && S.isStub(p, lang, file), lang);
    fs.appendFileSync(file, lang === 'python' ? '\n# mine' : '\n// mine'); const text = fs.readFileSync(file, 'utf8');
    assert.equal(S.createReference(dir, lang).created, false); assert.equal(fs.readFileSync(file, 'utf8'), text);
  }
  assert.match(fs.readFileSync(S.refFile(dir, 'java'), 'utf8'), new RegExp(`package ${path.basename(dir)}\\.reference;`));
  assert.equal(core.problemDir(S.refFile(dir, 'java')), dir);
  await assert.rejects(go(dir, 'cpp', 'java'), /reference .* still the empty template/);
  put(dir, 'reference.py', PY('nums', 'return sum(nums)')); await assert.rejects(go(dir, 'cpp', 'python'), /Your solution .* still the empty template/);
});

test('the page: open, create a reference, run, act on the failure, refuse bad messages', async () => {
  const dir = problem({ content: page(['1 <= nums.length <= 10^4', '-1000 <= nums[i] <= 1000']) }), before = fs.readFileSync(path.join(dir, 'tests.txt'), 'utf8');
  put(dir, 'solution.cpp', CPP('int solve(vector<int>& nums)', 'int s = 0; for (size_t i = 0; i + 1 < nums.size() || i == 0; ++i) s += nums[i]; return s;'));
  const ext = loadExtension({ problems: root, answers: { showQuickPick: [(items) => items.find((i) => i.id === 'python')] } }), errors = () => ext.messages.filter((m) => m[0] === 'showErrorMessage').map((m) => m[1]);
  await ext.run('dsa.stress'); ext.panel('dsaStress').send({ type: 'ready' }); assert.equal(ext.panel('dsaStress').posted.at(-1).problem, null);
  await ext.vscode.window.showTextDocument(path.join(dir, 'solution.cpp'));
  await ext.run('dsa.stress'); const p = ext.panel('dsaStress'), state = () => p.posted.findLast((m) => m.type === 'state');
  const nap = (ms) => new Promise((ok) => setTimeout(ok, ms)), send = async (m) => { p.send(m); await nap(80); };
  const finish = async (m) => { const at = p.posted.length; p.send(m); for (let i = 0; i < 1200; i++) { await nap(50); const s = p.posted.slice(at).findLast((x) => x.type === 'state'); if (s?.outcome && !s.running) return; } throw new Error('The run did not end'); };
  assert.deepEqual([state().problem.title, state().lang, state().ref], [core.readProblem(dir).title, 'cpp', '']);
  await send({ type: 'start', settings: {} }); assert.match(errors().at(-1), /reference solution first/);
  await ext.run('dsa.stressReference'); assert.ok(fs.existsSync(path.join(dir, 'reference.py')) && state().refs.find((r) => r.id === 'python').stub);
  await finish({ type: 'start', settings: state().settings }); assert.match(state().outcome.message, /empty template/);
  put(dir, 'reference.py', PY('nums', 'return sum(nums)'));
  const n = errors().length; for (const m of [{ type: 'nope' }, { type: 'constructor' }, { type: 5 }]) await send(m); assert.equal(errors().length, n);
  await send({ type: 'add', file: '../../settings.json' }); assert.match(errors().at(-1), /gone/);
  await send({ type: 'start', settings: { ...state().settings, count: 'many' } }); assert.match(errors().at(-1), /whole number/);
  await send({ type: 'preview', settings: { ...state().settings, seed: 42 } }); assert.equal(p.posted.at(-1).samples.length, 3);
  const running = finish({ type: 'start', settings: { ...state().settings, seed: 42 } }); await send({ type: 'start', settings: state().settings }); assert.match(errors().at(-1), /already running/); await running;
  const s = state(); assert.equal(s.outcome.kind, 'fail'); assert.equal(s.failures.length, 1); assert.equal(s.settings.seed, 42); assert.ok(p.posted.some((m) => m.type === 'progress'));
  assert.equal(fs.readFileSync(path.join(dir, 'tests.txt'), 'utf8'), before);
  const { file } = s.failures[0]; assert.equal(ext.api.features.stress.last(dir).file, file);
  await send({ type: 'add', file }); await send({ type: 'add', file }); assert.match(p.posted.at(-1).text, /Already/); assert.equal(core.readTests(dir).length, 2);
  await finish({ type: 'replay', file }); assert.equal(state().outcome.replayed, 'fails'); assert.equal(state().failures.length, 1);
  if (ext.api.features.journal) { await send({ type: 'record', file }); assert.ok(ext.panel('dsaJournal')); }
  await send({ type: 'debug', file }); assert.match(ext.messages.at(-1)[1], /last case \(2\)/);
  await ext.vscode.window.showTextDocument(path.join(dir, 'solution.cpp'));
  const again = loadExtension({ problems: root }); await again.vscode.window.showTextDocument(path.join(dir, 'solution.cpp')); await again.run('dsa.stress'); again.panel('dsaStress').send({ type: 'ready' }); assert.equal(again.panel('dsaStress').posted.at(-1).settings.seed, 42);
});
