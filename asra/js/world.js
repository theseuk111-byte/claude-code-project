'use strict';
/* 월드: 지형, 풀, 나무, 건물, 물, 하늘, 충돌 */
THREE.ColorManagement.legacyMode = false;
const SIZE = 1536, GN = 769, CELL = SIZE / (GN - 1), HALF = SIZE / 2;
const PI_ = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/* 휴대폰용 가벼운 그리기. 설정에서 '높음'을 고르면 끄고, '낮음'을 고르면 PC에서도 켠다 */
const LITE = (() => { let q; try { q = (JSON.parse(localStorage.getItem('asra-opt')) || {}).q; } catch { } return q === 'low' || matchMedia('(pointer:coarse)').matches && q !== 'high'; })();
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const rr = (a, b) => a + rnd() * (b - a);
const C = h => new THREE.Color(h);

const perm = new Uint8Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const a = perm[xi & 255], b = perm[(xi + 1) & 255], r = (yi & 255), s = (yi + 1) & 255;
  return lerp(lerp(perm[a + r], perm[b + r], u), lerp(perm[a + s], perm[b + s], u), v) / 255;
}
const fbm = (x, y) => noise(x, y) * .53 + noise(x * 2.1 + 5, y * 2.1) * .27 + noise(x * 4.3, y * 4.3 + 9) * .13 + noise(x * 8.7, y * 8.7) * .07;

const ZONES = {
  village: { n: '바람마을', x: 0, z: 100, r: 30, h: 4, lv: '안전 지대', top: '#3d7fc4', hor: '#c3d9e4', sun: '#fff0d2', g: '#6d8546', near: 55, far: 300 },
  meadow: { n: '햇살 초원', x: 0, z: 35, r: 42, h: 3.6, lv: 'Lv 1–3', top: '#3d7fc4', hor: '#c6dce4', sun: '#fff0cc', g: '#738a45', near: 55, far: 300 },
  forest: { n: '속삭이는 숲', x: -90, z: 25, r: 42, h: 6, lv: 'Lv 3–5', top: '#2f86a6', hor: '#b5dcc4', sun: '#ffe7a6', g: '#4b6338', near: 26, far: 150 },
  ruins: { n: '노을 유적', x: 88, z: 15, r: 38, h: 7, lv: 'Lv 5–8', top: '#4f6ec0', hor: '#f7c6a2', sun: '#ffb673', g: '#9c8658', near: 45, far: 210 },
  snow: { n: '수정 설원', x: -62, z: -82, r: 40, h: 16, lv: 'Lv 8–10', top: '#4f8bd8', hor: '#dfecfb', sun: '#fff8ee', g: '#dfe6ee', near: 35, far: 180 },
  volcano: { n: '재의 분화구', x: 55, z: -95, r: 38, h: 12, lv: 'Lv 11–12', top: '#35182f', hor: '#b0523c', sun: '#ffc4a0', g: '#3d3637', near: 28, far: 150 },
  bloom: { n: '벚꽃 언덕', x: -150, z: 225, r: 52, h: 12, lv: 'Lv 12–13', top: '#5a8fd0', hor: '#f3d6de', sun: '#fff0e6', g: '#7f9450', near: 50, far: 230, raid: 1 },
  desert: { n: '붉은 사막', x: 255, z: 40, r: 58, h: 8, lv: 'Lv 13–14', top: '#4a86c4', hor: '#efd3a4', sun: '#ffe2ac', g: '#c6a064', near: 50, far: 240, raid: 1 },
  swamp: { n: '안개 늪', x: -255, z: 60, r: 55, h: 3.2, lv: 'Lv 14–15', top: '#5d7f86', hor: '#a9b89a', sun: '#e6e0b0', g: '#55603a', near: 14, far: 120, raid: 1 },
  glacier: { n: '얼음 협곡', x: -215, z: -200, r: 58, h: 22, lv: 'Lv 16–17', top: '#3f6fc0', hor: '#cfe2f6', sun: '#f4f6ff', g: '#dbe6f0', near: 35, far: 200, raid: 1 },
  abyss: { n: '심연의 땅', x: 150, z: -265, r: 58, h: 14, lv: 'Lv 18–19', top: '#1b1430', hor: '#5b4378', sun: '#d6c0ff', g: '#3a3342', near: 24, far: 150, raid: 1 },
  /* 바깥땅 */
  maple: { n: '단풍 고원', x: 330, z: -400, r: 62, h: 10, lv: 'Lv 20–23', top: '#4f7fc0', hor: '#f4d3a8', sun: '#ffdca0', g: '#a3763c', near: 45, far: 220, out: 1 },
  storm: { n: '천둥 벌판', x: 530, z: -150, r: 62, h: 13, lv: 'Lv 24–27', top: '#2c3550', hor: '#7f8ba6', sun: '#dfe6ff', g: '#5b6a58', near: 30, far: 170, out: 1 },
  coral: { n: '산호 해안', x: 585, z: 190, r: 62, h: 3, lv: 'Lv 28–31', top: '#2b8ac8', hor: '#bdeaea', sun: '#fff4dc', g: '#dcc79a', near: 55, far: 260, out: 1 },
  fungi: { n: '거대 버섯 숲', x: 340, z: 460, r: 62, h: 5, lv: 'Lv 32–35', top: '#3c4a86', hor: '#a9b4d8', sun: '#e6dcff', g: '#4d6a5e', near: 24, far: 140, out: 1 },
  city: { n: '잠든 황금 왕도', x: -60, z: 530, r: 64, h: 8, lv: 'Lv 36–39', top: '#5a78b8', hor: '#f6dfae', sun: '#ffe6ac', g: '#a89a5e', near: 50, far: 230, out: 1 },
  bone: { n: '용의 무덤', x: -420, z: 410, r: 62, h: 7, lv: 'Lv 40–43', top: '#4a4454', hor: '#c9b39c', sun: '#ffe0c0', g: '#8d8070', near: 28, far: 160, out: 1 },
  star: { n: '별내린 들', x: -560, z: 40, r: 62, h: 6, lv: 'Lv 44–47', top: '#10183c', hor: '#5567a8', sun: '#cfd8ff', g: '#4f5f78', near: 35, far: 200, out: 1 },
  dawn: { n: '태초의 정원', x: -430, z: -420, r: 64, h: 14, lv: 'Lv 48–50', top: '#5fa0e0', hor: '#ffe9c8', sun: '#fff2c8', g: '#7f9c58', near: 55, far: 260, out: 1 },
};
const OZ = ['maple', 'storm', 'coral', 'fungi', 'city', 'bone', 'star', 'dawn'];
const RZ = ['bloom', 'desert', 'swamp', 'glacier', 'abyss'], ARENA = 24;
/* 지역 중심에서 섬 가운데 쪽으로 d만큼, a만큼 비껴 간 자리 */
const toward = (k, d, a) => { const o = ZONES[k], t = Math.atan2(-o.x, -o.z) + a; return [o.x + Math.sin(t) * d, o.z + Math.cos(t) * d]; };
const ZK = Object.keys(ZONES);
const CROSS = { x: 0, z: -22, h: 6 };
const PATHS = [[ZONES.village, ZONES.meadow], [ZONES.meadow, ZONES.forest], [ZONES.meadow, ZONES.ruins], [ZONES.meadow, CROSS], [CROSS, ZONES.snow], [CROSS, ZONES.volcano], [ZONES.village, ZONES.bloom], [ZONES.forest, ZONES.swamp], [ZONES.ruins, ZONES.desert], [ZONES.snow, ZONES.glacier], [ZONES.volcano, ZONES.abyss], [ZONES.bloom, ZONES.swamp], [ZONES.swamp, ZONES.glacier], [ZONES.desert, ZONES.abyss], ...[['abyss', 'maple'], ['maple', 'storm'], ['storm', 'coral'], ['coral', 'desert'], ['coral', 'fungi'], ['fungi', 'city'], ['city', 'bloom'], ['city', 'bone'], ['bone', 'star'], ['star', 'swamp'], ['star', 'dawn'], ['dawn', 'glacier']].map(p => p.map(k => ZONES[k]))];
const pathOut = { d: 0, h: 0 };
function pathAt(x, z) {
  pathOut.d = 1e9;
  const wx = x + (noise(x * .06, z * .06) - .5) * 9, wz = z + (noise(x * .06 + 40, z * .06) - .5) * 9;
  for (const [a, b] of PATHS) {
    if (wx < Math.min(a.x, b.x) - 60 && pathOut.d < 60 || wx > Math.max(a.x, b.x) + 60 && pathOut.d < 60) continue;
    const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((wx - a.x) * dx + (wz - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const d = Math.hypot(wx - a.x - dx * t, wz - a.z - dz * t);
    if (d < pathOut.d) { pathOut.d = d; pathOut.h = lerp(a.h, b.h, ss(.12, .88, t)); }
  }
  return pathOut;
}
function rawH(x, z) {
  if (x * x + z * z > 768 * 768) { pathOut.d = 1e3; return -7; }
  const r = Math.hypot(x, z) + (fbm(x * .02 + 9, z * .02) - .5) * 46, land = ss(740, 690, r), R0 = Math.hypot(x, z), wild = ss(135, 190, R0);
  let h = -7 + land * 10.5 + (fbm(x * .018, z * .018) - .5) * 15 * land + wild * land * 2.6;
  const rg = 1 - Math.abs(2 * fbm(x * .025 + 3, z * .025 + 7) - 1);
  h += rg * rg * lerp(26, 32, ss(330, 420, R0)) * Math.max(ss(-15, -80, z) * (1 - wild * .88), wild * ss(.56, .74, noise(x * .011 + 3, z * .011 + 9))) * land;
  { const bz = Math.max(0, 192 - z, z - 268), bd = Math.hypot(x - 8 + (noise(z * .05, 3) - .5) * 16, bz); h = lerp(h, -6, ss(50, 30, bd) * ss(140, 165, z)); } // 마을 앞 만
  const V = ZONES.volcano, vd = Math.hypot(x - V.x, z - V.z);
  for (const k of ZK) { const o = ZONES[k], d = Math.hypot(x - o.x, z - o.z); if (d > o.r * 1.32) continue; h = lerp(h, o.h + (fbm(x * .05, z * .05) - .5) * (k === 'village' ? .6 : o.raid ? 5 : 3) * (o.raid ? ss(27, 48, d) : ss(8, 26, d)), ss(o.r * 1.32, o.r * .8, d)); }
  h += Math.exp(-(((vd - 46) / 6.5) ** 2)) * (15 + fbm(x * .1, z * .1) * 12);
  h -= ss(29, 31, vd) * ss(38, 36, vd) * 2.4;
  const p = pathAt(x, z); h = lerp(h, p.h, ss(11, 3.5, p.d) * (vd < 28 ? 0 : 1));
  const ld = Math.hypot(x - 44, (z - 66) * 1.25) + (noise(x * .12, z * .12) - .5) * 6; h = lerp(h, -2.2, ss(19, 8, ld));
  return h;
}
const HF = new Float32Array(GN * GN), PD = new Float32Array(GN * GN);
for (let j = 0, i = 0; j < GN; j++)for (let k = 0; k < GN; k++, i++) { const x = k * CELL - HALF, z = j * CELL - HALF; HF[i] = rawH(x, z); PD[i] = pathOut.d; }
function bil(F, x, z) {
  const u = clamp((x + HALF) / CELL, 0, GN - 1.001), v = clamp((z + HALF) / CELL, 0, GN - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, q = j * GN + i;
  return a + b <= 1 ? F[q] + (F[q + 1] - F[q]) * a + (F[q + GN] - F[q]) * b : F[q + GN + 1] + (F[q + GN] - F[q + GN + 1]) * (1 - a) + (F[q + 1] - F[q + GN + 1]) * (1 - b);
}
const getH = (x, z) => bil(HF, x, z);
const slope = (x, z) => Math.hypot(getH(x + 1, z) - getH(x - 1, z), getH(x, z + 1) - getH(x, z - 1)) / 2;
function zoneAt(x, z) { let b = 'meadow', m = 1e9; for (const k of ZK) { const o = ZONES[k], d = Math.hypot(x - o.x, z - o.z) / o.r; if (d < m) { m = d; b = k; } } return b; }

/* ---------- 지오메트리 도우미: 정점 색으로 합치기 (그리기 횟수 최소화) ---------- */
/* 재질 번호: 0 매끈함 1 피부 2 직물 3 금속 4 목재 5 바위 6 석축 7 회벽 8 머리카락 9 비늘 10 얼음 11 가죽 12 기와 13 털 14 나무껍질 */
const MTC = {}; [['#5d4030 #85603f #7c5236 #6d4a35 #a97c50 #6d4631 #3b2d2f #33282b #4a4038 #3a2c2a', 4], ['#8b857c #8d98a0 #aab6bd #a8957a #c7b596 #2b2226 #3a2e33 #a9bdd6 #8298b8', 5], ['#9a948a #9c968c #b9b2a6 #8f857a #6f665d #6e6862 #5f5a55 #cdbb9d #b5a284', 6], ['#c8503c #b84432 #3f7f94 #5a6fa8 #d07a3c', 12], ['#f4e7cf #efe2c8 #f1dfc2 #f6ead4 #f2e6d0', 7], ['#4a5058 #59616b', 3], ['#5f8f6a #6f86b8 #fff6e6', 2]].forEach(([l, t]) => l.split(' ').forEach(c => { MTC[c] = t; }));
const TONE = { '#c8503c': '#8a4a3a', '#b84432': '#7c4134', '#3f7f94': '#4d6068', '#5a6fa8': '#565f70', '#d07a3c': '#8f5f41', '#f4e7cf': '#cfc4ae', '#efe2c8': '#c9bea8', '#f1dfc2': '#cbbba0', '#f6ead4': '#d2c8b3', '#f2e6d0': '#cdc3ae', '#5d4030': '#4b382c', '#85603f': '#6a5039', '#7c5236': '#5f4431', '#a97c50': '#83664a', '#ff6b4a': '#a8452f', '#e2573f': '#a04632', '#ee6a4a': '#9a4a34', '#ff7f6a': '#c0604e', '#ffd35c': '#cfa94c', '#f58bb0': '#c37a90', '#5f8f6a': '#5a6b52', '#6f86b8': '#5d6a80' };
const _geo = {};
/* 같은 위치의 법선을 평균해 이음새 없이 부드럽게 */
function smoothN(g) { g.computeVertexNormals(); const p = g.attributes.position, n = g.attributes.normal, m = {}; for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 2e3) + ',' + Math.round(p.getY(i) * 2e3) + ',' + Math.round(p.getZ(i) * 2e3); const q = m[k] || (m[k] = [0, 0, 0, []]); q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); q[3].push(i); } for (const k in m) { const q = m[k], l = Math.hypot(q[0], q[1], q[2]) || 1; for (const i of q[3]) { const x = q[0] / l * .35 + n.getX(i) * .65, y = q[1] / l * .35 + n.getY(i) * .65, z = q[2] / l * .35 + n.getZ(i) * .65, L = Math.hypot(x, y, z) || 1; n.setXYZ(i, x / L, y / L, z / L); } } return g; }
function baseGeo(t, a, b, c, d) {
  const key = [t, a, b, c, d].join(); if (_geo[key]) return _geo[key]; let g;
  if (t === 's') g = new THREE.SphereGeometry(a, b || 14, c || 10);
  else if (t === 'b') {
    g = new THREE.BoxGeometry(a, b, c, 3, 3, 3); const r = d === undefined ? Math.min(a, b, c) * .22 : d, p = g.attributes.position, n = g.attributes.normal, v = new THREE.Vector3(), q = new THREE.Vector3();
    if (r > 0) for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); const s = (x, h) => Math.abs(x) < h * .4 ? Math.sign(x) * (h - r) : x;
      v.set(s(v.x, a / 2), s(v.y, b / 2), s(v.z, c / 2));
      q.set(clamp(v.x, r - a / 2, a / 2 - r), clamp(v.y, r - b / 2, b / 2 - r), clamp(v.z, r - c / 2, c / 2 - r)); v.sub(q).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(q); p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  else if (t === 'c') g = new THREE.CylinderGeometry(a, b, c, d || 12, 1);
  else if (t === 'k') g = new THREE.ConeGeometry(a, b, c || 12, 1);
  else if (t === 'p') g = new THREE.CapsuleGeometry(a, b, 5, c || 12);
  else if (t === 't') g = new THREE.TorusGeometry(a, b, 8, c || 20, d || 6.2832);
  else if (t === 'o') g = new THREE.OctahedronGeometry(a, 0);
  else if (t === 'd') { g = new THREE.IcosahedronGeometry(1, 3); const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); let n = 1.04; for (let q = 0; q < 17; q++) { const t = q * 2.39996 + a * 31, y = 1 - (q + .5) / 8.5, h = Math.sqrt(1 - y * y), c = v.x * Math.cos(t) * h + v.y * y + v.z * Math.sin(t) * h; if (c > .2) n = Math.min(n, (.72 + ((q * 7.13 + a * 53) % 1) * .2) / c); } n += (noise(v.x * 5 + v.z * 3 + 9, v.y * 5 + v.z * 4 + 9) - .5) * .09; p.setXYZ(i, v.x * n * a, v.y * n * a, v.z * n * a); } g = smoothN(g); }
  else if (t === 'h') g = new THREE.SphereGeometry(a, 18, 10, 0, 6.2832, 0, b || 1.5708);
  else if (t === 'w') { const s = new THREE.Shape(); a.split(' ').forEach((q, i) => { const [x, y] = q.split(':').map(Number); i ? s.lineTo(x, y) : s.moveTo(x, y); }); g = new THREE.ExtrudeGeometry(s, { depth: b, bevelEnabled: !!c, bevelSize: c || 0, bevelThickness: c || 0, bevelSegments: 1 }); g.translate(0, 0, -b / 2); }
  return _geo[key] = g.index ? g.toNonIndexed() : g;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n3 = new THREE.Matrix3();
/* part = [[형태, 크기...], 색, [위치], [회전], [비율], 밝기(>1이면 발광)] */
function build(parts) {
  let n = 0; const gs = parts.map(p => { const g = baseGeo(...p[0]); n += g.attributes.position.count; return g; });
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), K = new Float32Array(n * 3), M = new Float32Array(n); let o = 0; const c = new THREE.Color();
  parts.forEach((p, i) => {
    const g = gs[i].attributes, t = p[2] || [0, 0, 0], r = p[3] || [0, 0, 0], s = p[4] === undefined || p[4] === null ? [1, 1, 1] : typeof p[4] === 'number' ? [p[4], p[4], p[4]] : p[4];
    _m.compose(_v.set(...t), _q.setFromEuler(_e.set(...r)), _s.set(...s)); _n3.getNormalMatrix(_m); c.set(TONE[p[1]] || p[1]); const em = p[5] || 1, mt = p[6] !== undefined ? p[6] : em > 1.05 ? 0 : MTC[p[1]] || 0;
    for (let k = 0; k < g.position.count; k++, o += 3) {
      _v.fromBufferAttribute(g.position, k).applyMatrix4(_m); P[o] = _v.x; P[o + 1] = _v.y; P[o + 2] = _v.z;
      _v.fromBufferAttribute(g.normal, k).applyMatrix3(_n3).normalize(); N[o] = _v.x; N[o + 1] = _v.y; N[o + 2] = _v.z; K[o] = c.r * em; K[o + 1] = c.g * em; K[o + 2] = c.b * em; M[o / 3] = mt;
    }
  });
  return pack(P, N, K, M);
}
function pack(P, N, K, M) { const g = new THREE.BufferGeometry(); g.setAttribute('mt', new THREE.BufferAttribute(M || new Float32Array(P.length / 3), 1)); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('color', new THREE.BufferAttribute(K, 3)); return g; }

/* ---------- 재질 ---------- */
const detTex = (() => { // R 직물  G 암석  B 나뭇결  A 돌/비늘 (이어 붙는 무늬)
  const n = 512, d = new Uint8Array(n * n * 4), pn = (x, y, px, py) => { const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = perm[xi % px], b = perm[(xi + 1) % px], r = yi % py, s = (yi + 1) % py; return lerp(lerp(perm[a + r], perm[b + r], u), lerp(perm[a + s], perm[b + s], u), v) / 255; };
  const G = 10, pts = []; for (let i = 0; i < G * G; i++) pts.push([rnd() * .8 + .1, rnd() * .8 + .1, rnd()]);
  for (let j = 0, i = 0; j < n; j++)for (let k = 0; k < n; k++, i += 4) {
    const u = k / n, v = j / n, a = pn(u * 6, v * 6, 6, 6), b = pn(u * 17, v * 17, 17, 17), c = pn(u * 48, v * 48, 48, 48), e = pn(u * 130, v * 130, 130, 130);
    const th = ((k >> 3) + (j >> 3)) & 1 ? Math.sin(u * n / 8 * PI_) : Math.sin(v * n / 8 * PI_); d[i] = clamp(.45 + Math.abs(th) * .35 + (c - .5) * .3 + (a - .5) * .3, 0, 1) * 255;
    d[i + 1] = clamp(a * .34 + (1 - Math.abs(2 * b - 1)) * .26 + c * .22 + e * .18, 0, 1) * 255;
    const w = u + (a - .5) * .05; d[i + 2] = clamp(pn(((w + 1) % 1) * 44, v * 3, 44, 3) * .5 + pn(((w + 1) % 1) * 120, v * 7, 120, 7) * .35 + c * .15, 0, 1) * 255;
    const gx = u * G, gy = v * G, xi = gx | 0, yi = gy | 0; let f1 = 9, f2 = 9, id = 0; for (let y = -1; y < 2; y++)for (let x = -1; x < 2; x++) { const q = pts[((yi + y + G) % G) * G + (xi + x + G) % G], D = Math.hypot(xi + x + q[0] - gx, yi + y + q[1] - gy); if (D < f1) { f2 = f1; f1 = D; id = q[2]; } else if (D < f2) f2 = D; }
    d[i + 3] = clamp(ss(.0, .22, f2 - f1) * (.62 + id * .2) + c * .12 + e * .06, 0, 1) * 255;
  }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const V4 = (...a) => new THREE.Vector4(...a), MAT = [ // 무늬 크기, 요철(m), 색 변화, 거칠기 | 채널
  [1, 0, 0, .45, 0, 1, 0, 0], [5, .0007, .1, .52, 0, 1, 0, 0], [9, .0011, .24, .92, .8, .2, 0, 0], [2.6, .001, .42, .4, 0, 1, 0, 0], [.8, .007, .55, .8, 0, .15, .85, 0], [.42, .018, .45, .93, 0, 1, 0, 0], [.34, .035, .5, .92, 0, .25, 0, .75],
  [.5, .012, .28, .95, 0, 1, 0, 0], [4, .0006, .4, .82, 0, 0, 1, 0], [.95, .016, .55, .46, 0, .15, 0, .85], [.5, .005, .2, .26, 0, 1, 0, 0], [5, .0015, .4, .58, 0, .5, 0, .5], [.75, .02, .5, .85, 0, .3, 0, .7], [2.6, .0022, .45, .9, 0, .1, .9, 0], [.5, .045, .75, .95, 0, .3, .7, 0], [9, .0011, .22, .88, .8, .2, 0, 0]];
const U = { dt: { value: detTex }, mA: { value: MAT.map(m => V4(...m.slice(0, 4))) }, mB: { value: MAT.map(m => V4(...m.slice(4))) }, uT: { value: 0 }, uP: { value: new THREE.Vector3() }, uD: { value: 0 }, uDC: { value: new THREE.Color('#fff') }, uRim: { value: new THREE.Color(.16, .18, .2) } };
const NOISE_GLSL = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}`;
function patch(mat, o) {
  mat.customProgramCacheKey = () => JSON.stringify(o) + LITE;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW;varying vec3 vWN;uniform float uT;uniform vec3 uP;${o.det ? 'attribute float mt;varying float vMt;varying vec3 vO,vON;' : ''}`)
      .replace('#include <project_vertex>', `${o.det ? 'vMt=mt;vO=position;vON=normal;' : ''}vec4 wp=vec4(transformed,1.);
#ifdef USE_INSTANCING
wp=instanceMatrix*wp;
#endif
wp=modelMatrix*wp;
${o.wind ? `{vec3 b=(modelMatrix*instanceMatrix[3]).xyz;float k=max(0.,wp.y-b.y)*${o.wind.toFixed(3)};
float w=sin(uT*1.7+b.x*.16+b.z*.11)+.5*sin(uT*3.9+wp.x*.7+wp.z*.5);wp.x+=w*k;wp.z+=w*k*.5;
${o.push ? 'vec2 d=wp.xz-uP.xz;float l=length(d)+.001;float f=smoothstep(1.3,.1,l)*step(abs(b.y-uP.y),2.);wp.xz+=d/l*f*.45*step(.05,k);wp.y-=f*.35*step(.05,k);float q=smoothstep(' + (LITE ? '27.,18.' : '47.,36.') + ',distance(b.xz,uP.xz));wp.y=mix(b.y-.2,wp.y,q);' : ''}}` : ''}
vW=wp.xyz;vWN=normalize(mat3(modelMatrix)*objectNormal);
vec4 mvPosition=viewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);
    let f = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;varying vec3 vWN;uniform float uT;uniform vec3 uP,uRim,uDC;uniform float uD;uniform sampler2D dt;' + NOISE_GLSL + (o.det || o.ground ? `float gH;
vec3 bump(vec3 n,float h,vec3 vp,float fd){vec3 sx=dFdx(vp),sy=dFdy(vp);vec3 r1=cross(sy,n),r2=cross(n,sx);float de=dot(sx,r1)*fd;vec3 g=sign(de)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(de)*n-g);}` : '') + (o.det ? 'varying float vMt;varying vec3 vO,vON;uniform vec4 mA[16],mB[16];' : ''));
    if (o.det && LITE) f = f.replace('#include <color_fragment>', `#include <color_fragment>
int mi=int(vMt+.5);vec4 ma=mA[mi];vec3 an=abs(vON);vec3 q=vO*ma.x;vec2 tu=an.y>an.x&&an.y>an.z?q.xz:an.x>an.z?q.zy:q.xy;float hh=dot(texture2D(dt,tu),mB[mi]);
if(max(vColor.r,max(vColor.g,vColor.b))<1.05)diffuseColor.rgb*=1.+(hh-.5)*2.*ma.z+(mi==3?.35:0.);`);
    else if (o.det) {
      f = f.replace('#include <color_fragment>', `#include <color_fragment>
int mi=int(vMt+.5);vec4 ma=mA[mi];vec3 an=pow(abs(vON),vec3(4.));an/=an.x+an.y+an.z+1e-4;vec3 q=vO*ma.x;
vec4 tx=mi==13?texture2D(dt,q.yz)*an.x+texture2D(dt,q.xz)*an.y+texture2D(dt,q.xy)*an.z:texture2D(dt,q.zy)*an.x+texture2D(dt,q.xz)*an.y+texture2D(dt,q.xy)*an.z;
float hh=dot(tx,mB[mi]);gH=hh*ma.y;if(max(vColor.r,max(vColor.g,vColor.b))<1.05)diffuseColor.rgb*=1.+(hh-.5)*2.*ma.z;
if(mi==15&&vO.y<1.06&&abs(vO.x)<.24){float ql=smoothstep(.01,.09,abs(fract(atan(vO.x,vO.z)*4.138)-.5));ql=min(ql,smoothstep(.0012,.0045,abs(vO.y-.655)));gH+=ql*.003;diffuseColor.rgb*=mix(.74,1.,ql);}`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(ma.w+(hh-.5)*.25,.06,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mi==3?.92:0.;')
        .replace('#include <normal_fragment_maps>', 'if(ma.y>0.)normal=bump(normal,gH,-vViewPosition,faceDirection);');
    }
    if (o.dis) f = f.replace('#include <clipping_planes_fragment>', 'float dn=vn(vO.xy*9.+vO.z*5.)*.6+vn(vO.zy*23.+vO.x*7.)*.4;if(dn<uD)discard;');
    if (o.ground && !LITE) f = f.replace('#include <normal_fragment_maps>', 'normal=bump(normal,gH,-vViewPosition,1.);');
    if (o.fade) f = f.replace('#include <clipping_planes_fragment>', `{vec3 a=uP+vec3(0.,1.,0.)-cameraPosition;float L=length(a);a/=L;vec3 b=vW-cameraPosition;float t=dot(b,a);
float d=length(b-a*t);float k=smoothstep(${o.leaf ? '5.2,2.6' : '3.1,1.3'},d)*smoothstep(L-.4,L-2.2,t);k=max(k,smoothstep(${o.leaf ? '11.,6.5' : '5.,2.5'},length(b)));
if(k*${o.leaf ? '1.01' : '.94'}>fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))))discard;}`);
    if (o.leaf) f = f.replace('#include <normal_fragment_begin>', 'vec3 normal=normalize(vNormal);vec3 geometryNormal=normal;');
    if (o.ground && LITE) f = f.replace('#include <map_fragment>', `vec4 dx=texture2D(dt,vW.xz*.3),dz=texture2D(dt,vW.xz*.045);vec3 g=texture2D(map,vUv+(dz.rg-.5)*.004).rgb;float sl=1.-normalize(vWN).y;float rk=smoothstep(.2,.36,sl+(dx.r-.5)*.12);
vec3 rc=mix(vec3(.13,.12,.125),vec3(.36,.33,.3),texture2D(dt,vec2(dot(vW.xz,vec2(.7)),vW.y)*.16).g);rc=mix(rc,rc*vec3(1.5,1.7,2.),smoothstep(17.,24.,vW.y));float vd=distance(vW.xz,vec2(55.,-95.));rc*=mix(vec3(.3,.26,.27),vec3(1.),smoothstep(52.,66.,vd));
g*=(.66+.68*dx.g)*(.78+.42*dz.g);g=mix(g,rc,rk);g=mix(g,vec3(.86,.91,.97),smoothstep(19.,23.,vW.y+dx.r*2.)*smoothstep(.5,.25,sl)*smoothstep(58.,70.,vd));diffuseColor.rgb*=g;`);
    else if (o.ground) f = f.replace('#include <map_fragment>', `vec2 wv=vec2(vn(vW.xz*.9),vn(vW.xz*.9+37.))-.5;
vec3 g=texture2D(map,vUv+wv*.0042).rgb;float n1=vn(vW.xz*3.1),n2=vn(vW.xz*11.),n3=vn(vW.xz*.21);
g*=.8+.17*n1+.17*n2+.14*n3;float sl=1.-normalize(vWN).y;float rk=smoothstep(.2,.36,sl+(n1-.5)*.12);
float st=vn(vec2(vW.y*2.6+n1*1.3,dot(vW.xz,vec2(.25))));vec3 rc=mix(vec3(.13,.12,.125),vec3(.36,.33,.3),st)*(.75+.5*n2);rc=mix(rc,rc*vec3(1.5,1.7,2.),smoothstep(17.,24.,vW.y));
rc*=mix(vec3(.3,.26,.27),vec3(1.),smoothstep(52.,66.,distance(vW.xz,vec2(55.,-95.))));vec4 dx=texture2D(dt,vW.xz*.3),dy=texture2D(dt,vec2(dot(vW.xz,vec2(.7,.7)),vW.y)*.16);g*=.62+.72*dx.g;g*=mix(1.,.75+.45*texture2D(dt,vW.xz*.045).g,.9);rc*=.5+dy.g*.95;gH=mix(dx.g*.02,dy.g*.2,rk);g=mix(g,rc,rk);float snow=smoothstep(19.,23.,vW.y+n1*2.)*smoothstep(.5,.25,sl);float vd=distance(vW.xz,vec2(55.,-95.));g=mix(g,vec3(.86,.91,.97),snow*smoothstep(58.,70.,vd));diffuseColor.rgb*=g;`);
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
${o.rim ? '{float fr=1.-max(dot(normal,normalize(vViewPosition)),0.);totalEmissiveRadiance+=uRim*pow(fr,3.)*.55;}' : ''}
${o.leaf ? 'totalEmissiveRadiance+=diffuseColor.rgb*.13;' : ''}
#ifdef USE_COLOR
{float mx=max(vColor.r,max(vColor.g,vColor.b));if(mx>1.05)totalEmissiveRadiance+=vColor.rgb*.75;}
#endif
${o.dis ? 'totalEmissiveRadiance+=uDC*smoothstep(uD+.14,uD,dn)*step(.001,uD)*2.2;' : ''}
${o.flash ? `totalEmissiveRadiance+=vec3(${o.flash});` : ''}`);
    s.fragmentShader = f;
  };
  return mat;
}
const Mat = p => { if (!LITE) return new THREE.MeshStandardMaterial(p); const { roughness, ...q } = p; return new THREE.MeshLambertMaterial(q); };
const vcMat = patch(Mat({ vertexColors: true, roughness: .82 }), { fade: 1, det: 1 });
const chMat = patch(Mat({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), { rim: 1, det: 1 });
const hitMat = patch(Mat({ vertexColors: true, roughness: .6, side: THREE.DoubleSide }), { rim: 1, det: 1, flash: '.3,.16,.1' });
const iceMat = patch(Mat({ vertexColors: true, roughness: .25, side: THREE.DoubleSide, color: '#8fd0ff' }), { rim: 1, det: 1, flash: '.06,.24,.42' });

const petMat = patch(Mat({ vertexColors: true, roughness: .45, side: THREE.DoubleSide, color: '#7dffd0' }), { rim: 1, det: 1, flash: '.0,.09,.07' }), emberMat = patch(Mat({ vertexColors: true, roughness: .45, side: THREE.DoubleSide, color: '#ffb884' }), { rim: 1, det: 1, flash: '.24,.05,.0' }); // 소환수
emberMat.color.setRGB(1.5, .36, .08); petMat.color.multiplyScalar(1.25);
const disMat = patch(Mat({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), { rim: 1, det: 1, dis: 1 }); // 보스가 사라질 때
/* 색만 다른 몬스터용 재질 */
const TINT = {}, tintMat = (c, k = 1) => TINT[c + k] || (TINT[c + k] = (() => { const m = patch(Mat({ vertexColors: true, roughness: .62, side: THREE.DoubleSide, color: c }), { rim: 1, det: 1 }); m.color.multiplyScalar(k); return m; })());

/* ---------- 장면 ---------- */
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !LITE, powerPreference: 'high-performance', stencil: false });
renderer.outputEncoding = THREE.sRGBEncoding; THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', 'vec3 CustomToneMapping( vec3 color ) { vec3 c = ACESFilmicToneMapping( color ); return mix( vec3( dot( c, vec3( .3, .59, .11 ) ) ), c, .74 ); }'); // 필름 톤 + 채도 낮춤
renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = .9;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = LITE ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; if (LITE) renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(48, 1, .3, 620);
const rawColor = h => { const c = new THREE.Color(), n = parseInt(h.slice(1), 16); c.r = (n >> 16) / 255; c.g = (n >> 8 & 255) / 255; c.b = (n & 255) / 255; return c; };
scene.fog = new THREE.Fog(0, 55, 230);
const SUN = new THREE.Vector3(-.55, .68, .48).normalize();
const sun = new THREE.DirectionalLight('#fff', 2.55); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 150 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05;
const hemi = new THREE.HemisphereLight('#cfe6ff', '#5d5a44', .6); scene.add(sun, sun.target, hemi);

/* 지역별 분위기 */
const ENV = {}; for (const k of ZK) { const o = ZONES[k]; ENV[k] = { top: rawColor(o.top), hor: rawColor(o.hor), sun: C(o.sun), hs: C(o.hor), near: o.near, far: o.far }; }
const env = { top: ENV.village.top.clone(), hor: ENV.village.hor.clone(), sun: ENV.village.sun.clone(), hs: ENV.village.hs.clone(), near: 55, far: 230 };
function updateEnv(zone, dt) {
  const e = ENV[zone], k = 1 - Math.exp(-dt * 1.1);
  env.top.lerp(e.top, k); env.hor.lerp(e.hor, k); env.sun.lerp(e.sun, k); env.hs.lerp(e.hs, k); env.near = lerp(env.near, e.near, k); env.far = lerp(env.far, e.far, k);
  scene.fog.color.copy(env.hor); scene.fog.near = env.near; scene.fog.far = env.far; sun.color.copy(env.sun); hemi.color.copy(env.hs); const ei = lerp(chMat.envMapIntensity, zone === 'volcano' || zone === 'abyss' || zone === 'star' ? .25 : .6, k); for (const m of [vcMat, chMat, hitMat, iceMat, ...Object.values(TINT)]) m.envMapIntensity = ei;
}

/* 하늘 */
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, toneMapped: false, uniforms: { uT: U.uT, top: { value: env.top }, hor: { value: env.hor }, sc: { value: env.sun }, sd: { value: SUN } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}',
  fragmentShader: NOISE_GLSL + `varying vec3 d;uniform float uT;uniform vec3 top,hor,sc,sd;
void main(){vec3 n=normalize(d);float y=max(n.y,0.);vec3 c=mix(hor,top,1.-exp(-y*3.6));float s=max(dot(n,sd),0.);
c+=sc*(pow(s,900.)*3.+pow(s,50.)*.22+pow(s,6.)*.1);
if(n.y>.015){vec2 p=n.xz/(n.y+.22)*2.1+uT*.006;float q=vn(p)*.5+vn(p*2.1+3.)*.27+vn(p*4.3)*.15+vn(p*9.)*.08;float m=smoothstep(.5,.72,q)*smoothstep(.015,.2,n.y);
float li=smoothstep(.45,.85,q-.1*vn(p*2.1+vec2(.25,-.2)));c=mix(c,mix(vec3(1.02),mix(hor,top,.3),li*.6)*mix(vec3(1.),sc,.35),m*.85);}
gl_FragColor=vec4(c,1.);}`
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMat); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);

{ const es = new THREE.Scene(), m = sky.clone(), g = new THREE.Mesh(new THREE.CircleGeometry(40, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#55603c' })); g.position.y = -2; es.add(m, g); renderer.toneMapping = THREE.NoToneMapping; const pg = new THREE.PMREMGenerator(renderer); scene.environment = pg.fromScene(es, .02, .1, 100).texture; pg.dispose(); renderer.toneMapping = THREE.CustomToneMapping; }
/* 땅 색 텍스처 (미니맵에도 사용) */
const TN = LITE ? 1024 : 1536, TD = new Uint8Array(TN * TN * 4); {
  const Z = ZK.map(k => ({ ...ZONES[k], c: rawColor(ZONES[k].g) })), c = new THREE.Color(), base = rawColor('#687f42'), sand = rawColor('#cdbb90'), path = rawColor('#94795a'), cob = rawColor('#8a857c'), ash = rawColor('#7a5a50'), sea = rawColor('#8fb9a6'), dark = rawColor('#4a6234');
  for (let j = 0, i = 0; j < TN; j++)for (let k = 0; k < TN; k++, i += 4) {
    const x = (k + .5) / TN * SIZE - HALF, z = (j + .5) / TN * SIZE - HALF, h = getH(x, z); if (h < -5) { TD[i] = sea.r * 255; TD[i + 1] = sea.g * 255; TD[i + 2] = sea.b * 255; TD[i + 3] = 255; continue; } const pd = bil(PD, x, z), n = fbm(x * .06, z * .06), jx = (n - .5) * 26;
    c.copy(base).lerp(dark, ss(.45, .75, n) * .55);
    for (const o of Z) { if (Math.abs(x - o.x) > o.r * 3.4 + 14 || Math.abs(z - o.z) > o.r * 3.4 + 14) continue; const d = Math.hypot(x - o.x, z - o.z) + jx; c.lerp(o.c, .5 * ss(o.r * 3.4, o.r * 1.1, d)); if (d > o.r * 1.5) continue; c.lerp(o.c, ss(o.r * 1.5, o.r * .85, d) * (.8 + n * .3 > 1 ? 1 : .8 + n * .3)); }
    c.lerp(sand, ss(1.9, .9, h + n)); if (h < 0) c.lerp(sea, ss(0, -3, h));
    const zo = zoneAt(x, z), vd = Math.hypot(x, z - 100);
    c.lerp(zo === 'volcano' || zo === 'abyss' || zo === 'bone' ? ash : zo === 'snow' || zo === 'glacier' || zo === 'city' || zo === 'dawn' ? cob : path, ss(3.4, 2, pd + n) * .9); c.lerp(path, ss(13, 9, vd + n * 5) * .9); c.lerp(cob, ss(8, 6.5, vd + n * 2));
    if (ZONES[zo].raid) { const a = Math.hypot(x - ZONES[zo].x, z - ZONES[zo].z); if (a < 28) { c.lerp(cob, ss(26.5, 24.5, a + n) * .72); c.lerp(ash, (Math.exp(-(((a - 22.5) / .8) ** 2)) + Math.exp(-(((a - 11) / .6) ** 2))) * .7); } }
    TD[i] = c.r * 255; TD[i + 1] = c.g * 255; TD[i + 2] = c.b * 255; TD[i + 3] = 255;
  }
}
const groundTex = new THREE.DataTexture(TD, TN, TN); groundTex.encoding = THREE.sRGBEncoding; groundTex.minFilter = THREE.LinearMipmapLinearFilter; groundTex.magFilter = THREE.LinearFilter; groundTex.generateMipmaps = true; groundTex.anisotropy = 4; groundTex.needsUpdate = true;
const groundCol = (x, z, c) => { const i = ((clamp((z + HALF) / SIZE, 0, .999) * TN | 0) * TN + (clamp((x + HALF) / SIZE, 0, .999) * TN | 0)) * 4; return c.setRGB(TD[i] / 255, TD[i + 1] / 255, TD[i + 2] / 255).convertSRGBToLinear(); };

const landM = [];
/* 지형: 16x16 조각 → 화면 밖은 그리지 않음 */
const groundMat = patch(new THREE.MeshLambertMaterial({ map: groundTex }), { ground: 1 }); {
  const K = 16, S = (GN - 1) / K, idx = []; for (let j = 0; j < S; j++)for (let i = 0; i < S; i++) { const a = j * (S + 1) + i, b = a + 1, c = a + S + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const ib = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  for (let cj = 0; cj < K; cj++)for (let ci = 0; ci < K; ci++) {
    const m = (S + 1) ** 2, P = new Float32Array(m * 3), N = new Float32Array(m * 3), Q = new Float32Array(m * 2); let o = 0, q = 0;
    for (let j = 0; j <= S; j++)for (let i = 0; i <= S; i++, o += 3) {
      const x = (ci * S + i) * CELL - HALF, z = (cj * S + j) * CELL - HALF; P[o] = x; P[o + 1] = getH(x, z); P[o + 2] = z;
      _v.set(getH(x - CELL, z) - getH(x + CELL, z), 2 * CELL, getH(x, z - CELL) - getH(x, z + CELL)).normalize(); N[o] = _v.x; N[o + 1] = _v.y; N[o + 2] = _v.z; Q[q++] = (x + HALF) / SIZE; Q[q++] = (z + HALF) / SIZE;
    }
    let top = -9; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]); if (top < -5) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Q, 2)); g.setIndex(ib);
    const me = new THREE.Mesh(g, groundMat); me.receiveShadow = true; me.matrixAutoUpdate = false; scene.add(me); landM.push({ x: (ci + .5) * S * CELL - HALF, z: (cj + .5) * S * CELL - HALF, r: S * CELL * .71, mesh: me, kind: 'land', far: LITE ? 230 : 340 });
  }
}

/* 물 */
const hTex = (() => { const d = new Uint8Array(GN * GN * 4); for (let i = 0; i < GN * GN; i++) { const v = clamp((HF[i] + 8) / 16, 0, 1) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } const t = new THREE.DataTexture(d, GN, GN); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
const water = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, uniforms: { uT: U.uT, h: { value: hTex }, top: { value: env.top }, hor: { value: env.hor }, sc: { value: env.sun }, sd: { value: SUN }, fn: { value: 55 }, ff: { value: 230 } },
  vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: NOISE_GLSL + `varying vec3 w;uniform float uT,fn,ff;uniform sampler2D h;uniform vec3 top,hor,sc,sd;
void main(){vec2 uv=(w.xz+${HALF}.)/${SIZE}.;float d=8.;if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.)d=clamp(8.-texture2D(h,uv).r*16.,0.,8.);
vec2 p=w.xz*.55;float e=.35;float t=uT*.55;
#define W(q) (vn(q+vec2(t,t*.6))+.6*vn(q*2.3-vec2(t*1.3,-t)))
float a=W(p),bx=W(p+vec2(e,0.)),bz=W(p+vec2(0.,e));vec3 n=normalize(vec3((a-bx)*.55,1.,(a-bz)*.55));
vec3 v=normalize(cameraPosition-w);float fr=.05+.75*pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);
vec3 deep=mix(vec3(.02,.27,.42),top,.25),sh=vec3(.16,.72,.72);vec3 c=mix(sh,deep,smoothstep(.2,5.,d));
c=mix(c,mix(hor,top,clamp(r.y*1.6,0.,1.)),fr);c+=sc*pow(max(dot(r,sd),0.),220.)*1.6;
float f=smoothstep(.55,.0,d+.32*sin(uT*1.1+vn(w.xz*.35)*7.)-.12);f*=smoothstep(.25,.6,vn(w.xz*2.2+t)+.25);c=mix(c,vec3(1.),f*.85);
float al=mix(.5,.93,smoothstep(0.,3.,d))+f;float L=distance(w,cameraPosition);c=mix(c,hor,smoothstep(fn,ff,L));
gl_FragColor=vec4(c,max(clamp(al,0.,1.),smoothstep(fn,ff,L)));}`
})); water.renderOrder = 2; scene.add(water);

/* 용암 */
const lavaMat = new THREE.ShaderMaterial({
  toneMapped: false, uniforms: { uT: U.uT }, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
  fragmentShader: NOISE_GLSL + 'varying vec3 w;uniform float uT;void main(){vec2 p=w.xz*.5;float n=vn(p+vec2(uT*.15,0.)+vn(p*2.-uT*.1));float m=vn(p*3.+uT*.2);float k=n*.7+m*.3;vec3 c=mix(vec3(.28,.04,.03),vec3(1.,.33,.05),smoothstep(.3,.5,k));c=mix(c,vec3(1.,.86,.35),smoothstep(.55,.78,k));gl_FragColor=vec4(c,1.);}'
});
{ const V = ZONES.volcano, l = new THREE.Mesh(new THREE.RingGeometry(26, 40, 64, 1).rotateX(-Math.PI / 2), lavaMat); l.position.set(V.x, V.h - 1.3, V.z); scene.add(l); }

/* ---------- 충돌 ---------- */
const CC = 8, CG = SIZE / CC, cols = Array.from({ length: CG * CG }, () => []);
function addCol(x, z, r) { const o = { x, z, r }, m = r + 1; for (let j = Math.floor((z - m + HALF) / CC); j <= (z + m + HALF) / CC; j++)for (let i = Math.floor((x - m + HALF) / CC); i <= (x + m + HALF) / CC; i++)if (i >= 0 && j >= 0 && i < CG && j < CG) cols[j * CG + i].push(o); }
function collide(p, r) {
  const i = Math.floor((p.x + HALF) / CC), j = Math.floor((p.z + HALF) / CC); if (i < 0 || j < 0 || i >= CG || j >= CG) return;
  const L = cols[j * CG + i]; for (let k = 0; k < L.length; k++) { const c = L[k], dx = p.x - c.x, dz = p.z - c.z, m = c.r + r, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 1e-6) { const d = Math.sqrt(d2); p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; } }
}
function walk(p, dx, dz, r) {
  const h = getH(p.x, p.z), L = Math.hypot(dx, dz); if (L < 1e-5) return;
  const ok = (x, z) => { const q = L || 1, n = getH(p.x + x / q * .7, p.z + z / q * .7); return n > -.75 && (n - h) / .7 < 1.15; };
  if (ok(dx, dz)) { p.x += dx; p.z += dz; } else if (ok(Math.sign(dx) * L, 0) && Math.abs(dx) > .1 * L) p.x += dx; else if (ok(0, Math.sign(dz) * L) && Math.abs(dz) > .1 * L) p.z += dz;
  collide(p, r);
}

/* ---------- 인스턴스 청크 ---------- */
const chunks = [...landM]; // {x,z,mesh,max,kind}
function instChunks(geo, mat, list, cs, kind, far, cast, recv) {
  const B = {}; for (const o of list) { const k = Math.floor(o.x / cs) + ',' + Math.floor(o.z / cs); (B[k] = B[k] || []).push(o); }
  const mx = new THREE.Matrix4(); geo.computeBoundingSphere(); const br = geo.boundingSphere.radius + geo.boundingSphere.center.length();
  for (const k in B) {
    const L = B[k], g = new THREE.BufferGeometry(); for (const a in geo.attributes) g.setAttribute(a, geo.attributes[a]); if (geo.index) g.setIndex(geo.index);
    const me = new THREE.InstancedMesh(g, mat, L.length); let cx = 0, cz = 0, cy = 0, ms = 0;
    L.forEach((o, i) => { mx.compose(_v.set(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.tx || 0, o.ry || 0, o.tz || 0)), _s.set(o.s, o.sy || o.s, o.s)); me.setMatrixAt(i, mx); if (o.c) me.setColorAt(i, o.c); cx += o.x; cy += o.y; cz += o.z; ms = Math.max(ms, o.s, o.sy || 0); });
    const n = L.length, c = new THREE.Vector3(cx / n, cy / n, cz / n); let R = 0; for (const o of L) R = Math.max(R, Math.hypot(o.x - c.x, o.y - c.y, o.z - c.z)); g.boundingSphere = new THREE.Sphere(c, R + br * ms);
    me.castShadow = cast; me.receiveShadow = recv; me.matrixAutoUpdate = false; scene.add(me); const big = kind === 'big', [ci, cj] = k.split(',').map(Number); chunks.push(big ? { x: (ci + .5) * cs, z: (cj + .5) * cs, r: cs * .71, mesh: me, max: n, kind, far } : { x: c.x, z: c.z, r: R, mesh: me, max: n, kind, far });
  }
}
/* 잎 텍스처 */
const leafTex = (() => {
  const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n; const g = cv.getContext('2d');
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.28, r = Math.sqrt(rnd()) * 104, v = 120 + rnd() * 130 | 0, L = 10 + rnd() * 7; g.save(); g.translate(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); g.rotate(a + (rnd() - .5) * 1.8); g.fillStyle = `rgb(${v},${v},${v * .9 | 0})`; g.beginPath(); g.moveTo(-L, 0); g.bezierCurveTo(-L * .3, -L * .75, L * .5, -L * .45, L * 1.2, 0); g.bezierCurveTo(L * .5, L * .45, -L * .3, L * .75, -L, 0); g.fill(); g.strokeStyle = `rgba(${v + 40},${v + 40},${v},.8)`; g.lineWidth = 1.3; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L * 1.1, 0); g.stroke(); g.restore(); }
  const im = g.getImageData(0, 0, n, n).data; for (let i = 0; i < im.length; i += 4)if (im[i + 3] < 250) { const a = im[i + 3]; im[i] = im[i + 1] = im[i + 2] = 170; im[i + 3] = a; }
  const t = new THREE.DataTexture(new Uint8Array(im.buffer), n, n); t.encoding = THREE.sRGBEncoding; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
})();
function leafGeo(blobs, n, size) {
  const P = [], N = [], K = [], Q = [], I = []; let tot = 0, lo = 1e9, hi = -1e9; blobs.forEach(b => { tot += b[3] * b[3]; lo = Math.min(lo, b[1] - b[3]); hi = Math.max(hi, b[1] + b[3]); });
  const d = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let r = rnd() * tot, b = blobs[0]; for (const q of blobs) { r -= q[3] * q[3]; if (r <= 0) { b = q; break; } }
    d.set(rr(-1, 1), rr(-.7, 1), rr(-1, 1)).normalize(); const R = b[3], sy = b[4] || 1; c.set(b[0] + d.x * R * .78, b[1] + d.y * R * .78 * sy, b[2] + d.z * R * .78);
    t.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(.7).add(d).normalize(); u.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).cross(t).normalize(); w.crossVectors(t, u); const s = size * rr(.75, 1.2) * (.5 + .5 * Math.min(1, R));
    const ao = lerp(.5, 1.08, clamp((c.y - lo) / (hi - lo), 0, 1)) * lerp(.85, 1, (d.y + 1) / 2), q = P.length / 3;
    for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = c.x + (u.x * a + w.x * e) * s, py = c.y + (u.y * a + w.y * e) * s, pz = c.z + (u.z * a + w.z * e) * s; P.push(px, py, pz); t.set(px - b[0], (py - b[1]) / sy + R * .25, pz - b[2]).normalize(); N.push(t.x, t.y, t.z); K.push(ao, ao, ao); Q.push(a * .5 + .5, e * .5 + .5); }
    I.push(q, q + 1, q + 2, q, q + 2, q + 3);
  }
  const g = new THREE.BufferGeometry(), F = (a, k) => new THREE.Float32BufferAttribute(a, k); g.setAttribute('position', F(P, 3)); g.setAttribute('normal', F(N, 3)); g.setAttribute('color', F(K, 3)); g.setAttribute('uv', F(Q, 2)); g.setIndex(I); return g;
}
const leafMat = patch(new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: .5, side: THREE.DoubleSide, vertexColors: true }), { wind: .012, leaf: 1, fade: 1 });
const grassMat = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, vertexColors: true }), { wind: .16, push: 1, leaf: 1 });

let growGrass = () => {};
/* 배치 */
const pathD = (x, z) => bil(PD, x, z), tmpC = new THREE.Color();
const SEALS = [[72, 0], [108, 4], [92, 38]], HERBS = [[-22, 48], [20, 22], [-18, 12], [26, 50], [-34, 30], [8, 58]];
const WAYS = { village: [7, 88], meadow: [6, 30], forest: [-72, 31], ruins: [70, 24], snow: [-47, -66], volcano: [24, -50] }, ALTAR = {}; for (const k of RZ) { WAYS[k] = toward(k, 40, .24); ALTAR[k] = toward(k, 31, -.26); } for (const k of OZ) WAYS[k] = toward(k, 42, .2);
const CAMP = {}, RELIC = {}, LAIR = {}; for (const k of OZ) { CAMP[k] = toward(k, 33, -.16); LAIR[k] = toward(k, -22, 0); RELIC[k] = [1.1, 2.2, 4.1, 5.2].map((a, i) => toward(k, 38 + i % 2 * 9, a)); }
const keep = [...Object.values(CAMP), ...Object.values(RELIC).flat(), ...Object.values(ALTAR), ...SEALS, ...HERBS, ...Object.values(WAYS), [-66, 20], [66, 12], [-42, -60]];
{
  const T = { oak: [], oak2: [], pine: [], bush: [], rock: [], dead: [], crys: [], mush: [], cact: [], vio: [], coral: [] }, all = [], gr = new Map(), gk = (i, j) => i * 4096 + j;
  const free = (x, z, r) => { const ci = (x + HALF) >> 3, cj = (z + HALF) >> 3; for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const L = gr.get(gk(i, j)); if (L) for (const o of L) if ((o.x - x) ** 2 + (o.z - z) ** 2 < (o.r + r) ** 2) return false; } for (const k of keep) if ((k[0] - x) ** 2 + (k[1] - z) ** 2 < (r + 2.4) ** 2) return false; return true; };
  const greens = ['#5f7f38', '#718c40', '#50713a', '#7f9446'].map(C), deep = ['#3b5e35', '#466b38', '#335437', '#5b7539'].map(C), fall = ['#a85f33', '#b9853a', '#8f4631', '#b99a4a'].map(C), pinec = ['#3b5748', '#4a6654', '#8a9f9c', '#bccacb'].map(C), pink = C('#d3a0ac');
  for (let i = 0; i < 42000 + 92000; i++) {
    const inn = i < 42000, x = inn ? rr(-362, 362) : rr(-735, 735), z = inn ? rr(-362, 362) : rr(-735, 735); if (!inn && Math.abs(x) < 362 && Math.abs(z) < 362) continue; const h = getH(x, z); if (h < 1.3) continue; const sl = slope(x, z), zo = zoneAt(x, z), Z = ZONES[zo], d = Math.hypot(x - Z.x, z - Z.z), pd = pathD(x, z), q = rnd(); if (pd < 4.2) continue;
    if (zo === 'village' && d < 30 || Z.raid && d < 32 || Z.out && Math.hypot(x - LAIR[zo][0], z - LAIR[zo][1]) < 19) continue;
    const o = { x, y: h - .1, z, ry: rnd() * 6.28, s: 1 }, put = (k, r, s, c, col) => { if (!free(x, z, r)) return; o.s = s; o.c = c; o.r = r; T[k].push(o); { const q = gk((x + HALF) >> 3, (z + HALF) >> 3); let L = gr.get(q); if (!L) gr.set(q, L = []); L.push(o); } if (col) addCol(x, z, col * s); }, pick = a => a[rnd() * a.length | 0].clone().offsetHSL(rr(-.015, .015), 0, rr(-.03, .03));
    if (sl > .75) { if (q < .1) put('rock', 2, rr(1, 2.6), C(Math.hypot(x - 55, z + 95) < 80 ? '#5c5355' : '#a39d95'), .8); continue; }
    if (zo === 'forest') { if (d < 12 ? q < .02 : q < .5) put(q < .2 ? 'oak2' : 'oak', rr(2.3, 3.6), rr(1.1, 1.75), pick(deep), .42); else if (q < .62) put('bush', 1.2, rr(.7, 1.3), pick(deep)); else if (q < .66) put('rock', 1.5, rr(.5, 1.4), C('#8b9a80'), .8); else if (q < .7) put('mush', 1, rr(.7, 1.6), null); }
    else if (zo === 'ruins') { if (d > 14 ? q < .09 : q < .01) put(q < .04 ? 'oak2' : 'oak', 4, rr(.9, 1.35), pick(fall), .42); else if (q > .9) put('bush', 1.5, rr(.6, 1.1), pick(fall)); else if (q > .86) put('rock', 1.6, rr(.5, 1.5), C('#c0a98c'), .8); }
    else if (zo === 'snow') { if (d > 16 ? q < .2 : q < .02) put('pine', 2.8, rr(1, 1.7), pick(pinec), .4); else if (q > .965) put('crys', 2, rr(.7, 1.8), null, .8); else if (q > .92) put('rock', 1.8, rr(.6, 1.8), C('#b9c6d6'), .8); }
    else if (zo === 'volcano') { if (d < 41) { if (d > 20 && d < 28 && q > .95) put('rock', 2, rr(.6, 1.5), C('#4b3f44'), .8); } else if (q < .07) put('dead', 3, rr(.9, 1.5), null, .4); else if (q > .9) put('rock', 2, rr(.6, 2.2), C('#55474b'), .8); }
    else if (zo === 'bloom') { if (q < .2) put(q < .1 ? 'oak2' : 'oak', rr(3, 4.2), rr(1, 1.5), rnd() < .8 ? C(['#dba3b2', '#e0b4bd', '#cf8ea2'][rnd() * 3 | 0]) : pick(greens), .42); else if (q > .95) put('bush', 1.5, rr(.6, 1.1), pick(greens)); else if (q > .935) put('rock', 1.6, rr(.4, 1.3), C('#a8a49a'), .8); }
    else if (zo === 'desert') { if (q < .035) put('cact', 3, rr(.8, 1.6), null, .4); else if (q > .965) put('rock', 2.2, rr(.7, 2.8), C('#b98d63'), .8); else if (q > .955) put('dead', 3, rr(.7, 1.1), null, .4); }
    else if (zo === 'swamp') { if (q < .16) put(q < .07 ? 'oak2' : 'oak', rr(3, 4.4), rr(1, 1.6), C(['#4a5536', '#56603a', '#3f4d38'][rnd() * 3 | 0]), .42); else if (q < .22) put('dead', 3, rr(1, 1.7), null, .4); else if (q < .3) put('mush', 1.2, rr(1, 3.4), null); else if (q > .9) put('bush', 1.3, rr(.7, 1.4), C('#56623a')); }
    else if (zo === 'glacier') { if (q < .07) put('crys', 2.6, rr(1, 3.2), null, .9); else if (q < .15) put('pine', 3, rr(.9, 1.5), pick(pinec), .4); else if (q > .94) put('rock', 2, rr(.8, 2.8), C('#a9bccf'), .8); }
    else if (zo === 'abyss') { if (q < .05) put('vio', 2.4, rr(.8, 2.4), null, .9); else if (q < .12) put('dead', 3, rr(1, 1.9), null, .4); else if (q > .92) put('rock', 2.2, rr(.8, 2.8), C('#4a4356'), .8); }
    else if (zo === 'maple') { if (q < .3) put(q < .12 ? 'oak2' : 'oak', rr(3, 4.4), rr(1.05, 1.7), pick(fall), .42); else if (q > .94) put('bush', 1.5, rr(.6, 1.2), pick(fall)); else if (q > .915) put('rock', 1.6, rr(.5, 1.8), C('#b0a08c'), .8); }
    else if (zo === 'storm') { if (q < .09) put('dead', 3, rr(1.1, 2), null, .4); else if (q < .17) put('pine', 3, rr(.9, 1.4), pick(pinec), .4); else if (q > .9) put('rock', 2.2, rr(.8, 3.2), C('#6f7684'), .8); }
    else if (zo === 'coral') { if (q < .14) put('coral', 2.6, rr(.8, 2.6), C(['#ff8f7a', '#ffb36a', '#e87ab0', '#8fd6d0', '#f2dc9a'][rnd() * 5 | 0]), .6); else if (q > .95) put('rock', 2, rr(.6, 2), C('#cbbfa4'), .8); }
    else if (zo === 'fungi') { if (q < .14) put('mush', rr(2, 4), q < .045 ? rr(6, 11) : rr(1.5, 3.4), null, q < .045 ? .2 : .14); else if (q < .3) put('oak', 3.6, rr(1, 1.6), C(['#3c6a6a', '#4b5f86', '#5a5088'][rnd() * 3 | 0]), .42); else if (q > .93) put('bush', 1.4, rr(.7, 1.4), C('#4f7a74')); }
    else if (zo === 'city') { if (q < .1) put('oak', 4.2, rr(1, 1.5), C(['#c9a84a', '#b8983e', '#a8a04c'][rnd() * 3 | 0]), .42); else if (q > .9) put('bush', 1.5, rr(.6, 1.2), C('#a89c4c')); else if (q > .87) put('rock', 1.7, rr(.5, 1.6), C('#d8c48c'), .8); }
    else if (zo === 'bone') { if (q < .08) put('dead', 3, rr(1, 1.9), null, .4); else if (q > .9) put('rock', 2.2, rr(.7, 3), C('#a59a8a'), .8); }
    else if (zo === 'star') { if (q < .1) put('crys', 2.6, rr(.8, 2.6), null, .9); else if (q < .22) put(q < .16 ? 'oak2' : 'pine', 3.4, rr(1, 1.5), C(['#5a78c8', '#6f6ac0', '#4a8ab8'][rnd() * 3 | 0]), .42); else if (q > .93) put('bush', 1.4, rr(.6, 1.2), C('#5f74b8')); }
    else if (zo === 'dawn') { if (q < .2) put(q < .08 ? 'oak2' : 'oak', rr(3.2, 4.4), rr(1.1, 1.9), C(['#f0ead0', '#e8dfa8', '#cfe0a0'][rnd() * 3 | 0]), .42); else if (q > .92) put('bush', 1.4, rr(.6, 1.2), C('#d8dc98')); }
    else { const e = d > 26 ? .11 : .025; if (q < e) put(q < e * .4 ? 'oak2' : 'oak', 4.2, rr(.95, 1.5), rnd() < .07 ? pink.clone() : pick(greens), .42); else if (q > .94) put('bush', 1.6, rr(.6, 1.2), pick(greens)); else if (q > .925) put('rock', 1.6, rr(.4, 1.3), C('#a8a49a'), .8); }
  }
  // 마을 나무
  [[-20, 84, 1.3], [21, 112, 1.5], [-24, 112, 1.2], [14, 124, 1.3], [-8, 126, 1.5], [26, 92, 1.1]].forEach(([x, z, s], i) => { const o = { x, y: getH(x, z) - .1, z, ry: i, s, c: i === 1 || i === 2 ? pink.clone() : greens[i % 4].clone() }; T[i % 2 ? 'oak' : 'oak2'].push(o); addCol(x, z, .45); });
  const wood = '#6d4a35', wood2 = '#85603f';
  /* 뿌리, 옹이, 가지가 있는 줄기 */
  const limb = (pts, r0, r1, flare, seg = 11) => { const P = [], N = [], K = [], c = C('#6b5a49'), cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), R = 9, ring = []; for (let j = 0; j <= R; j++) { const t = j / R, o = cv.getPoint(t), tg = cv.getTangent(t), x = new THREE.Vector3(1, 0, 0).cross(tg).normalize(), y = tg.clone().cross(x); const row = []; for (let i = 0; i <= seg; i++) { const a = i % seg / seg * 6.2832, n = noise(Math.cos(a) * 1.6 + 5, Math.sin(a) * 1.6 + t * 4 + 5); let r = lerp(r0, r1, Math.pow(t, .8)) * (.85 + n * .34); if (flare) r += r0 * 1.1 * Math.pow(1 - t, 7) * (.5 + .5 * Math.abs(Math.sin(a * 2.5))); row.push(o.clone().addScaledVector(x, Math.cos(a) * r).addScaledVector(y, Math.sin(a) * r)); } ring.push(row); } for (let j = 0; j < R; j++)for (let i = 0; i < seg; i++)for (const [u, v] of [[j, i], [j + 1, i], [j, i + 1], [j, i + 1], [j + 1, i], [j + 1, i + 1]]) { const p = ring[u][v]; P.push(p.x, p.y, p.z); const s = lerp(.6, 1, u / R); K.push(c.r * s, c.g * s, c.b * s); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); smoothN(g); let fl = 0; { const p = g.attributes.position, n = g.attributes.normal, m = cv.getPoint(.5); for (let i = 0; i < p.count; i += 7) { const t = clamp(i / p.count, 0, 1), o = cv.getPoint(t); fl += (p.getX(i) - o.x) * n.getX(i) + (p.getY(i) - o.y) * n.getY(i) + (p.getZ(i) - o.z) * n.getZ(i); } if (fl < 0) { for (let i = 0; i < n.array.length; i++) n.array[i] *= -1; const A = p.array; for (let i = 0; i < A.length; i += 9) for (let k = 0; k < 3; k++) { const q = A[i + 3 + k]; A[i + 3 + k] = A[i + 6 + k]; A[i + 6 + k] = q; const B = n.array, w = B[i + 3 + k]; B[i + 3 + k] = B[i + 6 + k]; B[i + 6 + k] = w; } } } return pack(g.attributes.position.array, g.attributes.normal.array, new Float32Array(K), new Float32Array(P.length / 3).fill(14)); };
  const join = L => { let n = 0; L.forEach(g => { n += g.attributes.position.count; }); const o = {}; for (const [a, k] of [['position', 3], ['normal', 3], ['color', 3], ['mt', 1]]) { o[a] = new Float32Array(n * k); let i = 0; L.forEach(g => { o[a].set(g.attributes[a].array, i); i += g.attributes[a].array.length; }); } return pack(o.position, o.normal, o.color, o.mt); };
  const trunkA = join([limb([[0, -.2, 0], [.08, 1, .05], [-.06, 2, 0], [.1, 3.6, .05]], .27, .13, 1), limb([[0, 1.8, 0], [.5, 2.5, .15], [1.2, 3.2, .2]], .12, .04, 0, 7), limb([[0, 2, 0], [-.45, 2.6, -.15], [-1.1, 3.4, -.3]], .11, .04, 0, 7), limb([[0, 2.2, 0], [.05, 2.7, .6], [.1, 3.3, 1.1]], .09, .03, 0, 6)]);
  const trunkB = join([limb([[0, -.2, 0], [-.1, 1.2, .08], [.1, 2.6, 0], [.05, 5, 0]], .22, .07, 1), limb([[0, 2.3, 0], [-.4, 2.9, .15], [-.9, 3.5, .3]], .09, .03, 0, 6), limb([[.05, 2.5, 0], [.45, 3, -.1], [.9, 3.6, -.3]], .09, .03, 0, 6)]), trunkP = limb([[0, -.2, 0], [0, 1.5, 0], [.03, 3, 0], [0, 5.2, 0]], .22, .04, 1);
  const V = new THREE.MeshLambertMaterial({ vertexColors: true }); const trunkMat = patch(V, { fade: 1, det: 1 }), rockMat = patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { fade: 1, det: 1 }); // 인스턴스 색 유무가 다르면 재질을 나눠야 함
  const oak = leafGeo([[0, 3.9, 0, 1.5], [1.25, 3.3, .2, 1.05], [-1.15, 3.4, -.3, 1.1], [.1, 3.3, 1.2, 1], [-.1, 3.2, -1.2, 1], [.3, 4.9, -.1, 1.05]], 210, .5), oak2 = leafGeo([[0, 4.2, 0, 1.25], [.3, 5.4, 0, 1.1], [-.9, 3.6, .3, .95], [.9, 3.7, -.3, .95], [0, 6.2, .1, .7]], 190, .47);
  const pine = leafGeo([[0, 1.7, 0, 1.55, .3], [0, 2.7, 0, 1.28, .32], [0, 3.6, 0, 1, .36], [0, 4.45, 0, .72, .45], [0, 5.2, 0, .42, .8]], 190, .4), bush = leafGeo([[0, .45, 0, .75], [.55, .35, .2, .5], [-.5, .35, -.1, .55]], 64, .32);
  const F = 200; instChunks(oak, leafMat, T.oak, 48, 'big', F, true, true); instChunks(trunkA, trunkMat, T.oak.map(o => ({ ...o, c: 0 })), 48, 'big', F, true, true); instChunks(oak2, leafMat, T.oak2, 48, 'big', F, true, true); instChunks(trunkB, trunkMat, T.oak2.map(o => ({ ...o, c: 0 })), 48, 'big', F, true, true);
  instChunks(pine, leafMat, T.pine, 48, 'big', F, true, true); instChunks(trunkP, trunkMat, T.pine.map(o => ({ ...o, c: 0 })), 48, 'big', F, true, true); 
  { /* 먼 나무 */ const mk = (bl, n, sz, h, w) => ({ g: leafGeo(bl, n, sz), h, w }), L = [[T.oak, mk([[0, 3.9, 0, 1.5], [1.25, 3.3, .2, 1.05], [-1.15, 3.4, -.3, 1.1], [.1, 3.3, 1.2, 1], [-.1, 3.2, -1.2, 1], [.3, 4.9, -.1, 1.05]], 30, 1.05, 3.6, .2)], [T.oak2, mk([[0, 4.2, 0, 1.25], [.3, 5.4, 0, 1.1], [-.9, 3.6, .3, .95], [.9, 3.7, -.3, .95], [0, 6.2, .1, .7]], 26, 1, 4, .16)], [T.pine, mk([[0, 1.7, 0, 1.55, .3], [0, 2.7, 0, 1.28, .32], [0, 3.6, 0, 1, .36], [0, 4.45, 0, .72, .45], [0, 5.2, 0, .42, .8]], 26, .9, 4.6, .15)]], B = {};
    for (const [list, f] of L) for (const o of list) { const k = Math.floor(o.x / 48) + ',' + Math.floor(o.z / 48); (B[k] = B[k] || []).push([o, f]); }
    const farMat = patch(new THREE.MeshLambertMaterial({ map: leafTex, alphaTest: .4, side: THREE.DoubleSide, vertexColors: true }), { leaf: 1, far: 1 }), tc = C('#4a3a2c'), gm = Math.sqrt;
    for (const k in B) {
      let nv = 0, ni = 0; for (const [, f] of B[k]) { nv += f.g.attributes.position.count + 8; ni += f.g.index.count + 12; } const P = new Float32Array(nv * 3), N = new Int8Array(nv * 3), K = new Uint8Array(nv * 3), W = new Uint8Array(nv * 2), I = new Uint16Array(ni); let v = 0, q = 0;
      for (const [o, f] of B[k]) { const A = f.g.attributes, n = A.position.count, c = Math.cos(o.ry), d = Math.sin(o.ry), e = o.c, v0 = v; for (let i = 0; i < n; i++, v++) { const x = A.position.array[i * 3] * o.s, y = A.position.array[i * 3 + 1] * o.s, z = A.position.array[i * 3 + 2] * o.s, nx = A.normal.array[i * 3], nz = A.normal.array[i * 3 + 2], a = A.color.array[i * 3]; P[v * 3] = o.x + x * c + z * d; P[v * 3 + 1] = o.y + y; P[v * 3 + 2] = o.z - x * d + z * c; N[v * 3] = (nx * c + nz * d) * 127; N[v * 3 + 1] = A.normal.array[i * 3 + 1] * 127; N[v * 3 + 2] = (nz * c - nx * d) * 127; K[v * 3] = Math.min(255, e.r * a * 255); K[v * 3 + 1] = Math.min(255, e.g * a * 255); K[v * 3 + 2] = Math.min(255, e.b * a * 255); W[v * 2] = A.uv.array[i * 2] * 255; W[v * 2 + 1] = A.uv.array[i * 2 + 1] * 255; } for (let i = 0; i < f.g.index.count; i++) I[q++] = v0 + f.g.index.array[i];
        for (const [ax, az] of [[c, -d], [d, c]]) { const b = v; for (const [u, h] of [[-1, -.2], [1, -.2], [.5, f.h], [-.5, f.h]]) { P[v * 3] = o.x + ax * u * f.w * o.s; P[v * 3 + 1] = o.y + h * o.s; P[v * 3 + 2] = o.z + az * u * f.w * o.s; N[v * 3 + 1] = 90; N[v * 3] = az * 90; N[v * 3 + 2] = -ax * 90; K[v * 3] = tc.r * 255; K[v * 3 + 1] = tc.g * 255; K[v * 3 + 2] = tc.b * 255; W[v * 2] = 128; W[v * 2 + 1] = 128; v++; } I[q++] = b; I[q++] = b + 1; I[q++] = b + 2; I[q++] = b; I[q++] = b + 2; I[q++] = b + 3; } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3, true)); g.setAttribute('color', new THREE.BufferAttribute(K, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(W, 2, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, farMat), [ci, cj] = k.split(',').map(Number); m.matrixAutoUpdate = false; m.visible = false; scene.add(m); chunks.push({ x: (ci + .5) * 48, z: (cj + .5) * 48, r: 48 * .71, mesh: m, kind: 'fart', far: F });
    } }
  instChunks(bush, leafMat, T.bush, 48, 'tree', 95, true, true);
  const rk = build([[['d', 1.05], '#ffffff', [0, 0, 0], null, [1, .78, .9], 1, 5]]); { const K = rk.attributes.color, p = rk.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp(p.getY(i) * .55 + .6, .3, 1); K.setXYZ(i, t, t, t); } }
  instChunks(rk, rockMat, T.rock, 48, 'tree', 160, true, true);
  instChunks(build([[['c', .07, .36, 3.2, 7], '#33282b', [0, 1.5, 0], [0, 0, .1]], [['c', .04, .12, 1.7, 6], '#33282b', [.55, 2.4, 0], [0, 0, -.9]], [['c', .03, .1, 1.5, 6], '#3b2d2f', [-.6, 2.7, .2], [.3, 0, .95]], [['c', .03, .08, 1, 6], '#3b2d2f', [-.1, 3.3, .3], [.7, 0, .2]]]), trunkMat, T.dead, 48, 'tree', 150, true, true);
  const cr = (c, h, r, x, z, a, b) => [['c', r * .55, r, h, 6], c, [x, h * .4, z], [a, 0, b], 1, 1.25], tip = (c, h, r, x, z, a, b) => [['k', r * .55, h * .28, 6], c, [x - Math.sin(b) * h * .64, h * .4 + Math.cos(b) * h * .64, z + Math.sin(a) * h * .64], [a, 0, b], 1, 1.35];
  instChunks(build([cr('#7fd4f4', 2.8, .42, 0, 0, 0, .08), tip('#c4f2ff', 2.8, .42, 0, 0, 0, .08), cr('#62b6ec', 1.8, .3, .55, .1, 0, -.5), tip('#a9e6ff', 1.8, .3, .55, .1, 0, -.5), cr('#8f9cf0', 1.5, .26, -.5, .2, 0, .55), tip('#c9d0ff', 1.5, .26, -.5, .2, 0, .55)]), vcMat, T.crys, 48, 'tree', 160, true, true);
  instChunks(build([['#6f4bb0', '#b48cff'], 0].filter(Boolean).flatMap(([a, b]) => [cr(a, 3, .42, 0, 0, 0, .1), tip(b, 3, .42, 0, 0, 0, .1), cr('#54388c', 1.9, .3, .55, .1, 0, -.5), tip(b, 1.9, .3, .55, .1, 0, -.5), cr(a, 1.5, .26, -.5, .2, 0, .55), tip(b, 1.5, .26, -.5, .2, 0, .55)])), vcMat, T.vio, 48, 'tree', 160, true, true);
  { const g = '#5d7a45', P = [[['p', .24, 2, 10], g, [0, 1.1, 0], null, 1, 1, 2], [['p', .15, .5, 9], g, [.45, 1.1, 0], [0, 0, 1.57], 1, 1, 2], [['p', .15, .7, 9], g, [.72, 1.5, 0], null, 1, 1, 2], [['p', .14, .4, 9], g, [-.4, 1.5, 0], [0, 0, 1.57], 1, 1, 2], [['p', .14, .5, 9], g, [-.62, 1.82, 0], null, 1, 1, 2], [['s', .11, 8, 6], '#d8607a', [0, 2.38, 0], null, [1, .6, 1]]]; for (let i = 0; i < 7; i++) P.push([['b', .05, 2.3, .05, .01], '#48633a', [Math.cos(i * .9) * .225, 1.1, Math.sin(i * .9) * .225], [0, -i * .9, 0], 1, 1, 2]); instChunks(build(P), vcMat, T.cact, 48, 'tree', 150, true, true); }
  { const P = [[['c', .1, .2, 1, 8], '#ffffff', [0, .4, 0], null, 1, 1, 5]]; for (let i = 0; i < (LITE ? 5 : 7); i++) { const a = i * (LITE ? 1.26 : .9), h = .7 + (i % 3) * .25, l = .5 + (i % 2) * .2; P.push([['c', .045, .09, h, 7], '#ffffff', [Math.cos(a) * l * .42, .75 + h * .3, Math.sin(a) * l * .42], [Math.sin(a) * .7, 0, -Math.cos(a) * .7], 1, 1, 5], [['c', .03, .05, h * .7, 6], '#ffffff', [Math.cos(a) * l * .95, 1.1 + h * .5, Math.sin(a) * l * .95], [Math.sin(a) * .2, 0, -Math.cos(a) * .2], 1, 1, 5], [['s', .07, 7, 5], '#ffffff', [Math.cos(a) * l, 1.12 + h * .85, Math.sin(a) * l], null, 1, 1, 5]); } const g = build(P), K = g.attributes.color, p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = clamp(p.getY(i) * .5 + .45, .4, 1.04); K.setXYZ(i, t, t, t); } instChunks(g, rockMat, T.coral, 48, 'tree', 130, true, true); }
  instChunks(build([[['c', .1, .15, .7, 9], '#f3e6cf', [0, .3, 0]], [['h', .48], '#e2573f', [0, .55, 0], null, [1, .8, 1]], [['s', .08, 7, 5], '#fff4e4', [.22, .88, .1]], [['s', .07, 7, 5], '#fff4e4', [-.2, .88, .16]], [['s', .07, 7, 5], '#fff4e4', [0, .9, -.22]]]), vcMat, T.mush.filter(o => o.s <= 3.4), 48, 'tree', 70, true, true);

  instChunks(build([[['c', .09, .15, .9, 12], '#e9dcc6', [0, .35, 0], null, 1, 1, 14], [['t', .1, .025, 16], '#d8c8ae', [0, .6, 0], [1.57, 0, 0], 1, 1, 2], [['h', .5], '#6f5ab8', [0, .66, 0], null, [1, .72, 1]], [['c', .49, .42, .03, 18], '#c8b8e8', [0, .655, 0], null, 1, 1.12], ...[0, 1, 2, 3, 4, 5, 6, 7].map(i => [['s', .05 + i % 3 * .018, 8, 6], '#a8f0e0', [Math.cos(i * 2.4) * (.12 + i * .035), .99 - i * .032, Math.sin(i * 2.4) * (.12 + i * .035)], null, [1, .5, 1], 1.35])]), vcMat, T.mush.filter(o => o.s > 3.4), 48, 'tree', 190, true, true);

  // 풀
  const P = [], N = [], Kc = [], I = []; for (let b = 0; b < 9; b++) { const a = b * .7 + rnd(), ox = Math.cos(a) * rr(.03, .36), oz = Math.sin(a) * rr(.03, .36), h = rr(.3, .72), w = .031, lx = Math.cos(a) * .22, lz = Math.sin(a) * .22, px = -Math.sin(a) * w, pz = Math.cos(a) * w, q = P.length / 3; P.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, ox + lx * .4 - px * .8, h * .55, oz + lz * .4 - pz * .8, ox + lx * .4 + px * .8, h * .55, oz + lz * .4 + pz * .8, ox + lx, h, oz + lz); for (let k = 0; k < 5; k++) N.push(0, 1, 0); [.5, .5, .85, .85, 1.04].forEach(v => Kc.push(Math.min(v, 1.04), Math.min(v * 1.02, 1.04), v * .78)); I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2, q + 2, q + 3, q + 4); }
  const fa = (a, k) => new THREE.Float32BufferAttribute(a, k), gg = new THREE.BufferGeometry(); gg.setAttribute('position', fa(P, 3)); gg.setAttribute('normal', fa(N, 3)); gg.setAttribute('color', fa(Kc, 3)); gg.setIndex(I);
  const pt = [[['c', .012, .016, .45, 4], '#7da35a', [0, .22, 0]], [['s', .045, 6, 4], '#ffe27a', [0, .47, 0]]]; for (let i = 0; i < 5; i++) pt.push([['s', .075, 6, 4], '#ffffff', [Math.cos(i * 1.257) * .1, .46, Math.sin(i * 1.257) * .1], null, [1, .35, 1]]);
  const fg = build(pt), fc = ['#ffffff', '#ffd94a', '#ff8fb0', '#8fa8ff', '#ff7a55'].map(C), GC = 16, CAP = 190, slots = [], live = new Map(), tc = new THREE.Color(), mx = new THREE.Matrix4();
  const mk = (src, recv) => { const g = new THREE.BufferGeometry(); for (const a in src.attributes) g.setAttribute(a, src.attributes[a]); if (src.index) g.setIndex(src.index); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14); const m = new THREE.InstancedMesh(g, grassMat, CAP); m.setColorAt(0, tc); m.receiveShadow = recv; m.matrixAutoUpdate = false; m.visible = false; scene.add(m); const c = { x: 1e9, z: 0, r: 11.4, mesh: m, max: 0, kind: 'grass', far: LITE ? 28 : 48 }; chunks.push(c); return c; };
  const fill = (S, ci, cj) => {
    let q = ((ci * 73856093) ^ (cj * 19349663)) >>> 0 || 1; const R = () => { q = (Math.imul(q, 1664525) + 1013904223) >>> 0; return q / 4294967296; }, x0 = ci * GC, z0 = cj * GC; let n = 0, f = 0, hs = 0;
    for (let i = 0; i < 205 && n < CAP; i++) {
      const x = x0 + R() * GC, z = z0 + R() * GC, h = getH(x, z); if (h < 1.7 || h > 18) continue; const zo = zoneAt(x, z), Z = ZONES[zo]; if (zo === 'volcano' || zo === 'abyss' || zo === 'bone') continue; if (pathD(x, z) < 3) continue;
      if (zo === 'village' && Math.hypot(x, z - 100) < 12.5 || Z.raid && Math.hypot(x - Z.x, z - Z.z) < 27) continue; if ((zo === 'snow' || zo === 'glacier' || zo === 'desert' || zo === 'coral') && R() < .87) continue; if (slope(x, z) > .6) continue; const no = noise(x * .12, z * .12); if (R() > .45 + no) continue;
      const s = .75 + R() * .45, sy = (.6 + R() * .45) * (.65 + no * .8) * (zo === 'swamp' ? 1.35 : 1); mx.compose(_v.set(x, h - .03, z), _q.setFromEuler(_e.set(0, R() * 6.28, 0)), _s.set(s, sy, s)); S.g.mesh.setMatrixAt(n, mx); S.g.mesh.setColorAt(n++, groundCol(x, z, tc).multiplyScalar(1.1 + R() * .35)); hs += h;
      if (Z.g !== '#dfe6ee' && zo !== 'glacier' && zo !== 'desert' && noise(x * .09 + 50, z * .09) > .62 && R() < .22 && f < CAP) { const k = .45 + R() * .27; mx.compose(_v.set(x + .3, h, z), _q.setFromEuler(_e.set(0, R() * 6, 0)), _s.set(k, k, k)); S.f.mesh.setMatrixAt(f, mx); S.f.mesh.setColorAt(f++, fc[(noise(x * .03, z * .03 + 20) * 7 + R() * 1.6 | 0) % 5]); }
    }
    for (const [c, k] of [[S.g, n], [S.f, f]]) { c.max = k; c.x = x0 + GC / 2; c.z = z0 + GC / 2; c.mesh.geometry.boundingSphere.center.set(c.x, n ? hs / n : 0, c.z); c.mesh.instanceMatrix.needsUpdate = c.mesh.instanceColor.needsUpdate = true; }
  };
  for (let i = 0; i < 84; i++) slots.push({ g: mk(gg, true), f: mk(fg, false), k: null });
  let lx = 1e9, lz = 0; const GR = LITE ? 42 : 62;
  growGrass = (px, pz) => {
    const jump = Math.hypot(px - lx, pz - lz) > 20; lx = px; lz = pz; for (const S of slots) if (S.k && Math.hypot(S.g.x - px, S.g.z - pz) > GR + 12) { live.delete(S.k); S.k = null; S.g.max = S.f.max = 0; }
    const need = []; for (let j = Math.floor((pz - GR) / GC); j <= (pz + GR) / GC; j++)for (let i = Math.floor((px - GR) / GC); i <= (px + GR) / GC; i++) { const d = Math.hypot((i + .5) * GC - px, (j + .5) * GC - pz); if (d < GR && !live.has(i + ',' + j)) need.push([d, i, j]); }
    need.sort((a, b) => a[0] - b[0]); let n = jump ? 99 : 5; for (const [, i, j] of need) { if (n-- <= 0) break; const S = slots.find(q => !q.k); if (!S) break; S.k = i + ',' + j; live.set(S.k, S); fill(S, i, j); }
  };
}

/* ---------- 건물과 소품 ---------- */
const statics = {};
function prop(parts, x, z, ry = 0, s = 1, y) {
  const g = build(parts); g.applyMatrix4(_m.compose(_v.set(x, y === undefined ? getH(x, z) : y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(s, s, s)));
  { const q = g.attributes.position, c = g.attributes.color, y0 = y === undefined ? getH(x, z) : y; for (let i = 0; i < q.count; i++) { const f = lerp(.55, 1, ss(-.1, 1.1, q.getY(i) - y0)); if (c.getX(i) <= 1) c.setXYZ(i, c.getX(i) * f, c.getY(i) * f, c.getZ(i) * f); } }
  const k = Math.floor(x / 64) + ',' + Math.floor(z / 64); (statics[k] = statics[k] || []).push(g);
}
function house(x, z, ry, roof, wall, s = 1) {
  const W = '#5d4030', P = [[['b', 5.4, .7, 4.6, .12], '#9a948a', [0, .2, 0]], [['b', 5, 2.9, 4.2, .05], wall, [0, 1.8, 0]], [['w', '-2.1:0 2.1:0 0:2.3', 4.9], wall, [0, 3.2, 0], [0, Math.PI / 2, 0]]];
  for (const a of [-1, 1]) { for (const b of [-1, 1]) P.push([['b', .28, 3, .28, .04], W, [a * 2.45, 1.8, b * 2.05]]); P.push([['b', .2, .24, 4.3, .04], W, [a * 2.5, 3.2, 0]], [['b', 5.1, .2, .2, .04], W, [0, 3.2, a * 2.1]]); for (let i = 0; i < 5; i++) P.push([['b', 5.9, .2, .78, .06], roof, [0, 3.12 + i * .53, a * (2.55 - i * .52)], [a * .82, 0, 0]]); }
  P.push([['b', 6, .26, .34, .08], W, [0, 5.66, 0]], [['b', 1.15, 2, .16, .05], '#7c5236', [0, 1.5, 2.14]], [['b', 1.4, .18, .26, .04], W, [0, 2.58, 2.16]], [['s', .07, 8, 6], '#f0d27a', [.38, 1.5, 2.26]], [['b', .7, 1.9, .7, .05], '#8f857a', [1.6, 5.1, -.9]], [['b', .9, .2, .9, .05], '#6f665d', [1.6, 6.05, -.9]]);
  for (const a of [-1.65, 1.65]) P.push([['b', .9, .95, .1, .03], '#ffe3a1', [a, 1.95, 2.11], null, 1, 1.25], [['b', 1.1, .12, .24, .03], W, [a, 1.42, 2.16]], [['b', .07, .95, .16, .01], W, [a, 1.95, 2.12]], [['b', 1, .07, .16, .01], W, [a, 1.95, 2.12]], [['b', 1.1, .3, .34, .08], '#7c5236', [a, 1.25, 2.3]], [['s', .17, 7, 5], '#ff7f6a', [a - .3, 1.48, 2.32]], [['s', .17, 7, 5], '#ffd35c', [a, 1.5, 2.33]], [['s', .17, 7, 5], '#f58bb0', [a + .3, 1.48, 2.32]]);
  prop(P, x, z, ry, s); const c = Math.cos(ry), n = Math.sin(ry); for (let i = -1; i <= 1; i++)for (let j = -1; j <= 1; j++)addCol(x + (i * 1.5 * c + j * 1.15 * n) * s, z + (-i * 1.5 * n + j * 1.15 * c) * s, 1.25 * s);
}
house(-15, 95, 1.25, '#c8503c', '#f4e7cf'); house(-14, 108, 1.9, '#3f7f94', '#efe2c8', 1.05); house(15, 106, -1.8, '#c8503c', '#f1dfc2', 1.1); house(2, 116, 3.14, '#5a6fa8', '#f6ead4', 1.25); house(-5, 128, 3.0, '#d07a3c', '#f4e7cf', .9);
// 우물
prop([[['c', 1.15, 1.25, .9, 16], '#9c968c', [0, .45, 0]], [['t', 1.1, .14, 20], '#b9b2a6', [0, .92, 0], [Math.PI / 2, 0, 0]], [['c', .95, .95, .05, 16], '#3fb7cf', [0, .8, 0]], [['b', .16, 2.4, .16], '#5d4030', [1, 1.7, 0]], [['b', .16, 2.4, .16], '#5d4030', [-1, 1.7, 0]], [['b', 2.7, .12, 1.1], '#c8503c', [0, 2.95, .42], [.7, 0, 0]], [['b', 2.7, .12, 1.1], '#b84432', [0, 2.95, -.42], [-.7, 0, 0]], [['c', .07, .07, 2, 8], '#7c5236', [0, 2.3, 0], [0, 0, Math.PI / 2]]], 0, 101); addCol(0, 101, 1.4);
// 가게 천막
{ const P = [[['b', 3.6, .95, 1.1, .08], '#85603f', [0, .5, 0]], [['b', 3.8, .12, 1.3, .04], '#a97c50', [0, 1, 0]]]; for (const a of [-1.75, 1.75]) for (const b of [-.6, 1]) P.push([['c', .07, .07, 2.7, 8], '#5d4030', [a, 1.35, b]]); for (let i = 0; i < 7; i++) P.push([['b', .56, .09, 2.3, .03], i % 2 ? '#fff6e6' : '#ff6b4a', [-1.68 + i * .56, 2.75, .2], [.26, 0, 0]]); ['#e2473a', '#f2b33a', '#7dbb46', '#8a5fc0', '#e2473a', '#3fb7cf'].forEach((c, i) => P.push([['s', .17, 9, 7], c, [-1.4 + i * .55, 1.2, .2]], [['s', .15, 9, 7], c, [-1.2 + i * .55, 1.18, -.15]])); prop(P, 9.5, 96, -.6); addCol(9, 96.3, 1); addCol(10.3, 95.6, 1); }
// 대장간
prop([[['b', 4.2, .3, 3.4, .05], '#8b857c', [0, .1, 0]], [['b', 1.7, 1.5, 1.5, .1], '#6e6862', [-.9, 1, -.7]], [['b', .9, .6, .3, .05], '#ff7a2c', [-.9, .95, .06], null, 1, 1.8], [['c', .38, .6, 2.9, 8], '#5f5a55', [-.9, 3, -.7]], [['b', .5, .55, .45, .05], '#6d4a35', [.9, .5, .5]], [['b', 1.05, .28, .4, .08], '#4a5058', [.9, .9, .5]], [['k', .16, .5, 8], '#4a5058', [1.6, .92, .5], [0, 0, -1.57]], [['b', .18, 2.7, .18], '#5d4030', [1.9, 1.5, -1.4]], [['b', .18, 2.7, .18], '#5d4030', [1.9, 1.5, 1.4]], [['b', 2.4, .14, 3.5], '#3f7f94', [1.1, 2.95, 0], [0, 0, -.18]], [['c', .45, .4, .8, 12], '#85603f', [1.5, .6, -1]]], -9.5, 89, .7); addCol(-10.3, 89, 1.4); addCol(-8.6, 88.5, .8);
// 가로등, 울타리
for (const [x, z] of [[-4.5, 92], [5, 93.5], [-6, 104], [6.5, 103.5], [-3.5, 78], [3.5, 70]]) prop([[['c', .07, .1, 2.8, 8], '#4a4038', [0, 1.4, 0]], [['b', .9, .08, .08], '#4a4038', [.35, 2.75, 0]], [['b', .32, .42, .32, .06], '#ffdf8f', [.7, 2.42, 0], null, 1, 1.9], [['k', .3, .22, 6], '#4a4038', [.7, 2.74, 0]]], x, z, rnd() * 6);
for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, x = Math.cos(a) * 31, z = 100 + Math.sin(a) * 27; if (pathD(x, z) < 5 || getH(x, z) < 1.5) continue; prop([[['b', .16, 1.1, .16, .04], '#85603f', [-1.5, .5, 0]], [['b', 3.1, .13, .08, .03], '#a97c50', [0, .8, 0]], [['b', 3.1, .13, .08, .03], '#a97c50', [0, .42, 0]]], x, z, -a + Math.PI / 2); }
// 풍차
const mill = { g: new THREE.Group() }; {
  const x = 24, z = 103; prop([[['c', 1.7, 2.7, 7, 10], '#f2e6d0', [0, 3.3, 0]], [['c', 2.75, 2.95, .9, 10], '#9a948a', [0, .3, 0]], [['k', 2.15, 2.3, 10], '#c8503c', [0, 7.9, 0]], [['b', 1.1, 1.9, .3, .05], '#7c5236', [0, 1.3, 2.45]], [['b', .8, .8, .3, .05], '#ffe3a1', [0, 4.4, 1.98], null, 1, 1.25], [['c', .16, .16, 1.4, 8], '#5d4030', [0, 6.4, 1.9], [1.57, 0, 0]]], x, z, -.9); addCol(x, z, 2.9);
  const P = [[['s', .34, 10, 8], '#5d4030', [0, 0, 0]]]; for (let i = 0; i < 4; i++) { const a = i * 1.5708, c = Math.cos(a), s = Math.sin(a), R = (u, v) => [u * c - v * s, u * s + v * c, 0]; P.push([['b', 4.2, .13, .13, .02], '#5d4030', R(2.1, 0), [0, 0, a]], [['b', 3, .95, .05, .02], '#fff6e6', R(2.6, .5), [0, 0, a]]); for (let k = 0; k < 4; k++) P.push([['b', .06, 1, .09, .01], '#85603f', R(1.3 + k * .87, .5), [0, 0, a]]); }
  const o = mill.m = new THREE.Mesh(build(P), vcMat); o.castShadow = true; mill.g.position.set(x + Math.sin(-.9) * 2.75, getH(x, z) + 6.4, z + Math.cos(-.9) * 2.75); mill.g.rotation.y = -.9; mill.g.add(o); scene.add(mill.g);
}
// 숲 야영지·설원 야영지
const tent = (c) => [[['w', '-1.5:0 1.5:0 0:2', 3], c, [0, 0, 0]], [['w', '-.55:0 .55:0 0:1.35', .1], '#3a2c2a', [0, .02, 1.53]], [['c', .05, .05, 2.3, 6], '#5d4030', [0, 1.1, 1.6]], [['b', .9, .25, 1.8, .1], '#c8503c', [2.4, .15, .6]]];
const fire = [[['c', .1, .1, .9, 7], '#5d4030', [0, .12, 0], [1.57, 0, .5]], [['c', .1, .1, .9, 7], '#5d4030', [0, .12, 0], [1.57, 0, -.7]], [['k', .22, .7, 7], '#ffb347', [0, .5, 0], null, 1, 2.2], [['k', .32, .45, 7], '#ff6a2c', [0, .38, 0], null, 1, 1.8]]; for (let i = 0; i < 8; i++) fire.push([['d', .16], '#8b857c', [Math.cos(i * .785) * .6, .08, Math.sin(i * .785) * .6]]);
const FIRES = [[-69, 17], [-45, -57]]; prop(tent('#5f8f6a'), -66, 14.5, .6); prop(fire, ...FIRES[0]); addCol(-66, 14.5, 1.5); prop(tent('#6f86b8'), -45, -53.5, 2.6); prop(fire, ...FIRES[1]); addCol(-45, -53.5, 1.5);
// 유적
{
  const st = '#cdbb9d', s2 = '#b5a284', pillar = h => [[['b', 1.5, .4, 1.5, .08], s2, [0, .15, 0]], [['c', .5, .58, h, 12], st, [0, h / 2 + .3, 0]], [['c', .54, .54, .12, 12], s2, [0, h * .35, 0]], ...(h > 4 ? [[['b', 1.4, .35, 1.4, .08], s2, [0, h + .45, 0]]] : [[['d', .45], s2, [.9, .25, .5]]])];
  const R = ZONES.ruins; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283 + .2, x = R.x + Math.cos(a) * 17, z = R.z + Math.sin(a) * 17; if (pathD(x, z) < 3.5) continue; prop(pillar([5.2, 2.4, 5.2, 3.3, 1.6][i % 5]), x, z, rnd()); addCol(x, z, .8); }
  const arch = [[['b', 1, 5, 1.2, .1], st, [-2.2, 2.4, 0]], [['b', 1, 5, 1.2, .1], st, [2.2, 2.4, 0]], [['t', 2.2, .48, 18, 3.1416], s2, [0, 4.8, 0], null, [1, .8, 1.1]], [['b', 1.3, .4, 1.5, .08], s2, [-2.2, 4.9, 0]], [['b', 1.3, .4, 1.5, .08], s2, [2.2, 4.9, 0]]];
  [[66, 18, 1.57], [88, -18, 0], [110, 20, 1.5]].forEach(([x, z, r]) => { prop(arch, x, z, r, 1.15); const c = Math.cos(r) * 2.5, s = Math.sin(r) * 2.5; addCol(x + c, z - s, .7); addCol(x - c, z + s, .7); });
  prop([[['c', 5.5, 6, .5, 20], s2, [0, .1, 0]], [['c', 4, 4.4, .5, 20], st, [0, .45, 0]], [['b', 1.6, 2, 1.6, .15], s2, [0, 1.6, 0]], [['o', .75], '#ff8a5c', [0, 3.5, 0], null, [.8, 1.3, .8], 1.6]], R.x, R.z); addCol(R.x, R.z, 1.5);
  for (let i = 0; i < 9; i++) { const a = rnd() * 6.28, d = rr(20, 32), x = R.x + Math.cos(a) * d, z = R.z + Math.sin(a) * d; if (pathD(x, z) < 4 || getH(x, z) < 2) continue; prop([[['b', 4, 1.5, .8, .1], st, [0, .6, 0]], [['b', 1.8, 1.1, .8, .1], s2, [-.9, 1.7, 0]], [['b', .8, .5, .7, .1], s2, [1.9, .2, 1]]], x, z, rnd() * 3); addCol(x, z, 1.4); }
}
// 화산 오벨리스크
for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, V = ZONES.volcano, x = V.x + Math.cos(a) * 24, z = V.z + Math.sin(a) * 24; prop([[['k', .9, 5.5, 4], '#2b2226', [0, 2.4, 0], [0, .4, 0]], [['o', .3], '#ff6a2c', [0, 5.7, 0], null, [1, 1.7, 1], 2], [['d', .7], '#3a2e33', [.7, .2, .4]]], x, z, a); addCol(x, z, .8); }
/* 레이드 경기장: 기둥 고리, 입구 문, 제단 */
const RC = { bloom: ['#9a3b30', '#7c2f28', '#ffb3c8'], desert: ['#c7a374', '#a98557', '#ffb04a'], swamp: ['#5f6a4c', '#4b553c', '#8dff6a'], glacier: ['#a9c4dc', '#86a3c2', '#8fe0ff'], abyss: ['#3b3348', '#2b2536', '#b06aff'] }, altars = {};
for (const k of RZ) {
  const o = ZONES[k], [a, b, e] = RC[k], t0 = Math.atan2(-o.x, -o.z); for (let i = 0; i < 14; i++) { const t = t0 + (i + .5) / 14 * 6.2832, x = o.x + Math.sin(t) * 27.5, z = o.z + Math.cos(t) * 27.5, h = [6, 4.2, 5.2][i % 3]; if (pathD(x, z) < 3.4) continue; prop([[['b', 1.9, .5, 1.9, .1], b, [0, .15, 0], null, 1, 1, 6], [['c', .55, .7, h, 8], a, [0, h / 2 + .3, 0], null, 1, 1, 5], [['b', 1.5, .4, 1.5, .1], b, [0, h + .4, 0], null, 1, 1, 6], [['o', .34], e, [0, h + 1.2, 0], null, [1, 1.5, 1], 1.7]], x, z, t); addCol(x, z, 1); }
  const [gx, gz] = toward(k, 30, 0); prop([[['c', .38, .46, 6.4, 10], a, [-3.4, 3, 0], null, 1, 1, 5], [['c', .38, .46, 6.4, 10], a, [3.4, 3, 0], null, 1, 1, 5], [['b', 9.6, .5, .8, .1], b, [0, 6.3, 0], null, 1, 1, 5], [['b', 7.6, .4, .5, .08], a, [0, 5.1, 0], null, 1, 1, 5], [['o', .4], e, [0, 5.7, .5], null, [1, 1.2, 1], 1.8]], gx, gz, t0); for (const s of [-1, 1]) addCol(gx + Math.cos(t0) * 3.4 * s, gz - Math.sin(t0) * 3.4 * s, .6);
  const [x, z] = ALTAR[k], m = altars[k] = new THREE.Mesh(build([[['c', 1.7, 2, .4, 8], b, [0, .15, 0], null, 1, 1, 6], [['c', .7, 1, 1.1, 8], a, [0, .85, 0], null, 1, 1, 6], [['c', 1, .8, .25, 8], b, [0, 1.5, 0], null, 1, 1, 6], [['o', .5], e, [0, 2.6, 0], null, [1, 1.5, 1], 1.9], ...[0, 1, 2, 3].map(i => [['k', .16, .9, 4], a, [Math.cos(i * 1.571) * .95, 1.8, Math.sin(i * 1.571) * .95], null, 1, 1, 5])]), vcMat); m.position.set(x, getH(x, z), z); m.castShadow = true; scene.add(m); addCol(x, z, 1.5);
}
/* 바깥땅: 야영지와 지역마다 다른 유적 */
for (const k of OZ) {
  const o = ZONES[k], [cx, cz] = CAMP[k], a0 = Math.atan2(-o.x, -o.z), at = (d, a) => toward(k, d, a), T2 = { maple: '#c8503c', storm: '#5a6fa8', coral: '#3f7f94', fungi: '#6f86b8', city: '#d07a3c', bone: '#85603f', star: '#5a6fa8', dawn: '#5f8f6a' }[k];
  { const x = cx + Math.cos(a0) * 5, z = cz - Math.sin(a0) * 5; prop(tent(T2), x, z, a0 + 1.9); addCol(x, z, 1.5); const f = [cx - Math.cos(a0) * 3.4, cz + Math.sin(a0) * 3.4]; prop(fire, ...f); FIRES.push(f); }
  const put = (P, x, z, ry, s, c) => { if (pathD(x, z) < 3.6 || getH(x, z) < .8) return; prop(P, x, z, ry, s); if (c) addCol(x, z, c * s); }, ring = (n, d, f) => { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 6.2832, [x, z] = at(d, a); f(i, x, z, a0 + a); } };
  const [lx, lz] = LAIR[k], lair = (n, f) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; f(i, lx + Math.sin(a) * 17, lz + Math.cos(a) * 17, a); } };
  if (k === 'maple') { const gate = [[['c', .3, .38, 5.6, 10], '#a5402f', [-2.6, 2.6, 0], null, 1, 1, 4], [['c', .3, .38, 5.6, 10], '#a5402f', [2.6, 2.6, 0], null, 1, 1, 4], [['b', 7.4, .42, .6, .08], '#a5402f', [0, 5.4, 0], null, 1, 1, 4], [['b', 8, .22, .8, .06], '#3b2d2f', [0, 5.72, 0], null, 1, 1, 12], [['b', 5.8, .32, .4, .05], '#a5402f', [0, 4.3, 0], null, 1, 1, 4]]; for (const d of [50, 24, -6]) { const [x, z] = at(d, 0); prop(gate, x, z, a0, 1); for (const q of [-2.6, 2.6]) addCol(x + Math.cos(a0) * q, z - Math.sin(a0) * q, .5); } lair(8, (i, x, z) => put([[['b', .9, .3, .9, .05], '#8b857c', [0, .1, 0]], [['c', .18, .24, 1, 8], '#8b857c', [0, .7, 0]], [['b', .7, .55, .7, .06], '#ffd98a', [0, 1.45, 0], null, 1, 1.5], [['k', .8, .5, 4], '#6f665d', [0, 1.95, 0], [0, .785, 0], 1, 1, 6]], x, z, 0, 1.2, .5)); }
  if (k === 'storm') ring(12, 40, (i, x, z, a) => { const P = i % 2 ? [[['k', 1.1, 8, 5], '#4a5058', [0, 3.6, 0], [0, .4, .04], 1, 1, 5], [['c', .05, .05, 2.4, 6], '#c9ced2', [0, 8.3, 0], null, 1, 1, 3], [['o', .4], '#ffe97a', [0, 9.6, 0], null, [1, 1.4, 1], 2], [['d', .9], '#59616b', [1, .2, .4], null, 1, 1, 5]] : [[['d', 2], '#59616b', [0, .9, 0], null, [1, 1.3, .8], 1, 5], [['d', 1.1], '#4a5058', [1.7, .3, .6], null, 1, 1, 5]]; put(P, x + Math.sin(i * 9) * 8, z + Math.cos(i * 7) * 8, a, 1, i % 2 ? .9 : 1.7); });
  if (k === 'coral') { const P = [[['w', '-3:0 3:0 2:2.4 -2.4:2.8', 1.4], '#6d4a35', [0, .2, 0], [.15, 0, .2], 1, 1, 4]]; for (let i = 0; i < 6; i++) P.push([['b', .2, 3 - i * .25, .2, .04], '#85603f', [-3 + i * 1.3, 1.5, 1], [.35, 0, .1], 1, 1, 4], [['b', .2, 2.6 - i * .2, .2, .04], '#85603f', [-3 + i * 1.3, 1.3, -1], [-.35, 0, .1], 1, 1, 4]); P.push([['c', .14, .2, 7, 8], '#5d4030', [.4, 3.4, 0], [0, 0, -.45], 1, 1, 4], [['b', 3, 1.8, .05, .02], '#e6dcc4', [2.3, 4.6, .1], [0, 0, -.45], 1, 1, 2]); const [x, z] = at(46, 1.9); prop(P, x, z, 1.2, 1.4); addCol(x, z, 3.2); ring(9, 30, (i, x, z) => put([[['t', .8, .3, 14, 4.2], '#f2e2cc', [0, .5, 0], [0, 0, i], [1, 1, .8], 1, 5], [['s', .45, 10, 8], '#e8b8a8', [.3, .4, .1], null, 1, 1, 5]], x, z, i * 2, .9 + i % 3 * .5, .7)); }
  if (k === 'city') { const g1 = '#d8bd78', g2 = '#a88a48', w = '#cdbb9d'; ring(18, 36, (i, x, z, a) => put([[['b', 1.9, .5, 1.9, .1], g2, [0, .15, 0], null, 1, 1, 6], [['c', .6, .72, [8, 3.4, 8, 5.5][i % 4], 12], w, [0, [4.2, 1.9, 4.2, 2.9][i % 4], 0], null, 1, 1, 6], ...(i % 2 ? [] : [[['b', 1.9, .45, 1.9, .1], g1, [0, 8.4, 0], null, 1, 1, 3], [['s', .5, 10, 8], g1, [0, 9.1, 0], null, 1, 1.1, 3]])], x, z, a, 1, .9)); for (const [d, a, s] of [[46, 1.2, 1], [50, 2.2, 1.25], [47, 3.1, 1.1], [50, 4.2, 1.2], [46, 5.2, 1]]) { const [x, z] = at(d, a); put([[['b', 8, 6, 7, .2], w, [0, 2.8, 0], null, 1, 1, 6], [['b', 6.2, 4, 5.4, .2], '#c7b596', [0, 7.6, 0], null, 1, 1, 6], [['h', 2.7], g1, [0, 9.5, 0], null, [1, .9, 1], 1, 3], [['c', .1, .2, 1.8, 8], g1, [0, 12.6, 0], null, 1, 1, 3], [['b', 2, 3.2, .3, .05], '#5d4030', [0, 1.7, 3.5], null, 1, 1, 4], ...[-2.6, 2.6].map(q => [['b', .9, 1.5, .2, .04], '#ffdf8f', [q, 3.4, 3.5], null, 1, 1.3]), ...[-1.4, 1.4].map(q => [['b', .8, 1.3, .2, .04], '#ffdf8f', [q, 7.9, 2.7], null, 1, 1.3]), [['b', 8.4, .4, 7.4, .1], g2, [0, 5.9, 0], null, 1, 1, 3]], x, z, a0 + a + Math.PI, s, 4.2); } }
  if (k === 'bone') { const b = '#e6dcc6'; const rib = [[['t', 3.4, .3, 16, 2.5], b, [0, .4, 0], [0, 0, .32], [1, 1.35, 1], 1, 5]]; for (let i = 0; i < 7; i++) { const [x, z] = at(44 - i * 5.5, .75 - i * .02); prop(rib, x, z, a0 + .3, 1.25 - Math.abs(i - 3) * .12); } const [x, z] = at(52, .78); put([[['d', 2.2], b, [0, 1.8, 0], null, [1, .85, 1.2], 1, 5], [['b', 2.2, 1.2, 3, .3], b, [0, 1, 2.6], null, 1, 1, 5], [['s', .55, 10, 8], '#2b2226', [.9, 2.1, 1.7]], [['s', .55, 10, 8], '#2b2226', [-.9, 2.1, 1.7]], [['k', .4, 2.8, 8], b, [1.4, 3.3, -.8], [-.7, 0, -.4], 1, 1, 5], [['k', .4, 2.8, 8], b, [-1.4, 3.3, -.8], [-.7, 0, .4], 1, 1, 5]], x, z, a0, 1.3, 2.4); lair(10, (i, x, z, a) => put([[['k', .5, 4.6, 7], b, [0, 2, 0], [.28, 0, 0], 1, 1, 5], [['d', .6], '#8b857c', [.5, .1, .3], null, 1, 1, 5]], x, z, a + Math.PI, 1, .6)); }
  if (k === 'star') ring(14, 37, (i, x, z, a) => { const c = ['#9fb8ff', '#ffe9a0', '#c8a0ff'][i % 3]; put([[['c', .9, 1.2, .5, 7], '#565f70', [0, .15, 0], null, 1, 1, 6], [['o', .6], c, [0, 2.6 + i % 3 * .6, 0], null, [1, 1.5, 1], 1.9], ...[0, 1, 2, 3].map(j => [['k', .18, .8, 4], '#6f7898', [Math.cos(j * 1.571) * .8, .7, Math.sin(j * 1.571) * .8], null, 1, 1, 5])], x + Math.sin(i * 5) * 7, z + Math.cos(i * 3) * 7, a, 1 + i % 2 * .35, .9); });
  if (k === 'dawn') { const m = '#e8e2d2', g1 = '#d8bd78'; ring(16, 30, (i, x, z, a) => put([[['b', 1.8, .5, 1.8, .1], m, [0, .15, 0], null, 1, 1, 6], [['c', .5, .6, 7, 14], m, [0, 3.7, 0], null, 1, 1, 7], [['b', 1.6, .4, 1.6, .1], g1, [0, 7.3, 0], null, 1, 1, 3], [['o', .42], '#fff0a8', [0, 8.3, 0], null, [1, 1.4, 1], 1.7]], x, z, a, 1, .8)); const [x, z] = at(-47, 0); prop([[['c', 4.6, 5.2, .6, 20], m, [0, .2, 0], null, 1, 1, 6], [['c', 3.4, 3.8, .6, 20], m, [0, .7, 0], null, 1, 1, 6], [['t', 3.6, .4, 32], g1, [0, 5.4, 0], null, 1, 1, 3], [['o', 1.5], '#fff0a8', [0, 5.4, 0], null, [1, 1.4, 1], 1.6]], x, z, a0, 1.3); addCol(x, z, 5); }
}
for (const k of OZ) for (const L of [RELIC[k], [CAMP[k]]]) for (const p of L) { const v = { x: p[0], z: p[1] }; for (let i = 0; i < 4; i++) collide(v, 1.3); p[0] = v.x; p[1] = v.z; }
const relicGeo = build([[['c', .55, .7, .3, 7], '#8b857c', [0, .1, 0], null, 1, 1, 6], [['o', .34], '#fff0a8', [0, 1.15, 0], null, [1, 1.5, 1], 1.9], [['t', .5, .035, 24], '#d8bd78', [0, 1.15, 0], [1.2, .3, 0], 1, 1.25]]);
const CHESTS = []; { let q = 4242; const R = () => { q = q * 16807 % 2147483647; return q / 2147483647; }; for (let g = 0; g < 4000 && CHESTS.length < 32; g++) { const x = (R() - .5) * 660, z = (R() - .5) * 660, o = ZONES[zoneAt(x, z)]; if (getH(x, z) < 2 || slope(x, z) > .4 || pathD(x, z) < 9 || o.raid && Math.hypot(x - o.x, z - o.z) < 36 || o === ZONES.village && Math.hypot(x, z - 100) < 34 || CHESTS.some(c => Math.hypot(c[0] - x, c[1] - z) < 62)) continue; const v = { x, z }; collide(v, 1.6); if (Math.hypot(v.x - ZONES.volcano.x, v.z - ZONES.volcano.z) < 42) continue; CHESTS.push([v.x, v.z]); }
  for (let g = 0; g < 9000 && CHESTS.length < 80; g++) { const x = (R() - .5) * 1380, z = (R() - .5) * 1380, k = zoneAt(x, z), o = ZONES[k]; if (Math.abs(x) < 350 && Math.abs(z) < 350 || getH(x, z) < 2 || slope(x, z) > .4 || pathD(x, z) < 9 || o.out && Math.hypot(x - LAIR[k][0], z - LAIR[k][1]) < 20 || CHESTS.some(c => Math.hypot(c[0] - x, c[1] - z) < 72)) continue; const v = { x, z }; collide(v, 1.6); CHESTS.push([v.x, v.z]); } }
const chestGeo = [0, 1].map(on => build([[['b', 1.1, .6, .75, .06], '#6d4a35', [0, .3, 0], null, 1, 1, 4], [['b', 1.14, .1, .8, .02], '#b08f4c', [0, .56, 0], null, 1, 1, 3], ...[-.4, .4].map(x => [['b', .1, .64, .8, .02], '#b08f4c', [x, .31, 0], null, 1, 1, 3]), ...(on ? [[['b', 1.1, .12, .75, .05], '#6d4a35', [0, .92, -.46], [-1.25, 0, 0], 1, 1, 4]] : [[['b', 1.12, .3, .77, .12], '#7c5236', [0, .72, 0], null, 1, 1, 4], [['b', .2, .24, .08, .02], '#e0bd62', [0, .58, .41], null, 1, 1.15, 3]])]));
const chestM = CHESTS.map(([x, z], i) => { const m = new THREE.Mesh(chestGeo[0], vcMat); m.position.set(x, getH(x, z), z); m.rotation.y = i * 1.7; m.castShadow = true; scene.add(m); addCol(x, z, .7); return m; });
for (const k in statics) {
  const L = statics[k]; let n = 0; L.forEach(g => n += g.attributes.position.count); const o = {}; for (const a of ['position', 'normal', 'color', 'mt']) { o[a] = new Float32Array(n * (a === 'mt' ? 1 : 3)); let i = 0; L.forEach(g => { o[a].set(g.attributes[a].array, i); i += g.attributes[a].array.length; }); }
  const m = new THREE.Mesh(pack(o.position, o.normal, o.color, o.mt), vcMat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m); m.geometry.computeBoundingSphere(); const b = m.geometry.boundingSphere; chunks.push({ x: b.center.x, z: b.center.z, r: b.radius, mesh: m, kind: 'st', far: 250 });
}
const relics = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(relicGeo, vcMat); m.visible = false; m.castShadow = true; scene.add(m); return m; });
// 순간이동석, 봉인석, 달빛초
const wayGeo = build([[['c', 1.2, 1.4, .35, 8], '#8d98a0', [0, .15, 0]], [['b', .8, 2.5, .5, .12], '#aab6bd', [0, 1.5, 0]], [['b', .46, 1.5, .56, .05], '#3fe0d0', [0, 1.6, 0], null, 1, 1.7]]), ways = {};
for (const k in WAYS) { const [x, z] = WAYS[k], m = ways[k] = new THREE.Mesh(wayGeo, vcMat); m.position.set(x, getH(x, z), z); m.rotation.y = .5; m.castShadow = true; scene.add(m); addCol(x, z, .9); }
const sealGeo = [0, 1].map(on => build([[['b', 1.5, .35, 1.5, .08], '#a8957a', [0, .1, 0]], [['k', .75, 3, 4], '#c7b596', [0, 1.7, 0], [0, .785, 0]], [['o', .32], on ? '#5cf0c8' : '#6c6a72', [0, 3.6, 0], null, [1, 1.5, 1], on ? 2 : 1]]));
const seals = SEALS.map(([x, z]) => { const m = new THREE.Mesh(sealGeo[0], vcMat); m.position.set(x, getH(x, z), z); m.castShadow = true; scene.add(m); addCol(x, z, .8); return m; });
const herbGeo = (() => { const P = [[['s', .13, 8, 6], '#bfe9ff', [0, .78, 0], null, 1, 1.8]]; for (let i = 0; i < 6; i++) P.push([['s', .2, 8, 5], i % 2 ? '#8fb6ff' : '#b79bff', [Math.cos(i * 1.05) * .22, .7, Math.sin(i * 1.05) * .22], [0, -i * 1.05, .4], [1, .25, .55], 1.15], [['s', .22, 7, 5], '#4f9a5a', [Math.cos(i * 1.05 + .5) * .26, .14, Math.sin(i * 1.05 + .5) * .26], [0, -i * 1.05 - .5, .3], [1, .2, .45]]); P.push([['c', .03, .04, .7, 6], '#4f9a5a', [0, .36, 0]]); return build(P); })();
const herbs = HERBS.map(([x, z]) => { const m = new THREE.Mesh(herbGeo, vcMat); m.position.set(x, getH(x, z), z); m.scale.setScalar(1.25); m.castShadow = true; scene.add(m); return m; });
// 레이드 결계
const wall = (() => { const c = new THREE.Color('#ff7a4a'), m = new THREE.Mesh(new THREE.CylinderGeometry(ARENA + .6, ARENA + .6, 7, 72, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, uniforms: { uT: U.uT, c: { value: c } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: NOISE_GLSL + 'varying vec2 v;uniform float uT;uniform vec3 c;void main(){float n=vn(v*vec2(90.,5.)-vec2(0.,uT*1.2))*.6+vn(v*vec2(220.,12.)-vec2(0.,uT*2.4))*.4;float a=1.-smoothstep(.0,.95,v.y+n*.35);gl_FragColor=vec4(mix(c,vec3(1.),n*.35),a*(.3+.55*n));}' })); m.visible = false; m.renderOrder = 6; scene.add(m); return m; })();

/* 거리별 표시 (풀 밀도 포함) */
const Q = { grass: 1, far: 1, lod: 17, det: 60 }; let chunkT = 0;
const smallM = [...chestM, ...Object.values(ways), ...Object.values(altars), ...herbs.map(h => ({ position: h.position, h }))];
function updateChunks(px, pz) { growGrass(px, pz); for (const m of smallM) if (!m.h) m.visible = Math.hypot(m.position.x - px, m.position.z - pz) < (LITE ? 90 : 170); for (const c of chunks) { const d = Math.hypot(c.x - px, c.z - pz) - c.r, f = c.kind === 'tree' || c.kind === 'fart' ? c.far * Q.far : c.kind === 'big' ? Q.det : c.kind === 'st' && LITE ? 150 : c.far; c.mesh.visible = d < f && (c.kind !== 'fart' || d >= Q.det); if (c.kind === 'grass' && c.mesh.visible) { c.mesh.count = c.max * Q.grass | 0; if (!c.mesh.count) c.mesh.visible = false; } } }
