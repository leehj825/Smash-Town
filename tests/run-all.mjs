// Runs every tests/*.cjs: one build, then several tests at once, each on its own port.
// node tests/run-all.mjs [--jobs=4] [name-filter]
// A file that fails is run once more on its own: the browser draws in software, so several at once can starve one of them. It is reported.
import { execSync, spawn } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const jobs = Number((process.argv.find((a) => a.startsWith('--jobs=')) || '--jobs=4').split('=')[1]);
const filter = process.argv.slice(2).find((a) => !a.startsWith('--'));
const files = readdirSync(resolve(root, 'tests')).filter((f) => f.endsWith('.cjs') && (!filter || f.includes(filter))).sort();
if (!process.env.NO_BUILD) execSync('npm run build', { cwd: root, stdio: 'inherit' });
let next = 0;
const failed = [];
const start = Date.now();
/** Run one test file; true when it passed. */
const run = (f, port) => new Promise((done) => {
  const out = [];
  const p = spawn('node', [resolve(root, 'tests', f)], { cwd: root, env: { ...process.env, NO_BUILD: '1', PORT: String(port) } });
  p.stdout.on('data', (d) => out.push(d)); p.stderr.on('data', (d) => out.push(d));
  p.on('close', (code) => {
    const text = Buffer.concat(out).toString();
    const bad = code !== 0 || /^FAIL/m.test(text);
    console.log(`${bad ? 'FAIL' : 'ok  '} ${f}`);
    if (bad) console.log(text.split('\n').filter((l) => /FAIL|Error/.test(l)).join('\n'));
    done(!bad);
  });
});
const worker = async () => {
  while (next < files.length) {
    const i = next++;
    if (!(await run(files[i], 4300 + i))) failed.push(files[i]);
  }
};
await Promise.all(Array.from({ length: jobs }, worker));
const flaky = [];
for (const f of [...failed]) {
  console.log(`again, on its own: ${f}`);
  if (await run(f, 4300 + files.indexOf(f))) { flaky.push(f); failed.splice(failed.indexOf(f), 1); }
}
if (flaky.length) console.log(`passed only on their own: ${flaky.join(' ')}`);
console.log(`${files.length - failed.length}/${files.length} passed in ${Math.round((Date.now() - start) / 1000)}s`);
process.exit(failed.length ? 1 : 0);
