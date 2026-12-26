// One frame of the film for any moment t. Nothing depends on the previous frame, so preview and MP4 match.
import * as T from './lib/three.module.min.js';
import { Body, sample, solve } from './figure.js';
import { clock } from './gpx.js';
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = u => u * u * (3 - 2 * u);
export const COLOURS = { Brick: '#c9412c', Blue: '#2368b5', Green: '#21805a', Plum: '#8a3f7c' };
const INK = '#16262e', SKY = '#cfe2e4', FIELD = '#b9c79a', CHALK = '#fffdf7', HALF = 1.5, WORLD = 190;

/* the running cycle, from the Shuffle workout app */
const flip = a => [a[0], a[1], -a[2], a[3]], legs = [[.2, -.8, 0, -12], [0, -.835, 0, 0], [-.33, -.74, 0, 20], [-.42, -.42, 0, 25], [0, -.44, 0, 10], [.34, -.6, 0, -5]];
const arms = [[-.2, -.36, .02], [-.08, -.42, .02], [.12, -.36, 0], [.26, -.2, -.02], [.14, -.34, 0], [-.06, -.42, .02]];
const RUN = { lin: 1, fm: 'c', k: legs.map((_, i) => { const j = (i + 3) % 6; return [.115, { p: [0, [.9, .88, .94, .97, .96, .93][i], 0], r: [8, 0, 0], f: legs[i], F: legs[j], h: arms[i], H: flip([...arms[j], 0]).slice(0, 3), sp: [0, 0, [8, 2, -6, -8, -2, 6][i], 0] }]; }) };

export class Film {
  constructor() {
    this.r = new T.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFShadowMap; this.r.setPixelRatio(1);
    this.canvas = document.createElement('canvas'); this.x = this.canvas.getContext('2d');
    const s = this.s = new T.Scene(); s.background = new T.Color(SKY); s.fog = new T.Fog(SKY, 60, 230);
    this.cam = new T.PerspectiveCamera(42, 1, .5, 900);
    s.add(new T.HemisphereLight('#ffffff', '#8f9a78', 1.25));
    const sun = this.sun = new T.DirectionalLight('#fff0d8', 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0006; sun.shadow.normalBias = .04; s.add(sun, sun.target);
    this.runner = new T.Group(); this.body = new Body(); this.runner.add(this.body); this.runner.scale.setScalar(1.55); s.add(this.runner);
    for (const k of ['tho', 'lum']) this.body.seg[k].children.forEach(p => { p.mat = 'pad'; });   // a blue vest
    this.body.traverse(o => o.look?.(false));
    this.colour = COLOURS.Brick; this.size(1080, 1920); this.seconds = 15;
  }
  // The numbers get their own panel on top; the 3D scene fills the rest.
  size(w, h) { this.canvas.width = w; this.canvas.height = h; this.reel = h > w * 1.5; this.panel = this.reel ? 800 : 520; this.r.setSize(w, h - this.panel, false); this.cam.aspect = w / (h - this.panel); this.keep = null; this.cam.updateProjectionMatrix(); if (this.run) this.side(); }
  load(run) {
    this.run = run; this.title = run.name;
    if (this.g) { this.s.remove(this.g); this.g.traverse(o => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose?.(); }); }
    const g = this.g = new T.Group(); this.s.add(g);
    /* route: metres to model units, smoothed so it reads as a track */
    const N = this.N = 900, k = WORLD / run.d, o = run.at(0), cos = Math.cos(o.lat * Math.PI / 180), raw = [], eles = run.high ? run.pts.map(p => p.ele) : [0, 0];
    const lo = eles.reduce((a, b) => Math.min(a, b)), hi = eles.reduce((a, b) => Math.max(a, b)), tall = clamp((hi - lo) / 60, 0, 1) * 8;
    for (let i = 0; i <= N; i++) { const p = run.at(run.d * i / N); raw.push([(p.lon - o.lon) * cos * 111195 * k, run.high ? (p.ele - lo) / Math.max(1, hi - lo) * tall : 0, -(p.lat - o.lat) * 111195 * k]); }
    const w = 7, P = this.P = raw.map((_, i) => { const v = V(); let n = 0; for (let j = Math.max(0, i - w); j <= Math.min(N, i + w); j++) { const f = 1 - Math.abs(i - j) / (w + 1); v.x += raw[j][0] * f; v.y += raw[j][1] * f; v.z += raw[j][2] * f; n += f; } return v.divideScalar(n); });
    P.forEach((p, i) => { p.y += .9 + i / N * .06; });         // a hair of rise, so a lap run twice does not flicker
    const box = new T.Box3().setFromPoints(P); this.mid = box.getCenter(V()); this.box = box;
    const side = P.map((_, i) => { const d = V().subVectors(P[Math.min(N, i + 2)], P[Math.max(0, i - 2)]).setY(0).normalize(); return V(-d.z, 0, d.x); });
    const pos = [], idx = [], info = [];
    P.forEach((p, i) => { for (const [s, y] of [[-1, 0], [1, 0], [-1, 0], [-1, 1], [1, 0], [1, 1]]) { pos.push(p.x + side[i].x * s * HALF, y ? 0 : p.y, p.z + side[i].z * s * HALF); } const q = i / N; info.push(q, 0, 0, q, 1, 0, q, 0, 1, q, 0, 1, q, 1, 1, q, 1, 1); });
    for (let i = 0; i < N; i++) { const a = i * 6, b = a + 6; idx.push(a, a + 1, b, a + 1, b + 1, b, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3, a + 4, a + 5, b + 4, a + 5, b + 5, b + 4); }
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('info', new T.Float32BufferAttribute(info, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const u = this.u = { done: { value: 0 }, hue: { value: new T.Color(this.colour) } };
    const mat = new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide });
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 info;varying vec3 vI;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvI=info;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vI;uniform float done;uniform vec3 hue;').replace('#include <color_fragment>', `#include <color_fragment>
        float ran=step(vI.x,done);vec3 top=mix(vec3(.62,.62,.55),hue,ran);
        float a=vI.y*3.,l=min(abs(a-floor(a+.5)),1.),fw=fwidth(a);
        float line=1.-smoothstep(.035,.035+fw*1.5,l);
        vec3 c=mix(top,vec3(.97),line*(.55+.45*ran));
        diffuseColor.rgb=vI.z>.5?mix(vec3(.50,.50,.44),hue*.6,ran):c;`);
    };
    const track = new T.Mesh(geo, mat); track.castShadow = track.receiveShadow = true; g.add(track);
    const span = Math.max(box.max.x - box.min.x, box.max.z - box.min.z);
    const field = new T.Mesh(new T.CircleGeometry(span * 3 + 260, 64), new T.MeshStandardMaterial({ color: FIELD, roughness: 1 })); field.rotation.x = -Math.PI / 2; field.position.set(this.mid.x, 0, this.mid.z); field.receiveShadow = true; g.add(field);
    /* trees, kept off the track */
    let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, spots = [];
    for (let i = 0; i < 5000 && spots.length < 420; i++) { const c = P[Math.floor(rnd() * (N + 1))], a = rnd() * 6.283, d = 5 + rnd() ** 1.6 * 34, x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d; let near = 1e9; for (let j = 0; j <= N; j += 3) near = Math.min(near, (P[j].x - x) ** 2 + (P[j].z - z) ** 2); if (near > 17) spots.push([x, z, .5 + rnd() * .8]); }
    const crown = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), new T.MeshStandardMaterial({ roughness: 1, flatShading: true }), spots.length), trunk = new T.InstancedMesh(new T.CylinderGeometry(.12, .16, 1.4, 6), new T.MeshStandardMaterial({ color: '#7b6650' }), spots.length), m = new T.Matrix4(), q = new T.Quaternion(), green = ['#7f9d6b', '#93ad74', '#6c8f6d', '#a9b778'];
    spots.forEach(([x, z, h], i) => { crown.setMatrixAt(i, m.compose(V(x, 1.3 * h + .8, z), q.setFromEuler(new T.Euler(0, i, 0)), V(h, h * 1.25, h))); crown.setColorAt(i, new T.Color(green[i % 4])); trunk.setMatrixAt(i, m.compose(V(x, .6, z), q.identity(), V(1, 1, 1))); });
    crown.castShadow = trunk.castShadow = true; g.add(crown, trunk);
    /* kilometre boards */
    const km = Math.floor(run.d / 1000), every = Math.max(1, Math.ceil(km / 14)), best = run.splits.length ? run.splits.reduce((a, b) => Math.min(a, b)) : 0; this.boards = []; this.keep = null;
    for (let i = every; i <= km; i += every) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 224; const x = c.getContext('2d'), sp = run.splits[i - 1], hot = sp === best && km > 1;
      x.fillStyle = hot ? '#ffcf3a' : '#ffffff'; x.beginPath(); x.roundRect(4, 4, 248, 216, 22); x.fill(); x.lineWidth = 8; x.strokeStyle = INK; x.stroke(); x.fillStyle = INK; x.textAlign = 'center';
      x.font = `700 ${sp ? 124 : 160}px "Barlow Condensed"`; x.fillText(i, 128, sp ? 114 : 166); if (sp) { x.font = '700 76px "Barlow Condensed"'; x.fillText(clock(sp), 128, 190); }
      const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; const b = new T.Sprite(new T.SpriteMaterial({ map: tex, fog: false })), n = Math.round(i * 1000 / run.d * N), p = P[n], s = side[n]; b.center.set(.5, 0);
      const post = new T.Mesh(new T.CylinderGeometry(.07, .07, 1, 8), new T.MeshStandardMaterial({ color: INK })), foot = V(p.x + s.x * (HALF + .5), 0, p.z + s.z * (HALF + .5)), high = p.y + 1.6; post.scale.y = high; post.position.copy(foot).setY(high / 2); b.position.copy(foot).setY(high); g.add(b, post); this.boards.push({ b, post, top: b.position, rank: hot ? 2 : i === km ? 1 : 0, at: i * 1000 / run.d });
    }
    this.side();
    /* height strip */
    this.strip = run.high && hi - lo >= 5 ? Array.from({ length: 161 }, (_, i) => (run.at(run.d * i / 160).ele - lo) / (hi - lo)) : null; this.lohi = [lo, hi];
  }
  at(p) { const f = clamp(p) * this.N, i = Math.min(this.N - 1, Math.floor(f)); return this.P[i].clone().lerp(this.P[i + 1], f - i); }
  calm(p, w) { const v = V(); let n = 0; for (let i = -8; i <= 8; i++) { const k = 1 - Math.abs(i) / 9; v.addScaledVector(this.at(p + i / 8 * w), k); n += k; } return v.divideScalar(n); }
  frame(t) {
    const S = this.seconds, start = .5, stop = S - 3.6, u = clamp((t - start) / (stop - start)), p = u < .05 ? u * u / .1 / .95 * 1 : u > .95 ? 1 - (1 - u) ** 2 / .1 / .95 : (u - .025) / .95, out = ease(clamp((t - stop + .5) / 2)), cam = this.cam, run = this.run;
    this.u.done.value = t < start ? 0 : p; this.u.hue.value.set(this.colour);
    const me = this.at(p), nxt = this.at(p + .004), was = this.at(p - .004), dir = V().subVectors(nxt, was);
    this.runner.position.copy(me); this.runner.rotation.set(0, Math.atan2(-dir.z, dir.x), 0);
    const tired = clamp((t - stop) / .3), q = sample(RUN, t * 1.55 * (tired < 1 ? 1 : 0) + .1); this.body.visible = true; solve(this.body, q, RUN);
    /* camera: a slow swing round the runner, then a climb to see the whole route */
    const c = this.calm(p, .02), az = this.turn + 2.6 - t / S * 2.6, el = .74, dist = 15.5;
    const eye = c.clone().add(V(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)).multiplyScalar(dist)), look = c.clone().add(V(0, 1.2, 0));
    if (out) { const end = this.wide(az - out * .25); eye.lerp(end.eye, out); look.lerp(end.look, out); }
    cam.position.copy(eye); cam.lookAt(look); const far = eye.distanceTo(look); this.s.fog.near = far * 2.2; this.s.fog.far = far * 6 + 120;
    const r = 16 + out * Math.max(20, this.box.getSize(V()).length() * .62), sc = this.sun.shadow.camera, mid = c.lerp(this.mid, out); this.sun.target.position.copy(mid); this.sun.position.copy(mid).add(V(-30, 62, 26).multiplyScalar(1 + r / 80)); Object.assign(sc, { left: -r, right: r, top: r, bottom: -r, near: 1, far: 400 }); sc.updateProjectionMatrix();
    const big = 2.1 * (1 + out * Math.max(0, this.wide(az).eye.distanceTo(this.mid) / 34 - 1)); if (out && !this.keep) this.keep = this.room(2.1 * Math.max(1, this.wide(this.turn - .25).eye.distanceTo(this.mid) / 34));
    for (const o of this.boards) { const { b, post, at } = o; const k = clamp((p - at + .012) * 45), h = (k < 1 ? k * (1 + .5 * Math.sin(k * Math.PI)) : 1) * (this.keep?.has(o) || !out ? 1 : Math.max(0, 1 - out * 2.5)); b.visible = post.visible = h > .01; b.scale.set(big * 1.14 * h, big * h, 1); }
    this.r.render(this.s, cam); this.words(p, t, out);
  }
  // The camera spot that shows the whole route from one side, centred on what the lens sees.
  wide(az) {
    const { cam, mid } = this, e = .95, d = V(Math.cos(az) * Math.cos(e), Math.sin(e), Math.sin(az) * Math.cos(e)), rt = V(Math.sin(az), 0, -Math.cos(az)), up = V().crossVectors(d, rt), f = Math.tan(cam.fov * Math.PI / 360);
    let look = mid.clone(), need = 1;
    for (let k = 0; k < 4; k++) {
      const pts = []; for (let i = 0; i <= this.N; i += 6) { const v = V().subVectors(this.P[i], look); pts.push([v.dot(rt), v.dot(up), v.dot(d)]); }
      need = pts.reduce((m, [x, y, z]) => Math.max(m, Math.abs(x) / (f * cam.aspect * .76) + z, Math.abs(y) / (f * .74) + z), 1);
      let l = 9, h = -9, b = 9, t = -9; for (const [x, y, z] of pts) { const q = need - z; l = Math.min(l, x / q); h = Math.max(h, x / q); b = Math.min(b, y / q); t = Math.max(t, y / q); }
      look.addScaledVector(rt, (l + h) / 2 * need).addScaledVector(up, (b + t) / 2 * need);
    }
    look.addScaledVector(up, need * f * .06); return { eye: look.clone().addScaledVector(d, need), look };
  }
  // Finish on the side where the route looks biggest.
  side() { this.turn = Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).map(a => [this.wide(a - .25), a]).reduce((a, b) => a[0].eye.distanceTo(a[0].look) <= b[0].eye.distanceTo(b[0].look) ? a : b)[1]; }
  // Boards that still have room to be read in the last shot. The fastest kilometre goes first.
  room(big) {
    const cam = this.cam.clone(), end = this.wide(this.turn - .25); cam.position.copy(end.eye); cam.lookAt(end.look); cam.updateMatrixWorld(); const taken = [], keep = new Set();
    for (const o of [...this.boards].sort((a, b) => b.rank - a.rank)) { const p = o.top.clone().project(cam), h = big / end.eye.distanceTo(o.top) / Math.tan(cam.fov * Math.PI / 360), w = h * 1.14 / cam.aspect, box = [p.x - w * .56, p.y - h * .1, p.x + w * .56, p.y + h * 1.05]; if (box[3] < 1 && !taken.some(q => box[0] < q[2] && box[2] > q[0] && box[1] < q[3] && box[3] > q[1])) { taken.push(box); keep.add(o); } }
    return keep;
  }
  words(p, t, out) {
    const { x, run } = this, W = this.canvas.width, edge = this.panel, m = 72, top = this.reel ? 210 : 24, km = run.d * p / 1000, now = run.at(run.d * p);
    x.drawImage(this.r.domElement, 0, edge); x.fillStyle = this.colour; x.fillRect(0, 0, W, edge); x.textBaseline = 'alphabetic'; x.textAlign = 'left'; x.fillStyle = CHALK;
    const big = (s, X, Y, z) => { x.font = `700 ${z}px "Barlow Condensed"`; x.fillText(s, X, Y); return x.measureText(s).width; }, small = (s, X, Y, z = 36) => { x.font = `600 ${z}px Barlow`; x.fillText(s, X, Y); };
    x.font = '700 76px "Barlow Condensed"'; let z = 76; while (x.measureText(this.title).width > W - 2 * m && z > 40) x.font = `700 ${--z}px "Barlow Condensed"`;
    x.fillText(this.title, m, top + 60); if (run.date) small(run.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), m, top + 112, 36);
    const w = big(km.toFixed(2), m - 6, top + 312, 236); big('km', m + w + 14, top + 312, 96);
    const facts = []; if (run.timed) facts.push([clock(now.m), 'time'], [clock(p > .999 ? run.time / run.d * 1000 : run.pace(Math.max(200, run.d * p))), p > .999 ? 'average per km' : 'pace per km']);
    if (run.high) facts.push(p > .999 ? [Math.round(run.climb) + ' m', 'climbed'] : [Math.round(now.ele) + ' m', 'height']);
    const cell = (W - 2 * m) / 3; facts.forEach(([a, b], i) => { big(a, m + i * cell, top + 402, 80); small(b, m + i * cell, top + 440, 32); });
    // The hills stand on the edge of the panel and fill in as the run goes.
    if (this.strip && this.reel) {
      const h = 96, hill = to => { x.beginPath(); x.moveTo(0, edge); this.strip.forEach((v, i) => x.lineTo(i / 160 * W, edge - 10 - v * h)); x.lineTo(W, edge); x.closePath(); };
      hill(); x.fillStyle = 'rgba(255,253,247,.3)'; x.fill(); x.save(); x.beginPath(); x.rect(0, edge - h - 20, p * W, h + 20); x.clip(); hill(); x.fillStyle = CHALK; x.fill(); x.restore();
    } else { x.fillStyle = 'rgba(255,253,247,.3)'; x.fillRect(0, edge - 12, W, 12); x.fillStyle = CHALK; x.fillRect(0, edge - 12, W * p, 12); }
  }
}
