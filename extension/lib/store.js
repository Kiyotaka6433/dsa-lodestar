// Small JSON files next to the problems. Writes are atomic, and an unreadable file is never overwritten.
'use strict';
const fs = require('fs');

function read(file, fallback) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { if (e.code === 'ENOENT') return structuredClone(fallback); throw e; }
  let data;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { data = null; }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error(`${file} is damaged, so nothing was changed. Fix or rename that file, then try again.`);
  return data;
}
function write(file, data) {
  fs.mkdirSync(require('path').dirname(file), { recursive: true }); // the first use may come before any problem
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 1));
  try { fs.renameSync(tmp, file); } catch (e) {
    // Windows can briefly lock the target (sync or antivirus).
    try { fs.copyFileSync(tmp, file); } finally { fs.rmSync(tmp, { force: true }); }
  }
}
/** Reads, lets fn change the data in place, then saves. Returns whatever fn returns. */
function update(file, fallback, fn) {
  const data = read(file, fallback), out = fn(data);
  write(file, data);
  return out;
}
module.exports = { read, write, update };
