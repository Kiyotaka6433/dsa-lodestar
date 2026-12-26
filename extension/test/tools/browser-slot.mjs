// At most two headless browsers at the same time on this PC, whoever starts them. A slot whose owner has ended is free again.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
export async function browserSlot(slots = 2) {
  for (;;) {
    for (let i = 0; i < slots; i++) {
      const file = path.join(tmpdir(), 'dsa-browser-slot-' + i);
      try { mkdirSync(path.dirname(file), { recursive: true }); writeFileSync(file, String(process.pid), { flag: 'wx' }); } catch {
        let owner = 0;
        try { owner = Number(readFileSync(file, 'utf8')); } catch { continue; }
        if (owner && !alive(owner)) rmSync(file, { force: true });
        continue;
      }
      const free = () => { try { if (readFileSync(file, 'utf8') === String(process.pid)) rmSync(file, { force: true }); } catch { /* already free */ } };
      process.on('exit', free);
      return free;
    }
    await new Promise((ok) => setTimeout(ok, 300 + Math.random() * 400));
  }
}
