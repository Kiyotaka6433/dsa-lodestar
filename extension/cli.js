// Command-line version of the local judge.
//   node cli.js open <slug> [java|cpp|python]     node cli.js run <problem folder> [java|cpp|python]
'use strict';
const path = require('path');
const core = require('./lib/core');
const ROOT = process.env.DSA_PROBLEMS || path.join(__dirname, '..', 'problems');
(async () => {
  const [cmd, what, lang = 'java'] = process.argv.slice(2);
  if (cmd === 'open') console.log(core.scaffold(ROOT, await core.fetchProblem(what), lang).file);
  else if (cmd === 'run') {
    const run = await core.runTests(path.resolve(what), lang);
    console.log(core.report(run));
    process.exitCode = run.ok ? 0 : 1;
  } else console.log('usage: open <slug> [lang] | run <folder> [lang]');
})().catch((e) => { console.error(e.message + (e.detail ? '\n' + e.detail : '')); process.exitCode = 2; });
