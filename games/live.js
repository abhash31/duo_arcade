// Checks a position update from one browser before it is passed on to the other (see public/partner.js).
const num = (v, max) => (Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : 0);
function clean(data) {
  const p = data && data.p;
  if (!Array.isArray(p) || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
  const out = { p: [p[0], p[1], num(p[2], 7) & 7, num(p[3], 20), num(p[4], 20), num(p[5], 1), num(p[6], 1)] };
  if (Array.isArray(data.n)) out.n = [0, 1, 2].map((i) => num(data.n[i], 1e12));
  return out;
}
module.exports = { clean };
