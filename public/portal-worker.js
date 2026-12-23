/* Looks for brand-new wild rooms for Portal Pals in the background, one at a time, with short rests to spare the battery. */
importScripts('/tower-engine.js', '/portal-seeds.js', '/portal-engine.js', '/portal-solver.js');
let on = false;
function look() {
  if (!on) return;
  const t = performance.now(); const [good] = PortalSolver.hunt(1 + Math.floor(Math.random() * 2 ** 31), 1);
  if (good) { on = false; postMessage(good[0]); return; }
  setTimeout(look, 10 + (performance.now() - t) * 0.5);
}
onmessage = (e) => { const was = on; on = e.data; if (on && !was) look(); };
