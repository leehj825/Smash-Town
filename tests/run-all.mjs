// Runs every tests/*.cjs: one build, then several tests at once, each on its own port.
// node tests/run-all.mjs [--jobs=4] [name-filter]
import { execSync, spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const jobs = Number((process.argv.find((a) => a.startsWith('--jobs=')) || '--jobs=4').split('=')[1]);
const filter = process.argv.slice(2).find((a) => !a.startsWith('--'));
const files = readdirSync(resolve(root, 'tests')).filter((f) => f.endsWith('.cjs') && (!filter || f.includes(filter))).sort();
if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'inherit' });
let next = 0, running = 0, failed = [];
const start = Date.now();
await new Promise((done) => {
  const pump = () => {
    if (next >= files.length && running === 0) return done();
    while (running < jobs && next < files.length) {
      const i = next++, f = files[i]; running++;
      const out = [];
      const p = spawn('node', [resolve(root, 'tests', f)], { cwd: root, env: { ...process.env, NO_BUILD: '1', PORT: String(4300 + i) } });
      p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
      p.on('close', (code) => {
        running--;
        const text = Buffer.concat(out).toString();
        const bad = code !== 0 || /^FAIL/m.test(text);
        console.log(`${bad ? 'FAIL' : 'ok  '} ${f}`);
        if (bad) { failed.push(f); console.log(text.split('\n').filter((l) => /FAIL|Error/.test(l)).join('\n')); }
        pump();
      });
    }
  };
  pump();
});
console.log(`${files.length - failed.length}/${files.length} passed in ${Math.round((Date.now() - start) / 1000)}s`);
process.exit(failed.length ? 1 : 0);
