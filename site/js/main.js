import * as THREE from 'three';
import { ll, clamp, lerp, Builder, BOX } from './util.js';
import { setAniso } from './tex.js';
import { buildCity } from './city.js';
import { buildLandmarks } from './landmarks.js';
import { buildSky } from './sky.js';
import { buildLife } from './life.js';
import { makeAudio } from './audio.js';
import { PLACES, SOURCES } from './places.js';
import { i18n, t, mapName, placeText, loadingKB, applyStatic, toggleLang } from './i18n.js';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, coarse = matchMedia('(pointer:coarse)').matches;
let barText = 'Loading the map'; const showBar = () => { $('#bar span').textContent = t(barText); };
const onLang = []; applyStatic(); showBar();
$$('.lang').forEach(b => b.addEventListener('click', () => { toggleLang(); showBar(); onLang.forEach(f => f()); }));
const step = async (p, s) => { $('#bar').style.setProperty('--p', p); barText = s; showBar(); await new Promise(r => setTimeout(r, 16)); };
const fail = m => { barText = m; showBar(); };

async function loadCity() {
  const res = await fetch('city.json'); if (!res.ok) throw new Error('city ' + res.status);
  const rd = res.body?.getReader(); if (!rd) return res.json(); const parts = []; let n = 0;
  for (; ;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; await step(Math.min(.09, n / 5e7), loadingKB(n / 1024 | 0)); }
  return JSON.parse(await new Blob(parts).text());
}

async function boot() {
  const canvas = $('#c'); let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch { return fail('This browser cannot show 3D (WebGL is unavailable). Try another browser or turn on hardware acceleration.'); }
  let ratio = Math.min(devicePixelRatio, coarse ? 1.5 : 2); renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; setAniso(renderer.capabilities.getMaxAnisotropy());
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(66, 1, .08, 12000); cam.rotation.order = 'YXZ'; scene.add(cam);
  const size = () => { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = cam.aspect < .8 ? 78 : 66; cam.updateProjectionMatrix(); }; addEventListener('resize', size); size();
  const data = await loadCity();
  await Promise.race([Promise.all(['900 40px Lato', '700 40px Lato', '400 40px Lato'].map(f => document.fonts.load(f, 'Zażółć gęślą jaźń'))).catch(() => { }), new Promise(r => setTimeout(r, 5000))]);
  const city = await buildCity(scene, data, step);
  await step(.84, 'Building the landmarks'); const L = buildLandmarks(scene, city);
  const sky = buildSky(scene, renderer, city);
  await step(.9, 'Planting trees, lighting lamps, starting the trams'); const life = buildLife(scene, city, L, sky);
  const bike = makeBike(); scene.add(bike.g);
  sky.apply('day', 'clear'); const audio = makeAudio(); sky.onBoom = d => audio.boom(d);

  // ---------- places
  const places = PLACES.map(p => { const [x, z] = p.l && L[p.l] || ll(...p.at); return { ...p, x, z }; });
  const notPath = s => !['path', 'footway', 'track'].includes(s.data.c);
  const sees = (x, z, tx, tz, stop) => { const d = Math.hypot(tx - x, tz - z); let n = 0; for (let s = 4; s < d - stop; s += 4) if (city.blocked(x + (tx - x) * s / d, z + (tz - z) * s / d)) n++; return n; };
  const spotFor = (x, z, want = 30) => { // a road point near the place, looking at it
    let best = null, bs = 1e9; for (let r = 0; r < 260; r += 14) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = city.grid.near(x + Math.sin(a) * r, z + Math.cos(a) * r, 40, notPath); if (!q || city.blocked(q.x, q.z)) continue; const d = Math.hypot(q.x - x, q.z - z), south = (q.z - z) / (d || 1); let s = Math.abs(d - want) - south * 22 + (d < want * .45 ? 60 : 0); if (s < bs) s += Math.min(20, sees(q.x, q.z, x, z, want * .5)) * 16; if (s < bs) { bs = s; best = q; } } return best || { x, z: z + want, dx: 0, dz: -1 };
  };

  // ---------- state
  const S = { mode: 'intro', x: 0, z: 0, h: 0, v: 0, st: 0, ly: 0, lp: 0, fx: 0, fy: 160, fz: 0, fh: 0, fp: -.3, tour: 0, tt: 0, seen: null, bob: 0 };
  const keys = new Set(), focus = new THREE.Vector3(); window.warsaw = { S, city, L, life, sky, cam, renderer, scene, places };
  const KEYS = { ride: [['W', 'pedal'], ['A', ''], ['D', 'steer'], ['S', 'brake'], ['Shift', 'faster'], ['Space', 'bell']], fly: [['W', 'forward'], ['A', ''], ['D', 'steer'], ['E', ''], ['Q', 'up, down'], ['Shift', 'faster']], train: [['Drag', 'look around']], tour: [['→', 'next place']] };
  const showKeys = () => { $('#keys').innerHTML = (KEYS[S.mode] || []).map(([k, s]) => `<span style="white-space:nowrap"><kbd>${t(k)}</kbd>${t(s)}</span>`).join(' '); };
  const press = (sel, f) => $$(sel).forEach(b => b.setAttribute('aria-pressed', f(b)));
  let shown = null; const card = q => { const c = $('#card'); shown = q; if (!q) { c.classList.remove('on'); return; } const p = placeText(q); c.querySelector('h2').textContent = p.n; c.querySelector('p').textContent = p.t; c.querySelector('small').textContent = p.approx ? t('Note: ') + p.approx : ''; c.querySelector('small').hidden = !p.approx; c.classList.add('on'); };
  const fade = f => { $('#shade').style.opacity = 1; setTimeout(() => { try { f(); } finally { $('#shade').style.opacity = 0; } }, calm ? 0 : 330); };
  const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
  const rideTo = p => { rideAt(p); life.clear(S.x, S.z); };
  const rideAt = p => { if (L[p.view]) { [S.x, S.z, S.h, S.lp = 0] = L[p.view]; S.v = 0; S.ly = 0; S.look = performance.now() + 6000; return; } if (p.road) { const q = city.grid.near(p.x, p.z, 60, s => s.data.n === p.road); if (q) { const w = q.data.w / 2 - (p.side ? -1.5 : 3.4); S.h = Math.atan2(q.dx, q.dz); S.x = q.x - Math.cos(S.h) * w; S.z = q.z + Math.sin(S.h) * w; if (p.side) { let b = null; for (const s of city.streams) for (let i = 0; i < s.length; i += 2) { const d = Math.hypot(s[i] - q.x, s[i + 1] - q.z), k = Math.abs(d - 45); if (d > 25 && (!b || k < b[2])) b = [s[i], s[i + 1], k]; } if (b) { S.h = Math.atan2(b[0] - q.x, b[1] - q.z); const o = q.data.w / 2 + 2; S.x = q.x + Math.sin(S.h) * o; S.z = q.z + Math.cos(S.h) * o; } } S.v = 0; S.ly = S.lp = 0; return; } } const q = spotFor(p.x, p.z, p.want || p.d), w = q.data?.major ? q.data.w / 2 - 1.3 : 0, ql = Math.hypot(q.dx, q.dz) || 1; S.x = q.x - q.dz / ql * w; S.z = q.z + q.dx / ql * w; S.h = face(q.x, q.z, p.x, p.z); S.v = 0; S.ly = S.lp = 0; };
  const flyTo = p => { const a = p.fa ?? .5; S.fx = p.x + Math.sin(a) * p.d * 1.9; S.fz = p.z + Math.cos(a) * p.d * 1.9; S.fy = p.d * 1.05; S.fh = face(S.fx, S.fz, p.x, p.z); S.fp = -.42; };
  function setMode(m, keep) {
    audio.start(); const prev = S.mode;
    fade(() => {
      S.mode = m; $('#start').classList.add('off'); $('#hud').classList.add('on'); press('#modes button', b => b.dataset.mode === m); bike.g.visible = m === 'ride'; card(null); S.seen = null; S.ly = S.lp = 0;
      if (m === 'ride' && !keep) { if (prev === 'fly') { const q = city.grid.near(S.fx, S.fz, 400, notPath); if (q) { S.h = Math.atan2(q.dx, q.dz); const w = Math.max(0, q.data.w / 2 - 1.3); S.x = q.x - Math.cos(S.h) * w; S.z = q.z + Math.sin(S.h) * w; S.v = 0; } } else if (prev === 'intro' || prev === 'train' || prev === 'tour') startRide(); }
      if (m === 'fly' && !keep) { if (prev === 'ride') { S.fx = S.x; S.fz = S.z; S.fy = 45; S.fh = S.h; S.fp = -.25; } else { const p = places[0]; S.fx = p.x - 420; S.fz = p.z + 620; S.fy = 150; S.fh = face(S.fx, S.fz, p.x + 160, p.z + 60); S.fp = -.26; } }
      if (m === 'train') { line = life.nextTram(RIDE); S.h2 = undefined; } if (m === 'tour') { S.tour = -1; nextStop(); }
      showKeys(); $('#sp').style.visibility = m === 'tour' ? 'hidden' : ''; $('#pad').style.display = m === 'ride' || m === 'fly' ? '' : 'none'; $('#pad').classList.toggle('fly', m === 'fly'); for (const [k, ride, fly] of [['KeyS', 'Brake', 'Back'], ['KeyW', 'Pedal', 'Go']]) { const b = $(`#pad [data-k=${k}]`); b.dataset.t = m === 'fly' ? fly : ride; b.textContent = t(b.dataset.t); } canvas.focus();
    });
  }
  const startRide = () => { const [x, z] = L.start, q = city.grid.near(x, z, 200, s => /^Krakowskie Przed/.test(s.data.n)) || { x, z, dx: 0, dz: -1 }; let h = Math.atan2(q.dx, q.dz); if (Math.cos(h) > 0) h += Math.PI; const w = q.data ? q.data.w / 2 - 1 : 0; S.x = q.x - Math.cos(h) * w; S.z = q.z + Math.sin(h) * w; S.h = h; S.v = S.y = 0; }; // northwards, towards the castle
  // the tram ride: along Aleje Jerozolimskie, over the Poniatowski Bridge and past the National Stadium
  let line = null; const RIDE = 'jerozolimskie';
  const nextStop = () => { S.tour = (S.tour + 1) % places.length; S.tt = 0; card(places[S.tour]); };
  const go = p => { $('#dp').close(); if (S.mode === 'fly') fade(() => { flyTo(p); S.seen = p.n; S.hold = [S.fx, S.fz]; if (p.t) card(p); }); else { if (S.mode !== 'ride') setMode('ride', true); fade(() => { rideTo(p); S.seen = p.n; S.hold = [S.x, S.z]; if (p.t) setTimeout(() => card(p), 60); }); } };

  // ---------- input
  addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return; if (S.mode === 'intro') return; keys.add(e.code); if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault(); if (e.repeat) return; if (e.code === 'Space' && S.mode === 'ride' && e.target.tagName !== 'BUTTON') { audio.bell(); life.ring(S.x, S.z, S.h); } if (S.mode === 'tour' && e.code === 'ArrowRight') fade(nextStop); });
  addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear());
  let drag = null; canvas.addEventListener('pointerdown', e => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.focus(); });
  canvas.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; drag = [e.clientX, e.clientY]; const k = coarse ? .006 : .004; if (S.mode === 'fly') { S.fh += dx * k; S.fp = clamp(S.fp + dy * k, -1.45, 1.1); } else { S.ly = clamp(S.ly + dx * k, -2.6, 2.6); S.lp = clamp(S.lp + dy * k, -.8, .9); } S.look = performance.now(); });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => drag = null);
  $$('#pad button').forEach(b => { b.addEventListener('pointerdown', e => { e.preventDefault(); keys.add(b.dataset.k); b.setPointerCapture(e.pointerId); }); for (const t of ['pointerup', 'pointercancel']) b.addEventListener(t, () => keys.delete(b.dataset.k)); b.addEventListener('contextmenu', e => e.preventDefault()); });
  $$('[data-mode]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $$('[data-time]').forEach(b => b.addEventListener('click', () => { sky.apply(b.dataset.time); press('[data-time]', q => q === b); canvas.focus(); }));
  $$('[data-wx]').forEach(b => b.addEventListener('click', () => { sky.apply(undefined, b.dataset.wx); press('[data-wx]', q => q === b); canvas.focus(); }));
  $('#fire').addEventListener('click', e => { sky.fire = !sky.fire; if (sky.fire && sky.time === 'day') $('[data-time=night]').click(); e.target.setAttribute('aria-pressed', sky.fire); canvas.focus(); });
  $('#snd').addEventListener('click', e => { audio.start(); e.target.setAttribute('aria-pressed', audio.toggle()); canvas.focus(); });
  $('#places').addEventListener('click', () => { drawBig(); $('#dp').showModal(); }); $('#mini').addEventListener('click', () => { drawBig(); $('#dp').showModal(); }); $('#more').addEventListener('click', () => $('#da').showModal());
  $$('dialog').forEach(d => { d.querySelector('.x').addEventListener('click', () => d.close()); d.addEventListener('click', e => { if (e.target === d) d.close(); }); d.addEventListener('close', () => canvas.focus()); });
  $('#card .x').addEventListener('click', () => card(null));
  places.forEach(p => { const b = document.createElement('button'); const f = () => { b.textContent = placeText(p).n; }; f(); onLang.push(f); b.addEventListener('click', () => go(p)); $('#list').append(b); });
  onLang.push(() => { showKeys(); if (shown) card(shown); if ($('#dp').open) drawBig(); });
  SOURCES.forEach(([s, u], i) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener'; const f = () => { a.textContent = s; }; f(); onLang.push(f); li.append(a); $('#src').append(li); });

  const navSize = new ResizeObserver(() => document.documentElement.style.setProperty('--nb', $('nav').offsetTop + $('nav').offsetHeight + 8 + 'px')); navSize.observe($('nav'));

  // ---------- maps
  const MK = .4, MX = BOX.x0 - 300, MZ = BOX.z0 - 300, base = document.createElement('canvas'); base.width = (BOX.x1 - BOX.x0 + 600) * MK; base.height = (BOX.z1 - BOX.z0 + 600) * MK; { const g = base.getContext('2d'), k = MK, X = v => (v - MX) * k, Y = v => (v - MZ) * k, poly = p => { g.beginPath(); for (let i = 0; i < p.length; i += 2) g.lineTo(X(p[i]), Y(p[i + 1])); }; g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, base.width, base.height); const ZC = { park: '#bfd49a', allot: '#c9d8a4', cemetery: '#b9cc9c', wood: '#aecb8c', grass: '#cbdcaa', sand: '#efe2b8' }; for (const z in ZC) { g.fillStyle = ZC[z]; for (const q of city.zones[z] || []) { poly(q.p); g.fill(); } } g.fillStyle = '#8fbccb'; for (const w of city.water) { poly(w); g.fill(); } g.fillStyle = '#b7d090'; for (const w of city.isles) { poly(w); g.fill(); } g.strokeStyle = '#8fbccb'; g.lineWidth = 4; for (const s of city.streams) { poly(s); g.stroke(); } g.fillStyle = '#cbb9a2'; for (const a of city.all) if (a.y0 < 3) { poly(a.p); g.fill(); } g.lineCap = g.lineJoin = 'round'; for (const m of [0, 1]) for (const r of city.roads) { if (r.major !== !!m) continue; g.strokeStyle = m ? '#ffffff' : '#fbf7ee'; g.lineWidth = m ? Math.max(3.6, r.w * k) : 1.8; poly(r.p); g.stroke(); } g.strokeStyle = '#5b4a42'; g.lineWidth = 3; for (const r of city.rails) if (r.b >= 0) { poly(r.p); g.stroke(); } g.strokeStyle = '#c3202c'; g.lineWidth = 1.4; for (const r of city.trams) if (r.b >= 0) { poly(r.p); g.stroke(); } }
  const mg = $('#mini canvas').getContext('2d'); const drawMini = (x, z, h) => { const R = S.mode === 'fly' ? 900 : 380, k = MK; mg.fillStyle = '#e9e1cf'; mg.fillRect(0, 0, 300, 300); mg.drawImage(base, (x - R - MX) * k, (z - R - MZ) * k, 2 * R * k, 2 * R * k, 0, 0, 300, 300); const s = 150 / R; mg.fillStyle = '#c3201a'; for (const p of places) { const a = 150 + (p.x - x) * s, b = 150 + (p.z - z) * s; mg.beginPath(); mg.arc(a, b, 6, 0, 7); mg.fill(); } mg.save(); mg.translate(150, 150); mg.rotate(Math.PI - h); mg.fillStyle = '#1557a6'; mg.strokeStyle = '#fff'; mg.lineWidth = 4; mg.beginPath(); mg.moveTo(0, -20); mg.lineTo(13, 14); mg.lineTo(0, 7); mg.lineTo(-13, 14); mg.closePath(); mg.stroke(); mg.fill(); mg.restore(); };
  let BR = 2100, OX = 100, OZ = -100; const bigC = $('#map canvas'); const drawBig = () => { const g = bigC.getContext('2d'), k = MK, s = 1200 / (BR * 2), [ox, oz] = [OX, OZ]; g.fillStyle = '#e9e1cf'; g.fillRect(0, 0, 1200, 1200); g.drawImage(base, (ox - BR - MX) * k, (oz - BR - MZ) * k, 2 * BR * k, 2 * BR * k, 0, 0, 1200, 1200); g.font = '700 25px Lato,sans-serif'; g.textBaseline = 'middle'; const used = []; for (const p of places) { p.mx = p.my = -99; if (Math.abs(p.x - ox) > BR || Math.abs(p.z - oz) > BR) continue; const nm = placeText(p).n.split(',')[0]; let a = (p.x - ox + BR) * s, b = clamp((p.z - oz + BR) * s, 22, 1178); a = clamp(a, 14, 1186); p.mx = a; p.my = b; g.fillStyle = '#c3201a'; g.beginPath(); g.arc(a, b, 9, 0, 7); g.fill(); const w = g.measureText(nm).width; let bx = a + 15, by = b, fit = false; for (const [dx, dy] of [[15, 0], [-w - 15, 0], [-w / 2, -26], [-w / 2, 26], [15, 26], [15, -26], [-w - 15, 26], [-w - 15, -26], [-w / 2, -52], [-w / 2, 52]]) { bx = a + dx; by = b + dy; if (bx > 0 && bx + w < 1200 && !used.some(u => bx < u[0] + u[2] && bx + w > u[0] && Math.abs(by - u[1]) < 27)) { fit = true; break; } } if (!fit) continue; used.push([bx, by, w]); g.strokeStyle = 'rgba(255,250,240,.95)'; g.lineWidth = 7; g.lineJoin = 'round'; g.strokeText(nm, bx, by); g.fillStyle = '#241a16'; g.fillText(nm, bx, by); } const [x, z] = pos(); g.fillStyle = '#1557a6'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc((x - ox + BR) * s, (z - oz + BR) * s, 13, 0, 7); g.stroke(); g.fill(); };
  bigC.addEventListener('click', e => { const r = bigC.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width * 2 - 1) * BR + OX, z = ((e.clientY - r.top) / r.height * 2 - 1) * BR + OZ; const cx = (e.clientX - r.left) / r.width * 1200, cy = (e.clientY - r.top) / r.height * 1200, p = places.find(q => Math.hypot(q.mx - cx, q.my - cy) < 20); go(p || { x, z, d: 4, n: null }); });
  const scale = big => { [BR, OX, OZ] = big ? [4700, 50, 300] : [2100, 100, -100]; $$('#scale button').forEach(b => b.setAttribute('aria-pressed', (b.dataset.s === '1') === big)); drawBig(); }; $$('#scale button').forEach(b => b.addEventListener('click', () => scale(b.dataset.s === '1')));
  const pos = () => S.mode === 'ride' ? [S.x, S.z, S.h] : S.mode === 'fly' ? [S.fx, S.fz, S.fh] : [cam.position.x, cam.position.z, cam.rotation.y + Math.PI];

  // ---------- loop
  const down = (...k) => k.some(q => keys.has(q)) ? 1 : 0; let resize = false, last = performance.now(), slow = 0, frames = 0, ui = 0; const lk = new THREE.Vector3();
  const orbit = (p, t, T) => { const a = (p.fa ?? .5) - .3 + t / T * .75, d = p.d * 1.55 - t / T * p.d * .3; let y = p.d * .55 + 3; const x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; y = Math.max(y, city.heightAt(x, z) + 1); cam.position.set(x, y, z); lk.set(p.x, p.d * .09, p.z); cam.lookAt(lk); };
  const clear = h => { const s = Math.sin(h), c = Math.cos(h); for (let e = .9; e < 1.8 + S.v * .45; e += .7) for (const k of [-.45, 0, .45]) if (city.blocked(S.x + s * e + c * k, S.z + c * e - s * k)) return false; return true; }; // room for the bike ahead
  function tick(now) {
    const dt = Math.min(.05, (now - last) / 1000), raw = now - last; last = now; let high = false, speed = 0;
    if (S.mode === 'ride') {
      const up = down('KeyW', 'ArrowUp'), br = down('KeyS', 'ArrowDown'), turn = down('KeyA', 'ArrowLeft') - down('KeyD', 'ArrowRight'), max = down('ShiftLeft', 'ShiftRight') ? 15 : 7.5;
      if (up) S.v += (S.v < max ? 3.6 : -3) * dt; else S.v -= Math.sign(S.v) * Math.min(Math.abs(S.v), .9 * dt); if (br) S.v = S.v > .1 ? Math.max(0, S.v - 9 * dt) : Math.max(-1.4, S.v - 2 * dt);
      S.st = lerp(S.st, turn, Math.min(1, dt * 5)); { const turned = S.h + S.st * dt * clamp(Math.abs(S.v) * .55 + (up || br || turn ? .35 : 0), 0, 1.5) * (S.v < -.1 ? -1 : 1), f = h => life.solid(S.x + Math.sin(h) * .8, S.z + Math.cos(h) * .8, undefined, false), n = f(turned); if (n <= 0 || n < f(S.h)) S.h = turned; }
      if (!br && (up || S.v > .5) && !clear(S.h)) { const w = turn || 1; for (let a = .15; a < 3; a += .15) { const k = clear(S.h + a * w) ? w : clear(S.h - a * w) ? -w : 0; if (k) { S.h += k * Math.min(a, 2.6 * dt); break; } } } // follow a wall instead of stopping against it
      const nx = S.x + Math.sin(S.h) * S.v * dt, nz = S.z + Math.cos(S.h) * S.v * dt, sg = Math.sign(S.v) || 1, b = (x, z) => city.blocked(x + Math.sin(S.h) * .9 * sg, z + Math.cos(S.h) * .9 * sg) || city.blocked(x, z) || x < BOX.x0 || x > BOX.x1 || z > BOX.z1 || z < BOX.z0;
      const deep = (x, z) => Math.max(life.solid(x, z, undefined, false), life.solid(x + Math.sin(S.h) * .8, z + Math.cos(S.h) * .8, undefined, false)), d0 = deep(S.x, S.z), hit = (x, z) => { const d = deep(x, z); return d > 0 && d > d0 - 1e-4; };
      const ox = S.x, oz = S.z; if (!hit(nx, nz) && (!b(nx, nz) || city.blocked(S.x, S.z))) { S.x = nx; S.z = nz; } else if (!hit(nx, S.z) && !city.blocked(nx, S.z) && !city.blocked(nx + Math.sin(S.h) * .5, S.z)) { S.x = nx; S.v *= 1 - 2 * dt; } else if (!hit(S.x, nz) && !city.blocked(S.x, nz) && !city.blocked(S.x, nz + Math.cos(S.h) * .5)) { S.z = nz; S.v *= 1 - 2 * dt; } else S.v = 0;
      S.block = (up || br) && Math.hypot(S.x - ox, S.z - oz) < .1 * dt ? (S.block || 0) + dt : 0; life.push = S.block > .6 || life.push && (up || br) && Math.abs(S.v) < .5;
      if (!drag && now - (S.look || 0) > 1400 && Math.abs(S.v) > 1) { S.ly = lerp(S.ly, 0, dt * 2); S.lp = lerp(S.lp, 0, dt * 2); }
      S.bob += S.v * dt; const bo = calm ? 0 : Math.sin(S.bob * 1.9) * .012 * Math.min(1, S.v / 3); { const y = city.floor(S.x, S.z, S.y || 0), f = city.floor(S.x + Math.sin(S.h) * 1.2, S.z + Math.cos(S.h) * 1.2, y); S.y = lerp(S.y || 0, y, Math.min(1, dt * 12)); S.tilt = lerp(S.tilt || 0, clamp(Math.atan((f - y) / 1.2), -.4, .4), Math.min(1, dt * 6)); life.ry = S.y; } cam.position.set(S.x - Math.sin(S.h) * .3, 1.64 + bo + S.y, S.z - Math.cos(S.h) * .3); cam.rotation.set(-.1 + S.lp + S.tilt * .5, S.h + Math.PI + S.ly, calm ? 0 : S.st * Math.min(1, S.v / 7) * .05);
      bike.g.position.set(S.x, .24 + S.y, S.z); bike.g.rotation.order = 'YXZ'; bike.g.rotation.x = -S.tilt; bike.g.rotation.y = S.h; bike.bar.rotation.y = S.st * .32; bike.g.rotation.z = calm ? 0 : -S.st * Math.min(1, S.v / 7) * .05; bike.lamp.intensity = sky.night * 30; focus.set(S.x + Math.sin(S.h) * 45, S.y, S.z + Math.cos(S.h) * 45); speed = S.v;
    } else if (S.mode === 'fly') {
      const f = down('KeyW', 'ArrowUp') - down('KeyS', 'ArrowDown'), t = down('KeyA', 'ArrowLeft') - down('KeyD', 'ArrowRight'), u = down('KeyE', 'KeyR') - down('KeyQ', 'KeyF'), mx = (down('ShiftLeft', 'ShiftRight') ? 95 : 34) * clamp(S.fy / 60, .5, 2);
      S.fv = lerp(S.fv || 0, f * mx, dt * 2); S.st = lerp(S.st, t, dt * 4); S.fh += S.st * dt * .95; S.fu = lerp(S.fu || 0, u * mx * .6, dt * 3); S.fx = clamp(S.fx + Math.sin(S.fh) * S.fv * dt, BOX.x0 - 200, BOX.x1 + 200); S.fz = clamp(S.fz + Math.cos(S.fh) * S.fv * dt, BOX.z0 - 200, BOX.z1 + 200); S.fy = clamp(S.fy + S.fu * dt + Math.sin(S.fp) * S.fv * dt * .35, 3, 900); const g = city.heightAt(S.fx, S.fz); if (S.fy < g + 2) S.fy = lerp(S.fy, g + 2, .3);
      cam.position.set(S.fx, S.fy, S.fz); cam.rotation.set(S.fp, S.fh + Math.PI, calm ? 0 : S.st * .06); high = S.fy > 26; const d = Math.min(300, S.fy * 1.6); focus.set(S.fx + Math.sin(S.fh) * d, 0, S.fz + Math.cos(S.fh) * d); speed = Math.abs(S.fv);
    } else if (S.mode === 'train') { const h = life.trainCam(cam, line); S.h2 = S.h2 === undefined ? h : S.h2 + Math.atan2(Math.sin(h - S.h2), Math.cos(h - S.h2)) * Math.min(1, dt * 3); cam.rotation.set(-.05 + S.lp, S.h2 + Math.PI + S.ly, 0); focus.set(cam.position.x + Math.sin(h) * 60, 0, cam.position.z + Math.cos(h) * 60); speed = line.v; if (line.d > line.path.len - 30 && !S.dark) { S.dark = true; $('#shade').style.opacity = 1; setTimeout(() => { if (S.mode === 'train') { line = life.nextTram(RIDE); S.h2 = undefined; } S.dark = false; $('#shade').style.opacity = 0; }, 900); } }
    else { const T = 13; if (S.mode === 'tour') { S.tt += dt; if (S.tt > T) { S.tt = 0; fade(nextStop); } orbit(places[S.tour], calm ? T / 2 : S.tt, T); if (S.ly || S.lp) { cam.rotation.y += S.ly; cam.rotation.x += S.lp; } focus.set(places[S.tour].x, 0, places[S.tour].z); high = places[S.tour].d > 50; } else { const p = places[0], a = calm ? 2.2 : 2.2 + now * .00002; cam.position.set(p.x - 60 + Math.sin(a) * 430, 105, p.z + 40 + Math.cos(a) * 430); lk.set(p.x - 60, 8, p.z + 20); cam.lookAt(lk); focus.set(p.x, 0, p.z); high = true; } }
    const alt = cam.position.y; city.stream(cam.position.x, cam.position.z, (sky.weather === 'clear' ? 2300 : 900) + alt * 14, 2); scene.fog.near = 130 + alt * 5; scene.fog.far = (sky.weather === 'clear' ? 2300 : 900) + alt * 14; if (sky.time === 'night') scene.fog.far *= .8;
    sky.update(dt, cam, focus, high); life.rider = S.mode === 'ride' ? [[S.x, S.z], [S.x + Math.sin(S.h) * .8, S.z + Math.cos(S.h) * .8]] : null; life.update(dt, cam, focus, high);
    const tn = life.trainPos().reduce((m, p) => Math.max(m, 1 - Math.hypot(p.x - cam.position.x, p.z - cam.position.z) / 260), 0); audio.set({ speed, high: high && S.mode === 'fly', night: sky.night, train: S.mode === 'train' ? .3 + line.v / 40 : Math.max(0, tn), wet: sky.weather === 'rain' ? 1 : 0 });
    if (resize) { resize = false; renderer.setPixelRatio(ratio); size(); } // resizing clears the canvas, so only do it right before drawing
    renderer.render(scene, cam);
    if (now - ui > 120) { ui = now; if (S.mode !== 'intro') hud(speed); }
    frames++; slow += raw; if (frames === 70) { const avg = slow / 70; if (avg > 27 && avg < 400 && ratio > .7) { ratio = Math.max(.7, ratio * .84); resize = true; } S.fps = 1000 / avg; frames = slow = 0; }
    requestAnimationFrame(tick);
  }
  function hud(speed) {

    const [x, z, h] = pos(); drawMini(x, z, h); $('#speed b').textContent = Math.round(Math.abs(speed) * 3.6);
    let nm = ''; if (S.mode === 'tour') nm = placeText(places[S.tour]).n; else { const q = city.grid.near(x, z, S.mode === 'fly' ? 120 : 16, s => s.data.n && s.data.b >= 0); nm = q ? q.data.n : ''; if (!nm && S.seen) { const p = places.find(q => q.n === S.seen); if (p && Math.hypot(p.x - x, p.z - z) < p.d * 2.5 + 40) nm = placeText(p).n; } if (!nm) { let b = 700; for (const p of city.places) { const d = Math.hypot(p[1] - x, p[2] - z); if (d < b) { b = d; nm = p[0]; } } if (!nm && city.bgrid.has(Math.floor(x / 40) + ',' + Math.floor(z / 40))) nm = 'Warszawa'; } } $('#street').textContent = mapName(nm || 'Warszawa');
    if (S.hold && Math.hypot(S.hold[0] - x, S.hold[1] - z) > 25) S.hold = null; // the card asked for stays until the rider moves on
    if (!S.hold && (S.mode === 'ride' || S.mode === 'fly')) { let n = null, b = 1e9; for (const p of places) { const d = Math.hypot(p.x - x, p.z - z) / (p.d * (S.mode === 'fly' ? 2.6 : 1.5) + 14); if (d < 1 && d < b) { b = d; n = p; } } if (n && n.n !== S.seen) { S.seen = n.n; card(n); } else if (!n && S.seen) { const p = places.find(q => q.n === S.seen); if (!p || Math.hypot(p.x - x, p.z - z) > p.d * 4 + 60) { S.seen = null; card(null); } } }
  }
  await step(.97, 'Almost there'); renderer.compile(scene, cam); await step(1, 'Ready');
  $('#start').classList.remove('load'); $$('.modes button').forEach(b => b.disabled = false); $('#bar').style.visibility = 'hidden'; requestAnimationFrame(t => { last = t; tick(t); });
}

function makeBike() {
  const g = new THREE.Group(), bar = new THREE.Group(), b = new Builder(), tube = (pts, r, c, n = 24) => { const q = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n, r, 8); b.geo(q, new THREE.Matrix4(), c); };
  const Z = .55; tube([[-.33, 1.04, Z - .2], [-.27, 1.07, Z - .08], [-.12, 1.06, Z], [0, 1.05, Z + .02], [.12, 1.06, Z], [.27, 1.07, Z - .08], [.33, 1.04, Z - .2]], .0125, 0xc7cbce, 40);
  for (const k of [-1, 1]) { tube([[k * .33, 1.04, Z - .2], [k * .345, 1.033, Z - .3]], .019, 0x1e1f21, 4); tube([[k * .3, 1.055, Z - .1], [k * .29, 1.03, Z - .13], [k * .335, 1.012, Z - .24]], .005, 0x9fa3a6, 10); tube([[k * .27, 1.06, Z - .06], [k * .2, 1.0, Z + .06], [k * .05, .82, Z + .06]], .003, 0x202020, 12); }
  tube([[0, 1.05, Z + .02], [0, .72, Z + .08]], .016, 0xb9bec1, 4); tube([[0, .8, Z + .07], [0, .6, Z + .13], [0, .34, Z + .28]], .018, 0xa9211a, 8);
  // basket
  const wire = (a, c) => tube([a, c], .0028, 0x2a2c2e, 1), T0 = [.2, .15], y1 = 1.0, y0 = .75, zc = Z + .24; for (let i = 0; i <= 8; i++) { const t = i / 8 * 2 - 1; for (const s of [-1, 1]) { wire([t * T0[0], y1, zc + s * T0[1]], [t * T0[0] * .8, y0, zc + s * T0[1] * .8]); if (i % 2 === 0) wire([s * T0[0], y1, zc + t * T0[1]], [s * T0[0] * .8, y0, zc + t * T0[1] * .8]); } } for (const [y, k] of [[y1, 1], [.92, .94], [.84, .87], [y0, .8]]) { const x = T0[0] * k, z = T0[1] * k; for (const [a, c] of [[[-x, -z], [x, -z]], [[x, -z], [x, z]], [[x, z], [-x, z]], [[-x, z], [-x, -z]]]) tube([[a[0], y, zc + a[1]], [c[0], y, zc + c[1]]], y === y1 ? .006 : .0028, 0x2a2c2e, 1); }
  // apples from Grójec, south of the city
  let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 26; i++) { const y = .79 + (i / 26) * .17, q = .037 + R() * .006, x = (R() - .5) * .28, z = zc + (R() - .5) * .19, c = [0xc62f2c, 0xd2453a, 0xb8262c, 0xa9b84a][R() * 4 | 0]; b.geo(new THREE.SphereGeometry(q, 12, 9), new THREE.Matrix4().makeScale(1, .9, 1).setPosition(x, y, z), c); b.box(x, y + q * .95, z, .004, .018, .004, 0x5a4030); if (R() < .3) b.box(x + .014, y + q, z, .034, .003, .018, 0x4f7f35, R() * 6); }
  // bell
  b.geo(new THREE.SphereGeometry(.024, 14, 8, 0, 6.3, 0, 1.6), new THREE.Matrix4().makeTranslation(.13, 1.075, Z - .01), 0xd9b45a);
  // hands and sleeves
  const skin = 0xdba37d, coat = 0x2f4a6d; for (const k of [-1, 1]) { const hx = k * .34, hy = 1.05, hz = Z - .245; const sp = (x, y, z, a, c, d, col, ry = 0, rx = 0) => b.geo(new THREE.SphereGeometry(1, 16, 12), new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0)), new THREE.Vector3(a, c, d)), col); sp(hx, hy + .012, hz - .012, .038, .024, .05, skin); for (let i = 0; i < 4; i++) { const z = hz + .034 - i * .021; tube([[hx + k * .022, hy + .022, z], [hx + k * .036, hy + .004, z + .004], [hx + k * .028, hy - .02, z + .006], [hx + k * .006, hy - .03, z + .006]], .0098, i % 2 ? skin : 0xd69c76, 8); } tube([[hx - k * .02, hy + .016, hz - .02], [hx - k * .038, hy + .006, hz + .012], [hx - k * .03, hy - .008, hz + .036]], .0112, skin, 8); tube([[hx, hy + .008, hz - .04], [hx + k * .02, hy - .008, hz - .1]], .027, skin, 6); tube([[hx + k * .016, hy - .004, hz - .085], [hx + k * .06, hy - .06, hz - .24], [hx + k * .1, hy - .16, hz - .46]], .043, coat, 12); tube([[hx + k * .012, hy - .002, hz - .078], [hx + k * .02, hy - .01, hz - .1]], .046, 0x253b57, 3); }
  const m = new THREE.Mesh(b.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .12 })); m.castShadow = true; bar.add(m); const pivot = Z + .02; m.position.z = -pivot; bar.position.z = pivot; g.add(bar); m.frustumCulled = false;
  const w = new THREE.Mesh(new THREE.TorusGeometry(.33, .02, 8, 40), new THREE.MeshStandardMaterial({ color: 0x1b1b1c, roughness: .9 })); w.rotation.y = Math.PI / 2; w.position.set(0, .34, .3); w.castShadow = true; bar.add(w);
  const lamp = new THREE.SpotLight(0xffe2b0, 0, 46, .5, .6, 1.5); lamp.position.set(0, 1, Z + .5); lamp.target.position.set(0, .1, 14); g.add(lamp, lamp.target); return { g, bar, lamp };
}
boot().catch(e => { console.error(e); fail('Something went wrong while loading. Refresh the page to try again.'); });
