// Runs every section of unit.js in its own process, four at a time: node test/run.js
// (node test/unit.js still runs them one after the other; node test/run.js Tied runs only sections with that name.)
const fs = require('fs'); const path = require('path'); const Module = require('module'); const { spawn } = require('child_process');
const file = path.join(__dirname, 'unit.js'); const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const [head, ...parts] = text.split(/^(?=\/\/ ---------- )/m);
const last = parts.pop(); const cut = last.indexOf('\nPromise.all(pending)'); parts.push(last.slice(0, cut));
const foot = '\nPromise.all(pending).catch((e) => { console.error(e); process.exit(1); });\n';

if (process.env.SECTION) {
  const m = new Module(file, null); m.filename = file; m.paths = Module._nodeModulePaths(__dirname); m._compile(head + parts[Number(process.env.SECTION)] + foot, file);
} else {
  const want = process.argv[2]; const list = parts.map((p, i) => ({ i, name: p.split('\n')[0].slice(14) })).filter((p) => !want || p.name.toLowerCase().includes(want.toLowerCase()));
  // The slow ones (random levels played by a solver) first, so four at a time finish together
  const heavy = ['Two Worlds', 'Flood', 'Tied', 'Monster', 'Jungle', 'Rooftop', 'Prison', 'Starlight', 'Lights', 'Portal', 'Kitchen']; const rank = (p) => { const k = heavy.findIndex((h) => p.name.includes(h)); return k < 0 ? 99 : k; }; list.sort((a, b) => rank(a) - rank(b));
  let bad = 0; let left = list.length; const t0 = Date.now();
  const next = () => {
    const p = list.shift(); if (!p) return; const t = Date.now(); let out = '';
    const c = spawn(process.execPath, [__filename], { env: { ...process.env, SECTION: String(p.i) } });
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    c.on('close', (code) => { if (code) bad++; console.log(`${code ? `✗ ${p.name}\n` : ''}${out.trim()} (${((Date.now() - t) / 1000).toFixed(1)}s)`); if (--left) next(); else { console.log(bad ? `\n${bad} sections FAILED.` : `\nAll unit tests passed in ${((Date.now() - t0) / 1000).toFixed(0)}s.`); process.exitCode = bad ? 1 : 0; } });
  };
  for (let k = 0; k < 4; k++) next();
}
