// 무기 모양. 옆모습 윤곽선을 두께 있게 뽑고 모서리를 깎아 만든다.
// 좌표는 [앞쪽, 위쪽] (미터). 총구가 -Z, 손잡이가 원점 근처.
import * as THREE from 'three';
import { mat, skinMat } from './skins.js';

const M = {
  steel: mat('#8f989c', .32, .85), dark: mat('#3b4246', .4, .7), black: mat('#24292c', .5, .45), poly: mat('#343a3d', .72, .08), rubber: mat('#1d2022', .9, 0),
  wood: mat('#83451f', .48, .05), brass: mat('#d9a441', .28, .9), chrome: mat('#dce4e8', .16, .95), tan: mat('#b99763', .62, .1), olive: mat('#5d6f45', .62, .1),
  bone: mat('#f1f1ec', .6, .04), skin: mat('#f3cdb3', .7, 0), navy: mat('#2a325c', .85, 0), slate: mat('#566572', .45, .35), white: mat('#e6ebea', .35, .15), red: mat('#b3242f', .5, .1), yellow: mat('#e3a321', .45, .3), blade: mat('#c9d3d8', .2, .9),
  glass: mat('#1d4a66', .05, .9), glow: new THREE.MeshBasicMaterial({ color: '#4ff0e0' }), hell: new THREE.MeshBasicMaterial({ color: '#ff2a1e' }), violet: new THREE.MeshBasicMaterial({ color: '#a24dff' }), sky: new THREE.MeshBasicMaterial({ color: '#58d2ff' }), dot: new THREE.MeshBasicMaterial({ color: '#ff3b30' })
};
M.glow.userData.shared = M.hell.userData.shared = M.violet.userData.shared = M.sky.userData.shared = M.dot.userData.shared = true;

const geoCache = {};
function shapeGeo(pts, width, bevel, holes) {
  const key = JSON.stringify([pts, width, bevel, holes]); if (geoCache[key]) return geoCache[key];
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes ?? []) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const b = Math.min(bevel, width * .45), g = new THREE.ExtrudeGeometry(s, { depth: width - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 6 });
  g.translate(0, 0, -(width - b * 2) / 2); g.rotateY(Math.PI / 2); return geoCache[key] = g;
}
// 스킨 무늬가 부품 크기와 상관없이 고르게 이어지도록 위치로 무늬 좌표를 정한다
function planar(o) {
  o.updateMatrix(); const g = o.geometry = o.geometry.clone().applyMatrix4(o.matrix); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv, k = 3.4;
  for (let i = 0; i < p.count; i++) {
    const a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i));
    if (a >= b && a >= c) uv.setXY(i, -p.getZ(i) * k, p.getY(i) * k); else if (b >= c) uv.setXY(i, -p.getZ(i) * k, p.getX(i) * k); else uv.setXY(i, p.getX(i) * k, p.getY(i) * k);
  }
}

export function buildGun(model, skin) {
  const g = new THREE.Group(), put = (geo, m, paint) => { const o = new THREE.Mesh(geo, m); o.userData.paint = !!paint; g.add(o); return o; };
  // ext: 윤곽선 부품, tube: 앞뒤로 뻗은 원통, side: 좌우로 뻗은 원통, box: 작은 상자. P가 붙으면 스킨이 입혀지는 부품
  const ext = (pts, w, m, { x = 0, bevel = .004, paint, holes } = {}) => { const o = put(shapeGeo(pts, w, bevel, holes), m, paint); o.position.x = x; return o; };
  const extP = (pts, w, m, o) => ext(pts, w, m, { ...o, paint: true });
  const tube = (r, a, b, y, m, { x = 0, r2 = r, seg = 20, paint, open } = {}) => { const o = put(new THREE.CylinderGeometry(r2, r, b - a, seg, 1, !!open), m, paint); o.rotation.x = -Math.PI / 2; o.position.set(x, y, -(a + b) / 2); return o; };
  const side = (r, w, f, y, m, x = 0) => { const o = put(new THREE.CylinderGeometry(r, r, w, 16), m); o.rotation.z = Math.PI / 2; o.position.set(x, y, -f); return o; };
  const box = (l, h, w, f, y, m, x = 0) => { const o = put(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, -f); return o; };
  const rail = (a, b, y, w = .022) => { box(b - a, .006, w * .7, (a + b) / 2, y, M.black); for (let f = a + .006; f < b - .004; f += .016) box(.009, .006, w, f, y + .005, M.black); };
  const grip = (f = -.02, y = -.04, m = M.poly) => { ext([[f + .028, y], [f - .035, y], [f - .05, y - .03], [f - .075, y - .115], [f - .022, y - .125], [f + .006, y - .05]], .036, m, { bevel: .009, paint: m === M.wood }); for (let i = 0; i < 4; i++) box(.03, .004, .038, f - .026 - i * .007, y - .045 - i * .017, M.rubber); };
  const guard = (f = .0, y = -.042) => { ext([[f, y + .004], [f + .09, y + .004], [f + .088, y - .034], [f + .074, y - .044], [f + .012, y - .044], [f, y - .034]], .012, M.black, { bevel: .002, holes: [[[f + .008, y - .003], [f + .008, y - .03], [f + .016, y - .037], [f + .071, y - .037], [f + .08, y - .03], [f + .08, y - .003]]] }); ext([[f + .036, y], [f + .046, y], [f + .043, y - .016], [f + .05, y - .03], [f + .042, y - .029], [f + .034, y - .014]], .008, M.steel, { bevel: .001 }); };
  const dotSight = (f, y) => { ext([[f - .035, y], [f + .035, y], [f + .03, y + .014], [f - .03, y + .014]], .026, M.black); tube(.021, f - .036, f + .036, y + .034, M.black, { open: true }); tube(.0185, f - .035, f + .035, y + .034, M.rubber, { open: true }).material = M.black; for (const e of [f - .034, f + .034]) { const r = put(new THREE.TorusGeometry(.0195, .0025, 8, 24), M.dark); r.position.set(0, y + .034, -e); } const d = put(new THREE.SphereGeometry(.0011, 8, 6), M.dot); d.position.set(0, y + .034, -f); side(.008, .02, f, y + .034, M.dark, .024); return y + .034; };
  const muzzle = (f, l, r, y) => { tube(r, f, f + l, y, M.black); for (let i = 0; i < 3; i++) box(.006, .004, r * 2.06, f + l * (.3 + i * .22), y + r * .4, M.rubber); };
  let tip = -.7, sight = .09;
  if (model === { karambit: 'knife', balisong: 'knife', demon: 'katana' }[skin]) model = skin;  // 모양까지 바뀌는 칼 스킨
  switch (model) {
    case 'ak':
      extP([[-.13, -.042], [.15, -.042], [.17, -.02], [.17, .026], [-.13, .026]], .042, M.dark); ext([[-.125, .026], [.135, .026], [.13, .046], [.11, .053], [-.09, .053], [-.125, .04]], .036, M.black, { bevel: .009 });
      for (let i = 0; i < 4; i++) box(.006, .006, .0375, -.07 + i * .045, .047, M.dark);
      box(.07, .012, .004, .045, .018, M.rubber, .021); side(.005, .03, .095, .02, M.steel, .035); box(.1, .006, .004, -.01, -.008, M.steel, .023); for (const f of [-.1, .02, .14]) side(.004, .045, f, -.03, M.steel);
      extP([[.17, -.032], [.25, -.036], [.355, -.024], [.36, .008], [.17, .012]], .05, M.wood, { bevel: .012 }); extP([[.185, .016], [.335, .016], [.335, .036], [.32, .044], [.195, .044]], .036, M.wood, { bevel: .01 }); box(.008, .05, .052, .365, .0, M.dark);
      tube(.0095, .33, .485, .035, M.dark); tube(.0105, .16, .67, 0, M.steel); ext([[.47, -.006], [.51, -.006], [.5, .045], [.475, .045]], .02, M.dark); ext([[.575, -.014], [.615, -.014], [.605, .03], [.602, .074], [.584, .074], [.582, .03]], .016, M.dark); muzzle(.66, .055, .015, 0);
      ext([[.13, .044], [.19, .04], [.185, .056], [.14, .066]], .024, M.dark);
      ext([[.062, -.04], [.128, -.04], [.136, -.09], [.158, -.145], [.196, -.196], [.142, -.232], [.098, -.172], [.072, -.1]], .029, M.steel, { bevel: .006 }); for (const k of [0, 1, 2]) box(.006, .1, .031, .096 + k * .011, -.105 - k * .018, M.dark).rotation.x = .32;
      extP([[-.125, .018], [-.125, -.036], [-.2, -.052], [-.37, -.108], [-.385, -.1], [-.385, .0], [-.375, .008]], .04, M.wood, { bevel: .011 }); ext([[-.383, .004], [-.383, -.106], [-.397, -.102], [-.397, .0]], .038, M.black);
      grip(-.03, -.04, M.wood); guard(.0, -.042); tip = -.72; sight = .07; break;
    case 'm4':
      extP([[-.115, -.004], [.17, -.004], [.17, .04], [.16, .046], [-.1, .046], [-.115, .034]], .042, M.slate); extP([[-.115, -.004], [-.108, -.036], [-.01, -.042], [.056, -.044], [.062, -.066], [.142, -.07], [.146, -.004]], .036, M.slate);
      box(.062, .02, .003, .055, .022, M.rubber, .0212); side(.008, .02, -.045, .018, M.dark, .022); box(.012, .012, .01, -.085, .036, M.dark, .024); ext([[-.128, .034], [-.09, .034], [-.09, .046], [-.128, .046]], .05, M.black, { bevel: .002 });
      tube(.031, .172, .47, .018, M.slate, { seg: 8, paint: true }).rotation.y = 0; for (const x of [-.0305, .0305]) for (let i = 0; i < 5; i++) box(.036, .011, .003, .215 + i * .052, .018, M.rubber, x);
      rail(-.09, .465, .05); tube(.009, .46, .6, .018, M.steel); ext([[.475, .01], [.505, .01], [.498, .032], [.48, .032]], .02, M.black); muzzle(.595, .052, .0135, .018);
      ext([[.068, -.062], [.136, -.066], [.142, -.12], [.158, -.196], [.094, -.212], [.078, -.13]], .024, M.black, { bevel: .005 }); for (let i = 0; i < 3; i++) box(.05, .004, .026, .11 + i * .005, -.12 - i * .024, M.dark).rotation.x = -.16;
      tube(.0145, -.25, -.11, .016, M.dark); extP([[-.19, .036], [-.35, .04], [-.366, .03], [-.366, -.09], [-.342, -.094], [-.3, -.03], [-.205, -.014]], .036, M.slate, { bevel: .009 }); ext([[-.364, .036], [-.364, -.092], [-.378, -.088], [-.378, .03]], .034, M.rubber);
      ext([[.3, -.012], [.335, -.012], [.33, -.09], [.305, -.09]], .028, M.poly, { bevel: .009 }); grip(-.03, -.036); guard(-.004, -.04); sight = dotSight(.03, .058); tip = -.655; break;
    case 'scar':
      extP([[-.12, -.006], [.375, -.006], [.375, .042], [.36, .054], [-.105, .054], [-.12, .04]], .048, M.tan, { bevel: .008 }); ext([[-.12, -.004], [-.1, -.04], [.05, -.044], [.056, -.07], [.142, -.07], [.148, -.004]], .038, M.black, { bevel: .006 });
      for (let i = 0; i < 6; i++) for (const x of [-.0245, .0245]) box(.026, .009, .002, .19 + i * .034, .012, M.rubber, x); box(.075, .016, .003, .05, .03, M.rubber, .0245); side(.006, .024, .15, .036, M.steel, -.034); for (const f of [-.08, .0, .17, .34]) side(.0035, .051, f, .044, M.steel);
      rail(-.1, .37, .057); box(.17, .008, .024, .28, -.01, M.black); tube(.0105, .37, .6, .02, M.steel); tube(.0165, .4, .455, .02, M.dark); ext([[.41, .03], [.45, .03], [.445, .05], [.415, .05]], .02, M.dark); muzzle(.59, .062, .016, .02);
      extP([[.06, -.064], [.144, -.064], [.152, -.19], [.07, -.196]], .03, M.tan, { bevel: .005 }); for (let i = 0; i < 3; i++) box(.066, .004, .032, .107, -.1 - i * .026, M.dark);
      extP([[-.118, .05], [-.33, .058], [-.352, .046], [-.358, -.092], [-.31, -.094], [-.262, -.03], [-.118, -.012]], .042, M.tan, { bevel: .01, holes: [[[-.29, .02], [-.2, .02], [-.2, -.004], [-.27, -.008]]] }); extP([[-.13, .05], [-.27, .052], [-.262, .072], [-.15, .07]], .034, M.tan, { bevel: .008 }); ext([[-.354, .048], [-.36, -.09], [-.374, -.086], [-.37, .042]], .04, M.rubber);
      ext([[.27, -.012], [.305, -.012], [.3, -.092], [.275, -.092]], .028, M.poly, { bevel: .009 }); grip(-.034, -.038); guard(-.006, -.042); sight = dotSight(.04, .066); tip = -.655; break;
    case 'smg':
      extP([[-.13, -.004], [.17, -.004], [.17, .03], [.155, .044], [-.115, .044], [-.13, .03]], .04, M.dark, { bevel: .01 }); ext([[-.12, -.002], [-.09, -.04], [.085, -.04], [.092, -.055], [.142, -.055], [.146, -.002]], .034, M.poly, { bevel: .006 });
      extP([[.17, -.026], [.2, -.034], [.3, -.026], [.315, -.01], [.315, .03], [.17, .034]], .048, M.poly, { bevel: .013 }); for (let i = 0; i < 5; i++) box(.006, .03, .05, .2 + i * .022, .0, M.rubber);
      tube(.012, .16, .335, .048, M.dark); side(.005, .026, .285, .05, M.steel, -.02); tube(.0085, .31, .375, .012, M.steel); muzzle(.362, .03, .0125, .012);
      { const r = put(new THREE.TorusGeometry(.014, .0028, 8, 22), M.black); r.position.set(0, .078, -.318); } box(.004, .016, .003, .318, .07, M.steel); box(.02, .02, .016, .318, .056, M.black); side(.014, .024, -.085, .064, M.black); box(.05, .016, .003, .05, .02, M.rubber, .0205);
      ext([[.1, -.05], [.138, -.05], [.146, -.12], [.168, -.206], [.132, -.216], [.108, -.13]], .022, M.black, { bevel: .004 });
      for (const x of [-.016, .016]) tube(.0045, -.27, -.12, .02, M.steel, { x }); ext([[-.262, .036], [-.262, -.082], [-.282, -.078], [-.286, .03]], .038, M.rubber, { bevel: .006 }); grip(-.03, -.036); guard(-.004, -.038); tip = -.395; sight = .083; break;
    case 'pistol':
      extP([[-.09, .012], [.118, .012], [.122, .022], [.116, .044], [-.082, .046], [-.092, .038]], .027, M.dark, { bevel: .004 }); for (let i = 0; i < 6; i++) for (const x of [-.0135, .0135]) box(.003, .026, .002, -.076 + i * .007, .029, M.rubber, x); box(.036, .012, .003, .018, .037, M.steel, .0125);
      ext([[-.085, .012], [.112, .012], [.11, -.006], [.03, -.012], [.004, -.014], [-.016, -.05], [-.034, -.114], [-.088, -.108], [-.064, -.03], [-.088, -.0]], .025, M.poly, { bevel: .005 }); for (let i = 0; i < 4; i++) box(.034, .004, .027, -.052 - i * .005, -.05 - i * .015, M.rubber); ext([[-.032, -.112], [-.09, -.106], [-.093, -.118], [-.03, -.124]], .028, M.black);
      tube(.0072, .11, .126, .03, M.steel); box(.05, .008, .018, .085, -.01, M.black); box(.005, .008, .004, .106, .05, M.white); for (const x of [-.007, .007]) box(.006, .008, .005, -.078, .05, M.black, x); guard(-.002, -.008); tip = -.13; sight = .056; break;
    case 'deagle':
      extP([[-.1, .012], [.19, .012], [.2, .022], [.196, .05], [.16, .064], [-.078, .064], [-.1, .048]], .034, M.chrome, { bevel: .007 }); for (let i = 0; i < 6; i++) for (const x of [-.0172, .0172]) box(.004, .032, .002, -.084 + i * .009, .036, M.dark, x); box(.05, .016, .003, .025, .05, M.dark, .016); for (let i = 0; i < 4; i++) box(.02, .004, .014, .07 + i * .028, .066, M.black);
      ext([[-.092, .012], [.17, .012], [.165, -.012], [.04, -.016], [.006, -.018], [-.012, -.06], [-.034, -.132], [-.1, -.124], [-.072, -.034], [-.1, -.002]], .03, M.chrome, { bevel: .006 }); ext([[-.01, -.028], [-.066, -.03], [-.094, -.116], [-.036, -.122]], .037, M.black, { bevel: .008 });
      tube(.011, .19, .206, .038, M.dark); side(.005, .038, -.03, -.004, M.dark); ext([[-.1, .05], [-.118, .062], [-.112, .034], [-.1, .02]], .012, M.dark); box(.007, .01, .005, .18, .068, M.red); for (const x of [-.009, .009]) box(.008, .01, .006, -.08, .069, M.black, x); guard(.002, -.012); tip = -.21; sight = .076; break;
    case 'shotgun':
      extP([[-.12, -.04], [.1, -.044], [.118, -.02], [.118, .034], [.1, .046], [-.055, .046], [-.12, .016]], .042, M.dark, { bevel: .009 }); box(.075, .024, .003, .035, .014, M.rubber, .0215); side(.004, .045, -.03, -.022, M.steel); side(.004, .045, .07, -.03, M.steel);
      tube(.0135, .1, .68, .028, M.steel); tube(.0145, .1, .56, -.006, M.dark); tube(.0165, .55, .585, -.006, M.black); ext([[.5, -.022], [.525, -.022], [.525, .042], [.5, .042]], .034, M.black); { const b = put(new THREE.SphereGeometry(.004, 10, 8), M.brass); b.position.set(0, .046, -.67); }
      box(.4, .004, .009, .37, .0435, M.dark); extP([[.225, -.034], [.44, -.034], [.452, -.02], [.448, .004], [.225, .006]], .046, M.wood, { bevel: .014 }); for (let i = 0; i < 8; i++) box(.006, .042, .048, .25 + i * .024, -.014, M.black).scale.y = .55;
      for (let i = 0; i < 5; i++) { const o = put(new THREE.CylinderGeometry(.0085, .0085, .042, 14), M.red); o.position.set(-.031, .008, .06 - i * .021); const c = put(new THREE.CylinderGeometry(.0092, .0092, .012, 14), M.brass); c.position.set(-.031, -.016, .06 - i * .021); } box(.11, .02, .006, -.018, .008, M.black, -.0235);
      extP([[-.112, .014], [-.112, -.038], [-.16, -.066], [-.215, -.066], [-.39, -.118], [-.4, -.108], [-.4, .0], [-.2, .006], [-.15, -.012]], .04, M.wood, { bevel: .012 }); ext([[-.398, .0], [-.398, -.116], [-.416, -.11], [-.416, -.004]], .038, M.rubber); guard(-.02, -.042); tip = -.69; sight = .054; break;
    case 'sniper':
      extP([[-.4, -.098], [-.4, .018], [-.385, .026], [-.2, .024], [-.14, .004], [.34, .004], [.4, -.004], [.39, -.032], [.13, -.05], [-.02, -.05], [-.05, -.075], [-.075, -.138], [-.13, -.132], [-.128, -.066], [-.22, -.058], [-.31, -.1]], .044, M.olive, { bevel: .01, holes: [[[-.105, -.02], [-.18, -.01], [-.19, -.036], [-.115, -.046]]] });
      ext([[-.36, .024], [-.22, .024], [-.225, .046], [-.35, .046]], .032, M.black, { bevel: .009 }); ext([[-.398, .02], [-.398, -.1], [-.42, -.096], [-.42, .014]], .042, M.rubber); for (const f of [-.3, -.02, .12, .3]) side(.005, .046, f, -.022, M.steel);
      tube(.0195, -.14, .2, .026, M.dark); box(.08, .014, .003, .05, .028, M.rubber, .0195); tube(.0155, .2, .95, .026, M.dark, { r2: .0105 }); for (let i = 0; i < 6; i++) { const a = i * 1.047; box(.4, .003, .003, .46, .026 + Math.sin(a) * .0145, M.black, Math.cos(a) * .0145); } tube(.0205, .94, 1.03, .026, M.black); for (let i = 0; i < 3; i++) box(.012, .014, .043, .962 + i * .023, .026, M.rubber);
      { const o = side(.0055, .05, -.06, .018, M.steel, .042); o.rotation.z = Math.PI / 2 + .5; const b = put(new THREE.SphereGeometry(.0115, 14, 10), M.black); b.position.set(.068, .004, .06); }
      for (const f of [-.03, .13]) ext([[f - .012, .04], [f + .012, .04], [f + .012, .078], [f - .012, .078]], .03, M.black); tube(.0165, -.1, .22, .092, M.black); tube(.0165, .2, .25, .092, M.black, { r2: .027 }); tube(.027, .25, .325, .092, M.black); tube(.022, -.155, -.085, .092, M.black); tube(.0245, .322, .327, .092, M.glass); tube(.0195, -.157, -.154, .092, M.glass); side(.0125, .02, .05, .092, M.dark, .024); { const o = put(new THREE.CylinderGeometry(.0125, .0125, .022, 16), M.dark); o.position.set(0, .115, -.05); }
      ext([[.02, -.046], [.105, -.046], [.108, -.12], [.024, -.116]], .028, M.black, { bevel: .005 }); for (const x of [-.02, .02]) { tube(.0055, .2, .37, -.045, M.steel, { x }); tube(.008, .19, .205, -.045, M.rubber, { x }); } guard(-.075, -.048); tip = -1.035; sight = .092; break;
    case 'minigun': {
      tube(.062, -.12, .1, 0, M.dark, { seg: 28 }); tube(.074, -.02, .07, 0, M.yellow, { seg: 28, paint: true }); tube(.052, -.17, -.12, 0, M.black, { seg: 24 }); tube(.066, .1, .125, 0, M.steel, { seg: 28 });
      for (let i = 0; i < 6; i++) { const a = i * 1.047; tube(.0125, .12, .7, Math.sin(a) * .04, M.steel, { x: Math.cos(a) * .04, seg: 12 }); tube(.0135, .67, .705, Math.sin(a) * .04, M.black, { x: Math.cos(a) * .04, seg: 12 }); } for (const f of [.28, .46, .64]) tube(.0585, f, f + .018, 0, M.dark, { seg: 28 }); tube(.014, .1, .66, 0, M.black);
      extP([[-.08, .055], [-.06, .115], [.09, .115], [.13, .06], [.1, .06], [.075, .095], [-.04, .095], [-.055, .055]], .026, M.yellow, { bevel: .006 }); extP([[-.13, -.13], [-.13, .02], [.06, .02], [.07, .01], [.07, -.13]], .075, M.yellow, { x: -.115, bevel: .01 }); box(.12, .004, .078, -.03, -.03, M.black, -.115); for (let i = 0; i < 6; i++) { const o = side(.0055, .04, -.01 + i * .001, .03 + i * .004, M.brass, -.1 + i * .012); o.rotation.z += i * .1; }
      grip(-.07, -.055); guard(-.045, -.055); tip = -.71; sight = .125; break; }
    case 'laser':
      extP([[-.13, -.03], [-.1, -.044], [.14, -.044], [.2, -.024], [.44, -.016], [.46, .0], [.44, .03], [.18, .05], [-.09, .054], [-.13, .036]], .048, M.white, { bevel: .013 }); ext([[-.02, -.042], [.12, -.042], [.105, -.088], [.0, -.088]], .034, M.black, { bevel: .008 }); box(.07, .008, .036, .052, -.066, M.glow);
      for (const x of [-.0245, .0245]) { box(.26, .007, .003, .11, .024, M.glow, x); box(.09, .02, .002, -.03, -.008, M.black, x); } tube(.0155, .43, .64, .008, M.glow); for (let i = 0; i < 6; i++) tube(.027, .455 + i * .032, .467 + i * .032, .008, M.black, { seg: 24 }); for (const y of [.032, -.016]) box(.22, .006, .012, .54, y, M.steel); tube(.03, .635, .662, .008, M.dark, { seg: 24 }); tube(.018, .66, .665, .008, M.glow);
      extP([[-.12, .04], [-.32, .05], [-.35, .03], [-.36, -.09], [-.315, -.094], [-.27, -.034], [-.12, -.024]], .036, M.white, { bevel: .01, holes: [[[-.3, .018], [-.18, .016], [-.18, -.004], [-.28, -.01]]] }); ext([[-.352, .03], [-.362, -.088], [-.376, -.084], [-.368, .026]], .034, M.rubber); grip(-.034, -.04); guard(-.006, -.044); rail(-.06, .14, .056); sight = dotSight(.04, .064); tip = -.67; break;
    case 'knife':
      extP([[.05, -.014], [.17, -.015], [.225, -.004], [.262, .018], [.2, .019], [.05, .017]], .0062, M.blade, { bevel: .0026 }); box(.09, .003, .0068, .12, .008, M.dark); for (let i = 0; i < 5; i++) box(.004, .006, .0065, .064 + i * .009, .017, M.dark); ext([[.036, -.03], [.052, -.028], [.052, .026], [.036, .028]], .018, M.steel);
      ext([[-.085, -.016], [-.05, -.02], [-.02, -.014], [.01, -.02], [.038, -.016], [.038, .017], [-.02, .02], [-.085, .016]], .026, M.rubber, { bevel: .008 }); for (let i = 0; i < 5; i++) box(.004, .036, .0275, -.066 + i * .02, 0, M.black); ext([[-.1, -.015], [-.082, -.019], [-.082, .019], [-.1, .015]], .024, M.steel); tip = -.26; break;
    case 'infinity': { // 무한한 검: 은빛 곧은 칼날에 보랏빛 줄, 안대로 눈을 가린 코등이
      extP([[.03, -.021], [.62, -.017], [.74, .002], [.62, .021], [.03, .025]], .0078, M.chrome, { bevel: .0034 }); ext([[.05, -.002], [.6, -.001], [.66, .002], [.6, .005], [.05, .006]], .0092, M.violet, { bevel: .001 });
      for (const f of [.1, .145, .19]) ext([[f, -.029], [f + .022, -.029], [f + .05, .033], [f + .028, .033]], .0125, M.rubber, { bevel: .003 });  // 칼날에 감은 천
      ext([[-.02, -.05], [.012, -.056], [.032, -.03], [.032, .034], [.012, .06], [-.02, .054]], .02, M.white, { bevel: .006 });
      side(.033, .026, .002, .002, M.white); side(.0205, .029, .002, -.006, M.sky); side(.009, .031, .002, -.008, M.black);
      ext([[-.052, -.032], [.046, -.027], [.046, .024], [-.052, .03]], .04, M.rubber, { bevel: .006 }); for (const y of [-.016, -.003, .01]) box(.094, .0022, .041, -.003, y, M.dark);  // 안대
      ext([[-.045, .031], [-.1, .05], [-.16, .038], [-.235, .068], [-.228, .044], [-.16, .016], [-.1, .028], [-.045, .01]], .005, M.rubber, { x: .014, bevel: .0015 }); ext([[-.045, .024], [-.09, .066], [-.14, .066], [-.19, .1], [-.186, .078], [-.14, .046], [-.09, .046], [-.045, .004]], .005, M.rubber, { x: -.014, bevel: .0015 });
      side(.014, .04, -.046, .016, M.rubber);
      ext([[-.22, -.016], [-.1, -.014], [-.018, -.016], [-.018, .017], [-.1, .015], [-.22, .015]], .024, M.dark, { bevel: .008 }); for (let i = 0; i < 7; i++) box(.005, .035, .0255, -.2 + i * .025, 0, M.violet);
      ext([[-.245, 0], [-.23, -.021], [-.215, -.018], [-.215, .018], [-.23, .021]], .026, M.white, { bevel: .005 }); tip = -.74; break; }
    case 'meguna': case 'sukuna': case 'gojo': { // 고죠와 스쿠나의 주먹: 소매와 꽉 쥔 손. 스쿠나는 손목과 손등에 검은 문양이 있다
      if (model !== 'gojo') { for (const f of [-.088, -.07]) tube(.0365, f, f + .008, 0, M.black); box(.07, .004, .012, -.01, .041, M.black); for (let i = 0; i < 4; i++) box(.02, .004, .013, .042, .037, M.black, -.036 + i * .024); }
      tube(.065, -.85, -.11, 0, model !== 'gojo' ? M.rubber : M.navy, { r2: .05 }); tube(.053, -.135, -.1, 0, M.black); tube(.033, -.12, -.04, 0, M.skin);
      ext([[-.065, -.034], [.03, -.042], [.045, -.03], [.045, .03], [.03, .038], [-.065, .03]], .066, M.skin, { bevel: .012 });
      for (let i = 0; i < 4; i++) { const l = [0, .006, .004, -.004][i]; ext([[.02, .036], [.068 + l, .035], [.092 + l, .018], [.094 + l, -.012], [.078 + l, -.036], [.045, -.044], [.02, -.02]], .012, M.skin, { x: -.036 + i * .024, bevel: .007 }); }
      ext([[-.02, -.026], [.03, -.03], [.078, -.02], [.084, -.04], [.03, -.058], [-.02, -.05]], .016, M.skin, { x: -.052, bevel: .008 });
      tip = -.1; break; }
    case 'mahora': { // 마허라의 손: 검은 줄이 난 하얀 팔과 손, 손등에서 뻗은 뾰족한 칼날
      ext([[-.34, -.05], [-.2, -.058], [-.06, -.036], [-.05, .03], [-.2, .046], [-.34, .04]], .088, M.bone, { bevel: .022 }); for (let i = 0; i < 4; i++) { const o = box(.016, .1, .092, -.29 + i * .062, -.004, M.black); o.rotation.x = .25; }
      ext([[-.06, -.034], [.03, -.04], [.055, -.02], [.055, .016], [.03, .03], [-.06, .028]], .1, M.bone, { bevel: .014 });
      for (let i = 0; i < 4; i++) { const x = -.039 + i * .026, l = [.0, .016, .012, -.008][i]; ext([[.03, .014], [.095 + l, .026], [.15 + l, .006], [.178 + l, -.04], [.16 + l, -.046], [.136 + l, -.014], [.09 + l, .0], [.03, -.014]], .023, M.bone, { x, bevel: .007 }); ext([[.162 + l, -.03], [.182 + l, -.034], [.176 + l, -.088]], .016, M.black, { x, bevel: .003 }); box(.006, .005, .024, .1 + l, .024, M.black, x); }
      ext([[-.02, -.02], [.03, -.03], [.085, -.06], [.11, -.096], [.092, -.1], [.06, -.078], [-.01, -.056]], .026, M.bone, { x: -.056, bevel: .008 }); ext([[.096, -.088], [.114, -.092], [.118, -.138]], .016, M.black, { x: -.056, bevel: .003 });
      ext([[-.24, .05], [-.1, .044], [.42, .05], [.72, .078], [.42, .1], [.02, .104], [-.06, .124], [-.13, .1], [-.24, .088]], .013, M.blade, { bevel: .0052 }); ext([[-.1, .07], [.4, .073], [.56, .078], [.4, .081], [-.1, .081]], .0145, M.dark, { bevel: .001 });
      for (const f of [-.2, -.13, -.02]) ext([[f, .022], [f + .026, .022], [f + .032, .112], [f + .006, .112]], .03, M.rubber, { bevel: .005 });
      tip = -.72; break; }
    case 'demon': { // 마왕의 검: 가시 돋은 검은 칼날, 뿔 달린 코등이, 붉은 눈
      const c = f => f * f * .1, dn = [], up = []; for (let i = 0; i <= 14; i++) { const f = .02 + i * .05; dn.push([f, c(f) - .019 - (i > 10 ? 0 : .004 * Math.sin(i * 1.1))]); }
      for (let i = 0; i < 13; i++) { const f = .03 + i * .052; up.push([f, c(f) + .017]); if (i & 1 && i < 12) up.push([f + .006, c(f) + .045 - i * .0012], [f + .03, c(f) + .019]); } up.push([.775, .088]);
      extP([...dn, ...up.reverse()], .0085, M.blade, { bevel: .0034 });
      ext([...Array.from({ length: 13 }, (_, i) => { const f = .03 + i * .05; return [f, c(f) - .003]; }), ...Array.from({ length: 13 }, (_, i) => { const f = .63 - i * .05; return [f, c(f) + .003]; })], .0098, M.hell, { bevel: .001 });
      for (const k of [-1, 1]) { ext([[-.022, 0], [.012, 0], [.022, k * .03], [.052, k * .062], [.1, k * .074], [.05, k * .083], [.008, k * .066], [-.016, k * .034]], .02, M.black, { bevel: .005 }); ext([[-.012, k * .012], [-.004, k * .036], [-.034, k * .058], [-.028, k * .03]], .014, M.dark, { bevel: .003 }); }
      side(.022, .03, 0, 0, M.dark); side(.0125, .034, 0, 0, M.hell); side(.0045, .036, 0, 0, M.black);
      ext([[-.25, -.018], [-.12, -.014], [-.012, -.016], [-.012, .016], [-.12, .014], [-.25, .012]], .025, M.black, { bevel: .009 }); for (let i = 0; i < 10; i++) { const o = box(.006, .036, .0272, -.232 + i * .022, -.001, M.red); o.rotation.x = i & 1 ? .5 : -.5; }
      ext([[-.31, -.004], [-.268, -.03], [-.245, -.02], [-.245, .016], [-.268, .026]], .026, M.black, { bevel: .005 }); side(.0075, .031, -.266, -.002, M.hell); tip = -.76; break; }
    case 'karambit': { // 아래로 휜 갈고리 칼날, 끝에 손가락 고리
      const q = (a, b, c) => Array.from({ length: 15 }, (_, i) => { const t = i / 14, u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; });
      extP([...q([.04, -.016], [.142, -.012], [.196, -.115]), ...q([.04, .022], [.196, .046], [.2, -.113]).reverse()], .0066, M.blade, { bevel: .0028 });
      for (let i = 0; i < 4; i++) box(.004, .007, .007, .058 + i * .011, .0245 + i * .0016, M.dark);
      ext([[.03, -.021], [.05, -.02], [.05, .025], [.03, .026]], .022, M.steel);
      ext([[-.085, -.03], [-.066, -.026], [-.05, -.017], [-.034, -.022], [-.018, -.015], [-.002, -.021], [.014, -.014], [.034, -.018], [.034, .022], [-.01, .021], [-.05, .012], [-.088, -.004]], .024, M.rubber, { bevel: .008 });
      for (const [f, y] of [[-.052, -.003], [-.01, .003], [.022, .004]]) side(.0045, .026, f, y, M.brass);
      { const r = put(new THREE.TorusGeometry(.0205, .0062, 12, 30), M.steel); r.rotation.y = Math.PI / 2; r.position.set(0, -.024, .11); } tip = -.2; break; }
    case 'balisong': { // 곧은 칼날과 둘로 갈라지는 손잡이
      extP([[.03, -.013], [.15, -.015], [.212, -.008], [.246, .008], [.2, .0135], [.03, .014]], .0058, M.blade, { bevel: .0025 }); box(.1, .0028, .0064, .115, .005, M.dark);
      for (const k of [-1, 1]) {
        const y = f => k * (.0125 + (.03 - f) * .055), strip = (a, b, h) => [[a, y(a) - h], [b, y(b) - h], [b, y(b) + h], [a, y(a) + h]], holes = []; for (let i = 0; i < 5; i++) holes.push(strip(-.116 + i * .027, -.1 + i * .027, .0042));
        ext(strip(-.132, .036, .0092), .02, M.dark, { bevel: .003, holes }); extP(strip(-.13, .03, .0035), .008, M.steel, { bevel: .001 });
        side(.0052, .0235, .026, y(.026), M.brass); side(.0034, .022, -.126, y(-.126), M.chrome);
      }
      ext([[-.146, -.026], [-.134, -.026], [-.134, .012], [-.146, .012]], .007, M.chrome, { bevel: .002 }); tip = -.245; break; }
    case 'machete':
      extP([[.05, -.018], [.3, -.026], [.4, -.03], [.448, -.008], [.462, .036], [.05, .02]], .0062, M.blade, { bevel: .0026 }); for (let i = 0; i < 8; i++) box(.006, .008, .0066, .09 + i * .017, .021, M.dark); ext([[-.11, -.03], [-.09, -.02], [.04, -.018], [.055, -.024], [.055, .022], [-.09, .02], [-.112, .008]], .026, M.wood, { bevel: .008 }); for (const f of [-.065, -.01, .035]) side(.0055, .028, f, 0, M.brass); tip = -.46; break;
    case 'katana': {
      const up = [], dn = []; for (let i = 0; i <= 14; i++) { const f = .02 + i * .05, y = (f * f) * .1; up.push([f, y + .015]); dn.push([f, y - .012]); } up.push([.758, .066]);
      extP([...dn, ...up.reverse()], .0064, M.blade, { bevel: .0028 }); { const o = put(new THREE.CylinderGeometry(.043, .043, .007, 30), M.brass); o.rotation.x = Math.PI / 2; o.scale.set(1, 1, 1.12); o.position.z = -.012; } tube(.013, .012, .034, 0, M.brass);
      ext([[-.25, -.018], [-.12, -.014], [.004, -.016], [.004, .016], [-.12, .014], [-.25, .012]], .025, M.red, { bevel: .009 }); for (let i = 0; i < 11; i++) { const o = box(.007, .04, .0272, -.236 + i * .022, -.001, M.black); o.rotation.x = i & 1 ? .5 : -.5; o.scale.y = .86; } ext([[-.262, -.02], [-.246, -.02], [-.246, .015], [-.262, .013]], .028, M.brass); tip = -.75; break; }
    default: { // 수류탄
      const big = model === 'bignade', k = big ? 1.25 : 1, c = big ? M.red : M.olive, prof = [[0, -.062], [.026, -.06], [.042, -.044], [.049, -.014], [.049, .014], [.041, .042], [.024, .056], [0, .058]].map(p => new THREE.Vector2(p[0] * k, p[1] * k));
      put(new THREE.LatheGeometry(prof, 24), c); for (const y of [-.03, -.004, .022]) { const r = put(new THREE.TorusGeometry(.0465 * k, .0028, 6, 28), M.black); r.rotation.x = Math.PI / 2; r.position.y = y * k; }
      for (let i = 0; i < 8; i++) { const a = i * .785, o = put(new THREE.BoxGeometry(.004, .07 * k, .004), M.black); o.position.set(Math.cos(a) * .0475 * k, -.004, Math.sin(a) * .0475 * k); }
      { const o = put(new THREE.CylinderGeometry(.0155, .019, .034, 18), M.steel); o.position.y = .07 * k; } const lever = ext([[.0, .084 * k], [.03, .086 * k], [.056 * k, .05 * k], [.06 * k, -.02 * k], [.054 * k, -.022 * k], [.05 * k, .044 * k], [.026, .076 * k], [.0, .076 * k]], .014, M.steel, { bevel: .002 }); lever.rotation.y = -Math.PI / 2 - .4;
      { const r = put(new THREE.TorusGeometry(.015, .0022, 8, 22), M.chrome); r.position.set(-.024, .078 * k, .0); } tip = -.1;
    }
  }
  if (skin) { const m = skinMat(skin); for (const o of g.children) if (o.userData.paint) { planar(o); o.material = m; } }
  g.userData.tip = tip; g.userData.sight = sight;
  return g;
}

// 상점 그림. 한 번 그린 것은 다시 쓴다
let shot; const pics = {};
// 그림을 못 그리는 기기에서도 상점은 쓸 수 있어야 한다
export function icon(model, skin) { try { return paint(model, skin); } catch (e) { console.warn('icon', e); return 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw=='; } }
function paint(model, skin) {
  const key = model + '|' + (skin ?? ''); if (pics[key]) return pics[key];
  if (!shot) {
    const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(400, 188); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15;
    const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff4de', 3.4), rim = new THREE.DirectionalLight('#9fd0ff', 1.6); sun.position.set(2, 3, 2); rim.position.set(-2, 1, -2); s.add(sun, rim, new THREE.HemisphereLight('#ffffff', '#8a8270', 1.6));
    shot = { r, s, c: new THREE.PerspectiveCamera(20, 400 / 188, .01, 20) };
  }
  const { r, s, c } = shot, g = buildGun(model, skin); g.rotation.y = -Math.PI / 2; s.add(g);
  const b = new THREE.Box3().setFromObject(g), m = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()), d = Math.max(z.x / 2.13, z.y, .13) / 2 / Math.tan(Math.PI / 18) * 1.13;
  c.position.set(m.x - d * .2, m.y + d * .17, m.z + d); c.lookAt(m); r.render(s, c); s.remove(g); return pics[key] = r.domElement.toDataURL();
}
