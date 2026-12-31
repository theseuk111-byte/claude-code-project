// 3D 모양: 맵, 캐릭터, 총, 발판 표지판
import * as THREE from 'three';
import { buildGun } from './guns.js';

export const COLORS = ['#ffb52e', '#3fc9b4', '#ff7a5c', '#8fd14f', '#e58fd0', '#d9d4c7'];
export const TEAMS = ['#f0533f', '#3d8bf0'];
export const MODES = {
  ai0: { name: 'AI 1대1 쉬움', color: '#8fd14f', sub: '5라운드 · 혼자 가능' }, ai1: { name: 'AI 1대1 보통', color: '#ffb52e', sub: '5라운드 · 혼자 가능' }, ai2: { name: 'AI 1대1 어려움', color: '#ff5a45', sub: '5라운드 · 혼자 가능' },
  pvp1: { name: '친구와 1대1 A', color: '#4d9dff', sub: '5라운드 · 플레이어 2명' }, pvp2: { name: '친구와 1대1 B', color: '#4d9dff', sub: '5라운드 · 플레이어 2명' },
  brawl: { name: '난투전', color: '#ff9a3d', sub: '4명 · 빈자리는 AI' }, team: { name: '팀전 3대3', color: '#3fc9b4', sub: '빈자리는 AI' }, pvpall: { name: '플레이어 난투전', color: '#e58fd0', sub: 'AI 없음 · 2명부터' }
};

// ---------- 캔버스로 만든 재질 ----------
function tex(size, draw) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function grain(g, s, n, a) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},${Math.random() * a})`;
    const r = 1 + Math.random() * 3; g.fillRect(Math.random() * s, Math.random() * s, r, r);
  }
}
const panel = (base, line) => tex(256, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s); grain(g, s, 2500, .07);
  g.strokeStyle = line; g.lineWidth = 3; g.strokeRect(0, 0, s, s);
});
const corr = base => tex(256, (g, s) => {
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  for (let x = 0; x < s; x += 32) {
    const l = g.createLinearGradient(x, 0, x + 32, 0);
    l.addColorStop(0, 'rgba(0,0,0,.35)'); l.addColorStop(.35, 'rgba(255,255,255,.14)'); l.addColorStop(.7, 'rgba(255,255,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.3)');
    g.fillStyle = l; g.fillRect(x, 0, 32, s);
  }
  grain(g, s, 1500, .1);
});
const planks = tex(256, (g, s) => {
  g.fillStyle = '#b58a55'; g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += 51) { g.fillStyle = `rgba(60,30,0,${.05 + Math.random() * .16})`; g.fillRect(0, y, s, 51); g.fillStyle = 'rgba(40,20,0,.6)'; g.fillRect(0, y, s, 4); }
  grain(g, s, 1800, .1);
  g.strokeStyle = '#7d5a31'; g.lineWidth = 26; g.strokeRect(0, 0, s, s);
});
const mat = (map, rough = .85, metal = 0) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: metal });
const MATS = {
  arena: {
    wall: [mat(panel('#d3c8b0', 'rgba(90,75,50,.5)')), 3], plat: [mat(panel('#9aa39c', 'rgba(40,50,45,.6)')), 2],
    contA: [mat(corr('#d2622f'), .6, .2), 2.6], contB: [mat(corr('#24808a'), .6, .2), 2.6], crate: [mat(planks), 0],
    floor: [mat(panel('#b9a884', 'rgba(110,90,60,.35)')), 4]
  },
  lobby: {
    wall: [mat(panel('#7f8d86', 'rgba(25,35,31,.6)')), 3.5], pillar: [mat(panel('#a3ada5', 'rgba(15,22,20,.6)')), 2],
    crate: [mat(planks), 0], floor: [mat(panel('#87918a', 'rgba(30,40,36,.6)'), .45), 2]
  }
};

function boxMesh(b, set) {
  const [x, z, y, sx, sz, h, kind] = b, [m, scale] = MATS[set][kind];
  const g = new THREE.BoxGeometry(sx, h, sz);
  if (scale) {  // 크기가 달라도 무늬 크기가 같도록
    const uv = g.attributes.uv, dims = [[sz, h], [sz, h], [sx, sz], [sx, sz], [sx, h], [sx, h]];
    for (let i = 0; i < uv.count; i++) { const d = dims[i >> 2]; uv.setXY(i, uv.getX(i) * d[0] / scale, uv.getY(i) * d[1] / scale); }
  }
  const o = new THREE.Mesh(g, m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true;
  return o;
}

export function expand(m) {
  const all = [...m.boxes, ...m.mirror, ...m.mirror.map(b => [-b[0], -b[1], ...b.slice(2)])];
  return { raw: all, half: m.half, solid: all.map(([x, z, y, sx, sz, h]) => ({ x0: x - sx / 2, x1: x + sx / 2, y0: y, y1: y + h, z0: z - sz / 2, z1: z + sz / 2 })) };
}

export function sign(w, h) {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(w, h, 1);
  let last = '';
  s.userData.draw = (key, fn) => { if (key === last) return; last = key; const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); fn(g, c.width, c.height); t.needsUpdate = true; };
  s.userData.free = () => { t.dispose(); s.material.dispose(); };
  return s;
}
export const FONT = '"Malgun Gothic","Apple SD Gothic Neo",sans-serif';

export function buildMap(map, name) {
  const set = name === 'lobby' ? 'lobby' : 'arena', m = expand(map), group = new THREE.Group();
  for (const b of m.raw) group.add(boxMesh(b, set));
  const [hx, hz] = m.half, f = boxMesh([0, 0, -.5, hx * 2, hz * 2, .5, 'floor'], set); f.castShadow = false; group.add(f);
  const sun = new THREE.DirectionalLight(set === 'arena' ? '#fff0d2' : '#ffe2b8', set === 'arena' ? 2.7 : 2.4);
  sun.position.set(24, 42, 16); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 110 });
  group.add(sun, new THREE.HemisphereLight(set === 'arena' ? '#cfe6ff' : '#a9c4c0', set === 'arena' ? '#a08a5e' : '#7d6f5b', set === 'arena' ? 1.5 : 2.6));
  const out = { ...m, group, pads: [], packs: [], sky: set === 'arena' ? '#a9cfe6' : '#53655f' };

  for (const p of map.pads || []) {
    const c = MODES[p.mode].color, g = new THREE.Group(); g.position.set(p.x, 0, p.z);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r + .15, .08, 48), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: .35, roughness: .5 }));
    disc.position.y = .04; disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(p.r, .07, 10, 64), new THREE.MeshBasicMaterial({ color: c })); ring.rotation.x = Math.PI / 2; ring.position.y = .1;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(p.r, p.r, 3.4, 48, 1, true), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { c: { value: new THREE.Color(c) }, a: { value: .3 } },
      vertexShader: 'varying float h;void main(){h=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'uniform vec3 c;uniform float a;varying float h;void main(){gl_FragColor=vec4(c,a*pow(1.-h,2.));}' }));
    beam.position.y = 1.7;
    const light = new THREE.PointLight(c, 14, 8); light.position.y = 2.2;
    const s = sign(5, 2.5); s.position.y = 4.3;
    g.add(disc, ring, beam, light, s); group.add(g);
    out.pads.push({ ...p, disc, ring, beam, sign: s });
  }
  if (map.shop) {
    const g = new THREE.Group(); g.position.set(map.shop.x, 0, map.shop.z);
    const mat2 = new THREE.MeshStandardMaterial({ color: '#efe6cf', roughness: .6 }), rug = new THREE.Mesh(new THREE.CylinderGeometry(map.shop.r, map.shop.r, .05, 40), mat2); rug.position.y = .025; rug.receiveShadow = true;
    const s = sign(5.6, 2.1); s.position.set(-3, 4.1, 0);
    s.userData.draw('shop', (c, w, h) => { c.fillStyle = '#efe6cf'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2417'; c.textAlign = 'center'; c.font = `900 74px ${FONT}`; c.fillText('무기·스킨 상점', w / 2, 104); c.font = `700 34px ${FONT}`; c.fillText('가까이 와서 E', w / 2, 160); });
    const l = new THREE.PointLight('#ffe9b8', 30, 10); l.position.set(-1, 3, 0); g.add(rug, s, l);
    ['ak', 'sniper', 'laser', 'katana'].forEach((k, i) => { const o = buildGun(k); o.scale.setScalar(1.5); o.rotation.set(0, 0, Math.PI / 2); o.position.set(-3, 1.2, -2.4 + i * 1.6); g.add(o); });
    group.add(g);
  }
  const packs = map.packsMirror || [];
  // 서버와 같은 순서: 원본, 반대편, 원본, 반대편 …
  for (const [x, z] of packs.flatMap(p => [p, [-p[0], -p[1]]])) {
    const g = new THREE.Group(), white = new THREE.MeshStandardMaterial({ color: '#f5f5ee' }), green = new THREE.MeshBasicMaterial({ color: '#25a35a' });
    g.add(new THREE.Mesh(new THREE.BoxGeometry(.7, .5, .5), white));
    for (const [a, b] of [[.36, .12], [.12, .36]]) g.add(new THREE.Mesh(new THREE.BoxGeometry(a, b, .52), green));
    g.position.set(x, .6, z); group.add(g); out.packs.push(g);
  }
  return out;
}

// ---------- 캐릭터 ----------
export function buildAvatar() {
  const root = new THREE.Group();
  const suit = new THREE.MeshStandardMaterial({ roughness: .7 }), dark = new THREE.MeshStandardMaterial({ color: '#2c3331', roughness: .8 });
  const visor = new THREE.MeshStandardMaterial({ color: '#0e1514', roughness: .15, metalness: .7 });
  const box = (p, sx, sy, sz, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; };
  box(root, .52, .5, .3, 0, 1.1, 0, suit); box(root, .56, .3, .36, 0, 1.16, 0, dark); box(root, .46, .14, .28, 0, .79, 0, dark);
  box(root, .32, .38, .16, 0, 1.14, .24, suit);
  const head = new THREE.Group(); head.position.y = 1.4; root.add(head);
  box(head, .36, .36, .38, 0, .22, 0, suit); box(head, .3, .14, .06, 0, .23, -.18, visor); box(head, .4, .06, .42, 0, .4, 0, dark);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .13, .76, 0); box(l, .19, .5, .22, 0, -.25, 0, suit); box(l, .21, .26, .3, 0, -.63, -.03, dark); root.add(l); return l; });
  const arms = new THREE.Group(); arms.position.y = 1.28; root.add(arms);
  const ra = box(arms, .14, .14, .5, .3, -.05, -.2, suit), la = box(arms, .14, .14, .58, -.18, -.08, -.28, suit); ra.rotation.y = .25; la.rotation.y = -.55;
  const tag = sign(2, .5); tag.position.y = 2.2; root.add(tag);
  return { root, suit, head, legs, arms, guns: {}, tag, buf: [], phase: 0, fall: 0, last: new THREE.Vector3() };
}

// 들고 있는 무기를 필요할 때 만들어 붙인다
export function holdGun(a, w, model, skin) {
  const key = w + '|' + (skin ?? '');
  if (!a.guns[key]) { const g = buildGun(model, skin); g.position.set(.17, 0, -.45); g.traverse(o => { o.castShadow = true; }); a.arms.add(g); a.guns[key] = g; }
  for (const k in a.guns) a.guns[k].visible = k === key;
  return a.guns[key];
}