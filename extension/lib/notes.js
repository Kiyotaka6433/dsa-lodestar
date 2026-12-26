// Read-only access to the existing DSA notes, plus one new note per LeetCode problem.
'use strict';
const fs = require('fs');
const path = require('path');

// LeetCode tag -> words to look for in note file names.
const TAG_WORDS = {
  'array': ['prefix sum', 'difference array'], 'hash-table': ['hash table', 'hash tables'], 'string': ['strings', 'string hashing'], 'string-matching': ['prefix function', 'knuth', 'z-function', 'rabin'],
  'binary-search': ['binary search cp', 'binary search', 'ternary search'], 'two-pointers': ['two pointers', 'tortoise and hare'], 'sliding-window': ['sliding window', 'minimum stack minimum queue'],
  'sorting': ['sorting and searching', 'merge sort', 'quicksort', 'heapsort'], 'merge-sort': ['merge sort', 'mergesort'], 'counting-sort': ['counting sort'], 'quickselect': ['quicksort', 'order statistic'],
  'heap-priority-queue': ['heap data structure', 'priority queues'], 'stack': ['minimum stack'], 'monotonic-stack': ['minimum stack'], 'monotonic-queue': ['minimum stack'], 'queue': ['minimum stack'],
  'linked-list': ['tortoise and hare', 'linked list'], 'tree': ['binary search tree', 'lowest common ancestor'], 'binary-tree': ['binary search tree', 'lowest common ancestor'], 'binary-search-tree': ['binary search tree', 'treap'], 'trie': ['trie'],
  'graph': ['graphs', 'breadth-first', 'depth first'], 'breadth-first-search': ['breadth-first', '0-1 bfs'], 'depth-first-search': ['depth first'], 'shortest-path': ['dijkstra', 'bellman-ford', 'floyd-warshall'], 'topological-sort': ['topological sort'],
  'union-find': ['disjoint set'], 'minimum-spanning-tree': ['minimum spanning tree'], 'strongly-connected-component': ['strongly connected'], 'eulerian-circuit': ['eulerian'],
  'dynamic-programming': ['dynamic programming', 'knapsack', 'longest increasing'], 'bitmask': ['bitmask', 'submask'], 'greedy': ['greedy'], 'divide-and-conquer': ['divide-and-conquer', 'master theorem'], 'backtracking': ['backtracking'],
  'segment-tree': ['segment tree'], 'binary-indexed-tree': ['fenwick'], 'math': ['number theory', 'binary exponentiation'], 'combinatorics': ['combinatorics', 'catalan', 'inclusion-exclusion'], 'game-theory': ['sprague', 'games'], 'geometry': ['geometry', 'convex hull']
};
const SKIP = new Set(['Archive', 'Flashcards', '.trash', '.obsidian']);

function files(root, all = false) {
  const out = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) { if (all || !SKIP.has(e.name)) walk(path.join(dir, e.name)); } else if (e.name.endsWith('.md')) out.push(path.join(dir, e.name));
    }
  };
  if (fs.existsSync(root)) walk(root);
  return out;
}
const title = (f) => path.basename(f, '.md');

function related(root, tags, max = 8) {
  const all = files(root).filter((f) => !f.includes(`${path.sep}LeetCode${path.sep}`)), hits = [];
  for (const t of tags) for (const w of TAG_WORDS[t.slug] || [t.name.toLowerCase()]) for (const f of all) if (title(f).toLowerCase().includes(w) && !(t.slug === 'binary-search' && /tree/i.test(title(f))) && !hits.some((h) => title(h) === title(f))) hits.push(f);
  return hits.slice(0, max);
}

const cache = new Map();
function lines(f) {
  const m = fs.statSync(f).mtimeMs, c = cache.get(f);
  if (c && c.m === m) return c.lines;
  const v = fs.readFileSync(f, 'utf8').split(/\r?\n/);
  cache.set(f, { m, lines: v });
  return v;
}
/** Every word must appear in the line or the title. Title matches come first. */
function search(root, query, max = 80) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const titles = [], body = [];
  for (const f of files(root)) {
    const t = title(f).toLowerCase();
    if (words.every((w) => t.includes(w))) titles.push({ file: f, line: 0, text: '' });
    let n = 0;
    for (const [i, l] of lines(f).entries()) {
      const s = l.toLowerCase();
      if (words.every((w) => s.includes(w)) && n++ < 4) body.push({ file: f, line: i, text: l.trim().slice(0, 160) });
    }
    if (body.length > max * 3) break;
  }
  return [...titles, ...body].slice(0, max);
}

const safe = (s) => s.replace(/[\\/:*?"<>|#^[\]]/g, ' ').replace(/\s+/g, ' ').trim();
const notePath = (root, p) => path.join(root, 'LeetCode', `${/^\d+$/.test(p.id) ? p.id.padStart(4, '0') : safe(p.id)} ${safe(p.title)}.md`);
/** Creates the note only when it does not exist. The 'wx' flag makes overwriting impossible. */
function ensureNote(root, p, { code = '', lang = '', today }) {
  if (!fs.existsSync(root)) throw new Error(`The notes folder does not exist: ${root}`);
  const f = notePath(root, p);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const links = related(root, p.tags).map((x) => `- [[${title(x)}]]`).join('\n') || '- ';
  const text = `---
leetcode: ${JSON.stringify(p.id)}
difficulty: ${p.difficulty}
tags: [leetcode, ${p.difficulty.toLowerCase()}, ${p.tags.map((t) => t.slug).join(', ')}]
created: ${today}
---
# ${p.id}. ${p.title}

[Open on LeetCode](${p.url})

## Pattern


## Key idea


## Mistakes I made


## Complexity
- Time:
- Space:

## Code
\`\`\`${lang}
${code.trim()}
\`\`\`

## Related notes
${links}
`;
  try { fs.writeFileSync(f, text, { flag: 'wx' }); return { file: f, created: true }; } catch (e) { if (e.code !== 'EEXIST') throw e; return { file: f, created: false }; }
}
module.exports = { files, title, related, search, notePath, ensureNote };
