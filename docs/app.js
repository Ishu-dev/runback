import { Film, COLOURS } from './film.js';
import { read, clock } from './gpx.js';
import { Muxer, ArrayBufferTarget } from './lib/mp4-muxer.js';
const $ = s => document.querySelector(s), FPS = 30, note = m => { $('#note').textContent = m; };
let film, t = 0, busy = false, held = false, last = 0;
const show = () => { film.frame(t); const v = $('#view'), k = film.canvas; if (v.width !== k.width || v.height !== k.height) { v.width = k.width; v.height = k.height; } v.getContext('2d').drawImage(k, 0, 0); };
function load(text) { const run = read(text); film.load(run); $('#title').value = run.name; t = 0; return run; }
async function open(f) { if (!f || busy) return; note(''); try { const r = load(await f.text()); $('#what').textContent = `${f.name}: ${(r.d / 1000).toFixed(2)} km${r.timed ? ' in ' + clock(r.time) : ', no times in the file'}`; } catch (e) { note(e.message); } }
function tick(now) { if (!busy) { const d = Math.min(.1, (now - last) / 1000); if (!held) { t = (t + d) % (film.seconds + .8); $('#seek').value = Math.min(1, t / film.seconds); } show(); } last = now; requestAnimationFrame(tick); }

async function make() {
  if (!window.VideoEncoder) return note('This browser cannot write video. Use a current Chrome, Edge or Safari.');
  busy = true; $('#make').disabled = true; const { width, height } = film.canvas, total = Math.round(film.seconds * FPS); let bad;
  try {
    let config; for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.42e028']) { const c = { codec, width, height, bitrate: 10e6, framerate: FPS }; if ((await VideoEncoder.isConfigSupported(c)).supported) { config = c; break; } }
    if (!config) throw new Error('This device has no H.264 video writer.');
    const mux = new Muxer({ target: new ArrayBufferTarget(), video: { codec: 'avc', width, height, frameRate: FPS }, fastStart: 'in-memory' });
    const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: e => { bad = e; } }); enc.configure(config);
    for (let i = 0; i < total; i++) {
      if (bad) throw bad; t = i / FPS; show(); const f = new VideoFrame(film.canvas, { timestamp: Math.round(i * 1e6 / FPS), duration: Math.round(1e6 / FPS) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
      while (enc.encodeQueueSize > 4) await new Promise(r => setTimeout(r, 2));
      if (i % 6 === 0) { note(`Making the video: ${Math.round(i / total * 100)}%. Keep this tab open.`); await new Promise(r => setTimeout(r)); }
    }
    await enc.flush(); if (bad) throw bad; mux.finalize();
    const name = (film.title.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').toLowerCase() || 'run') + '.mp4', file = new File([mux.target.buffer], name, { type: 'video/mp4' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name, textContent: 'Save it again' }); a.click();
    note(`Saved ${name}, ${(file.size / 1e6).toFixed(1)} MB. It has no sound: add music in Instagram. `); $('#note').append(a);
  } catch (e) { note('The video could not be made: ' + e.message); }
  busy = false; $('#make').disabled = false;
}

try { film = new Film(); } catch { note('This browser cannot draw 3D. Turn on graphics acceleration or try another browser.'); }
if (film) {
  await Promise.all(['700 90px "Barlow Condensed"', '600 40px Barlow'].map(f => document.fonts.load(f)));
  $('#colours').innerHTML = Object.entries(COLOURS).map(([n, c]) => `<button type="button" style="background:${c}" data-c="${c}" aria-label="${n}" aria-pressed="${c === film.colour}"></button>`).join('');
  $('#colours').onclick = e => { const c = e.target.dataset.c; if (!c || busy) return; film.colour = c; document.querySelectorAll('#colours button').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === c)); };
  $('#file').onchange = e => open(e.target.files[0]); $('#title').oninput = e => { film.title = e.target.value; };
  $('#shape').onchange = e => { if (!busy) film.size(...e.target.value.split('x').map(Number)); }; $('#long').onchange = e => { if (!busy) { film.seconds = +e.target.value; t = 0; } };
  $('#seek').oninput = e => { held = true; t = e.target.value * (film.seconds - .001); }; $('#seek').onchange = () => { held = false; };
  $('#make').onclick = make; const d = $('#drop');
  addEventListener('dragover', e => { e.preventDefault(); d.classList.add('over'); }); addEventListener('dragleave', () => d.classList.remove('over')); addEventListener('drop', e => { e.preventDefault(); d.classList.remove('over'); open(e.dataTransfer.files[0]); });
  try { load(await (await fetch('sample.gpx')).text()); } catch (e) { note(e.message); }
  window.runback = { film, at: s => { held = true; t = s; show(); } };
  requestAnimationFrame(tick);
}
