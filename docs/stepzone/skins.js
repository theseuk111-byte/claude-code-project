// 스킨 무늬: 캔버스로 그려서 재질로 만든다
import * as THREE from 'three';

export const RARE = ['#b4bdb8', '#5fa8f5', '#a77bf3', '#f0699c', '#ffc23d'];

// 반사용 스튜디오 조명 그림 (금속이 진짜처럼 보이게)
const env = (() => {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d');
  const l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#dfe9ee'); l.addColorStop(.42, '#8b9799'); l.addColorStop(.52, '#5d5a50'); l.addColorStop(1, '#2c2922'); g.fillStyle = l; g.fillRect(0, 0, 512, 256);
  g.filter = 'blur(5px)'; g.fillStyle = '#fff'; for (const [x, y, w, h] of [[40, 30, 90, 46], [230, 14, 60, 60], [380, 44, 100, 30]]) g.fillRect(x, y, w, h);
  g.fillStyle = '#ffd9a0'; g.fillRect(150, 100, 60, 14); g.fillStyle = '#a9d4ff'; g.fillRect(320, 96, 70, 14);
  const t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
})();
export function mat(color, rough = .45, metal = .55, extra) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, envMap: env, envMapIntensity: .95, ...extra }); m.userData.shared = true; return m;
}

// 같은 씨앗이면 항상 같은 무늬
function rng(s) { return () => { s = s * 16807 % 2147483647; return s / 2147483647; }; }
const S = 512;
function blobs(g, r, colors, n, size) {
  for (const c of colors) for (let i = 0; i < n; i++) {
    const x = r() * S, y = r() * S; g.fillStyle = c;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { g.beginPath(); const q = rng(1 + (i * 97 + c.charCodeAt(1) * 31) % 9999); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283, d = size * (.45 + q() * .75); g.lineTo(x + ox + Math.cos(a) * d * 1.5, y + oy + Math.sin(a) * d); } g.closePath(); g.fill(); }
  }
}
const fill = (g, c) => { g.fillStyle = c; g.fillRect(0, 0, S, S); };
function grad(g, stops, vertical) { const l = g.createLinearGradient(0, 0, vertical ? 0 : S, vertical ? S : 0); stops.forEach((c, i) => l.addColorStop(i / (stops.length - 1), c)); fill(g, l); }
const DRAW = {
  sand(g, r) { fill(g, '#cdb27e'); blobs(g, r, ['#a98650', '#e3d0a4', '#7d6238'], 9, 44); },
  forest(g, r) { fill(g, '#5c7440'); blobs(g, r, ['#33482a', '#8b9a5a', '#4a3a24'], 9, 44); },
  snow(g, r) { fill(g, '#eef2f3'); blobs(g, r, ['#c3cdd2', '#94a3ab', '#ffffff'], 9, 40); },
  stripe(g) { fill(g, '#e9eef2'); g.fillStyle = '#2466c9'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 128, S, 52); g.fillStyle = '#12356e'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 128 + 62, S, 12); },
  diag(g) { fill(g, '#2b3134'); g.lineWidth = 46; g.strokeStyle = '#ff8126'; for (let i = -4; i < 9; i++) { g.beginPath(); g.moveTo(i * 128, S + 40); g.lineTo(i * 128 + S + 80, -40); g.stroke(); } },
  hex(g) { fill(g, '#2a2718'); const a = S / 8, h = S / 7; for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) { const cx = x * a * 1 + (y & 1 ? a / 2 : 0), cy = y * h; g.beginPath(); for (let k = 0; k < 6; k++) g.lineTo(cx + Math.sin(k * 1.047) * a * .53, cy + Math.cos(k * 1.047) * a * .53); g.closePath(); g.fillStyle = (x * 3 + y * 5) % 4 ? '#f2b632' : '#d98d12'; g.fill(); } },
  check(g) { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) & 1 ? '#f1ede2' : '#24282a'; g.fillRect(x * 64, y * 64, 64, 64); } },
  city(g, r) { fill(g, '#747d84'); for (let i = 0; i < 260; i++) { g.fillStyle = ['#3e464c', '#a9b2b8', '#565f66', '#22282c'][r() * 4 | 0]; g.fillRect((r() * 32 | 0) * 16, (r() * 32 | 0) * 16, 16 + (r() * 3 | 0) * 16, 16 + (r() * 2 | 0) * 16); } },
  bolt(g, r) { fill(g, '#1c1e22'); g.lineJoin = 'miter'; for (let i = 0; i < 7; i++) { let x = r() * S, y = -10; g.beginPath(); g.moveTo(x, y); while (y < S + 10) { x += (r() - .5) * 130; y += 34 + r() * 40; g.lineTo(x, y); } g.strokeStyle = '#a5121c'; g.lineWidth = 20; g.stroke(); g.strokeStyle = '#ff5a4c'; g.lineWidth = 7; g.stroke(); } },
  wave(g) { fill(g, '#0f3f6b'); for (let y = -1; y < 9; y++) { g.beginPath(); for (let x = 0; x <= S; x += 8) g.lineTo(x, y * 64 + Math.sin(x / S * 6.283 * 3 + y) * 17); g.strokeStyle = y & 1 ? '#eaf6fb' : '#36a6d6'; g.lineWidth = y & 1 ? 10 : 26; g.stroke(); } },
  tiger(g, r) { grad(g, ['#ff9a1f', '#f27808', '#ff9a1f'], true); g.fillStyle = '#1d1512'; for (let i = 0; i < 26; i++) { const x = i * 40 % S + r() * 20, top = i & 1, h = 150 + r() * 160; g.beginPath(); g.moveTo(x - 15, top ? 0 : S); g.quadraticCurveTo(x + 34, top ? h / 2 : S - h / 2, x + 6, top ? h : S - h); g.quadraticCurveTo(x + 48, top ? h / 2 : S - h / 2, x + 17, top ? 0 : S); g.fill(); } },
  grid(g) { fill(g, '#11151c'); for (const [w, c] of [[14, 'rgba(0,255,200,.25)'], [5, '#23ffd0']]) { g.strokeStyle = c; g.lineWidth = w; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, S); g.moveTo(0, i * 64); g.lineTo(S, i * 64); g.stroke(); } } },
  sakura(g, r) { grad(g, ['#fbe3ea', '#f3b6cb', '#fbe3ea']); for (let i = 0; i < 30; i++) { const x = r() * S, y = r() * S, z = 13 + r() * 15, a0 = r() * 6; for (let k = 0; k < 5; k++) { const a = a0 + k * 1.2566; g.fillStyle = i % 3 ? '#e0588a' : '#fff'; g.beginPath(); g.ellipse(x + Math.cos(a) * z, y + Math.sin(a) * z, z * .85, z * .52, a, 0, 6.283); g.fill(); } g.fillStyle = '#ffd45e'; g.beginPath(); g.arc(x, y, z * .34, 0, 6.283); g.fill(); } },
  lava(g, r) { fill(g, '#1b0f0c'); for (const [w, c] of [[24, '#7d1604'], [12, '#f2500c'], [4, '#ffd65a']]) { const q = rng(77); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < 15; i++) { let x = q() * S, y = q() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (q() - .5) * 170; y += (q() - .5) * 170; g.lineTo(x, y); } g.stroke(); } } },
  ice(g, r) { fill(g, '#9fdcf2'); for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S, z = 40 + r() * 70; g.fillStyle = ['rgba(255,255,255,.55)', 'rgba(64,160,215,.45)', 'rgba(200,240,255,.6)', 'rgba(24,104,170,.35)'][i & 3]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .3) * z, y + z); g.lineTo(x + z * .7, y + (r() - .5) * z); g.fill(); } },
  galaxy(g, r) { fill(g, '#0d0a26'); for (let i = 0; i < 26; i++) { const x = r() * S, y = r() * S, z = 60 + r() * 110, l = g.createRadialGradient(x, y, 0, x, y, z); l.addColorStop(0, ['rgba(190,60,220,.6)', 'rgba(40,110,240,.6)', 'rgba(255,90,160,.45)'][i % 3]); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, S, S); } for (let i = 0; i < 330; i++) { g.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; const z = r() < .06 ? 6 : 1 + r() * 3; g.beginPath(); g.arc(r() * S, r() * S, z / 1.6, 0, 6.283); g.fill(); } },
  gold(g, r) { grad(g, ['#ffd568', '#e9a820', '#ffe28e', '#e0a01c', '#ffd568']); g.strokeStyle = 'rgba(120,70,0,.4)'; g.lineWidth = 4; for (let i = 0; i < 11; i++) { const x = r() * S, y = r() * S; for (let k = 1; k < 4; k++) { g.beginPath(); g.arc(x, y, k * 15, r() * 3, 3 + r() * 3); g.stroke(); } } },
  rainbow(g) { grad(g, ['#ff3d4f', '#ff9a2e', '#ffe23d', '#3ddc6a', '#2fb7ff', '#8a5cff', '#ff4fc3', '#ff3d4f']); },
  karambit(g) { grad(g, ['#ffb42e', '#ff5d6c', '#c22fd0', '#5a35e0', '#c22fd0', '#ffb42e']); },
  demon(g, r) { fill(g, '#130c10'); for (const [w, c] of [[26, 'rgba(150,0,20,.5)'], [11, '#e0141c'], [4, '#ff8a4a']]) { const q = rng(41); g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; for (let i = 0; i < 9; i++) { let x = q() * S, y = q() * S; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += 20 + q() * 70; y += (q() - .5) * 120; g.lineTo(x, y); } g.stroke(); } } },
  balisong(g) { grad(g, ['#0e2b6e', '#1c7fe0', '#4ff0e0', '#1c7fe0', '#0e2b6e']); }
};
const FEEL = { gold: [.2, .95], rainbow: [.22, .6], karambit: [.2, .7], balisong: [.2, .7], demon: [.3, .5], ice: [.14, .35], galaxy: [.24, .4], tiger: [.35, .3], bolt: [.3, .5], lava: [.45, .25] };
const GLOW = { grid: '#ffffff', lava: '#ffffff', demon: '#ffffff' };
const cache = {};
export function skinMat(key) {
  if (cache[key]) return cache[key];
  const c = document.createElement('canvas'); c.width = c.height = S; DRAW[key](c.getContext('2d'), rng(key.length * 7919 + key.charCodeAt(0) * 101));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const [rough, metal] = FEEL[key] ?? [.42, .2];
  return cache[key] = mat('#ffffff', rough, metal, { map: t, ...(GLOW[key] ? { emissive: GLOW[key], emissiveMap: t, emissiveIntensity: .55 } : {}) });
}
// 무지개 스킨은 색이 흐른다
export function animateSkins(t) { if (cache.rainbow) cache.rainbow.map.offset.x = t * .12 % 1; }
