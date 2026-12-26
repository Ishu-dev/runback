// Reads a GPX or TCX file in the browser and works out the numbers.
const R = Math.PI / 180;
export function metres(a, b) {
  const x = (b.lon - a.lon) * R * Math.cos((a.lat + b.lat) / 2 * R), y = (b.lat - a.lat) * R;
  return 6371000 * Math.hypot(x, y);
}
export function read(text) {
  const doc = new DOMParser().parseFromString(text, 'text/xml');
  if (doc.querySelector('parsererror')) throw new Error('That file is not a GPX or TCX file.');
  const all = (n, t) => [...n.getElementsByTagNameNS('*', t)], one = (n, t) => all(n, t)[0]?.textContent;
  let pts = all(doc, 'trkpt').map(p => ({ lat: +p.getAttribute('lat'), lon: +p.getAttribute('lon'), ele: parseFloat(one(p, 'ele')), t: Date.parse(one(p, 'time')) / 1000, hr: parseFloat(one(p, 'hr')) }));
  if (!pts.length) pts = all(doc, 'Trackpoint').map(p => ({ lat: parseFloat(one(p, 'LatitudeDegrees')), lon: parseFloat(one(p, 'LongitudeDegrees')), ele: parseFloat(one(p, 'AltitudeMeters')), t: Date.parse(one(p, 'Time')) / 1000, hr: parseFloat(one(all(p, 'HeartRateBpm')[0] || p, 'Value')) }));
  pts = pts.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180);
  if (pts.length < 10) throw new Error('No route in that file. A treadmill run has no map to draw.');
  const name = all(doc, 'trk').length ? one(all(doc, 'trk')[0], 'name') : '';
  return measure(pts, (name || 'My run').trim().slice(0, 40));
}
function measure(pts, name) {
  const timed = pts.every(p => Number.isFinite(p.t)) && pts.at(-1).t > pts[0].t, high = pts.every(p => Number.isFinite(p.ele));
  let d = 0, move = 0; pts[0].d = 0; pts[0].m = 0;
  for (let i = 1; i < pts.length; i++) {
    const s = metres(pts[i - 1], pts[i]), dt = timed ? pts[i].t - pts[i - 1].t : 0;
    // A long gap with almost no movement is a stop at a light, not running.
    if (dt > 0 && !(s / dt < .5 && dt >= 1)) move += dt;
    d += s; pts[i].d = d; pts[i].m = move;
  }
  if (d < 200) throw new Error('That route is under 200 metres. Pick a longer one.');
  if (high) { const e = pts.map(p => p.ele), w = 3; pts.forEach((p, i) => { const s = e.slice(Math.max(0, i - w), i + w + 1); p.ele = s.reduce((a, b) => a + b) / s.length; }); }
  let climb = 0; if (high) { let low = pts[0].ele, top = low; for (const p of pts) { if (p.ele > top) top = p.ele; if (p.ele < top - 2) { climb += Math.max(0, top - low); low = top = p.ele; } if (p.ele < low && top - low < 2) low = top = p.ele; } climb += Math.max(0, top - low); }
  const at = x => { x = Math.min(d, Math.max(0, x)); let a = 0, b = pts.length - 1; while (b - a > 1) { const m = (a + b) >> 1; pts[m].d <= x ? a = m : b = m; } const p = pts[a], q = pts[b], u = (x - p.d) / (q.d - p.d || 1), mix = k => p[k] + (q[k] - p[k]) * u; return { lat: mix('lat'), lon: mix('lon'), ele: mix('ele'), m: mix('m'), hr: mix('hr'), d: x }; };
  const splits = []; if (timed) for (let k = 1; k * 1000 <= d; k++) splits.push(at(k * 1000).m - at((k - 1) * 1000).m);
  return { name, pts, d, time: move, timed, high, climb, at, splits, date: timed ? new Date(pts[0].t * 1000) : null, pace: x => { const a = at(x - 150), b = at(x + 150); return (b.m - a.m) / (b.d - a.d) * 1000; } };
}
export const clock = s => { s = Math.round(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
