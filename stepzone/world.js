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
  const pack = box(root, .32, .38, .16, 0, 1.14, .24, suit);
  const head = new THREE.Group(); head.position.y = 1.4; root.add(head);
  box(head, .36, .36, .38, 0, .22, 0, suit); box(head, .3, .14, .06, 0, .23, -.18, visor); box(head, .4, .06, .42, 0, .4, 0, dark);
  const legs = [-1, 1].map(s => { const l = new THREE.Group(); l.position.set(s * .13, .76, 0); box(l, .19, .5, .22, 0, -.25, 0, suit); box(l, .21, .26, .3, 0, -.63, -.03, dark); root.add(l); return l; });
  const arms = new THREE.Group(); arms.position.y = 1.28; root.add(arms);
  const ra = box(arms, .14, .14, .5, .3, -.05, -.2, suit), la = box(arms, .14, .14, .58, -.18, -.08, -.28, suit); ra.rotation.y = .25; la.rotation.y = -.55;
  const tag = sign(2, .5); tag.position.y = 2.2; root.add(tag);
  return { root, suit, dark, visor, pack, ra, la, head, legs, arms, guns: {}, tag, buf: [], phase: 0, fall: 0, last: new THREE.Vector3() };
}

// 마허라 변신: 온몸이 하얘지고 머리 위 황금 바퀴, 눈가의 날개, 찢어진 검은 반바지가 생긴다
// kind: 0 보통, 1 마허라, 2 고죠
export function setForm(a, kind) {
  a.forms ??= {}; if (!kind && !a.form) return;
  for (const k in a.forms) { a.forms[k].on = false; for (const p of a.forms[k].parts) p.visible = false; } a.pack.visible = kind < 2; restArms(a);
  if (kind === 4) {
    const f = a.form = a.forms[4] ??= buildSukuna(a, true); f.on = true; for (const p of f.parts) p.visible = true; a.tag.position.y = 2.75; for (const p of [...f.palms, f.arrow]) p.visible = false;
    a.suit.color.set('#34353f'); a.suit.emissive.set('#0c0c12'); a.dark.color.set('#1c1d25'); a.dark.emissive.set('#060609'); a.visor.color.set('#f3d3bd'); a.visor.metalness = 0; a.visor.roughness = .7; a.visor.emissive.set('#000000'); return;
  }
  if (kind === 3) {
    const f = a.form = a.forms[3] ??= buildSukuna(a); f.on = true; for (const p of f.parts) p.visible = true; a.tag.position.y = 2.3; for (const p of [...f.palms, f.arrow]) p.visible = false;
    a.suit.color.set('#4a3a48'); a.suit.emissive.set('#140c12'); a.dark.color.set('#241b22'); a.dark.emissive.set('#080406'); a.visor.color.set('#eebb9c'); a.visor.metalness = 0; a.visor.roughness = .7; a.visor.emissive.set('#000000'); return;
  }
  if (kind === 2) {
    const f = a.form = a.forms[2] ??= buildGojo(a); f.on = true; for (const p of f.parts) p.visible = true; a.tag.position.y = 2.42; openEyes(f, false);
    a.suit.color.set('#39437a'); a.suit.emissive.set('#10152c'); a.dark.color.set('#2a3260'); a.dark.emissive.set('#080a16'); a.visor.color.set('#f2cdb2'); a.visor.metalness = 0; a.visor.roughness = .7; a.visor.emissive.set('#000000'); return;
  }
  const on = !!kind; if (on) a.form = a.forms[1] ??= buildForm(a); else a.form = null;
  if (on) { a.form.on = true; for (const p of a.form.parts) p.visible = true; } a.tag.position.y = on ? 2.75 : 2.2;
  a.dark.color.set(on ? '#dcdcd8' : '#2c3331'); a.visor.color.set(on ? '#f4f4f0' : '#0e1514'); a.visor.metalness = on ? 0 : .7; a.visor.roughness = on ? .7 : .15; a.dark.emissive.set(on ? '#3c3c40' : '#000000'); a.visor.emissive.set(on ? '#46464a' : '#000000'); if (on) { a.suit.color.set('#f4f4f0'); a.suit.emissive.set('#46464a'); }
}
function restArms(a) { a.ra.position.set(.3, -.05, -.2); a.ra.rotation.set(0, .25, 0); a.la.position.set(-.18, -.08, -.28); a.la.rotation.set(0, -.55, 0); }
// 고죠: 뾰족하게 선 흰 머리와 검은 안대, 깃을 세운 남색 교복. 기술을 쓸 때는 안대를 벗고 머리가 내려온다
function buildGojo(a) {
  const std = (color, glow = '#000000', rough = .75) => new THREE.MeshStandardMaterial({ color, emissive: glow, roughness: rough }), skin = std('#f6d3ba', '#3a2a22'), hair = std('#f7f9ff', '#55586a', .6), shade = std('#cfd6ea', '#3a3e50', .6), black = std('#121218'), navy = std('#39437a', '#10152c'), seam = std('#1a2042');
  const parts = [], B = (x, y, z) => new THREE.BoxGeometry(x, y, z), put = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }, group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); parts.push(g); return g; };
  const lock = (g, x, y, z, dx, dy, dz, l, r, m = hair) => { const o = put(g, new THREE.ConeGeometry(r, l, 5), m, x + dx * l / 2, y + dy * l / 2, z + dz * l / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).normalize()); return o; };
  const face = group(a.head); put(face, B(.37, .35, .43), skin, 0, .205, 0); put(face, B(.03, .05, .03), skin, 0, .19, -.225); put(face, B(.09, .012, .01), std('#b0705f'), .012, .105, -.217); for (const k of [-1, 1]) put(face, B(.04, .08, .07), skin, k * .185, .2, .02);
  put(face, B(.4, .15, .46), hair, 0, .415, .012); put(face, B(.38, .2, .12), hair, 0, .27, .19);
  const up = group(a.head), down = group(a.head), mask = group(a.head), eyes = group(a.head);
  for (let i = 0; i < 26; i++) { const q = i * 2.4, s = Math.sqrt((i + .5) / 26), x = Math.cos(q) * s * .18, z = Math.sin(q) * s * .2; lock(up, x, .45, z, x * 2.3, 1, z * 1.6 + .12, .2 + (1 - s) * .12 + (i % 3) * .025, .062, i % 4 ? hair : shade); }
  put(mask, B(.395, .115, .455), black, 0, .262, 0);
  for (let i = 0; i < 7; i++) { const x = -.165 + i * .055; lock(down, x, .46, -.205, (i - 3) * .06 + .12, -1, -.16, .2 + (i % 3) * .045, .05, i % 3 ? hair : shade); } for (const k of [-1, 1]) for (let i = 0; i < 4; i++) lock(down, k * .185, .45, -.15 + i * .1, k * .22, -1, 0, .24, .055, i % 2 ? shade : hair);
  for (let i = 0; i < 16; i++) { const q = i * 2.4, s = Math.sqrt((i + .5) / 16), x = Math.cos(q) * s * .17, z = Math.sin(q) * s * .2; lock(down, x, .46, z, x * 5, .55, z * 4, .13, .06, i % 4 ? hair : shade); }
  for (const k of [-1, 1]) { put(eyes, B(.085, .045, .01), std('#ffffff', '#9aa0a8'), k * .083, .232, -.217); put(eyes, B(.042, .045, .012), new THREE.MeshBasicMaterial({ color: '#35b8ff' }), k * .08, .232, -.219); put(eyes, B(.016, .02, .014), new THREE.MeshBasicMaterial({ color: '#e8fbff' }), k * .08, .234, -.22); const b = put(eyes, B(.09, .014, .012), shade, k * .083, .278, -.219); b.rotation.z = k * .16; }
  const body = group(a.root); put(body, B(.34, .15, .32), navy, 0, 1.44, .01); put(body, B(.36, .03, .34), seam, 0, 1.515, .01); put(body, B(.575, .2, .37), navy, 0, .83, 0); put(body, B(.575, .44, .37), navy, 0, 1.13, 0); put(body, B(.014, .66, .01), seam, .05, 1.1, -.188); put(body, B(.58, .016, .375), seam, 0, .74, 0);
  // 손: 팔 끝에 붙는다. 영역전개 때는 검지와 중지를 꼰다
  const hand = (arm, len) => { const g = group(arm, 0, 0, -len / 2); put(g, B(.15, .15, .03), seam, 0, 0, .02); put(g, B(.12, .12, .12), skin, 0, 0, -.06); return g; }; hand(a.ra, .5); hand(a.la, .58);
  const sign = group(a.ra, 0, 0, -.37); for (const k of [-1, 1]) { const o = put(sign, B(.032, .032, .2), skin, k * .012, k * .018, -.08); o.rotation.y = k * .2; }
  const orbs = [0, 1, 2].map(n => { const o = buildEnergy(n); a.root.add(o); parts.push(o); return o; });
  return { kind: 2, parts, up, down, mask, eyes, sign, orbs, on: true };
}
// 스쿠나: 짧게 선 분홍 머리, 네 개의 붉은 눈, 얼굴의 검은 문양, 붉은 목도리와 검은 옷
// dark: 메구나. 뒤로 넘긴 검은 머리, 콧등의 검은 무늬, 흰 깃을 덧댄 검은 옷, 머리 위 마허라의 바퀴
function buildSukuna(a, dark = false) {
  const std = (color, glow = '#000000', rough = .75) => new THREE.MeshStandardMaterial({ color, emissive: glow, roughness: rough }), skin = dark ? std('#f3d3bd', '#3a2c24') : std('#f2c3a2', '#34221a'), hair = dark ? std('#20212b', '#08080d', .5) : std('#f0788a', '#58202c', .65), shade = dark ? std('#4a4d60', '#12131a', .45) : std('#c94a60', '#40121c', .65), under = std(dark ? '#17181f' : '#3b1820'), ink = new THREE.MeshBasicMaterial({ color: '#2a070c' }), red = std('#c8202a', '#3c060a', .85), deep = std('#96141e', '#2a0407', .85), coat = dark ? std('#34353f', '#0c0c12') : std('#4a3a48', '#140c12');
  const parts = [], B = (x, y, z) => new THREE.BoxGeometry(x, y, z), put = (p, geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; o.castShadow = true; p.add(o); return o; }, group = (p, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); parts.push(g); return g; };
  const face = group(a.head), F = -.2165; put(face, B(.37, .35, .43), skin, 0, .205, 0); put(face, B(.03, .05, .03), skin, 0, .18, -.225); for (const k of [-1, 1]) put(face, B(.04, .08, .07), skin, k * .195, .2, .02);
  for (const k of [-1, 1]) {
    put(face, B(.088, .042, .01), std('#ffffff', '#a89a9a'), k * .08, .235, F, k * .12); put(face, B(.032, .036, .012), new THREE.MeshBasicMaterial({ color: '#d0101c' }), k * .074, .233, F - .002); put(face, B(.011, .014, .014), ink, k * .074, .233, F - .003);
    put(face, B(.115, .014, .014), ink, k * .085, .268, F, k * .36); put(face, B(.05, .024, .01), std('#ffffff', '#a89a9a'), k * .145, .188, F, k * .5); put(face, B(.014, .018, .012), new THREE.MeshBasicMaterial({ color: '#d0101c' }), k * .143, .188, F - .002);
    put(face, B(.009, .05, .01), ink, k * .036, .335, F, k * .25); put(face, B(.026, .009, .01), ink, k * .05, .311, F); put(face, B(.075, .01, .01), ink, k * .15, .138, F, k * .75); put(face, B(.06, .01, .01), ink, k * .155, .108, F, k * .75); put(face, B(.012, .012, .3), ink, k * .186, .1, -.04); put(face, B(.03, .009, .01), ink, k * .062, .1, F, k * .6);
  }
  put(face, B(.009, .045, .01), ink, 0, .34, F); put(face, B(.07, .011, .032), ink, 0, .172, -.226); put(face, B(.11, .01, .01), ink, 0, .09, F);
  put(face, B(.385, .13, .36), under, 0, .33, .045); put(face, B(.395, .07, .45), hair, 0, .41, .005);
  for (let i = 0; i < 30; i++) { const q = i * 2.4, s = Math.sqrt((i + .5) / 30), x = Math.cos(q) * s * .18, z = Math.sin(q) * s * .2, l = .13 + (1 - s) * .07 + (i % 3) * .02 + (dark ? .07 : 0), d = (dark ? new THREE.Vector3(x * 3.4, .62, z * 2 + .75) : new THREE.Vector3(x * 2.6, 1, z * 2 + .25)).normalize(), o = put(face, new THREE.ConeGeometry(.06, l, 5), i % 4 ? hair : shade, x + d.x * l / 2, .43 + d.y * l / 2, z + d.z * l / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); }
  let spin = null;
  if (dark) {
    for (let i = 0; i < 18; i++) { const k = i % 2 ? 1 : -1, n = i >> 1, l = .17 + (n % 3) * .05, x = k * (.19 - (n % 3) * .06), y = .24 + (n / 3 | 0) * .09, z = .14 + (n % 3) * .04, d = new THREE.Vector3(k * (1 - (n % 3) * .35), .1 - (n % 2) * .35, .8).normalize(), o = put(face, new THREE.ConeGeometry(.055, l, 5), n % 4 ? hair : shade, x + d.x * l / 2, y + d.y * l / 2, z + d.z * l / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); }
    put(face, B(.1, .014, .016), ink, 0, .208, F); put(face, B(.05, .03, .018), ink, 0, .202, F);
    const gold = std('#ffc21f', '#6b4300', .35); gold.metalness = .2; const top = group(a.head, 0, .88, .02); top.rotation.x = .38; spin = buildWheel(top, gold);
    const white = std('#f1f1ec', '#3c3c40'), inner = std('#15161c'), robe = group(a.root);
    put(robe, B(.25, .17, .27), inner, 0, 1.4, 0); put(robe, B(.6, .2, .38), coat, 0, 1.22, 0); put(robe, B(.575, .5, .36), coat, 0, .98, 0); put(robe, B(.16, .5, .02), inner, 0, 1.1, -.19);
    for (const k of [-1, 1]) { put(robe, B(.1, .5, .03), white, k * .115, 1.11, -.196, k * -.2); put(robe, B(.1, .05, .3), white, k * .165, 1.335, -.03); } put(robe, B(.6, .1, .4), white, 0, .78, 0); put(robe, B(.62, .02, .41), inner, 0, .78, 0);
  }
  const body = dark ? new THREE.Group() : group(a.root), ring = (r, w, y, m, tilt) => { const o = put(body, new THREE.TorusGeometry(r, w, 8, 20), m, 0, y, .02); o.rotation.x = Math.PI / 2 + tilt; return o; }; ring(.25, .07, 1.33, red, .12); ring(.21, .05, 1.385, deep, .1);
  const hood = put(body, new THREE.SphereGeometry(.2, 14, 10), red, 0, 1.34, .24); hood.scale.set(1.15, .85, .6); for (const k of [-1, 1]) put(body, B(.07, .2, .03), k > 0 ? red : deep, k * .07, 1.22, -.215, k * .12);
  put(body, B(.6, .2, .38), coat, 0, 1.22, 0); put(body, B(.575, .5, .36), coat, 0, .98, 0); put(body, B(.62, .07, .4), std('#1d151b'), 0, .74, 0);
  const fists = [], palms = []; for (const [arm, len, k] of [[a.ra, .5, 1], [a.la, .58, -1]]) {
    const g = group(arm, 0, 0, -len / 2), p = group(arm, 0, 0, -len / 2); put(g, B(.12, .12, .12), skin, 0, 0, -.06); put(p, B(.05, .11, .1), skin, 0, 0, -.05); for (let i = 0; i < 4; i++) { put(p, B(.034, .024, .15), skin, 0, -.04 + i * .027, -.17); put(p, B(.036, .016, .03), ink, 0, -.04 + i * .027, -.235); }
    for (const z of [.005, .035]) for (const h of [g, p]) put(h, B(.148, .148, .012), z > .01 ? std('#1d151b') : ink, 0, 0, z); fists.push(g); palms.push(p);
  }
  const arrow = buildFuga(); a.root.add(arrow); parts.push(arrow); return { kind: dark ? 4 : 3, parts, fists, palms, arrow, spin, turn: 0, on: true };
}
function liveSukuna(a, t) {
  const f = a.form, c = a.cast && t < a.cast.until + .4 ? a.cast : null, pray = !!c && c.n === 3; restArms(a); for (const p of f.palms) p.visible = pray; for (const p of f.fists) p.visible = !pray; f.arrow.visible = false;
  const punch = Math.sin((a.swing ?? 0) * Math.PI); (a.side > 0 ? a.la : a.ra).position.z -= punch * .32; if (!c) return;
  const q = (t - c.at) / Math.max(.3, c.until - c.at);
  if (pray) { const k = Math.min(1, q * 4), x = .118 + (1 - k) * .15; a.arms.rotation.x = 0; a.ra.position.set(x, -.21, -.42); a.ra.rotation.set(1.4, .24, 0); a.la.position.set(-x - .01, -.25, -.42); a.la.rotation.set(1.4, -.24, 0); }
  else if (c.n === 2 && f.kind === 4) { const k = Math.min(1, q * 4) * (q > 1 ? Math.max(0, 1 - (q - 1) * 4) : 1); a.arms.rotation.x = .12; a.ra.position.set(.3 - k * .17, -.05 + k * .07, -.2 - k * .2); a.ra.rotation.set(0, .25 + k * .1, 0); a.la.position.set(-.18 + k * .03, -.08 + k * .1, -.28 - k * .1); a.la.rotation.set(0, -.55 + k * .2, 0); }  // 두 주먹을 맞대고 마허라를 부른다
  else if (c.n === 2) { const k = Math.min(1, q * 3); a.arms.rotation.x = .05; a.la.position.set(-.16, .02, -.42); a.la.rotation.set(0, -.15, 0); a.ra.position.set(.26, .03, -.2 + k * .16); a.ra.rotation.set(0, .3, 0); f.arrow.visible = q < 1; f.arrow.position.set(.02, 1.34, -.75); f.arrow.scale.set(1, 1, 1).multiplyScalar(.15 + .55 * Math.min(1, q * 1.4)); flicker(f.arrow, t); }
  else if (q < 1.2) { a.ra.position.z -= .2; a.ra.rotation.y = .7; a.arms.rotation.x += .1; }
}
const fireMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, toneMapped: false, transparent: opacity < 1, opacity, side: THREE.DoubleSide, depthWrite: opacity === 1 });
// 푸가: -Z로 날아가는 불꽃 화살 (길이 약 2m)
export function buildFuga() {
  const g = new THREE.Group(), cone = (r, l, m, x, y, z, back) => { const o = new THREE.Mesh(new THREE.ConeGeometry(r, l, 7), m); o.rotation.x = back ? Math.PI / 2 : -Math.PI / 2; o.position.set(x, y, z); g.add(o); return o; }, hot = fireMat('#fff3b8'), mid = fireMat('#ffb020'), out = fireMat('#ff5a10', .75), dark = fireMat('#d81c08', .6);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1.7, 8), hot); rod.rotation.x = Math.PI / 2; g.add(rod); cone(.13, .55, hot, 0, 0, -1.05); cone(.19, .75, out, 0, 0, -.95); cone(.07, 1.7, mid, 0, 0, .1, true); cone(.11, 2, dark, 0, 0, .25, true);
  const licks = []; for (let i = 0; i < 14; i++) { const b = i * 2.4, r = .05 + (i % 3) * .035; licks.push(cone(.045, .45 + (i % 4) * .12, [mid, out, dark][i % 3], Math.cos(b) * r, Math.sin(b) * r, -.6 + i * .12, true)); } g.userData.licks = licks; return g;
}
// 누에: -Z로 날아가는 가면 쓴 새. 몸에 번개가 흐른다
export function buildNue() {
  const g = new THREE.Group(), std = (color, glow) => new THREE.MeshStandardMaterial({ color, emissive: glow, roughness: .8, side: THREE.DoubleSide }), fur = std('#c9772e', '#4a2408'), pale = std('#f4efe2', '#4a463c'), ink = std('#17161a', '#000000'), volt = fireMat('#ffe94a'), put = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  put(g, new THREE.SphereGeometry(.34, 12, 10), fur, 0, 0, .1).scale.set(.9, .8, 1.5); put(g, new THREE.SphereGeometry(.26, 12, 10), pale, 0, .1, -.5).scale.set(1, 1, .8); put(g, new THREE.ConeGeometry(.07, .22, 6), ink, 0, .04, -.76).rotation.x = -Math.PI / 2;
  for (const k of [-1, 1]) { put(g, new THREE.SphereGeometry(.07, 8, 6), ink, k * .1, .16, -.68); put(g, new THREE.ConeGeometry(.05, .2, 5), ink, k * .15, .36, -.45).rotation.z = -k * .5; }
  const tail = new THREE.Shape(); tail.moveTo(-.1, 0); tail.lineTo(-.3, .8); tail.lineTo(0, .65); tail.lineTo(.3, .8); tail.lineTo(.1, 0); put(g, new THREE.ShapeGeometry(tail), fur, 0, 0, .45).rotation.x = Math.PI / 2;
  const wings = [-1, 1].map(k => { const w = new THREE.Group(); w.position.set(k * .2, .1, 0); g.add(w); const s = new THREE.Shape(); s.moveTo(0, -.35); s.lineTo(k * .8, -.55); s.lineTo(k * 1.7, -.1); s.lineTo(k * 1.35, .1); s.lineTo(k * 1.25, .45); s.lineTo(k * .9, .25); s.lineTo(k * .75, .6); s.lineTo(k * .4, .35); s.lineTo(0, .45); put(w, new THREE.ShapeGeometry(s), fur, 0, 0, 0).rotation.x = Math.PI / 2; const e = put(w, new THREE.BoxGeometry(1.5, .03, .1), pale, k * .8, .02, -.36); e.rotation.y = k * .08; return w; });
  const bolts = []; for (let i = 0; i < 9; i++) { const o = put(g, new THREE.BoxGeometry(.03, .03, .55), volt, 0, 0, 0); bolts.push(o); } g.userData = { wings, bolts }; return g;
}
export function flapNue(g, t) { g.userData.wings.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * Math.sin(t * 17) * .55; }); for (const o of g.userData.bolts) { o.position.set((Math.random() - .5) * 2.6, (Math.random() - .5) * .8, (Math.random() - .5) * 1.2); o.rotation.set(Math.random() * 6, Math.random() * 6, 0); } }
export function flicker(g, t) { g.userData.licks.forEach((o, i) => { const k = .7 + .5 * Math.sin(t * 31 + i * 1.9); o.scale.set(k, .7 + k * .6, k); }); g.rotation.z = t * 6; }
// 참격: -Z로 날아가는 초승달
export function buildCleave() {
  const g = new THREE.Group(), moon = (w, front, back, d, m) => { const s = new THREE.Shape(); s.moveTo(-w, 0); s.quadraticCurveTo(0, front, w, 0); s.quadraticCurveTo(0, back, -w, 0); const o = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 18 }).translate(0, 0, -d / 2).rotateX(-Math.PI / 2), m); g.add(o); return o; };
  moon(1.35, 1.5, .8, .05, fireMat('#ffffff')); moon(1.5, 1.75, .35, .035, fireMat('#e0182c', .7)); moon(1.25, .9, -.5, .03, fireMat('#1a0408', .6)); g.rotation.order = 'YXZ'; return g;
}
// 복마어주자: 핏빛 바닥과 붉은 하늘, 뒤에 선 뼈 사당
export function buildShrine(r) {
  const g = new THREE.Group(), sky = redSky(), map = tex(1024, (c, s) => {
    const l = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); l.addColorStop(0, '#8a0c18'); l.addColorStop(.6, '#4a0610'); l.addColorStop(1, '#180205'); c.fillStyle = l; c.fillRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(255,${60 + Math.random() * 80},70,${.08 + Math.random() * .18})`; c.lineWidth = 1 + Math.random() * 3; c.beginPath(); c.arc(s / 2, s / 2, 20 + i * 19, Math.random() * 6, Math.random() * 6 + 3); c.stroke(); }
    for (let i = 0; i < 46; i++) { const x = Math.random() * s, y = Math.random() * s, b = Math.random() * 7, q = 60 + Math.random() * 190; c.strokeStyle = i % 4 ? 'rgba(0,0,0,.75)' : 'rgba(255,210,210,.55)'; c.lineWidth = 1 + Math.random() * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); c.stroke(); }
  });
  const flat = (o, op) => { const m = new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide, ...o }); m.userData.o = op; return m; }, std = (color, glow) => { const m = new THREE.MeshStandardMaterial({ color, emissive: glow, roughness: .8, transparent: true }); m.userData.o = 1; return m; };
  const dome = flat({ map: sky, depthWrite: false }, .72), ground = flat({ map, depthWrite: false }, .9), edge = flat({ color: '#ff3040' }, 1), bone = std('#e6d8c0', '#3a1c14'), wood = std('#5c1620', '#200408'), roof = std('#2a1a20', '#12060a'), maw = flat({ color: '#1a0004' }, 1);
  const put = (geo, m, x = 0, y = 0, z = 0, p = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; }, B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const ball = put(new THREE.SphereGeometry(r, 40, 24), dome), floor = put(new THREE.CircleGeometry(r, 48), ground, 0, .07), rim = put(new THREE.TorusGeometry(r, .07, 8, 80), edge, 0, .09); floor.rotation.x = -Math.PI / 2; rim.rotation.x = Math.PI / 2;
  const s = new THREE.Group(); s.position.z = 6.5; g.add(s); const S = (geo, m, x, y, z) => put(geo, m, x, y, z, s), top = (w, h, y) => { const o = S(new THREE.ConeGeometry(w, h, 4, 1), roof, 0, y + h / 2, 0); o.rotation.y = Math.PI / 4; o.scale.z = .8; for (const x of [-1, 1]) for (const z of [-1, 1]) { const t = S(new THREE.ConeGeometry(.16, 1.1, 6), bone, x * w * .68, y + .4, z * w * .56); t.rotation.set(z * .5, 0, -x * .6); } };
  S(B(7, .45, 4.6), wood, 0, .22, 0); S(B(5.8, .45, 3.8), wood, 0, .66, 0); for (const x of [-2.3, -1.2, 1.2, 2.3]) for (const z of [-1.4, 1.4]) S(new THREE.CylinderGeometry(.16, .2, 2.7, 8), wood, x, 2.2, z);
  S(B(4, 2.5, 2.2), maw, 0, 2.1, .2); for (let i = 0; i < 9; i++) { const x = -1.6 + i * .4, h = .7 + (i % 2) * .25; S(new THREE.ConeGeometry(.17, h, 6), bone, x, .9 + h / 2, -1.05); S(new THREE.ConeGeometry(.17, h, 6), bone, x, 3.4 - h / 2, -1.05).rotation.x = Math.PI; }
  top(4.9, 1.5, 3.4); S(B(2.8, 1.1, 2), wood, 0, 5, 0); for (const x of [-.6, .6]) S(new THREE.SphereGeometry(.2, 10, 8), edge, x, 5.05, -1); top(3.1, 1.5, 5.5);
  for (let i = 0; i < 22; i++) { const b = i * 2.4, q = 3.6 + (i % 4) * .35, x = Math.cos(b) * q, z = Math.sin(b) * q * .75, y = .22 + (i % 3) * .12; S(new THREE.SphereGeometry(.26, 10, 8), bone, x, y, z); for (const k of [-.09, .09]) S(new THREE.SphereGeometry(.07, 6, 5), maw, x + k, y + .03, z - .22); }
  g.userData = { ball, mats: [dome, ground, edge, bone, wood, roof, maw], free() { map.dispose(); sky.dispose(); g.traverse(o => o.geometry?.dispose()); for (const m of this.mats) m.dispose(); } }; return g;
}
// 스쿠나 영역전개 장면의 배경: 검붉은 하늘을 가르는 검은 참격
export const slashSky = () => tex(1024, (c, s) => {
  const l = c.createLinearGradient(0, 0, s, s); l.addColorStop(0, '#2a0210'); l.addColorStop(.5, '#a03a62'); l.addColorStop(1, '#2c0309'); c.fillStyle = l; c.fillRect(0, 0, s, s);
  for (let i = 0; i < 60; i++) { const x = Math.random() * s, y = Math.random() * s, q = 50 + Math.random() * 130, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 2 ? 'rgba(20,0,8,.55)' : 'rgba(240,40,50,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
  for (let i = 0; i < 34; i++) { const x = Math.random() * s, y = Math.random() * s, b = Math.random() * 7, q = s; c.strokeStyle = i % 9 ? '#080004' : '#ffe6e6'; c.lineWidth = i % 9 ? 3 + Math.random() * 11 : 3; c.beginPath(); c.moveTo(x - Math.cos(b) * q, y - Math.sin(b) * q); c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); c.stroke(); }
});
function openEyes(f, on) { f.up.visible = f.mask.visible = !on; f.down.visible = f.eyes.visible = on; f.sign.visible = false; for (const o of f.orbs) o.visible = false; }
function liveGojo(a, t, dt) {
  const f = a.form, c = a.cast && t < a.cast.until + .5 ? a.cast : null, open = !!c && c.n > 1 || t < (a.openUntil ?? 0); openEyes(f, open); restArms(a);
  const punch = Math.sin((a.swing ?? 0) * Math.PI); (a.side > 0 ? a.la : a.ra).position.z -= punch * .32; if (!c) return;
  const q = (t - c.at) / Math.max(.3, c.until - c.at);
  if (c.n === 3) { a.ra.position.set(.27, .13, -.3); a.ra.rotation.set(1.45, 0, .12); a.la.position.set(-.2, -.12, -.25); a.la.rotation.set(.5, -.9, 0); f.sign.visible = true; a.arms.rotation.x = 0; }
  else if (c.n === 2) {  // 왼쪽에 아오, 오른쪽에 아카. 가운데서 만나 무라사키가 된다
    const k = mergeAt(q), x = .95 * (1 - k); a.arms.rotation.x = .1; a.ra.rotation.y = -.9 * (1 - k) + .3 * k; a.la.rotation.y = .9 * (1 - k) - .3 * k; a.ra.position.x = .36; a.la.position.x = -.36;
    f.orbs[0].visible = f.orbs[1].visible = q < .8; f.orbs[2].visible = q >= .72 && q < 1; const s = .26 * Math.min(1, q * 3); f.orbs[0].position.set(-x, 1.35, -.75); f.orbs[1].position.set(x, 1.35, -.75); f.orbs[2].position.set(0, 1.35, -.85); f.orbs[0].scale.setScalar(s); f.orbs[1].scale.setScalar(s); f.orbs[2].scale.setScalar(.2 + Math.max(0, q - .72) * 1.9); for (const o of f.orbs) spinEnergy(o, dt);
  } else if (q < 1.2) { const o = c.n ? a.ra : a.la; o.position.z -= .2; o.rotation.y = 0; a.arms.rotation.x += .1; }
}
export const mergeAt = q => { const k = Math.max(0, Math.min(1, (q - .35) / .4)); return k * k * (3 - 2 * k); };
// 기술 구슬: 0 아오(파랑), 1 아카(빨강), 2 무라사키(보라). 반지름 1
export function buildEnergy(n) {
  const [core, mid, out, ring] = [['#d9f3ff', '#1266ff', '#0a37d8', '#58b8ff'], ['#ffe3d6', '#ff2414', '#c8000c', '#ff8a5c'], ['#5412b4', '#5a18c0', '#3a0c90', '#a884ff']][n], g = new THREE.Group(), add = (geo, color, opacity, s, solid) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: !solid, opacity, depthWrite: !!solid, blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide })); m.scale.setScalar(s); g.add(m); return m; };
  const ball = new THREE.SphereGeometry(1, 24, 16), hoop = new THREE.TorusGeometry(1, .025, 6, 40); add(ball, core, 1, n === 2 ? .66 : .42, true); add(ball, mid, .55, n === 2 ? .8 : .66); add(ball, out, .35, 1);
  const spin = [[1.2, 0, .95], [.3, 1.1, 1.08], [-.8, .6, .85]].map(([x, y, s]) => { const o = add(hoop, ring, .7, s); o.rotation.set(x, y, 0); return o; }); g.userData.spin = spin; return g;
}
export function spinEnergy(g, dt) { g.userData.spin.forEach((o, i) => { o.rotation.x += dt * (5 + i * 2); o.rotation.y += dt * (7 - i * 3); }); }
// 무량공처: 별과 빛줄기가 도는 우주. 안에서도 밖에서도 보이는 큰 공
export function buildVoid(r) {
  const g = new THREE.Group(), map = tex(1024, (c, s) => {
    c.fillStyle = '#03030a'; c.fillRect(0, 0, s, s); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 46; i++) { const x = Math.random() * s, y = s * (.2 + Math.random() * .6), q = 40 + Math.random() * 130, l = c.createRadialGradient(x, y, 0, x, y, q); l.addColorStop(0, ['rgba(60,90,255,.2)', 'rgba(150,60,230,.17)', 'rgba(40,170,255,.14)'][i % 3]); l.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = l; c.fillRect(x - q, y - q, q * 2, q * 2); }
    for (let i = 0; i < 1500; i++) { const q = Math.random() ** 3 * 2.4 + .5; c.fillStyle = `rgba(${200 + Math.random() * 55},${215 + Math.random() * 40},255,${.3 + Math.random() * .7})`; c.fillRect(Math.random() * s, Math.random() * s, q, q); }
    for (const cx of [s * .25, s * .75]) { const cy = s * .6; for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${170 + Math.random() * 85},${200 + Math.random() * 55},255,${.1 + Math.random() * .3})`; c.lineWidth = .6 + Math.random() * 2.4; c.beginPath(); const q = 62 + Math.random() ** 2 * 80, b = Math.random() * 7; c.ellipse(cx, cy, q, q * .8, .2, b, b + 1 + Math.random() * 4); c.stroke(); } c.globalCompositeOperation = 'source-over'; c.fillStyle = '#000'; c.beginPath(); c.ellipse(cx, cy, 58, 46, .2, 0, 7); c.fill(); c.globalCompositeOperation = 'lighter'; }
  });
  const m = o => new THREE.MeshBasicMaterial({ fog: false, toneMapped: false, transparent: true, side: THREE.DoubleSide, ...o }), ball = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), m({ map })), floor = new THREE.Mesh(new THREE.CircleGeometry(r, 48), m({ map, color: '#8a8ab0', opacity: .88, depthWrite: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = .07;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, .06, 8, 80), m({ color: '#bfe2ff' })); rim.rotation.x = Math.PI / 2; rim.position.y = .09; g.add(ball, floor, rim);
  g.userData = { ball, mats: [ball.material, floor.material, rim.material], free() { map.dispose(); for (const o of g.children) { o.geometry.dispose(); o.material.dispose(); } } }; return g;
}
// 영역전개 장면의 배경: 검붉은 구름
export const redSky = () => tex(512, (c, s) => {
  const l = c.createLinearGradient(0, 0, 0, s); l.addColorStop(0, '#2a0210'); l.addColorStop(.5, '#a3122e'); l.addColorStop(1, '#1c0109'); c.fillStyle = l; c.fillRect(0, 0, s, s);
  for (let i = 0; i < 170; i++) { const x = Math.random() * s, y = Math.random() * s, q = 20 + Math.random() * 70, g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, i % 3 ? 'rgba(18,0,8,.5)' : 'rgba(255,110,110,.3)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
});
// 마허라의 바퀴: 테, 살 여덟 개, 밖으로 튀어나온 손잡이. 돌아가는 부분을 돌려준다
function buildWheel(wheel, gold) {
  const spin = new THREE.Group(), put = (geo, x, z) => { const o = new THREE.Mesh(geo, gold); o.position.set(x, 0, z); o.castShadow = true; spin.add(o); return o; }; wheel.add(spin);
  put(new THREE.TorusGeometry(.33, .035, 10, 40), 0, 0).rotation.x = Math.PI / 2; put(new THREE.CylinderGeometry(.085, .085, .075, 20), 0, 0); put(new THREE.TorusGeometry(.15, .014, 8, 28), 0, 0).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, c = Math.cos(q), s = Math.sin(q), o = put(new THREE.CylinderGeometry(.018, .018, .44, 8), c * .22, s * .22); o.rotation.set(0, -q, Math.PI / 2, 'YXZ'); put(new THREE.SphereGeometry(.042, 12, 10), c * .46, s * .46); }
  return spin;
}
function buildForm(a) {
  const std = (color, rough = .7, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, side: THREE.DoubleSide }), black = std('#17171a', .95), line = std('#3a3a40', .8), gold = std('#ffc21f', .35, .2), bone = std('#fbfbf7', .55), grey = std('#a9a9ad', .7);
  gold.emissive.set('#6b4300'); bone.emissive.set('#4a4a4c');
  const parts = [], put = (p, geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; p.add(o); return o; }, group = (p, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); p.add(g); parts.push(g); return g; }, B = (x, y, z) => new THREE.BoxGeometry(x, y, z);
  const wheel = group(a.head, 0, .86, 0); wheel.rotation.x = .38; const spin = buildWheel(wheel, gold);
  // 눈가에서 뻗은 날개: 깃 네 장씩
  const wings = [-1, 1].map(k => {
    const g = group(a.head, k * .1, .24, -.2);
    [[.62, .5, 0], [.56, .24, .012], [.46, -.02, .024], [.32, -.26, .036]].forEach(([l, up, z], i) => {
      const sh = new THREE.Shape(); sh.moveTo(0, -.035); sh.quadraticCurveTo(l * .5, -.075, l, .03); sh.quadraticCurveTo(l * .5, .085, 0, .035);
      const o = put(g, new THREE.ExtrudeGeometry(sh, { depth: .012, bevelEnabled: false }), i % 2 ? grey : bone, 0, 0, z); o.rotation.z = up; if (k < 0) { o.scale.x = -1; o.rotation.z = -up; }
    }); return g;
  });
  // 이를 드러낸 입
  const mouth = group(a.head, 0, .1, -.195); put(mouth, B(.26, .085, .015), black, 0, 0, 0); for (let i = 0; i < 7; i++) for (const y of [-.02, .02]) put(mouth, B(.028, .032, .02), bone, -.105 + i * .035, y, -.004);
  // 몸의 검은 무늬
  const mark = group(a.root, 0, 1.1, 0); for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) { const o = put(mark, B(.2, .022, .012), line, k * .15, .14 - i * .11, -.184); o.rotation.z = k * (.45 - i * .1); } put(mark, B(.022, .3, .3), line, k * .283, .02, 0); } put(mark, B(.02, .34, .012), line, 0, .02, -.184);
  for (const k of [-1, 1]) { const g = group(a.arms, k > 0 ? .3 : -.18, k > 0 ? -.05 : -.08, k > 0 ? -.2 : -.28); g.rotation.y = k > 0 ? .25 : -.55; for (let i = 0; i < 3; i++) put(g, B(.148, .148, .022), line, 0, 0, -.14 + i * .14); }
  // 찢어진 검은 반바지
  const waist = group(a.root, 0, .8, 0); put(waist, B(.49, .2, .32), black, 0, 0, 0); put(waist, B(.5, .035, .33), line, 0, .09, 0);
  a.legs.forEach((l, n) => {
    const g = group(l, 0, 0, 0); put(g, B(.225, .3, .255), black, 0, -.13, 0);
    for (let i = 0; i < 3; i++) for (const z of [-.118, .118]) { const h = [.17, .09, .22][(i + n + (z > 0 ? 1 : 0)) % 3], o = put(g, new THREE.ConeGeometry(.05, h, 3), black, -.07 + i * .07, -.27 - h / 2, z); o.rotation.x = Math.PI; o.scale.z = .35; }
    for (const x of [-.105, .105]) for (const z of [-.05, .05]) { const h = z > 0 ? .2 : .11, o = put(g, new THREE.ConeGeometry(.055, h, 3), black, x, -.27 - h / 2, z); o.rotation.x = Math.PI; o.scale.x = .35; }
  });
  return { kind: 1, parts, spin, wings, turn: 0, on: true };
}
// 바퀴는 적응할 때마다 한 칸씩 돌고, 날개는 늘 나부낀다
export function liveForm(a, t, dt) {
  const f = a.form; if (!f?.on) return; if (f.kind === 2) { liveGojo(a, t, dt); return; } if (f.kind > 2) { if (f.spin) f.spin.rotation.y += (f.turn - f.spin.rotation.y) * Math.min(1, dt * 7); liveSukuna(a, t); return; } f.spin.rotation.y += (f.turn - f.spin.rotation.y) * Math.min(1, dt * 7);
  f.wings.forEach((g, i) => { const k = i ? 1 : -1; g.rotation.set(Math.sin(t * 5 + i) * .07, k * (-.55 + Math.sin(t * 6.5) * .2), k * Math.sin(t * 6.5 + .8) * .1); });
}

// 들고 있는 무기를 필요할 때 만들어 붙인다
export function holdGun(a, w, model, skin) {
  const key = w + '|' + (skin ?? '');
  if (!a.guns[key]) { const g = buildGun(model, skin); g.position.set(.17, 0, -.45); g.traverse(o => { o.castShadow = true; }); a.arms.add(g); a.guns[key] = g; }
  for (const k in a.guns) a.guns[k].visible = k === key && model !== 'gojo' && model !== 'sukuna' && model !== 'meguna';
  return a.guns[key];
}