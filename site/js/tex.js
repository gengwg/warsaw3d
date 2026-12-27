// All textures are painted on canvases at load; no image files.
import * as THREE from 'three';
import { rng } from './util.js';

const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let maxAniso = 8; export const setAniso = v => { maxAniso = Math.min(8, v); };
function tex(c, srgb = true, repeat = true) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = maxAniso; return t;
}
function noise(g, w, h, r, n, a, dark = '0,0,0', light = '255,255,255', s = 3) {
  for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${r() < .5 ? dark : light},${r() * a})`; const q = 1 + r() * s; g.fillRect(r() * w, r() * h, q, q); }
}
function stains(g, w, h, r, n, a) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = 20 + r() * 90, gr = g.createLinearGradient(0, y, 0, y + l); gr.addColorStop(0, `rgba(50,42,34,${a * r()})`); gr.addColorStop(1, 'rgba(50,42,34,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 9, l); }
}

export function asphalt() {
  const [c, g] = cv(512, 512), r = rng(1);
  g.fillStyle = '#5a5b5d'; g.fillRect(0, 0, 512, 512); noise(g, 512, 512, r, 26000, .16, '20,20,22', '190,186,178', 2);
  for (let i = 0; i < 5; i++) { g.fillStyle = `rgba(38,38,42,${.1 + r() * .16})`; g.fillRect(r() * 420, r() * 420, 40 + r() * 90, 30 + r() * 70); }
  g.strokeStyle = 'rgba(28,28,30,.55)'; g.lineWidth = 1.4;
  for (let i = 0; i < 9; i++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 14; k++) g.lineTo(x += (r() - .5) * 34, y += (r() - .4) * 26); g.stroke(); }
  return tex(c);
}
export function paving() { // poured sidewalk with joints every 1.2 m
  const [c, g] = cv(256, 256), r = rng(5); g.fillStyle = '#c9c5bb'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, r, 5000, .12); g.fillStyle = 'rgba(70,66,60,.5)'; for (const k of [0, 128]) { g.fillRect(k, 0, 2.5, 256); g.fillRect(0, k, 256, 2.5); }
  return tex(c);
}
export function concrete() {
  const [c, g] = cv(256, 256), r = rng(3);
  g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, r, 9000, .14);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(80,76,70,${r() * .14})`; g.beginPath(); g.ellipse(r() * 256, r() * 256, 10 + r() * 34, 6 + r() * 22, r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(70,66,60,.3)'; g.strokeRect(0, 0, 256, 256); return tex(c);
}
export function field(kind) {
  const [c, g] = cv(256, 256), r = rng(9 + kind.length);
  const base = { farm: '#5d7434', pepper: '#4c6a2f', grass: '#6b8244', dry: '#a8995c', earth: '#94826a', yard: '#8d857a', flower: '#6f8748' }[kind];
  g.fillStyle = base; g.fillRect(0, 0, 256, 256);
  if (kind === 'farm' || kind === 'pepper') for (let y = 0; y < 256; y += 16) {
    g.fillStyle = 'rgba(112,88,56,.75)'; g.fillRect(0, y + 11, 256, 5);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${40 + r() * 60},${90 + r() * 70},${28 + r() * 26},.7)`; g.fillRect(r() * 256, y + r() * 10, 3 + r() * 4, 3); }
    if (kind === 'pepper') for (let i = 0; i < 40; i++) { g.fillStyle = `rgb(${190 + r() * 50},${18 + r() * 26},14)`; g.fillRect(r() * 256, y + r() * 10, 2.4, 4); }
  } else if (kind === 'flower') for (let i = 0; i < 2600; i++) { g.fillStyle = ['#d8434a', '#f0c23c', '#f3efe6', '#b757a0', '#5d7c3c', '#4f6d34', '#64843f'][r() * 7 | 0]; g.fillRect(r() * 256, r() * 256, 5, 5); }
  else noise(g, 256, 256, r, 9000, .2, '40,46,18', kind === 'grass' ? '160,178,96' : kind === 'dry' ? '222,204,140' : '206,190,160', 3);
  return tex(c);
}
export function setts() { // granite setts laid in rows, about 12 cm each
  const [c, g] = cv(512, 512), r = rng(15); g.fillStyle = '#6f6a62'; g.fillRect(0, 0, 512, 512);
  for (let y = 0, k = 0; y < 512; y += 21.33, k++) for (let x = -20 + (k % 2) * 10; x < 512; x += 21.33) { const v = 128 + r() * 62; g.fillStyle = `rgb(${v},${v - 5},${v - 14})`; g.fillRect(x + 1.5, y + 1.5, 18 + r() * 2, 18); } noise(g, 512, 512, r, 9000, .12); return tex(c);
}
export function tramTrack() { // 2.9 m across, 5 m along: grooved rails at 1435 mm in concrete slabs
  const [c, g] = cv(256, 256), r = rng(19); g.fillStyle = '#8f8d88'; g.fillRect(0, 0, 256, 256); noise(g, 256, 256, r, 7000, .16); g.fillStyle = 'rgba(60,58,54,.4)'; for (const y of [0, 128]) g.fillRect(0, y, 256, 2);
  for (const x of [65, 191]) { g.fillStyle = '#4b4843'; g.fillRect(x - 7, 0, 14, 256); g.fillStyle = '#c9ccce'; g.fillRect(x - 4, 0, 6, 256); g.fillStyle = '#1f1d1b'; g.fillRect(x + 2, 0, 3, 256); } return tex(c);
}
export function ballast(slab) { // slab: the concrete track of the high-speed line
  const [c, g] = cv(256, 256), r = rng(13);
  g.fillStyle = slab ? '#a9a8a3' : '#7c756c'; g.fillRect(0, 0, 256, 256); slab ? noise(g, 256, 256, r, 2600, .1, '70,70,68', '215,214,208', 3) : noise(g, 256, 256, r, 9000, .4, '40,36,32', '190,180,168', 4);
  if (slab) { g.fillStyle = '#bdbcb7'; g.fillRect(58, 0, 140, 256); g.fillStyle = '#7d7c78'; g.fillRect(56, 0, 2, 256); g.fillRect(198, 0, 2, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = '#a3a29d'; g.fillRect(58, y, 140, 2); for (const x of [89, 163]) { g.fillStyle = '#5d5b57'; g.fillRect(x - 7, y + 9, 17, 8); } } }
  // u across a 5 m bed, sleepers every 0.6 m
  if (!slab) for (let y = 0; y < 256; y += 32) { g.fillStyle = '#b1aba0'; g.fillRect(62, y + 6, 132, 14); }
  for (const x of [89, 163]) { g.fillStyle = '#4a3529'; g.fillRect(x - 1, 0, 6, 256); g.fillStyle = '#d3d3d2'; g.fillRect(x, 0, 3, 256); }
  return tex(c);
}

// facade pair: colour + night-emissive. 4 bays x 4 floors, 1024 square.
function facade(paint) {
  const [c, g] = cv(1024, 1024), [e, m] = cv(1024, 1024), r = rng(77);
  m.fillStyle = '#000'; m.fillRect(0, 0, 1024, 1024);
  paint(g, m, r); return { map: tex(c), emissiveMap: tex(e) };
}
const warm = r => ['#ffd48a', '#ffe3b0', '#ffc46b', '#f4ecd8', '#cfe0f5'][r() * 5 | 0];
function glass(g, x, y, w, h, r, base = [70, 92, 108]) {
  const gr = g.createLinearGradient(x, y, x + w * .6, y + h), k = r() * 26;
  gr.addColorStop(0, `rgb(${base[0] + 70 + k},${base[1] + 78 + k},${base[2] + 84 + k})`); gr.addColorStop(.5, `rgb(${base[0] + k},${base[1] + k},${base[2] + k})`); gr.addColorStop(1, `rgb(${base[0] - 24},${base[1] - 22},${base[2] - 18})`);
  g.fillStyle = gr; g.fillRect(x, y, w, h);
}
const lit = (m, x, y, w, h, r, p) => { if (r() < p) { m.globalAlpha = .55 + r() * .45; m.fillStyle = warm(r); m.fillRect(x, y, w, h); m.globalAlpha = 1; } };

// detached house: plaster and white windows
export const house = () => facade((g, m, r) => {
  for (let f = 0; f < 4; f++) {
    const y = f * 256; g.fillStyle = ['#e6d8bd', '#f1efe9', '#aab6bd', '#cfb893'][f]; g.fillStyle = ['#f6f3ea', '#f4f2ec', '#f3efe4', '#efe9dc'][f]; g.fillRect(0, y, 1024, 256);
    if (f === 9) { g.fillStyle = 'rgba(60,60,60,.16)'; for (let k = 0; k < 256; k += 15) g.fillRect(0, y + k, 1024, 2.5); }
    if (f === 9) for (let k = 0; k < 150; k++) { const v = r() * 40; g.fillStyle = `rgb(${120 + v},${108 + v},${94 + v})`; g.fillRect(r() * 1010, y + 196 + (r() * 4 | 0) * 15, 14 + r() * 24, 13); }
    for (let b = 0; b < 4; b++) {
      const x = b * 256, w = b === 1 ? 74 : b === 3 ? 0 : 150, h = b === 1 ? 80 : 116; if (!w) continue; const a = x + 128 - w / 2, t = y + 62;
      if (b === 9) { g.fillStyle = f === 1 ? '#33475c' : f === 2 ? '#f4f4f1' : '#6b4a36'; g.fillRect(a - 38, t - 4, 28, h + 8); g.fillRect(a + w + 10, t - 4, 28, h + 8); }
      g.fillStyle = '#fdfcf8'; g.fillRect(a - 9, t - 9, w + 18, h + 18); const n = w > 100 ? 2 : 1; for (let k = 0; k < n; k++) glass(g, a + k * w / n + 2, t, w / n - 4, h, r); lit(m, a, t, w, h, r, .5); g.fillStyle = '#fdfcf8'; g.fillRect(a, t + h * .5, w, 4);
    }
  }
  noise(g, 1024, 1024, r, 16000, .05); stains(g, 1024, 1024, r, 20, .12);
});
export function shingle() {
  const [c, g] = cv(256, 256), r = rng(77); g.fillStyle = '#c9c4bc'; g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 16) for (let x = -16; x < 256; x += 21) { const v = 176 + r() * 62; g.fillStyle = `rgb(${v},${v - 3},${v - 8})`; g.fillRect(x + (y / 16 % 2) * 10, y, 20, 13); } noise(g, 256, 256, r, 5000, .16);
  return tex(c);
}
// The wall bases below are close to white, because every building tints them with its own colour.
const dark = (g, x, y, w, h, a) => { g.fillStyle = `rgba(60,48,36,${a})`; g.fillRect(x, y, w, h); };
const sash = (g, m, r, x, y, w, h, p = .42, frame = '#f7f5ef') => { g.fillStyle = frame; g.fillRect(x - 5, y - 5, w + 10, h + 10); const k = w > 90 ? 2 : w > 56 ? 2 : 1; for (let i = 0; i < k; i++) glass(g, x + i * w / k + 1.5, y, w / k - 3, h, r, [62, 78, 90]); g.fillStyle = frame; g.fillRect(x, y + h * .3, w, 4); lit(m, x, y, w, h, r, p); };
// city tenement: tall windows with surrounds, cornices between the floors
export const tenement = () => facade((g, m, r) => {
  g.fillStyle = '#f1ede4'; g.fillRect(0, 0, 1024, 1024); noise(g, 1024, 1024, r, 14000, .06);
  for (let f = 0; f < 4; f++) { const y = f * 256; g.fillStyle = '#fffdf6'; g.fillRect(0, y + 236, 1024, 12); dark(g, 0, y + 248, 1024, 6, .3);
    for (let b = 0; b < 4; b++) { const x = b * 256 + 74, w = 108, h = 158, t = y + 52; g.fillStyle = '#fffcf4'; g.fillRect(x - 20, t - 14, w + 40, h + 32); dark(g, x - 20, t + h + 18, w + 40, 5, .32); if (f % 2) { g.fillStyle = '#fffcf4'; g.beginPath(); g.moveTo(x - 28, t - 14); g.lineTo(x + w / 2, t - 40); g.lineTo(x + w + 28, t - 14); g.fill(); dark(g, x - 28, t - 14, w + 56, 4, .3); } else { g.fillStyle = '#fffcf4'; g.fillRect(x - 28, t - 28, w + 56, 13); dark(g, x - 28, t - 15, w + 56, 4, .3); } sash(g, m, r, x, t, w, h, .45, r() < .3 ? '#6b4a36' : '#f7f5ef'); } }
  stains(g, 1024, 1024, r, 40, .22);
});
// prefabricated or later block of flats: plain panels with joints, wide windows
export const block = () => facade((g, m, r) => {
  g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, 1024, 1024); noise(g, 1024, 1024, r, 12000, .05);
  for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) { const x = b * 256, y = f * 256; if (b === 2) dark(g, x, y, 256, 256, .07); dark(g, x, y + 252, 256, 4, .28); dark(g, x, y, 3, 256, .2); if (b % 2 === 0) sash(g, m, r, x + 46, y + 62, 164, 112); else { sash(g, m, r, x + 28, y + 62, 92, 112); sash(g, m, r, x + 146, y + 62, 72, 176, .4); } }
  stains(g, 1024, 1024, r, 26, .14);
});
// glass curtain wall
export const curtain = () => facade((g, m, r) => {
  g.fillStyle = '#7f929c'; g.fillRect(0, 0, 1024, 1024);
  for (let f = 0; f < 4; f++) for (let b = 0; b < 8; b++) { const x = b * 128, y = f * 256; glass(g, x + 3, y + 3, 122, 196, r, [104, 134, 152]); g.fillStyle = `rgba(150,176,190,${.7 + r() * .3})`; g.fillRect(x + 3, y + 204, 122, 48); if (r() < .34) { m.globalAlpha = .3 + r() * .5; m.fillStyle = warm(r); m.fillRect(x + 5, y + 5, 118, 192); m.globalAlpha = 1; } }
  g.fillStyle = 'rgba(232,238,240,.75)'; for (let b = 0; b <= 8; b++) g.fillRect(b * 128 - 2, 0, 4, 1024); for (let f = 0; f <= 4; f++) g.fillRect(0, f * 256 - 3, 1024, 6);
});
// pale stone of the 1950s: piers between narrow windows
export const stone = () => facade((g, m, r) => {
  g.fillStyle = '#f3eee2'; g.fillRect(0, 0, 1024, 1024); for (let y = 0; y < 1024; y += 64) for (let x = (y / 64 % 2) * 64; x < 1024; x += 128) { dark(g, x, y, 2, 64, .16); dark(g, x, y, 128, 2, .14); }
  for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) { const x = b * 256, y = f * 256; g.fillStyle = '#fffaf0'; g.fillRect(x + 6, y, 34, 256); dark(g, x + 40, y, 6, 256, .26); dark(g, x + 70, y + 214, 150, 36, .16); sash(g, m, r, x + 92, y + 40, 106, 166, .4, '#d9cfba'); }
  noise(g, 1024, 1024, r, 12000, .06); stains(g, 1024, 1024, r, 34, .16);
});
// Old Town house: small windows with painted surrounds
export const townhouse = () => facade((g, m, r) => {
  g.fillStyle = '#f5efe2'; g.fillRect(0, 0, 1024, 1024); noise(g, 1024, 1024, r, 16000, .08);
  for (let f = 0; f < 4; f++) { const y = f * 256; dark(g, 0, y + 246, 1024, 5, .18); for (let b = 0; b < 4; b++) { const x = b * 256 + 78, w = 100, h = 138, t = y + 58; g.fillStyle = ['#fffaf0', '#c9b48e', '#fffaf0', '#8d6a4c'][f]; g.fillRect(x - 15, t - 14, w + 30, h + 28); if (f === 1) { g.fillStyle = 'rgba(150,84,52,.5)'; g.beginPath(); g.arc(x + w / 2, t - 14, 34, Math.PI, 0); g.fill(); } sash(g, m, r, x, t, w, h, .45, '#efe6d2'); g.fillStyle = '#efe6d2'; g.fillRect(x, t + h * .65, w, 4); } }
  stains(g, 1024, 1024, r, 30, .18);
});
export const upper = () => facade((g, m, r) => {
  const cs = ['#f4f1ea', '#e9eced', '#f1e9da', '#efe9e2'];
  for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) {
    const x = b * 256, y = f * 256; g.fillStyle = cs[f]; g.fillRect(x, y, 256, 256); g.fillStyle = 'rgba(90,82,70,.3)'; g.fillRect(x, y + 248, 256, 6);
    g.fillStyle = '#f5f4f0'; g.fillRect(x + 30, y + 54, 196, 136); for (let k = 0; k < 3; k++) glass(g, x + 38 + k * 62, y + 62, 56, 120, r, [66, 96, 120]); if (r() < .4) lit(m, x + 38, y + 62, 180, 120, r, 1);
  }
  noise(g, 1024, 1024, r, 12000, .07); stains(g, 1024, 1024, r, 46, .3);
});
// tilt-up concrete: joints, a colour band, high windows on some panels
export const shed = () => facade((g, m, r) => {
  g.fillStyle = '#e4e2dc'; g.fillRect(0, 0, 1024, 1024); noise(g, 1024, 1024, r, 12000, .05);
  for (let x = 0; x < 1024; x += 256) { g.fillStyle = 'rgba(90,90,90,.4)'; g.fillRect(x, 0, 4, 1024); }
  for (let f = 0; f < 4; f++) { const y = f * 256; g.fillStyle = 'rgba(96,120,150,.5)'; g.fillRect(0, y + 28, 1024, 26); for (let k = 0; k < 4; k++) if ((k + f) % 2) { glass(g, k * 256 + 40, y + 92, 176, 74, r); lit(m, k * 256 + 40, y + 92, 176, 74, r, .35); } }
  stains(g, 1024, 1024, r, 24, .14);
});
export const civic = () => facade((g, m, r) => {
  g.fillStyle = '#f0ece3'; g.fillRect(0, 0, 1024, 1024); noise(g, 1024, 1024, r, 12000, .06);
  for (let f = 0; f < 4; f++) for (let b = 0; b < 4; b++) { const x = b * 256, y = f * 256; g.fillStyle = '#ddd6c9'; g.fillRect(x, y, 26, 256); g.fillStyle = '#f0ede6'; g.fillRect(x + 44, y + 46, 192, 160); for (let k = 0; k < 3; k++) glass(g, x + 50 + k * 62, y + 52, 57, 148, r, [66, 88, 104]); lit(m, x + 50, y + 52, 181, 148, r, .28); g.fillStyle = 'rgba(90,82,70,.28)'; g.fillRect(x, y + 226, 256, 22); }
});
// ground-floor shopfronts, 4 variants x 1 row, u repeats
export const shopfront = () => {
  const [c, g] = cv(1024, 256), [e, m] = cv(1024, 256), r = rng(31); m.fillStyle = '#000'; m.fillRect(0, 0, 1024, 256);
  for (let k = 0; k < 4; k++) { const x = k * 256; g.fillStyle = ['#cbb594', '#b9b2a6', '#d8cdb8', '#a5907a'][k]; g.fillRect(x, 0, 256, 256); g.fillStyle = '#2c3034'; g.fillRect(x + 16, 26, 224, 230); for (let q = 0; q < 4; q++) { const X = x + 22 + q * 54; glass(g, X, 32, 50, q === 1 + k % 2 ? 220 : 186, r); } g.fillStyle = '#6e675c'; for (const q of [0, 1, 2, 3]) if (q !== 1 + k % 2) g.fillRect(x + 22 + q * 54, 222, 50, 34); m.globalAlpha = .8; m.fillStyle = warm(r); m.fillRect(x + 22, 32, 212, 186); m.globalAlpha = 1; }
  return { map: tex(c), emissiveMap: tex(e) };
};

// made-up shop names, none of them a real business
export const SIGNS = ['PIEKARNIA', 'CUKIERNIA', 'APTEKA', 'KWIACIARNIA', 'PIEROGARNIA', 'BAR MLECZNY', 'KAWIARNIA', 'KSIĘGARNIA', 'FRYZJER', 'ANTYKWARIAT', 'PIZZERIA', 'KEBAB', 'LODY', 'SUSHI', 'OPTYK', 'JUBILER', 'ZEGARMISTRZ', 'SZEWC', 'KRAWIEC', 'PRALNIA', 'KANTOR', 'LOMBARD', 'DROGERIA', 'SPOŻYWCZY', 'WARZYWA I OWOCE', 'MIĘSO I WĘDLINY', 'RYBY', 'DELIKATESY', 'WINA', 'HERBATA', 'ZABAWKI', 'OBUWIE', 'BIELIZNA', 'TKANINY', 'PASMANTERIA', 'ROWERY', 'SPORT', 'KOMPUTERY', 'FOTO', 'KSERO', 'STOMATOLOG', 'WETERYNARZ', 'SIŁOWNIA', 'JOGA', 'KOSMETYKA', 'PAZNOKCIE', 'BARBER', 'GALERIA', 'RAMY I OBRAZY', 'MUZYKA', 'PŁYTY', 'INSTRUMENTY', 'NOTARIUSZ', 'BIURO PODRÓŻY', 'HOSTEL', 'BISTRO', 'OBIADY DOMOWE', 'ZAPIEKANKI', 'NALEŚNIKI', 'PĄCZKI', 'PIWIARNIA', 'KLUBOKAWIARNIA', 'PAPIERNICZY', 'MEBLE'];
export function signs() {
  const [c, g] = cv(2048, 2048), r = rng(9), C = [['#f4f1ea', '#b3241c'], ['#f4f1ea', '#1d4f8f'], ['#f4f1ea', '#1f6b3f'], ['#23272b', '#ffffff'], ['#7d2320', '#fff3d6'], ['#f4f1ea', '#c4691a'], ['#1f3d5c', '#ffffff']];
  g.textAlign = 'center'; g.textBaseline = 'middle';
  SIGNS.forEach((t, i) => { const x = i % 4 * 512, y = (i >> 2) * 128, [bg, fg] = C[r() * 7 | 0]; g.fillStyle = bg; g.fillRect(x, y, 512, 128); g.fillStyle = fg; let z = 78; do { g.font = `800 ${z}px Lato,Arial,sans-serif`; z -= 4; } while (g.measureText(t).width > 460); g.fillText(t, x + 256, y + 66); });
  return tex(c);
}
export function label(text, { bg = '#b3201a', fg = '#ffe9a8', w = 1024, h = 192, font = '900', vertical = false, border = true } = {}) {
  const [c, g] = cv(vertical ? h : w, vertical ? w : h), W = c.width, H = c.height;
  g.fillStyle = bg; g.fillRect(0, 0, W, H); if (border) { g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(10, 10, W - 20, H - 20); }
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const f = s => `${font} ${s}px Lato,Arial,sans-serif`;
  if (vertical) { const s = Math.min(W * .7, H / text.length * .86); g.font = f(s); [...text].forEach((t, i) => g.fillText(t, W / 2, H * (i + .5) / text.length)); }
  else { g.font = f(H * .62); g.fillText(text, W / 2, H * .54, W * .92); }
  const t = tex(c, true, false); return t;
}
export function leaf() {
  const [c, g] = cv(256, 256), r = rng(41);
  for (let i = 0; i < 260; i++) { const a = r() * 7, d = Math.sqrt(r()) * 112, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, v = r(); g.save(); g.translate(x, y); g.rotate(r() * 7); g.fillStyle = `rgb(${96 + v * 92},${126 + v * 88},${54 + v * 50})`; g.beginPath(); g.ellipse(0, 0, 11, 5.6, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,60,20,.45)'; g.beginPath(); g.moveTo(-10, 0); g.lineTo(10, 0); g.stroke(); g.restore(); }
  const t = tex(c, true, false); return t;
}
export function glow() {
  const [c, g] = cv(128, 128), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return tex(c, true, false);
}
export function rippleNormal() {
  const N = 128, [c, g] = cv(N, N), id = g.createImageData(N, N), T = Math.PI * 2 / N;
  const h = (x, y) => Math.sin((x * 3 + y) * T) + .7 * Math.sin((x - 4 * y) * T + 1) + .5 * Math.sin((5 * x + 6 * y) * T + 2) + .3 * Math.sin((9 * x - 7 * y) * T);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = (y * N + x) * 4; id.data[i] = 128 + (h(x - 1, y) - h(x + 1, y)) * 60; id.data[i + 1] = 128 + (h(x, y - 1) - h(x, y + 1)) * 60; id.data[i + 2] = 255; id.data[i + 3] = 255; }
  g.putImageData(id, 0, 0); return tex(c, false);
}
