import * as THREE from 'three';
import { COLORS, TEAMS, MODES, FONT, buildMap, buildAvatar, holdGun, setForm, liveForm, buildEnergy, spinEnergy, mergeAt, buildVoid, redSky, buildFuga, flicker, buildNue, flapNue, buildCleave, buildShrine, slashSky } from './world.js';
import { buildGun, icon } from './guns.js';
import { RARE, animateSkins } from './skins.js';
import { makeNoise, playShot, playFly } from './sounds.js';
import { RULES } from './server.js';
import { connect } from './net.js';

const $ = id => document.getElementById(id);
const store = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, v); } catch { /* 저장이 막힌 브라우저에서는 그냥 넘어간다 */ } };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// ---------- 화면 준비 ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true });
let touch = !!$('pad') && matchMedia('(pointer: coarse)').matches;  // 휴대폰·태블릿
renderer.shadowMap.enabled = !touch; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(75, 1, .06, 200); cam.rotation.order = 'YXZ';
const gunScene = new THREE.Scene(), gunCam = new THREE.PerspectiveCamera(55, 1, .01, 10);
gunScene.add(new THREE.HemisphereLight('#ffffff', '#8a7a5a', 2)); { const l = new THREE.DirectionalLight('#fff0d2', 2.4); l.position.set(1, 3, 2); gunScene.add(l); }
function resize() {
  const w = innerWidth || 1, h = innerHeight || 1;
  renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.3 : 1.75)); renderer.setSize(w, h, false);
  for (const c of [cam, gunCam]) { c.aspect = w / h; c.updateProjectionMatrix(); }
}
addEventListener('resize', resize); resize();

const mapData = await (await fetch('map.json')).json();
const worlds = { lobby: buildMap(mapData.lobby, 'lobby'), arena: buildMap(mapData.arena, 'arena'), duel: buildMap(mapData.duel, 'duel') };
let world = worlds.lobby;
function useWorld(w) { scene.remove(world.group); world = w; scene.add(w.group); scene.background = new THREE.Color(w.sky); scene.fog = new THREE.Fog(w.sky, 45, 130); }
useWorld(world);

// ---------- 상태 ----------
const me = { id: 0, pos: new THREE.Vector3(0, 0, 9), vel: new THREE.Vector3(), yaw: 0, pitch: 0, ground: true, alive: true, hp: 100, w: 0, epoch: -1, team: -1, stepOff: 0, low: 0, lowOn: false, slide: 0, slideNext: 0, wantSlide: 0, sx: 0, sz: 0 };
let parryUntil = 0, parryAt = 0, parryMix = 0, parryHit = 0, parryCount = 0, bladeSpin = 0, blastSeen = -9;  // 카타나 반사: 켜진 시간, 다시 쓸 수 있는 시간, 동작 섞기, 튕긴 충격, 튕긴 수, 칼 회전
let party = [], inviteUntil = 0, nadeUntil = 0, panel = 'shop';
const skinKey = (w, id) => limits.skins?.[(id === undefined ? prof.skin : roster.get(id)?.skin)?.[w] ?? -1]?.key;
let WEAPONS = [], ammo = [], kind = '', prof = { iron: 0, owned: [], load: [0, -1, 1, 2], skins: [], skin: [] }, shopOpen = false, roundMsg = null, reloadEnd = 0, nextFire = 0, room = 'title', roster = new Map(), snap = null, joined = false, limits = {};
let sens = +store('sens', 1), volume = +store('vol', .5), ads = 0, bloom = 0, kick = 0, respawnAt = 0, ended = false, locked = false;
const keys = {}; let mouseL = false, mouseR = false, freeLook = false;
const avatars = new Map();
const now = () => performance.now() / 1000;
let clock = null;  // 서버 시계와의 차이
const inMatch = () => room !== 'lobby' && room !== 'title';
const frozen = () => (kind === 'duel' && snap?.phase === 'ready') || now() < stunUntil || cine();
// 고죠: 기술마다 다시 쓸 수 있는 시간, 지금 쓰는 기술, 멈춘 시간, 밀려나는 중
let gcool = [0, 0, 0, 0], gcast = null, stunUntil = 0, shoved = null, punchSide = 1;
const cine = () => !!gcast && gcast.n === 3 && now() < gcast.until && me.alive, ART = w => w?.skill === 'gojo' || w?.skill === 'sukuna' || w?.skill === 'meguna', gojoOn = () => inMatch() && ART(myForm()), meg = () => myForm()?.skill === 'meguna', skuna = () => myForm()?.skill === 'sukuna' || meg();  // skuna: 스쿠나와 메구나 둘 다
// 버프가 붙은 스킨을 입히면 그 능력으로 바뀐 무기가 된다
const geared = new Map(), gear = w => { const s = prof.skin[w] ?? -1, b = limits.skins?.[s]?.buff; if (!b) return WEAPONS[w]; const k = w * 1000 + s; if (!geared.has(k)) geared.set(k, { ...WEAPONS[w], ...b }); return geared.get(k); };
const W = () => gear(me.w);
const myForm = () => { const w = WEAPONS[prof.load[2]]; return w?.only ? w : null; }, maxHp = () => myForm()?.hp ?? 100, home = () => prof.load[myForm() ? 2 : 0];
const slots = () => prof.load.filter(w => w >= 0 && !(myForm() && WEAPONS[w].kind === 'gun'));

// ---------- 소리 (파일 없이 합성) ----------
let ac, noise, master;
function audioOn() {
  if (ac) { ac.resume(); return; }
  ac = new (window.AudioContext || window.webkitAudioContext)(); master = ac.createGain(); master.gain.value = volume; master.connect(ac.destination);
  noise = makeNoise(ac);
}
function env(g, v, t) { g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0005, ac.currentTime + t); }
function burst(v, t, f, pan = 0) {
  if (!ac || v < .005) return;
  const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = noise; l.type = 'lowpass'; l.frequency.setValueAtTime(f, ac.currentTime); l.frequency.exponentialRampToValueAtTime(f * .15, ac.currentTime + t); p.pan.value = pan;
  env(g, v, t); s.connect(l).connect(g).connect(p).connect(master); s.start(0, Math.random() * .5, t + .05);
}
function tone(f, t, v, type = 'sine', f2 = f) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, ac.currentTime); o.frequency.exponentialRampToValueAtTime(f2, ac.currentTime + t);
  env(g, v, t); o.connect(g).connect(master); o.start(); o.stop(ac.currentTime + t);
}
const panOf = d => clamp((d.x * Math.cos(me.yaw) - d.z * Math.sin(me.yaw)) / (d.length() + 1), -1, 1) * .8;
// pos가 없으면 내가 쏜 것
function gunSound(w, pos) {
  if (!ac) return; const g = WEAPONS[w];
  if (!pos) { playShot(ac, master, noise, g.model, .8); playFly(ac, master, noise, g.model, .8); return; }
  const d = pos.clone().sub(me.pos), v = .8 / (1 + d.length() * .09); if (v > .02) playShot(ac, master, noise, g.model, v, panOf(d));
}
// 남이 쏜 총알이 내 곁을 지나가면 스치는 소리가 난다
function whizz(model, o, ends) {
  if (!ac || !me.alive) return; const ear = me.pos.clone(); ear.y += 1.5; let best = 5, at = null;
  for (const e of ends) { const q = new THREE.Line3(o, new THREE.Vector3(e[0], e[1], e[2])).closestPointToPoint(ear, true, new THREE.Vector3()), d = q.distanceTo(ear); if (d < best && q.distanceTo(o) > 2) { best = d; at = q; } }
  if (at) playFly(ac, master, noise, model, .9 * (1 - best / 5), panOf(at.sub(ear)), .02, true);
}
// ---------- 서버 연결 ----------
// 철, 무기, 스킨은 이 브라우저에 저장된다
let mine = null; try { mine = JSON.parse(store('profile', 'null')); } catch { /* 깨진 저장은 새로 시작 */ }
let link = { ready: false, online: false, host: true, count: 1 };
const net = connect({
  data: mapData, profile: () => mine,
  deliver: m => { if (Object.hasOwn(on, m.t)) on[m.t](m); },
  status(s) {
    link = s; if ($('code')) { roomLink(s); return; }
    if (joined) return; $('go').disabled = !s.ready; text('go', s.ready ? '로비 입장' : '연결 중…');
    text('who', !s.ready ? '' : !s.online ? '지금은 혼자 하는 모드입니다. AI 상대와 하는 발판을 쓸 수 있어요.' : s.count > 1 ? `지금 ${s.count}명이 이 페이지를 열고 있어요` : '지금은 혼자예요. 친구가 이 페이지를 열면 로비에서 만납니다.');
  }
});
const send = o => net.send(o);
// 방 코드로 만나는 버전 (itch.io)
const goLabel = () => text('go', link.joining ? (link.pub ? '사람들 찾는 중…' : '친구 방 찾는 중…') : $('code').value ? '친구 방 들어가기' : '로비 입장');
function roomLink(s) {
  $('go').disabled = $('solo').disabled = !s.ready; goLabel(); text('err', s.err || ''); if (s.err) document.exitPointerLock?.();
  text('mycode', s.code || '여는 중…'); $('codecopy').disabled = !s.code; $('top').dataset.k = '';
}
if ($('code')) {
  $('code').oninput = () => { $('code').value = $('code').value.replace(/\D/g, '').slice(0, 6); text('err', ''); goLabel(); };
  $('codecopy').onclick = async () => {
    try { await navigator.clipboard.writeText(link.code); } catch { const r = document.createRange(); r.selectNodeContents($('mycode')); getSelection().removeAllRanges(); getSelection().addRange(r); document.execCommand('copy'); }
    text('codecopy', '복사했어요'); setTimeout(() => text('codecopy', '복사'), 1500);
  };
}
const DELAY = () => net.remote ? net.delay ?? .2 : .1;  // 인터넷으로 오는 위치는 조금 늦게 그려야 끊기지 않는다
function teleport(m) { me.pos.set(...m.p); me.vel.set(0, 0, 0); me.epoch = m.e; if (m.yaw !== undefined) { me.yaw = m.yaw; me.pitch = 0; } }
function refill(fresh) { ammo = WEAPONS.map((w, i) => w.kind === 'nade' && !fresh && ammo[i] !== undefined ? ammo[i] : w.mag); if (fresh) nadeUntil = 0; parryUntil = parryAt = 0; gcool = [0, 0, 0, 0]; gcast = null; stunUntil = 0; shoved = null; me.slide = 0; me.low = 0; reloadEnd = 0; nextFire = 0; me.hp = maxHp(); me.alive = true; me.w = home(); }
const nameOf = id => roster.get(id)?.name ?? '?';

const on = {
  welcome(m) { me.id = m.id; WEAPONS = RULES.weapons; limits = RULES; joined = true; clock = null; party = []; inviteUntil = 0; $('invite').hidden = true; $('title').hidden = true; $('hud').hidden = false; refill(true); if (!locked) { if ($('code')) lock(); else freeLook = true; } if (touch) startTouch(); },
  profile(m) { prof = m; mine = m; save('profile', JSON.stringify(m)); if (room === 'lobby') me.w = home(); if (bview) bview.hidden = !myForm(); if (!myForm()) mirror = false; text('iron', '철 ' + m.iron.toLocaleString()); slotKey = ''; if (shopOpen && panel === 'shop') drawShop(); },
  nade(m) { ammo[m.w] = m.n; nadeUntil = m.left > 0 ? now() + m.left : 0; slotKey = ''; },
  notice(m) { notice(m.m); },
  party(m) { party = m.m; drawParty(); for (const [id, a] of avatars) dress(id, a); },
  invite(m) { inviteUntil = now() + m.wait; text('invname', m.name + ' 님이 파티에 초대했습니다'); $('invite').hidden = false; tone(660, .12, .25); setTimeout(() => tone(880, .2, .25), 110); },
  case(m) { spin(m); },
  iron(m) { const d = document.createElement('div'); d.textContent = `+${m.n} 철  ${m.why}`; $('gain').append(d); setTimeout(() => d.remove(), 2600); },
  bought() { tone(700, .1, .25); setTimeout(() => tone(1050, .2, .25), 90); },
  scene(m) {
    mirror = false; for (const c of cuts) c.end(); cuts.length = 0; for (const v of voids) endVoid(v); voids.length = 0; room = m.room; kind = m.kind; me.team = m.team; ended = false; snap = null; roundMsg = null; closeShop(); for (const n of nadeMesh.values()) scene.remove(n); nadeMesh.clear(); roster.clear();
    for (const a of avatars.values()) dropAvatar(a); avatars.clear();
    useWorld(worlds[m.map]); teleport(m); refill(true); drawParty();
    $('board').hidden = true; $('feed').textContent = ''; $('top').textContent = ''; $('top').dataset.k = ''; $('leave').hidden = room === 'lobby';
    if (inMatch() && kind !== 'duel') banner(kind === 'team' ? (me.team === 0 ? '레드 팀' : '블루 팀') : MODES[room].name, kind === 'team' ? `${limits.teamKills}킬을 먼저 달성하는 팀이 승리` : `${limits.ffaKills}킬을 먼저 달성하면 승리`, 2.5);
    if (inMatch()) { tone(440, .15, .2); setTimeout(() => tone(660, .3, .2), 150); }
  },
  roster(m) { roster = new Map(m.ps.map(p => [p.id, p])); for (const [id, a] of avatars) dress(id, a); if (selfA) dress(me.id, selfA); if (!$('board').hidden) drawBoard(); if (shopOpen && panel === 'party') drawParty(); },
  tp: teleport,
  spawn(m) { teleport(m); refill(); },
  snap(m) {
    if (m.pads) m.pads = m.pads.map(([n, need, left, live, inside]) => ({ n, need, left, live, inside }));
    snap = m; const off = m.now - now(); clock = clock === null || Math.abs(off - clock) > .5 ? off : clock + (off - clock) * (off > clock ? .2 : .01);
    const seen = new Set();
    for (const p of m.ps) {
      const [id, x, y, z, yaw, pitch, w, hp, alive, prot, low] = p;
      if (id === me.id) { if (inMatch()) { me.hp = hp; me.alive = !!alive; } continue; }
      seen.add(id); let a = avatars.get(id);
      if (!a) { a = buildAvatar(); avatars.set(id, a); scene.add(a.root); dress(id, a); }
      if (alive && a.alive === false) a.buf.length = 0;  // 부활할 때 미끄러지지 않게
      a.alive = !!alive; a.w = w; a.prot = !!prot; a.lowOn = !!low; a.buf.push([m.now, x, y, z, yaw, pitch]); if (a.buf.length > 30) a.buf.shift();
    }
    for (const [id, a] of avatars) if (!seen.has(id)) { dropAvatar(a); avatars.delete(id); }
  },
  shot(m) {
    if (m.id === me.id) return;
    const o = new THREE.Vector3(...m.o), a = avatars.get(m.id), g = WEAPONS[m.w]; gunSound(m.w, o);
    if (a) { a.swing = 1; a.side = -(a.side ?? 1); }
    if (g.kind !== 'gun') return;
    whizz(g.model, o, m.e);
    if (a) { const h = holdGun(a, m.w, g.model, skinKey(m.w, m.id)); a.arms.updateWorldMatrix(true, true); o.set(0, .02, h.userData.tip).applyMatrix4(h.matrixWorld); }
    for (const e of m.e) trace(o, new THREE.Vector3(e[0], e[1], e[2]), !e[3], g.model);
    flash(o);
  },
  parry(m) {
    if (m.id === me.id) { parryUntil = now() + limits.parryTime; parryAt = now() + limits.parryCool; parryCount = 0; bladeSpin = 0; slotKey = ''; }
    const a = avatars.get(m.id); if (a) a.parryUntil = now() + limits.parryTime;
    const v = a ? 1 / (1 + a.root.position.distanceTo(me.pos) * .1) : 1; tone(1200, .5, .22 * v, 'triangle', 2400); tone(1810, .7, .1 * v);
  },
  deflect(m) {
    const to = new THREE.Vector3(...m.to), model = WEAPONS[m.w].model; let p;
    for (const q of m.at) { p = new THREE.Vector3(...q); bounce(p, to); }
    if (m.id === me.id) { parryHit = 1; parryCount += m.at.length; shake = Math.max(shake, .25); slotKey = ''; } else { const a = avatars.get(m.id); if (a) a.parryHit = 1; }
    const v = m.id === me.id ? 1 : 1 / (1 + p.distanceTo(me.pos) * .08); flash(p); tone(2600, .28, .35 * v, 'triangle', 1900); tone(3900, .16, .16 * v, 'square', 3100); if (m.id !== me.id) whizz(model, p, [m.to]);
  },
  hit(m) {
    const h = $('hitmark'); h.style.setProperty('--h', m.kill ? '#ff5a45' : m.head ? '#ffb52e' : '#fff'); h.animate([{ opacity: 1, transform: `scale(${m.kill ? 1.7 : 1.2})` }, { opacity: 0, transform: 'scale(1)' }], m.kill ? 450 : 220);
    tone(m.head ? 1500 : 950, .07, .25, 'square'); if (m.kill) setTimeout(() => tone(620, .25, .3, 'triangle', 1240), 60);
  },
  hurt(m) {
    $('vignette').animate([{ opacity: clamp(.35 + m.dmg / 60, 0, 1) }, { opacity: 0 }], 600); burst(.4, .12, 700);
    const a = Math.atan2(-(m.p[0] - me.pos.x), -(m.p[2] - me.pos.z)) - me.yaw;
    $('hurtdir').animate([{ opacity: .9, transform: `rotate(${-a}rad)` }, { opacity: 0, transform: `rotate(${-a}rad)` }], 1100);
  },
  kill(m) {
    const d = document.createElement('div'), n = (id, c) => { const s = document.createElement('b'); s.textContent = nameOf(id); const t = roster.get(id)?.team; if (t >= 0) s.className = 't' + t; return s; };
    const w = document.createElement('em'); w.textContent = (m.s ?? WEAPONS[m.w].name) + (m.h ? ' · 헤드샷' : ''); d.append(n(m.k), w, n(m.v));
    if (m.k === me.id || m.v === me.id) d.className = 'me'; $('feed').append(d); while ($('feed').childElementCount > 5) $('feed').firstChild.remove(); setTimeout(() => d.remove(), 6000);
    if (m.v === me.id) { me.alive = false; me.self = m.k === me.id; respawnAt = now() + m.wait; me.killer = nameOf(m.k); }
  },
  // 고죠의 기술이 시작됐다
  gojo(m) {
    const mineNow = m.id === me.id, a = mineNow ? selfSelf() : avatars.get(m.id), v = mineNow ? 1 : 1 / (1 + new THREE.Vector3(...m.p).distanceTo(me.pos) * .05), c = { n: m.n, at: now(), until: now() + m.wait };
    if (a) a.cast = c; if (mineNow) { gcast = c; gcool[m.n] = now() + m.cool; blastSeen = now(); slotKey = ''; if (m.n < 2) { kick = 1; punchSide = m.n ? 1 : -1; } }
    if (m.k === 2 && m.n < 3) { megunaCast(m, v, mineNow); return; } if (m.k) { sukunaCast(m, v, mineNow); return; }
    if (m.n === 0) { tone(880, .5, .3 * v, 'sine', 140); tone(220, .7, .3 * v, 'triangle', 70); }
    else if (m.n === 1) { tone(140, .3, .5 * v, 'sawtooth', 620); burst(.5 * v, .35, 2600); }
    else if (m.n === 2) {
      tone(330, .9, .2 * v, 'sine', 660); tone(165, .9, .25 * v, 'triangle', 110); tone(50, 1.2, .5 * v, 'sine', 95); setTimeout(() => { tone(1400, .5, .22 * v, 'triangle', 300); burst(.4 * v, .3, 3000); }, m.wait * 720);
      setTimeout(() => { if (mineNow) kick = 1; shake = Math.max(shake, 1.3 * v); tone(46, 2, .9 * v, 'sine', 20); tone(300, 1.1, .3 * v, 'sawtooth', 40); burst(.9 * v, 1.5, 1200); }, m.wait * 1000);
    } else { banner('영역전개', `${nameOf(m.id)} · 무량공처`, m.wait); tone(98, 1.6, .45 * v, 'triangle', 92); tone(147, 1.6, .3 * v, 'sine', 139); setTimeout(() => tone(1180, .9, .2 * v, 'sine', 1170), 350); }
  },
  void(m) { voids.push(openVoid(m)); const v = 1 / (1 + new THREE.Vector3(...m.p).distanceTo(me.pos) * .03); if (m.k) { shrineOn(m, v); return; } tone(30, 2.4, .9 * v, 'sine', 60); tone(520, 2.8, .16 * v, 'sine', 522); tone(783, 2.8, .1 * v, 'sine', 780); burst(.7 * v, 1.2, 900); shake = Math.max(shake, .8 * v); },
  voidend(m) { for (const v of voids) if (v.id === m.id) v.until = Math.min(v.until, now() + .3); },
  stun(m) { stunUntil = now() + m.left; if (m.why) { mouseL = false; banner('누에', '감전돼서 움직일 수 없다!', m.left); tone(90, .5, .4, 'sawtooth', 60); burst(.5, .4, 5000); return; } if (m.left > 0) { mouseL = false; banner('무량공처', '정보가 끝없이 쏟아져 움직일 수 없다', m.left); } },
  // 그림자에서 마허라가 솟아오른다
  summon(m) {
    const p = new THREE.Vector3(...m.p), d = p.distanceTo(me.pos), v = 1 / (1 + d * .04), add = (geo, color, life, o = {}) => { const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false })); q.position.copy(p); scene.add(q); fx.push({ m: q, life, max: life, ...o }); return q; };
    add(orbGeo, '#050508', 2.2).scale.set(1.7, .04, 1.7); add(orbGeo, '#08080e', .5, { grow: 1.5 });
    for (let i = 0; i < 40; i++) add(sparkGeo, i % 3 ? '#0a0a10' : '#ffc21f', .9, { v: new THREE.Vector3((Math.random() - .5) * 10, 3 + Math.random() * 9, (Math.random() - .5) * 10) }).scale.setScalar(.8 + Math.random() * 1.6);
    tone(52, 1.8, 1 * v, 'sawtooth', 26); tone(36, 2.2, .9 * v, 'sine', 20); tone(880, 1.6, .22 * v, 'triangle', 870); tone(1320, 1.4, .12 * v, 'sine', 1310); burst(.9 * v, 1.4, 700); if (d < 25) shake = Math.max(shake, 1.3 * (1 - d / 25));
    const o = roster.get(m.id); if (m.id !== me.id && !(o?.team >= 0 && o.team === me.team)) banner('마허라 출현!', '한 번 맞은 총에는 적응해요. 칼과 수류탄을 쓰거나 도망치세요', 2.2);
  },
  petend(m) { const p = new THREE.Vector3(...m.p), v = 1 / (1 + p.distanceTo(me.pos) * .06); for (let i = 0; i < 26; i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 3 ? '#14141c' : '#f4f4f0', transparent: true })); q.scale.setScalar(2 + Math.random() * 4); q.position.set(p.x, p.y + Math.random() * 1.8, p.z); scene.add(q); fx.push({ m: q, life: .8, max: .8, v: new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6) }); } tone(200, .8, .4 * v, 'triangle', 40); burst(.4 * v, .6, 600); },
  push(m) { shoved = { x: m.x, z: m.z, until: now() + m.s }; if (m.up) { me.vel.y = m.up; me.ground = false; } },
  gpop(m) {
    if (m.n > 2) { sukunaPop(m); return; }
    const p = new THREE.Vector3(...m.p), v = 1 / (1 + p.distanceTo(me.pos) * .06), [c1, c2] = [['#1a66ff', '#9fdcff'], ['#ff2a14', '#ffc08a'], ['#7a1cc0', '#d9b0ff']][m.n], big = [2.6, 3.5, 5][m.n];
    for (const [g, l] of [[big, .35], [big * .6, .25]]) { const s = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: c1, transparent: true, depthWrite: false })); s.position.copy(p); scene.add(s); fx.push({ m: s, life: l, max: l, grow: g }); }
    for (let i = 0; i < 26; i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? c2 : c1, transparent: true })); q.scale.setScalar(1.5 + Math.random() * 2); q.position.copy(p); scene.add(q); fx.push({ m: q, life: .6, max: .6, v: new THREE.Vector3((Math.random() - .5) * 13, Math.random() * 8, (Math.random() - .5) * 13) }); }
    tone(m.n ? 90 : 500, .6, .6 * v, 'sine', m.n ? 30 : 60); burst(.7 * v, .5, m.n ? 1900 : 700); if (p.distanceTo(me.pos) < 10) shake = Math.max(shake, .7 * v);
  },
  // 세계참: 바닥에 금이 가고, 낮게 울린 뒤 참격이 날아간다
  world(m) {
    const d = m.id === me.id ? 0 : new THREE.Vector3(...m.p).distanceTo(me.pos), v = 1 / (1 + d * .025);
    if (m.id === me.id) { parryAt = now() + m.cool; blastSeen = now(); slotKey = ''; } cuts.push(buildCut(m));
    tone(34, m.wait + .3, .9 * v, 'sine', 70); tone(68, m.wait + .2, .4 * v, 'triangle', 130); burst(.35 * v, m.wait + .2, 260);
    setTimeout(() => {
      if (m.id === me.id) kick = 1; else { const a = avatars.get(m.id); if (a) a.swing = 1; } shake = Math.max(shake, 1.5 * v);
      burst(1 * v, 1.9, 1500); burst(.8 * v, 2.6, 320); tone(62, 2.2, 1 * v, 'sine', 21); tone(41, 2.6, .8 * v, 'triangle', 18); tone(5200, .3, .16 * v, 'sawtooth', 260); tone(1900, 1.1, .08 * v, 'triangle', 1700);
    }, m.wait * 1000);
  },
  // 바퀴가 한 칸 돌며 그 총에 적응한다
  adapt(m) {
    const a = m.id === me.id ? selfA : avatars.get(m.id); if (a?.form) a.form.turn += Math.PI / 4; const v = m.id === me.id || !a ? 1 : 1 / (1 + a.root.position.distanceTo(me.pos) * .06);
    tone(210, .3, .4 * v, 'square', 120); setTimeout(() => { tone(1250, .6, .25 * v, 'triangle', 1190); tone(95, .35, .6 * v, 'sine', 50); }, 190);
    if (m.id === me.id) notice(`적응 완료! 이제 ${WEAPONS[m.w].name}은(는) 통하지 않아요`);
  },
  immune(m) { tone(260, .08, .22, 'square', 180); if (now() > immuneAt) { immuneAt = now() + 3; notice(`${m.name}이(가) ${WEAPONS[m.w].name}에 적응했어요! 칼이나 수류탄을 쓰세요`); } },
  blast(m) {
    if (m.id === me.id) { parryAt = now() + limits.parryCool; blastSeen = now(); kick = 1; shake = Math.max(shake, .5); slotKey = ''; } else { const a = avatars.get(m.id); if (a) a.swing = 1; }
    const v = m.id === me.id ? 1 : 1 / (1 + new THREE.Vector3(...m.p).distanceTo(me.pos) * .05); tone(55, 1.3, .6 * v, 'sine', 210); tone(110, 1, .3 * v, 'triangle', 420); tone(700, .5, .14 * v, 'sine', 90); burst(.3 * v, .5, 500);
  },
  orb(m) { const v = 1 / (1 + new THREE.Vector3(...m.p).distanceTo(me.pos) * .08); tone(160, .45, .35 * v, 'sine', 620); tone(320, .35, .18 * v, 'triangle', 90); },
  pop(m) {
    const p = new THREE.Vector3(...m.p), v = 1 / (1 + p.distanceTo(me.pos) * .08); tone(420, .35, .4 * v, 'sine', 60); burst(.35 * v, .3, 1400);
    for (const [c, g, l] of (m.big ? [['#7a1cc0', 5, .45], ['#54108e', 7.5, .65]] : [['#7a1cc0', 1.3, .3], ['#54108e', 1.9, .42]])) { const s = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); s.position.copy(p); scene.add(s); fx.push({ m: s, life: l, max: l, grow: g }); }
    if (m.big) { tone(70, .9, .6 * v, 'sine', 30); burst(.6 * v, .7, 500); shake = Math.max(shake, .8 * v); } for (let i = 0; i < (m.big ? 34 : 14); i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? '#d9b0ff' : '#8a3dff', transparent: true })); q.position.copy(p); scene.add(q); fx.push({ m: q, life: .5, max: .5, v: new THREE.Vector3((Math.random() - .5) * 9, Math.random() * 6, (Math.random() - .5) * 9) }); }
  },
  boom(m) {
    const p = new THREE.Vector3(...m.p), d = p.distanceTo(me.pos), v = 1 / (1 + d * .06); burst(v, .7, 2200); tone(90, .5, .7 * v, 'triangle', 28); flashLight.position.copy(p); flashLight.intensity = 160;
    const s = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#ffb04a', transparent: true })); s.position.copy(p); scene.add(s); fx.push({ m: s, life: .3, max: .3, grow: m.r * .55 });
    for (let i = 0; i < 22; i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffcf7a' : '#5a5348', transparent: true })); q.scale.setScalar(2 + Math.random() * 2); q.position.copy(p); scene.add(q); fx.push({ m: q, life: .8, max: .8, v: new THREE.Vector3((Math.random() - .5) * 12, Math.random() * 9, (Math.random() - .5) * 12) }); }
    if (d < 12) shake = Math.max(shake, 1 - d / 12);
  },
  round(m) { roundMsg = m.win < 0 ? '무승부' : m.win === me.id ? '라운드 승리!' : '라운드 패배'; tone(m.win === me.id ? 660 : 300, .35, .25, 'triangle', m.win === me.id ? 990 : 200); },
  pack() { tone(520, .12, .25); setTimeout(() => tone(780, .18, .25), 90); },
  chat(m) { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = m.name + '  '; d.append(b, m.m); $('log').append(d); while ($('log').childElementCount > 6) $('log').firstChild.remove(); setTimeout(() => d.remove(), 12000); },
  end(m) {
    ended = true; const win = kind === 'team' ? m.win === me.team : m.win === me.id;
    const t = m.win < 0 ? '무승부' : win ? '승리!' : '패배';
    const sub = m.win < 0 ? '' : m.left ? '상대가 나갔습니다' : kind === 'duel' ? '' : kind === 'team' ? (m.win === 0 ? '레드 팀 승리' : '블루 팀 승리') : `1위 ${nameOf(m.win)}`;
    $('board').hidden = false; drawBoard(`${t}${sub ? ' ' + sub : ''}`); tone(win ? 523 : 330, .5, .25, 'triangle', win ? 1046 : 220);
  }
};

// ---------- 다른 플레이어 ----------
function dress(id, a) {
  const r = roster.get(id); if (!r) return;
  const c = r.team >= 0 ? TEAMS[r.team] : COLORS[r.color]; a.suit.color.set(c); setForm(a, r.form ?? 0); a.root.scale.setScalar(r.pet ? 1.15 : 1); const pal = party.some(p => p.id === id) || r.pet === me.id;
  a.tag.userData.draw(r.name + c + pal, (g, w, h) => {
    g.font = `800 56px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.lineJoin = 'round'; g.strokeStyle = 'rgba(0,0,0,.75)'; g.strokeText(r.name, w / 2, h / 2, w - 20); g.fillStyle = pal ? '#8dffb0' : '#fff'; g.fillText(r.name, w / 2, h / 2, w - 20);
  });
}
function dropAvatar(a) { scene.remove(a.root); a.tag.userData.free(); a.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (!o.material.userData.shared) o.material.dispose(); } }); }
function moveAvatars(dt) {
  const t = now() + clock - DELAY();
  for (const [id, a] of avatars) {
    const b = a.buf; if (!b.length) continue;
    let i = b.length - 1; while (i > 0 && b[i][0] > t) i--;
    const p = b[i], q = b[i + 1] ?? p, f = q === p ? 0 : clamp((t - p[0]) / (q[0] - p[0]), 0, 1), L = k => p[k] + (q[k] - p[k]) * f;
    a.root.position.set(L(1), L(2), L(3));
    const yaw = p[4] + wrap(q[4] - p[4]) * f, pitch = L(5);
    a.fall = clamp(a.fall + (a.alive ? -dt * 9 : dt * 4), 0, 1);
    a.root.rotation.set(a.fall * Math.PI / 2, yaw, 0, 'YXZ'); a.root.position.y += a.fall * .2;
    a.head.rotation.x = pitch * .8; a.arms.rotation.x = pitch;
    const v = Math.hypot(a.root.position.x - a.last.x, a.root.position.z - a.last.z) / Math.max(dt, .001); a.last.copy(a.root.position);
    a.speed = (a.speed ?? 0) + (Math.min(v, 9) - (a.speed ?? 0)) * Math.min(1, dt * 12); a.phase += a.speed * dt * 2.1;
    const s = Math.sin(a.phase) * clamp(a.speed / 5, 0, 1) * .8; a.low = (a.low ?? 0) + ((a.lowOn && a.alive ? 1 : 0) - (a.low ?? 0)) * Math.min(1, dt * 13);
    // 앉거나 미끄러질 때: 몸을 낮추고 다리를 앞으로 뻗는다
    a.root.position.y -= a.low * .5; a.legs[0].rotation.x = s * (1 - a.low) + 1.42 * a.low; a.legs[1].rotation.x = -s * (1 - a.low) + 1.15 * a.low;
    if (WEAPONS[a.w]) holdGun(a, a.w, WEAPONS[a.w].model, skinKey(a.w, id)); a.swing = Math.max(0, (a.swing ?? 0) - dt * 5); if (WEAPONS[a.w]?.kind !== 'gun' && !ART(WEAPONS[a.w])) a.arms.rotation.x += Math.sin(a.swing * Math.PI) * .9; a.tag.visible = a.alive;
    const guard = a.alive && now() < (a.parryUntil ?? 0) && WEAPONS[a.w]?.skill === 'parry';  // 반사 중에는 푸른 막이 보인다
    if (guard && !a.shield) { a.shield = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), new THREE.MeshBasicMaterial({ color: '#6ff0ff', wireframe: true, transparent: true, opacity: .55, depthWrite: false })); a.shield.position.y = 1; a.root.add(a.shield); }
    if (a.shield) { a.shield.visible = !!guard; a.shield.rotation.y += dt * 5; a.parryHit = Math.max(0, (a.parryHit ?? 0) - dt * 5); a.shield.material.opacity = .22 + a.parryHit * .7; a.shield.scale.setScalar(1 + a.parryHit * .12); }
    if (WEAPONS[a.w]?.skill === 'parry') {
      const h = holdGun(a, a.w, WEAPONS[a.w].model, skinKey(a.w, id)); a.parryMix = clamp((a.parryMix ?? 0) + (guard ? dt * 10 : -dt * 7), 0, 1); a.spin = guard || a.parryMix > 0 ? (a.spin ?? 0) + dt * 21 : 0;
      h.quaternion.identity().slerp(whirl(a.spin), a.parryMix); h.position.set(.17 * (1 - a.parryMix), .08 * a.parryMix, -.45 - .2 * a.parryMix);
      if (!a.trail) { a.trail = bladeTrail(.95); a.arms.add(a.trail); } a.trail.visible = a.parryMix > .05; a.trail.material.opacity = .4 * a.parryMix; a.trail.position.copy(h.position); a.trail.rotation.z = Math.PI - a.spin; if (guard) a.arms.rotation.x = pitch * .5 + a.parryHit * .15;
    } else if (a.trail) a.trail.visible = false;
    liveForm(a, now(), dt); a.suit.emissive.set(a.form?.kind === 4 ? (a.prot && inMatch() ? '#50505e' : '#0c0c12') : a.form?.kind === 3 ? (a.prot && inMatch() ? '#6a3038' : '#140c12') : a.form?.kind === 2 ? (a.prot && inMatch() ? '#3a4270' : '#10152c') : a.form?.on ? (a.prot && inMatch() ? '#808080' : '#46464a') : a.prot && inMatch() ? '#555555' : '#000000');
  }
}

// 로비에서 내 모습 보기 (V): 카메라가 앞에 서고, 마우스로 몸을 돌려 본다
let mirror = false, mirrorYaw = 0, selfA = null, immuneAt = 0;
function selfSelf() { if (!selfA) { selfA = buildAvatar(); selfA.tag.visible = false; scene.add(selfA.root); dress(me.id, selfA); } return selfA; }
function toggleMirror() { if (room !== 'lobby' || !myForm()) return; mirror = !mirror; mirrorYaw = me.yaw; if (mirror) selfSelf(); }
// 영역전개 장면: 검붉은 하늘 앞에서 안대를 벗고 손가락을 꼰 내 얼굴을 비춘다
let stage = null, staged = false;
function setStage(on) {
  if (on === staged) return; staged = on;
  if (on && !stage) { stage = new THREE.Group(); const k = new THREE.DirectionalLight('#fff0ea', 2.4), b = new THREE.DirectionalLight('#ff2a4a', 3); k.position.set(-1, 1.5, 2); b.position.set(1, .6, -2); stage.add(k, k.target, b, b.target, new THREE.HemisphereLight('#ffd6d6', '#5a1020', 1.3)); stage.userData.sky = redSky(); }
  world.group.visible = !on; for (const a of avatars.values()) a.root.visible = !on; for (const v of voids) v.g.visible = !on; for (const n of nadeMesh.values()) n.visible = !on;
  if (on) { scene.add(stage); scene.background = skuna() ? stage.userData.cut ??= slashSky() : stage.userData.sky; } else { scene.remove(stage); scene.background = new THREE.Color(world.sky); }
}
function moveScene(dt) {
  const on = cine() && !!selfA; setStage(on); document.body.classList.toggle('cine', on); if (!on) return false;
  const a = selfA, q = clamp((now() - gcast.at) / (gcast.until - gcast.at), 0, 1), e = 1 - (1 - q) ** 3, y = me.yaw + (skuna() ? .2 - e * .2 : .32 - e * .22), d = 1.75 - e * .62; a.root.visible = true; a.root.position.copy(me.pos); a.root.rotation.y = me.yaw; a.head.rotation.x = .04; a.arms.rotation.x = 0; a.legs[0].rotation.x = a.legs[1].rotation.x = 0; holdGun(a, me.w, W().model, skinKey(me.w)); liveForm(a, now(), dt);
  stage.position.copy(me.pos); stage.rotation.y = me.yaw + Math.PI; cam.position.set(me.pos.x - Math.sin(y) * d, me.pos.y + 1.6, me.pos.z - Math.cos(y) * d); cam.lookAt(me.pos.x, me.pos.y + 1.59, me.pos.z); return true;
}
// 펼쳐진 영역
const voids = [];
// ---------- 스쿠나 ----------
const coneGeo = new THREE.ConeGeometry(.28, 1, 6).translate(0, .5, 0);
function sukunaCast(m, v, mine) {
  if (m.n === 0) { tone(2600, .18, .2 * v, 'sawtooth', 300); burst(.6 * v, .28, 4200); tone(120, .3, .5 * v, 'sine', 45); }
  else if (m.n === 2) {
    if (mine) banner('푸가', '', .9); burst(.3 * v, m.wait, 900); tone(70, m.wait, .4 * v, 'sawtooth', 190); tone(240, m.wait, .16 * v, 'triangle', 520);
    setTimeout(() => { if (mine) kick = 1; shake = Math.max(shake, .8 * v); burst(.9 * v, .9, 2000); tone(420, .6, .35 * v, 'sawtooth', 60); tone(60, .9, .7 * v, 'sine', 30); }, m.wait * 1000);
  } else { banner('영역전개', `${nameOf(m.id)} · 복마어주자`, m.wait); tone(65, 1.8, .6 * v, 'sawtooth', 58); tone(98, 1.8, .35 * v, 'triangle', 92); tone(1560, .5, .2 * v, 'sine', 1540); setTimeout(() => { tone(780, 1, .2 * v, 'sine', 770); burst(.3 * v, .8, 500); }, 500); }
}
function megunaCast(m, v, mine) {
  if (m.n === 0) { tone(1500, .35, .25 * v, 'sawtooth', 2300); tone(1900, .3, .15 * v, 'square', 1200); burst(.5 * v, .5, 6000); }
  else if (m.n === 2) { if (mine) banner('마허라 소환', '후루베 유라유라…', m.wait); tone(58, m.wait, .6 * v, 'sawtooth', 44); tone(440, m.wait, .14 * v, 'triangle', 220); burst(.3 * v, m.wait, 300); }
}  // 세계참의 소리는 world가 낸다
function shrineOn(m, v) {
  tone(38, 3, 1 * v, 'sine', 24); tone(82, 2.4, .45 * v, 'sawtooth', 40); burst(.9 * v, 1.4, 600); shake = Math.max(shake, 1.3 * v);
  for (let i = 0; i < m.time * 6; i++) setTimeout(() => { if (!voids.some(x => x.id === m.id)) return; burst((.18 + Math.random() * .2) * v, .12, 3000 + Math.random() * 3000); tone(1800 + Math.random() * 2600, .1, .07 * v, 'sawtooth', 400); }, i * 165 + Math.random() * 90);
  const o = roster.get(m.id); if (m.id !== me.id && !(o?.team >= 0 && o.team === me.team) && Math.hypot(me.pos.x - m.p[0], me.pos.z - m.p[2]) < m.r) banner('복마어주자', '계속 베입니다! 밖으로 도망치세요', 1.6);
}
function sukunaPop(m) {
  const p = new THREE.Vector3(...m.p), d = p.distanceTo(me.pos), v = 1 / (1 + d * .05), fire = m.n === 4, add = (geo, color, life, o = {}) => { const q = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, toneMapped: false, depthWrite: false })); q.position.copy(p); scene.add(q); fx.push({ m: q, life, max: life, ...o }); return q; };
  for (let i = 0; i < (fire ? 50 : 14); i++) add(sparkGeo, fire ? ['#ffe08a', '#ff7a1a', '#e02408'][i % 3] : i % 2 ? '#ffffff' : m.n === 6 ? '#ffe02a' : m.n === 5 ? '#20222c' : '#e0182c', fire ? 1 : .4, { v: new THREE.Vector3((Math.random() - .5) * (fire ? 20 : 8), Math.random() * (fire ? 12 : 5), (Math.random() - .5) * (fire ? 20 : 8)) }).scale.setScalar(fire ? 2 + Math.random() * 4 : 1.5);
  if (!fire) { burst(.3 * v, .15, 3500); return; }
  for (const [c, g, l] of [['#fff0a8', 3.2, .3], ['#ff9a20', 5.4, .5], ['#e03008', 7, .7]]) add(orbGeo, c, l, { grow: g });
  for (let i = 0; i < 46; i++) { const b = i * 2.4, r = Math.sqrt((i + .5) / 46) * 6.6, q = add(coneGeo, ['#ffcf40', '#ff7a14', '#e02a08'][i % 3], .8 + Math.random() * 1.2, { grow: 1.3 + Math.random() * 1.7 }); q.position.set(p.x + Math.cos(b) * r, .02, p.z + Math.sin(b) * r); q.scale.setScalar(.2); }
  flashLight.position.copy(p); flashLight.intensity = 260; burst(1 * v, 1.8, 1500); burst(.8 * v, 2.4, 380); tone(75, 1.6, 1 * v, 'triangle', 20); tone(45, 2, .8 * v, 'sine', 18); if (d < 22) shake = Math.max(shake, 1.5 * (1 - d / 22));
}
// 사당이 켜져 있는 동안 영역 안을 가르는 참격
function shrineCuts(v, dt) {
  if (staged) return; for (let n = dt * 70 + Math.random(); n >= 1; n--) { const b = Math.random() * 7, r = Math.sqrt(Math.random()) * v.r * .95, k = Math.random(), m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: k < .45 ? '#ffffff' : k < .75 ? '#120004' : '#ff2c3c', transparent: true, toneMapped: false })); m.position.set(v.g.position.x + Math.cos(b) * r, .3 + Math.random() * 3, v.g.position.z + Math.sin(b) * r); m.rotation.set((Math.random() - .5) * 2, Math.random() * 7, 0); m.scale.set(1.6, 1.6, 2.5 + Math.random() * 5); scene.add(m); fx.push({ m, life: .17, max: .17 }); }
}
function openVoid(m) { const g = m.k ? buildShrine(m.r) : buildVoid(m.r); g.rotation.y = m.yaw ?? 0; g.position.set(m.p[0], m.p[1], m.p[2]); g.scale.setScalar(.01); scene.add(g); $('whiteout').style.background = m.k ? '#e0142a' : ''; $('whiteout').animate([{ opacity: .75 }, { opacity: 0 }], 700); return { id: m.id, k: m.k, r: m.r, g, born: now(), until: now() + m.time }; }
function endVoid(v) { scene.remove(v.g); v.g.userData.free(); }
function moveVoids(dt) { for (let i = voids.length - 1; i >= 0; i--) { const v = voids[i], t = now(), left = v.until - t; if (left <= 0) { endVoid(v); voids.splice(i, 1); continue; } v.g.scale.setScalar(Math.max(.01, 1 - (1 - clamp((t - v.born) / .5, 0, 1)) ** 3)); v.g.userData.ball.rotation.y += dt * .12; if (v.k) shrineCuts(v, dt); for (const o of v.g.userData.mats) o.opacity = clamp(left / .4, 0, 1) * (o.userData.o ?? (o === v.g.userData.mats[1] ? .88 : 1)); } }
function moveSelf(dt) {
  if (moveScene(dt)) return; if (!selfA) return; const a = selfA; a.root.visible = mirror; if (!mirror) return;
  a.root.position.copy(me.pos); a.root.rotation.y = me.yaw; a.head.rotation.x = me.pitch * .8; a.arms.rotation.x = me.pitch; holdGun(a, me.w, W().model, skinKey(me.w)); liveForm(a, now(), dt);
  const v = Math.hypot(me.vel.x, me.vel.z); a.phase += v * dt * 2.1; const s = Math.sin(a.phase) * clamp(v / 5, 0, 1) * .8; a.legs[0].rotation.x = s; a.legs[1].rotation.x = -s;
  const o = new THREE.Vector3(me.pos.x, me.pos.y + 1.55, me.pos.z), f = new THREE.Vector3(-Math.sin(mirrorYaw), .06, -Math.cos(mirrorYaw)).normalize(); cam.position.copy(o).addScaledVector(f, Math.min(3.1, Math.max(.8, rayWall(o, f) - .3))); cam.lookAt(o.x, o.y - .1, o.z);
}

// ---------- 세계참 ----------
const cuts = [];
function buildCut(m) {
  const g = new THREE.Group(), born = now(), [hx, hz] = world.half, dx = -Math.sin(m.yaw), dz = -Math.cos(m.yaw), edge = (o, d, h) => Math.abs(d) < 1e-6 ? 1e9 : ((d > 0 ? h : -h) - o) / d, L = Math.max(2, Math.min(edge(m.p[0], dx, hx), edge(m.p[2], dz, hz)));
  g.position.set(m.p[0], 0, m.p[2]); g.rotation.y = m.yaw; scene.add(g);
  const add = (geo, color, opacity, glow) => { const o = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending })); o.userData.o = opacity; g.add(o); return o; };
  const line = (w, y, color, op, glow) => { const o = add(new THREE.BoxGeometry(w, .012, 1).translate(0, 0, -.5), color, op, glow); o.position.y = y; return o; };
  const moon = (back, wide) => { const s = new THREE.Shape(); s.moveTo(-1.6, -.6); s.quadraticCurveTo(5.2, 5, -1.6, 11); s.quadraticCurveTo(back, 5, -1.6, -.6); return new THREE.ExtrudeGeometry(s, { depth: wide, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -wide / 2).rotateY(Math.PI / 2); };
  const warn = line(.16, .03, '#ffffff', .8, true), glow = line(1.5, .03, '#8fa6ff', .5, true), scar = line(.5, .045, '#050507', .95), sheet = add(new THREE.BoxGeometry(.05, 10, 1).translate(0, 5, -.5), '#dfe6ff', .3, true);
  const front = [add(moon(1.3, .22), '#ffffff', 1), add(moon(.4, .8), '#9fb2ff', .4, true), add(moon(2.1, .3), '#08080c', .9)]; front[2].position.x = .0; front[2].scale.set(1, .97, 1);
  const parts = [glow, scar, sheet, ...front]; scar.renderOrder = 5; for (const p of parts) p.visible = false; let dust = 0;
  return {
    end() { scene.remove(g); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
    step() {
      const t = now() - born - m.wait; if (t < 0) { warn.scale.z = L * clamp(1 + t / m.wait * 1, .05, 1); warn.material.opacity = .4 + Math.random() * .5; return true; }
      const s = Math.min(L, t * m.speed), over = t - L / m.speed; warn.visible = false; for (const p of parts) p.visible = true; for (const p of [glow, scar, sheet]) p.scale.z = s;
      for (const f of front) { f.position.z = -s; f.visible = over < .12; } const k = clamp(1 - over / 2.2, 0, 1); scar.material.opacity = .95 * k; glow.material.opacity = .5 * k; sheet.material.opacity = .3 * clamp(1 - over / .5, 0, 1);
      if (over < 0 && now() > dust) { dust = now() + .03; for (let i = 0; i < 3; i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i % 2 ? '#ffffff' : '#6b655c', transparent: true })); q.scale.setScalar(2 + Math.random() * 4); q.position.set(m.p[0] + dx * s, .2, m.p[2] + dz * s); scene.add(q); fx.push({ m: q, life: .8, max: .8, v: new THREE.Vector3((Math.random() - .5) * 9, 2 + Math.random() * 7, (Math.random() - .5) * 9) }); } }
      return over < 2.2;
    }
  };
}
function moveCuts() { for (let i = cuts.length - 1; i >= 0; i--) if (!cuts[i].step()) { cuts[i].end(); cuts.splice(i, 1); } }

// ---------- 총알 효과 ----------
const fx = [], tracerGeo = new THREE.BoxGeometry(.025, .025, 1), sparkGeo = new THREE.BoxGeometry(.05, .05, .05), ringGeo = new THREE.RingGeometry(.8, 1, 28);
const flashLight = new THREE.PointLight('#ffc36b', 0, 9); scene.add(flashLight);
let shake = 0;
function trace(a, b, spark, model) {
  const d = a.distanceTo(b); if (d < .5) return;
  const m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: model === 'laser' ? '#4ff0e0' : '#ffe2a0', transparent: true, opacity: .8 })); if (model === 'laser') m.scale.set(2, 2, 1);
  m.position.lerpVectors(a, b, .5); m.lookAt(b); m.scale.z = d; scene.add(m); fx.push({ m, life: .07, max: .07 });
  if (spark) for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#e8d6a8', transparent: true })); s.position.copy(b); scene.add(s); fx.push({ m: s, life: .35, max: .35, v: new THREE.Vector3((Math.random() - .5) * 4, Math.random() * 4, (Math.random() - .5) * 4) }); }
}
// 튕겨 나가는 총알: 푸른 줄이 쏜 사람에게 돌아가고, 부딪힌 자리에 불꽃과 고리가 퍼진다
function bounce(p, to) {
  const add = (geo, color, life, o = {}) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.position.copy(p); scene.add(m); fx.push({ m, life, max: life, ...o }); return m; };
  const d = p.distanceTo(to); if (d > .5) { const m = add(tracerGeo, '#7df3ff', .28); m.position.lerpVectors(p, to, .5); m.lookAt(to); m.scale.set(2.6, 2.6, d); }
  add(ringGeo, '#9df6ff', .3, { grow: .7 }).lookAt(cam.position);
  const away = to.clone().sub(p).normalize(); for (let i = 0; i < 9; i++) add(sparkGeo, i % 3 ? '#ffe08a' : '#b8faff', .4, { v: away.clone().multiplyScalar(2 + Math.random() * 5).add(new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 4, (Math.random() - .5) * 6)) });
}
// 칼이 도는 자리에 남는 잔상. 칼 바로 뒤가 가장 밝다
function bladeTrail(r) {
  const g = new THREE.RingGeometry(r * .12, r, 40, 1, 0, 2.2), n = g.attributes.position, c = []; for (let i = 0; i < n.count; i++) { let a = Math.atan2(n.getY(i), n.getX(i)); if (a < -.01) a += Math.PI * 2; const k = Math.max(0, 1 - a / 2.2) ** 1.6; c.push(.35 * k, .9 * k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
}
const AXIS = new THREE.Vector3(0, 0, 1), FLAT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0)), whirl = a => new THREE.Quaternion().setFromAxisAngle(AXIS, -a).multiply(FLAT);
function flash(p) { flashLight.position.copy(p); flashLight.intensity = 22; }
function moveFx(dt) {
  flashLight.intensity *= Math.exp(-dt * 30);
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.life -= dt; if (f.life <= 0) { scene.remove(f.m); f.m.material.dispose(); fx.splice(i, 1); continue; }
    f.m.material.opacity = f.life / f.max; if (f.grow) f.m.scale.setScalar(f.grow * (1 - f.life / f.max * .8)); if (f.v) { f.v.y -= 12 * dt; f.m.position.addScaledVector(f.v, dt); }
  }
}

// ---------- 내 이동과 충돌 ----------
const R = .35, H = 1.8, STEP = .5;
const hits = (x, y, z) => world.solid.find(b => x + R > b.x0 && x - R < b.x1 && z + R > b.z0 && z - R < b.z1 && y + H > b.y0 && y < b.y1 - .001);
function slide(axis, d) {
  const p = me.pos, old = p[axis]; p[axis] += d; const b = hits(p.x, p.y, p.z); if (!b) return;
  const up = b.y1 - p.y;
  if (up <= STEP && me.vel.y <= .01 && !hits(p.x, b.y1, p.z)) { me.stepOff += up; p.y = b.y1; return; }
  p[axis] = old;
}
const joy = { f: 0, s: 0, run: false };  // 화면 왼쪽 조이스틱
function physics(dt) {
  const p = me.pos, can = me.alive && !ended && !typing() && !shopOpen && !frozen(), f = can ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) + joy.f : 0, s = can ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + joy.s : 0;
  const duck = can && keys.KeyC; me.wantSlide -= dt;
  if (can && me.wantSlide > 0 && me.ground && me.slide <= 0 && now() >= me.slideNext) { const v = Math.hypot(me.vel.x, me.vel.z); if (v > 6) { me.slide = .8; me.wantSlide = 0; me.sx = me.vel.x / v; me.sz = me.vel.z / v; burst(.3, .5, 1300); } }
  const run = !duck && (keys.ShiftLeft || keys.ShiftRight || joy.run) && f > 0 && !mouseR && !mouseL, sp = (duck ? 2.8 : run ? 8 : mouseR && inMatch() && W().kind === 'gun' ? 3.4 : 5.5) * (inMatch() ? W().slow : 1), l = Math.max(1, Math.hypot(f, s));
  const sy = Math.sin(me.yaw), cy = Math.cos(me.yaw), sliding = me.slide > 0, sv = (5 + 6.5 * me.slide / .8) * (inMatch() ? W().slow : 1), tx = sliding ? me.sx * sv : (-sy * f + cy * s) / l * sp, tz = sliding ? me.sz * sv : (-cy * f - sy * s) / l * sp, k = 1 - Math.exp(-dt * (sliding ? 20 : me.ground ? 14 : 4));
  if (sliding) { me.slide -= dt; if (!can || me.slide <= 0 || keys.Space) { me.slide = 0; me.slideNext = now() + .5; } }
  me.lowOn = me.slide > 0 || !!duck; me.low += ((me.lowOn ? 1 : 0) - me.low) * Math.min(1, dt * 14);
  me.run = run; me.vel.x += (tx - me.vel.x) * k; me.vel.z += (tz - me.vel.z) * k;
  if (can && keys.Space && me.ground) { me.vel.y = 7; me.ground = false; }
  me.vel.y -= 20 * dt; slide('x', me.vel.x * dt); slide('z', me.vel.z * dt); if (shoved) { if (now() > shoved.until || !me.alive) shoved = null; else { slide('x', shoved.x * dt); slide('z', shoved.z * dt); } }
  p.y += me.vel.y * dt; const b = hits(p.x, p.y, p.z), was = me.ground; me.ground = false;
  if (b) { if (me.vel.y <= 0) { p.y = b.y1; me.ground = true; } else p.y = b.y0 - H - .001; me.vel.y = 0; }
  if (p.y <= 0) { p.y = 0; me.vel.y = 0; me.ground = true; }
  if (!was && me.ground) burst(.12, .08, 500);
  p.x = clamp(p.x, -world.half[0] + R, world.half[0] - R); p.z = clamp(p.z, -world.half[1] + R, world.half[1] - R);
}

// ---------- 내 무기 ----------
const guns = {};
const gunOf = w => { const k = w + '|' + (skinKey(w) ?? ''); if (!guns[k]) { guns[k] = buildGun(WEAPONS[w].model, skinKey(w)); guns[k].scale.setScalar(WEAPONS[w].kind === 'nade' ? .8 : .82); gunScene.add(guns[k]); } return guns[k]; };
const nadeMesh = new Map(), orbGeo = new THREE.SphereGeometry(1, 24, 16);
// 보라 구슬: 밝은 속, 보랏빛 겉, 도는 고리
function buildOrb() {
  const g = new THREE.Group(), add = (geo, color, opacity, s) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: opacity === 1, blending: opacity === 1 ? THREE.NormalBlending : THREE.AdditiveBlending, side: THREE.DoubleSide })); m.scale.setScalar(s); g.add(m); return m; };
  add(orbGeo, '#7a12a6', 1, .27); add(orbGeo, '#5c0f9a', .3, .37); add(orbGeo, '#4a0c86', .25, .48); add(ringGeo, '#7a45e0', .5, .5).rotation.x = 1.2; add(ringGeo, '#6a35d8', .4, .42).rotation.y = 1.1; return g;
}
function moveNades(dt) {
  const seen = new Set(); for (const [id, x, y, z, orb, yaw, pitch] of snap?.nades ?? []) { seen.add(id); let n = nadeMesh.get(id);
    if (orb > 5) {  // 참격과 푸가
      if (!n) { n = new THREE.Group(); n.add(orb === 9 ? buildNue() : orb === 7 ? buildFuga() : buildCleave()); n.rotation.order = 'YXZ'; n.position.set(x, y, z); n.visible = !staged; scene.add(n); nadeMesh.set(id, n); }
      n.position.lerp(new THREE.Vector3(x, y, z), 1 - Math.exp(-dt * 25)); n.rotation.set(pitch, yaw, 0); const o = n.children[0];
      if (orb === 9) { flapNue(o, now()); o.rotation.x = .6; const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: '#ffe94a', transparent: true, toneMapped: false })); q.position.copy(n.position); scene.add(q); fx.push({ m: q, life: .35, max: .35, v: new THREE.Vector3((Math.random() - .5) * 6, Math.random() * 3, (Math.random() - .5) * 6) }); } else if (orb !== 7) o.rotation.set(.3, 0, id % 2 ? .55 : -.55); else { flicker(o, now()); o.scale.setScalar(1.25); for (let i = 0; i < 2; i++) { const q = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: i ? '#ff6a14' : '#ffd04a', transparent: true, toneMapped: false })); q.scale.setScalar(2 + Math.random() * 3); q.position.copy(n.position); scene.add(q); fx.push({ m: q, life: .5, max: .5, v: new THREE.Vector3((Math.random() - .5) * 3, 2 + Math.random() * 2, (Math.random() - .5) * 3) }); } }
      continue;
    }
    if (orb > 2) { if (!n) { n = buildEnergy(orb - 3); n.userData.born = now(); n.position.set(x, y, z); n.visible = !staged; scene.add(n); nadeMesh.set(id, n); } n.position.lerp(new THREE.Vector3(x, y, z), 1 - Math.exp(-dt * 25)); spinEnergy(n, dt); const age = now() - n.userData.born; n.scale.setScalar(orb === 5 ? Math.min(2, .5 + age * 6) : orb === 3 ? .6 + Math.sin(age * 18) * .05 : .42); continue; } if (!n) { n = orb ? buildOrb() : buildGun('nade'); if (!orb) n.scale.setScalar(1.6); n.userData.born = now(); n.position.set(x, y, z); scene.add(n); nadeMesh.set(id, n); } n.position.lerp(new THREE.Vector3(x, y, z), 1 - Math.exp(-dt * 25)); n.rotation.x += dt * (orb === 2 ? 4 : 8); if (orb === 2) n.scale.setScalar(Math.min(4.6, 1 + (now() - n.userData.born) * 11)); }
  for (const [id, n] of nadeMesh) if (!seen.has(id)) { scene.remove(n); nadeMesh.delete(id); }
}
const muzzle = new THREE.Mesh(new THREE.OctahedronGeometry(.05), new THREE.MeshBasicMaterial({ color: '#ffd98a' })); gunScene.add(muzzle); let muzzleT = 0, swap = 0;
function setWeapon(w) { if (w === undefined || w === me.w || !WEAPONS[w] || !inMatch()) return; me.w = w; reloadEnd = 0; swap = 1; if (WEAPONS[w].skill && mouseR) { mouseR = false; $('baim')?.classList.remove('on'); } nextFire = Math.max(nextFire, now() + .3); tone(300, .05, .12, 'square'); sendState(); }
const guarding = () => now() < parryUntil && me.alive && W()?.skill === 'parry';
let askedAt = 0;
function useGojo(n) {
  if (!gojoOn() || (n === 1 && skuna() && !meg()) || !me.alive || ended || frozen() || (kind === 'duel' && snap?.phase !== 'fight') || now() < gcool[n] || (gcast && now() < gcast.until)) return;
  if (!ART(W())) setWeapon(prof.load[2]); sendState(); send({ t: 'k', n });
}
function useSkill(draw) {
  if (gojoOn()) { useGojo(2); return; } if (now() < stunUntil) return;
  if (draw && inMatch() && !W()?.skill) setWeapon(slots().find(w => WEAPONS[w].skill));  // F는 다른 무기를 들고 있어도 카타나를 뽑으며 쓴다
  if (!W()?.skill || !inMatch() || !me.alive || ended || (kind === 'duel' && snap?.phase !== 'fight') || now() < parryAt) return; parryAt = now() + .4; sendState(); send({ t: 'k' });
  const at = askedAt = now(); setTimeout(() => { if (askedAt === at && parryUntil < at && blastSeen < at && me.alive && inMatch() && !ended && (kind !== 'duel' || snap?.phase === 'fight')) notice('스킬이 안 됐어요. 방을 연 사람이 새로고침해야 할 수 있어요'); }, 1500);
}  // 진짜 시간은 서버의 답(parry)으로 맞춘다
function reload() { if (!inMatch() || !me.alive || W().kind !== 'gun' || reloadEnd || ammo[me.w] >= WEAPONS[me.w].mag) return; reloadEnd = now() + WEAPONS[me.w].reload; send({ t: 'r' }); tone(240, .06, .15, 'square'); }
function rayWall(o, d) {
  let best = d.y < 0 ? -o.y / d.y : 120;
  for (const b of world.solid) {
    let t0 = 0, t1 = best;
    for (const [k, a, c] of [['x', b.x0, b.x1], ['y', b.y0, b.y1], ['z', b.z0, b.z1]]) { const i = 1 / (d[k] || 1e-9); let u = (a - o[k]) * i, v = (c - o[k]) * i; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
    if (t0 < t1 && t0 < best) best = t0;
  }
  return Math.min(best, 120);
}
let fired = false;
function shoot() {
  const t = now(), w = WEAPONS[me.w];
  if (reloadEnd && t >= reloadEnd) { reloadEnd = 0; ammo[me.w] = w.mag; tone(420, .06, .15, 'square'); }
  if (!inMatch() || !me.alive || ended || (kind === 'duel' && snap?.phase !== 'fight') || frozen() || (gcast && t < gcast.until) || !mouseL || reloadEnd || t < nextFire) return;
  if (ammo[me.w] <= 0) { reload(); return; }
  if (!w.auto && fired) return;
  fired = true; if (w.kind !== 'melee') ammo[me.w]--; nextFire = Math.max(nextFire, t - .02) + w.rate; sendState();
  const eye = new THREE.Vector3(me.pos.x, me.pos.y + 1.62 - me.low * .5, me.pos.z), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(me.pitch, me.yaw, 0, 'YXZ'));
  const air = me.ground ? 1 : 2.2, sp = w.pellets > 1 ? w.spread * (1 - ads * .25) : (w.spread * (1 - ads * (w.scope ? 1 : .75)) + (w.auto ? bloom * w.spread * 1.3 : 0)) * air;
  const dirs = [], from = new THREE.Vector3(.1 * (1 - ads), -.12, -.6).applyQuaternion(q).add(eye);
  for (let i = 0; i < w.pellets; i++) {
    const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * sp, d = new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, -1).normalize().applyQuaternion(q);
    dirs.push([+d.x.toFixed(5), +d.y.toFixed(5), +d.z.toFixed(5)]); if (w.kind === 'gun') trace(from, eye.clone().addScaledVector(d, rayWall(eye, d)), true, w.model);
  }
  send({ t: 'f', w: me.w, o: eye.toArray().map(v => +v.toFixed(3)), d: dirs, at: +(t + clock - DELAY()).toFixed(4) });
  gunSound(me.w); kick = 1; punchSide = -punchSide; if (w.kind !== 'gun') return; flash(from); muzzleT = .04; bloom = Math.min(1, bloom + .16);
  me.pitch = clamp(me.pitch + w.kick, -1.55, 1.55); me.yaw += (Math.random() - .5) * w.kick * .8;
  if (ammo[me.w] === 0) setTimeout(() => { if (ammo[me.w] === 0) reload(); }, 150);
}
// 내 화면의 반사: 칼을 앞으로 뻗어 바람개비처럼 돌리고, 총알을 튕길 때마다 밀려났다가 돌아온다
let trail = null; const fan = new THREE.Vector3();
function drawParry(g, dt, sw) {
  const on = guarding(); parryMix = clamp(parryMix + (on ? dt * 11 : -dt * 6), 0, 1); parryHit = Math.max(0, parryHit - dt * 6); if (!trail) { trail = bladeTrail(.5); gunScene.add(trail); }
  if (parryMix <= 0) return; bladeSpin += dt * (on ? 21 : 9); const k = parryMix * parryMix * (3 - 2 * parryMix) * (1 - Math.min(1, sw));
  fan.set(.03 + parryHit * .05, -.16 - parryHit * .03, -1.15 + parryHit * .2); g.position.lerp(fan, k); g.quaternion.slerp(whirl(bladeSpin), k);
  trail.visible = k > .05; trail.position.copy(g.position); trail.rotation.z = Math.PI - bladeSpin; trail.material.opacity = k * (.3 + parryHit * .45);
}
// 내 화면의 주먹: 좌우로 번갈아 지르고, 무라사키 때는 왼손의 아오와 오른손의 아카가 가운데서 합쳐진다
let lefty = null, balls = null, leftOf = '', bolt = null;
// 푸가: 왼손을 앞으로 뻗고 오른손을 당기면 그 사이에 불꽃 화살이 생긴다
function drawFuga(g, c, t, ax) {
  const q = (t - c.at) / (c.until - c.at), k = q > 1 ? Math.max(0, 1 - (q - 1) * 3.5) : Math.min(1, q * 4); if (!bolt) { bolt = new THREE.Group(); bolt.add(buildFuga()); gunScene.add(bolt); }
  lefty.position.lerp(new THREE.Vector3(-.17 * ax, -.15, -.95), k); lefty.rotation.set(.1, -.1, .2); g.position.lerp(new THREE.Vector3(.27 * ax, -.17, -.5 - (q > 1 ? .4 : 0)), k); g.rotation.set(.1, .25, -.5);
  bolt.visible = q < 1; bolt.position.set(.03 * ax, -.09, -.98); bolt.rotation.set(.3, .75, 0); bolt.children[0].scale.setScalar(.05 + .27 * Math.min(1, q * 1.3)); flicker(bolt.children[0], t);
}
function drawFists(g, dt, t, sw) {
  if (leftOf !== W().model) { if (lefty) gunScene.remove(lefty); leftOf = W().model; lefty = buildGun(leftOf); lefty.scale.set(-.82, .82, .82); balls ??= [0, 1, 2].map(n => { const o = buildEnergy(n); gunScene.add(o); return o; }); gunScene.add(lefty); }
  const ax = Math.min(1, gunCam.aspect / 1.25), c = gcast && t < gcast.until + .35 && gcast.n === 2 && !skuna() ? gcast : null, q = c ? (t - c.at) / (c.until - c.at) : 0, k = mergeAt(q), bob = Math.sin(t * 9) * Math.hypot(me.vel.x, me.vel.z) * .002 * (me.ground ? 1 : 0); lefty.visible = true;
  for (const [o, s] of [[g, 1], [lefty, -1]]) {
    const hit = punchSide === s ? sw : 0; o.position.set(s * (.25 - hit * .2) * ax, -.23 + bob * s + hit * .11 - swap * .3, -.56 - hit * .3); o.rotation.set(.12 + hit * .1, s * (.14 + hit * .2), s * (-.2 + hit * .5));
    if (c) { const up = Math.min(1, q * 5), out = q > 1 ? Math.max(0, 1 - (q - 1) * 3.5) : 0; o.position.lerp(new THREE.Vector3(s * (.42 - k * .27) * ax, -.22 + k * .03, -.74 - out * .22), q > 1 ? out : up); o.rotation.set(.45, s * (.05 + k * .35), s * -.35); }
  }
  if (meg() && gcast?.n === 2 && t < gcast.until + .3) {  // 두 주먹을 맞댄다
    const q = (t - gcast.at) / (gcast.until - gcast.at), k = q > 1 ? Math.max(0, 1 - (q - 1) * 5) : Math.min(1, q * 5), j = Math.sin(t * 40) * .004 * k; for (const [o, s] of [[g, 1], [lefty, -1]]) { o.position.lerp(new THREE.Vector3(s * .062 * ax + j, -.13 + j, -.78), k); o.rotation.set(.3, s * (.14 + k * .75), s * (-.2 - k * .2)); }
  } else if (skuna() && gcast?.n === 2 && t < gcast.until + .35) drawFuga(g, gcast, t, ax);
  if (!c || q >= 1) return; const x = .46 * (1 - k) * ax, a = t * 9, s = .1 * Math.min(1, q * 4) * (1 + k * .25);
  balls[0].visible = balls[1].visible = q < .8; balls[2].visible = q > .7; balls[0].position.set(-x + Math.cos(a) * .015, .03 + Math.sin(a) * .015, -1.1); balls[1].position.set(x - Math.cos(a) * .015, .03 - Math.sin(a) * .015, -1.1); balls[2].position.set(0, .03, -1.1); balls[0].scale.setScalar(s); balls[1].scale.setScalar(s); balls[2].scale.setScalar(.05 + Math.max(0, q - .7) * .75); for (const o of balls) spinEnergy(o, dt);
}
function drawGun(dt, t) {
  if (bolt) bolt.visible = false; if (lefty) { lefty.visible = false; for (const o of balls) o.visible = false; }
  if (trail) trail.visible = false; if (W()?.skill !== 'parry') parryMix = 0;
  for (const k in guns) guns[k].visible = false; muzzle.visible = false; const w = W(), i = me.w; if (!w) return;
  const aim = mouseR && inMatch() && me.alive && !reloadEnd && w.kind === 'gun' ? 1 : 0; ads += (aim - ads) * Math.min(1, dt * 14);
  kick *= Math.exp(-dt * 13); bloom = Math.max(0, bloom - dt * 1.6); swap = Math.max(0, swap - dt * 3.5); muzzleT -= dt;
  const scoped = w.scope && ads > .85; $('scope').hidden = !scoped;
  const fov = 75 - ads * (w.scope ? 55 : w.pellets > 1 ? 10 : 22) + (me.slide > 0 ? 9 : me.run ? 4 : 0); if (Math.abs(fov - cam.fov) > .05) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 18); cam.updateProjectionMatrix(); }
  const v = Math.hypot(me.vel.x, me.vel.z), bob = me.ground ? v * .0022 * (1 - ads) : 0, rl = reloadEnd ? Math.sin(clamp(1 - (reloadEnd - t) / w.reload, 0, 1) * Math.PI) : 0;
  if (!inMatch() || !me.alive || scoped || cine()) return;
  const g = gunOf(i), sw = Math.sin(Math.min(1, kick) * Math.PI); g.visible = w.kind !== 'nade' || ammo[i] > 0;
  g.position.set(.2 * (1 - ads) + Math.sin(t * 9) * bob, -.21 + ads * (.21 - g.userData.sight * .82) + Math.abs(Math.cos(t * 9)) * bob - swap * .3 - rl * .13, -.6 + kick * .07 - ads * .1);
  g.rotation.set(kick * .07 - rl * .7 - swap * .8, me.run ? .45 : 0, rl * .5 + (me.slide > 0 ? .28 : 0));
  if (ART(w)) drawFists(g, dt, t, sw);
  else if (w.kind === 'melee') { g.position.x -= sw * .28; g.position.z -= sw * .14; g.position.y += .06; g.rotation.set(.5 - sw * .5, .25 + sw * 1.0, -.35 - sw * .8); if (w.skill === 'parry') drawParry(g, dt, sw); }
  else if (w.kind === 'nade') { g.position.z -= sw * .2; g.position.y += sw * .2; }
  if (muzzleT > 0 && w.kind === 'gun') { muzzle.visible = true; muzzle.position.set(0, .015, g.userData.tip * .82).applyEuler(g.rotation).add(g.position); muzzle.scale.setScalar(.8 + Math.random()); }
}

// ---------- HUD ----------
let bannerUntil = 0;
function banner(a, b, t = 0) { const e = $('banner'); if (e.children[0].textContent !== a) e.children[0].textContent = a; if (e.children[1].textContent !== b) e.children[1].textContent = b; e.classList.add('on'); bannerUntil = now() + t; }
const text = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
let lastCount = -1, slotKey = '';
const GKEY = ['Q', 'E', touch ? '' : '우클릭', 'R'], GNAME = ['아오', '아카', '무라사키', '영역전개'], SNAME = ['참격', '', '푸가', '영역전개'], MNAME = ['누에', '세계참', '마허라 소환', '영역전개'], GBTN = ['bblue', 'bred', 'baim', 'bdom'];
function skillText() { if (!W()?.skill) return ''; if (ART(W())) return 'gojo' + gcool.map(c => Math.max(0, Math.ceil(c - now()))).join(); const l = Math.ceil(parryAt - now()); if (W().skill === 'world') return l > 0 ? `세계참 ${l}초` : touch ? '세계참 준비됨' : '우클릭: 세계참'; if (W().skill === 'blast') return l > 0 ? `거대 구슬 ${l}초` : touch ? '거대 구슬 준비됨' : '우클릭: 거대 구슬'; return guarding() ? (parryCount ? `반사! x${parryCount}` : '반사 중!') : l > 0 ? `반사 ${l}초` : touch ? '반사 준비됨' : '우클릭: 반사'; }
function hud(t) {
  const m = inMatch(); $('life').hidden = $('gun').hidden = !m; $('cross').hidden = m && (ads > .6 || !me.alive || ended);
  $('cross').style.setProperty('--g', (m ? 6 + bloom * 12 + (W().pellets > 1 ? 14 : 0) + Math.hypot(me.vel.x, me.vel.z) * .8 : 6) + 'px');
  document.body.classList.toggle('match', m); document.body.classList.toggle('parry', m && guarding()); document.body.classList.toggle('sukuna', m && skuna() && !meg()); document.body.classList.toggle('meguna', m && meg()); if (touch) { const k = m && (gojoOn() ? 'gojo' : W().skill), l = Math.ceil((k === 'gojo' ? gcool[2] : parryAt) - t); document.body.classList.toggle('gojo', k === 'gojo'); if (k === 'gojo') for (const n of [0, 1, 3]) { const s = Math.ceil(gcool[n] - t); text(GBTN[n], s > 0 ? String(s) : [meg() ? '누에' : skuna() ? '참격' : '아오', meg() ? '세계참' : '아카', '', '영역'][n]); $(GBTN[n]).classList.toggle('wait', s > 0); } text('baim', !k ? '조준' : l > 0 && !guarding() ? String(l) : k === 'gojo' ? (meg() ? '마허라' : skuna() ? '푸가' : '무라\n사키') : k === 'world' ? '세계참' : k === 'blast' ? '구슬' : '반사'); $('baim').classList.toggle('skill', !!k && l <= 0); $('baim').classList.toggle('blast', k === 'blast' || k === 'gojo'); $('baim').classList.toggle('world', k === 'world'); } text('hint', m || touch ? '' : nearShop() ? 'E를 눌러 상점 열기' : 'B 상점 · P 파티 · Enter 채팅 · Esc 메뉴' + (myForm() ? ' · V 내 모습' : '')); $('hint').className = !m && nearShop() ? 'big' : '';
  if (!snap) return;
  if (m) {
    const hp = Math.max(0, me.hp); text('hp', String(hp)); $('life').querySelector('i').style.width = hp / maxHp() * 100 + '%'; $('life').className = hp <= 30 ? 'low' : '';
    const key = me.w + '|' + ammo.join() + '|' + !!reloadEnd + Math.ceil(Math.max(0, nadeUntil - t)) + '|' + skillText();
    if (key !== slotKey) {
      slotKey = key; const a = $('ammo'), w = W(); a.classList.toggle('skill', !!w.skill); a.classList.toggle('blast', w.skill === 'blast'); a.classList.toggle('world', w.skill === 'world'); a.textContent = w.skill ? skillText() : w.kind === 'melee' ? '' : reloadEnd ? '재장전' : ammo[me.w]; a.classList.toggle('four', ART(w)); if (ART(w)) a.replaceChildren(...(touch ? [] : (meg() ? MNAME : skuna() ? SNAME : GNAME).map((n, i) => { if (!n) return ''; const s = Math.ceil(gcool[i] - t), e = document.createElement('span'), b = document.createElement('b'); b.textContent = GKEY[i]; e.className = 'g' + i + (s > 0 ? ' wait' : ''); e.append(b, s > 0 ? `${n} ${s}` : n); return e; }))); if (!reloadEnd && w.kind === 'gun') { const s = document.createElement('small'); s.textContent = ' / ' + w.mag; a.append(s); }
      $('slots').replaceChildren(...slots().map((x, i) => { const s = document.createElement('span'); s.dataset.w = x; s.textContent = `${touch ? '' : i + 1 + ' '}${WEAPONS[x].name}${WEAPONS[x].kind === 'nade' ? ' ' + ammo[x] + (nadeUntil > t ? `  충전 ${Math.ceil(nadeUntil - t)}초` : '') : ''}`; if (x === me.w) s.className = 'on'; return s; }));
    }
    const s = Math.ceil(snap.left ?? 0), clk = `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`, mine = roster.get(me.id);
    const span = (x, c, tag = 'span') => { const e = document.createElement(tag); e.textContent = x; if (c) e.className = c; return e; };
    const foe = [...roster.values()].find(p => p.id !== me.id && !p.pet), topKey = room + clk + snap.score + (mine?.k ?? 0) + snap.round + (mine?.rw ?? 0) + (foe?.rw ?? 0) + (foe?.name ?? '');
    if ($('top').dataset.k !== topKey) {
      $('top').dataset.k = topKey;
      if (kind === 'duel') $('top').replaceChildren(span(`나 ${mine?.rw ?? 0}`, 't1'), span(`라운드 ${snap.round}/${limits.rounds}`, '', 'small'), span(clk), span(`${foe?.rw ?? 0} ${foe?.name ?? ''}`, 't0'));
      else if (room === 'team') $('top').replaceChildren(span(`레드 ${snap.score[0]}`, 't0'), span(clk), span(`${snap.score[1]} 블루`, 't1'));
      else { const best = Math.max(0, ...[...roster.values()].map(p => p.k)); $('top').replaceChildren(span(`내 킬 ${mine?.k ?? 0}`, '', 'small'), span(clk), span(`1위 ${best}`, '', 'small')); }
    }
    if (kind === 'duel' && !ended) {
      if (snap.phase === 'ready') { const n = Math.max(1, Math.ceil(snap.left)); banner(String(n), `라운드 ${snap.round} · 상대 ${foe?.name ?? ''}`, .1); if (n !== lastCount) tone(520, .1, .2, 'triangle'); lastCount = n; roundMsg = null; }
      else if (snap.phase === 'over') banner(roundMsg ?? '', `${mine?.rw ?? 0} 대 ${foe?.rw ?? 0}`, .1);
      else if (lastCount > 0) { lastCount = -1; banner('시작!', '', .7); tone(1040, .25, .25, 'triangle'); }
    } else if (!me.alive && !ended) banner(`${Math.max(1, Math.ceil(respawnAt - t))}`, me.self ? '자기 수류탄에 당했습니다' : `${me.killer ?? ''}에게 처치당했습니다`, .1);
  } else {
    if ($('top').dataset.k !== 'lobby' + roster.size) { $('top').dataset.k = 'lobby' + roster.size; $('top').textContent = link.pub ? `공개 로비 ${link.pub} · ${roster.size}명` : `로비 ${roster.size}명` + (link.code ? ` · 방 코드 ${link.code}` : ''); }
    const pi = world.pads.findIndex(q => Math.hypot(me.pos.x - q.x, me.pos.z - q.z) < q.r), p = snap.pads?.[pi];
    if (p) {
      const n = Math.ceil(p.left), nm = MODES[world.pads[pi].mode].name;
      if (p.left >= 0) { banner(String(Math.max(1, n)), `${nm} ${p.live === 'play' ? '참가' : '시작'}까지 · 발판 위 ${p.n}명 · 내려오면 취소`, .1); if (n !== lastCount) tone(n <= 1 ? 880 : 520, .1, .2, 'triangle'); lastCount = n; }
      else banner(nm, p.live === 'end' ? '경기 정리 중입니다. 잠시만 기다리세요' : p.n < p.need && p.live === 'idle' ? `다른 플레이어를 기다리는 중 · ${p.n}/${p.need}명` : '자리가 가득 찼습니다', .1);
    } else lastCount = -1;
  }
  if (t > bannerUntil) $('banner').classList.remove('on');
}
function drawPads(t) {
  if (room !== 'lobby' && room !== 'title') return;
  worlds.lobby.pads.forEach((p, i) => {
    const s = snap?.pads?.[i], M = MODES[p.mode], cnt = s && s.left >= 0 ? Math.max(1, Math.ceil(s.left)) : 0;
    const wait = s && s.live === 'idle' && s.n && s.n < s.need, sub = !s ? M.sub : wait ? `상대 기다리는 중 ${s.n}/${s.need}` : cnt ? `발판 위 ${s.n}명` : s.live === 'play' ? `진행 중 ${s.inside}명 · 올라가면 참가` : s.live === 'end' ? '경기 정리 중' : M.sub;
    p.sign.userData.draw(cnt + sub, (g, w, h) => {
      g.textAlign = 'center'; g.fillStyle = 'rgba(20,27,25,.9)'; g.fillRect(0, 0, w, h); g.fillStyle = M.color; g.fillRect(0, 0, w, 12);
      g.font = `900 ${cnt ? 128 : 74}px ${FONT}`; g.fillText(cnt || M.name, w / 2, cnt ? 150 : 135, w - 40); g.fillStyle = '#f3efe6'; g.font = `700 36px ${FONT}`; g.fillText(sub, w / 2, 212, w - 30);
    });
    const hot = s?.n ? 1 : 0; p.beam.material.uniforms.a.value = hot ? .55 + Math.sin(t * 8) * .15 : .28; p.disc.material.emissiveIntensity = hot ? .9 : .35;
  });
}
function drawBoard(title) {
  const b = $('board'); title ??= b.dataset.title || '점수판'; if (ended) b.dataset.title = title; else delete b.dataset.title;
  const h = document.createElement('h2'), tb = document.createElement('table'); h.textContent = title;
  const row = (cells, tag, cls) => { const r = document.createElement('tr'); if (cls) r.className = cls; cells.forEach(c => { const d = document.createElement(tag); d.textContent = c; r.append(d); }); tb.append(r); return r; };
  const du = kind === 'duel'; row(du ? ['이름', '라운드', '킬'] : ['이름', '킬', '데스'], 'th');
  for (const p of [...roster.values()].filter(p => !p.pet).sort((a, c) => (a.team - c.team) || c.rw - a.rw || c.k - a.k || a.d - c.d)) { const r = row(du ? [p.name, p.rw, p.k] : [p.name, p.k, p.d], 'td', p.id === me.id ? 'me' : ''); if (p.team >= 0) r.firstChild.className = 't' + p.team; }
  b.replaceChildren(h, tb);
}

// ---------- 상점 ----------
const nearShop = () => { const s = mapData.lobby.shop; return Math.hypot(me.pos.x - s.x, me.pos.z - s.z) < s.r + .6; };
function openShop() { if (room !== 'lobby' || shopOpen) return; shopOpen = true; panel = 'shop'; release(); $('shop').hidden = false; $('pause').hidden = true; drawShop(); document.exitPointerLock?.(); }
function closeShop(relock) { if (!shopOpen) return; shopOpen = false; $('shop').hidden = $('party').hidden = $('reel').hidden = true; if (relock) lock(); }
let tab = 'gun';
function drawShop() {
  text('shopiron', '철 ' + prof.iron.toLocaleString());
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
  document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === tab));
  if (tab === 'case' || tab === 'skin') { $('goods').className = tab; (tab === 'case' ? drawCases : drawSkins)(el); return; }
  $('goods').className = ''; text('shoptip', tab === 'gun' ? '총은 한 자루만 장착할 수 있습니다. 철은 처치, 라운드 승리, 경기 승리로 얻습니다.' : '철은 처치, 라운드 승리, 경기 승리로 얻습니다. 어려운 상대일수록 많이 줍니다.');
  const list = WEAPONS.map((w, i) => ({ ...gear(i), i })).filter(w => w.kind === tab).sort((a, b) => a.price - b.price);
  const y = $('goods').scrollTop;
  $('goods').replaceChildren(...list.map(w => {
    const own = prof.owned.includes(w.i), at = prof.load.indexOf(w.i), c = el('article', at >= 0 ? 'eq' : ''), img = el('img'); img.src = icon(w.model, skinKey(w.i)); img.alt = '';
    const stats = el('dl'), st = (n, v, f) => { const d = el('dd'), b = el('i'); b.style.width = clamp(f, .04, 1) * 100 + '%'; d.append(b); d.title = String(v); stats.append(el('dt', '', n), d, el('dd', 'v', v)); };
    st('피해', w.pellets > 1 ? `${w.dmg}×${w.pellets}` : w.dmg, w.dmg * w.pellets / (w.kind === 'nade' ? 160 : 115));
    if (w.kind === 'gun') { st('연사', `${Math.round(60 / w.rate)}/분`, .07 / w.rate); st('탄창', w.mag, w.mag / 50); } else if (w.kind === 'melee') { st('길이', w.range + 'm', w.range / 3.2); st('속도', (1 / w.rate).toFixed(1) + '/초', .25 / w.rate); } else { st('범위', w.range + 'm', w.range / 8); st('개수', w.mag, w.mag / 3); st('충전', w.reload + '초', w.reload / 60); }
    const act = el('div', 'act'), btn = (x, f, dis, cls) => { const b = el('button', cls, x); b.type = 'button'; b.disabled = !!dis; b.onclick = f; act.append(b); };
    const bar = w.only && roster.get(me.id)?.name !== w.only; if (bar) btn(`닉네임이 ${w.only}일 때만`, () => {}, true); else if (!own) btn(prof.iron >= w.price ? `철 ${w.price.toLocaleString()}로 사기` : `철 ${w.price.toLocaleString()} (${(w.price - prof.iron).toLocaleString()} 부족)`, () => send({ t: 'buy', w: w.i }), prof.iron < w.price, 'buy');
    else btn(at >= 0 ? '장착 중' : '장착', () => send({ t: 'equip', w: w.i }), at >= 0);
    const h = el('h3', '', w.name); if (w.cls) h.append(el('small', '', w.cls)); c.append(img, h, el('p', '', w.desc), stats, act); return c;
  })); $('goods').scrollTop = y;
}
document.querySelectorAll('#tabs button').forEach(b => { b.onclick = () => { tab = b.dataset.k; $('goods').scrollTop = 0; drawShop(); }; });
$('shopclose').onclick = $('partyclose').onclick = () => closeShop(true);

// ---------- 스킨과 케이스 ----------
let skinW = -1;
function drawSkins(el) {
  const have = prof.owned.filter(w => WEAPONS[w].kind !== 'nade' && !WEAPONS[w].only); if (!have.includes(skinW)) skinW = prof.load[0];
  const chips = el('div', 'chips'), y = $('goods').scrollTop;
  for (const w of have) { const b = el('button', '', WEAPONS[w].name); b.type = 'button'; b.setAttribute('aria-pressed', w === skinW); b.onclick = () => { skinW = w; drawShop(); }; chips.append(b); }
  const card = (s, i) => {
    const own = i < 0 || prof.skins.includes(i), on = (prof.skin[skinW] ?? -1) === i, c = el('article', (on ? 'eq' : '') + (own ? '' : ' lock')), img = el('img'), b = el('button', '', on ? '적용 중' : own ? '적용' : '케이스에서 획득');
    img.src = icon(WEAPONS[skinW].model, s?.key); img.alt = ''; c.style.setProperty('--r', s ? RARE[s.rare] : '#8f989c'); b.type = 'button'; b.disabled = on || !own; b.onclick = () => send({ t: 'skin', w: skinW, s: i });
    c.append(img, el('h3', '', s ? s.name : '기본'), el('p', 'rare', s ? limits.rares[s.rare] + (s.buff ? ' · ' + s.buff.note : '') : '스킨 없음'), b); return c;
  };
  const order = limits.skins.map((s, i) => [s, i]).filter(([s]) => s.only === undefined || s.only === skinW).sort((a, b) => prof.skins.includes(b[1]) - prof.skins.includes(a[1]) || b[0].rare - a[0].rare);
  $('goods').replaceChildren(chips, card(null, -1), ...order.map(([s, i]) => card(s, i))); $('goods').scrollTop = y;
}
let opening = false, lastCase = 0;
function drawCases(el) {
  $('goods').replaceChildren(...limits.cases.map((c, i) => {
    const a = el('article'), box = el('div', 'box' + i), odds = el('ul'), b = el('button', 'buy', prof.iron >= c.price ? `철 ${c.price}로 열기` : `철 ${c.price} (${c.price - prof.iron} 부족)`);
    c.odds.forEach((p, r) => { const l = el('li'); l.style.setProperty('--r', RARE[r]); l.append(el('span', '', limits.rares[r]), el('b', '', p + '%')); odds.append(l); });
    b.type = 'button'; b.disabled = prof.iron < c.price; b.onclick = () => openCase(i); a.append(box, el('h3', '', c.name), odds, b); return a;
  }), el('p', 'note', `이미 가진 스킨이 나오면 철로 돌려받습니다 (${limits.rares.map((r, i) => r + ' ' + limits.refund[i]).join(', ')}). 스킨은 모든 총과 칼에 입힐 수 있습니다. 카람빗과 발리송은 기본 칼에만, 마왕의 검은 카타나에만 입힙니다. 카람빗과 발리송을 입히면 칼이 더 세집니다.`));
}
function openCase(i) { if (opening || prof.iron < limits.cases[i].price) return; opening = true; lastCase = i; send({ t: 'case', c: i }); setTimeout(() => { if ($('reel').hidden) opening = false; }, 3000); }
function spin(m) {
  const odds = limits.cases[m.c].odds, any = () => { let r = Math.random() * 100, k = 0; while (k < 4 && r >= odds[k]) r -= odds[k++]; const p = limits.skins.map((s, i) => i).filter(i => limits.skins[i].rare === k); return p[Math.random() * p.length | 0]; };
  const WIN = 38, TILE = 176, track = $('track'), model = WEAPONS[prof.load[0]].model, s = limits.skins[m.skin];
  track.replaceChildren(...Array.from({ length: WIN + 6 }, (_, i) => { const k = limits.skins[i === WIN ? m.skin : any()], d = document.createElement('div'), g = new Image(), n = document.createElement('span'); g.src = icon(k.only === undefined ? model : WEAPONS[k.only].model, k.key); g.alt = ''; n.textContent = k.name; d.style.setProperty('--r', RARE[k.rare]); d.append(g, n); return d; }));
  $('won').textContent = ''; $('wonsub').textContent = ''; $('again').disabled = $('reelclose').disabled = true; $('reel').hidden = false;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, end = -(WIN * TILE + TILE / 2 + (Math.random() - .5) * TILE * .7), an = track.animate(calm ? [{ transform: `translateX(${end}px)`, opacity: 0 }, { transform: `translateX(${end}px)`, opacity: 1 }] : [{ transform: 'translateX(-88px)' }, { transform: `translateX(${end}px)` }], { duration: calm ? 900 : 5200, easing: 'cubic-bezier(.08,.68,.12,1)', fill: 'forwards' });
  let tick = 0; const iv = setInterval(() => { const x = new DOMMatrix(getComputedStyle(track).transform).m41, n = Math.floor(-x / TILE); if (n !== tick) { tick = n; tone(900, .03, .1, 'square'); } }, 30);
  an.finished.catch(() => {}).then(() => {
    clearInterval(iv); opening = false; $('won').textContent = s.name; $('won').style.color = RARE[s.rare]; $('wonsub').textContent = limits.rares[s.rare] + (m.dup ? ` · 이미 있어서 철 ${m.back} 돌려받음` : s.only === undefined ? ' · 새 스킨! 스킨 탭에서 입힐 수 있어요' : ` · 새 스킨! 스킨 탭의 ${WEAPONS[s.only].name}에 입힐 수 있어요`); if (s.only !== undefined) skinW = s.only;
    const c = limits.cases[lastCase]; $('again').textContent = `한 번 더 (철 ${c.price})`; $('again').disabled = prof.iron < c.price; $('reelclose').disabled = false; [523, 659, 784, 1046, 1318].slice(0, s.rare + 1).forEach((f, i) => setTimeout(() => tone(f, .3, .22, 'triangle'), i * 110));
  });
}
$('again').onclick = () => openCase(lastCase); $('reelclose').onclick = () => { $('reel').hidden = true; };

// ---------- 파티 ----------
let noticeT = 0;
function notice(m) { text('notice', m); $('notice').classList.add('on'); clearTimeout(noticeT); noticeT = setTimeout(() => $('notice').classList.remove('on'), 3200); }
function answer(yes) { if (inviteUntil <= 0) return; inviteUntil = 0; $('invite').hidden = true; send({ t: 'panswer', yes: yes ? 1 : 0 }); }
$('invyes').onclick = () => answer(true); $('invno').onclick = () => answer(false);
function openParty() { if (shopOpen) return; shopOpen = true; panel = 'party'; release(); drawParty(); $('party').hidden = false; $('pause').hidden = true; document.exitPointerLock?.(); }
function drawParty() {
  const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; }, where = r => r === 'lobby' ? '로비' : '경기 중', lead = party[0]?.id === me.id;
  $('mates').replaceChildren(...party.map((p, i) => el('div', '', `${i ? '' : '★ '}${p.name}${p.id === me.id ? '' : '  ' + where(p.room)}`)));
  if ($('party').hidden && !(shopOpen && panel === 'party')) return;
  const row = (name, sub, label, f) => { const r = el('li'), n = el('span', '', name); n.append(el('small', '', sub)); r.append(n); if (label) { const b = el('button', '', label); b.type = 'button'; b.onclick = () => { f(); if (label === '초대') { b.disabled = true; b.textContent = '보냄'; } }; r.append(b); } return r; };
  $('members').replaceChildren(...(party.length ? party.map((p, i) => row(p.name + (p.id === me.id ? ' (나)' : ''), (i ? '파티원' : '파티장') + ' · ' + where(p.room), lead && p.id !== me.id ? '내보내기' : '', () => send({ t: 'pkick', id: p.id }))) : [el('li', 'none', '아직 파티가 없습니다. 아래에서 초대하면 만들어집니다.')]));
  const others = [...roster.values()].filter(p => !p.bot && p.id !== me.id && !party.some(q => q.id === p.id));
  $('others').replaceChildren(...(others.length ? others.map(p => row(p.name, p.party ? '다른 파티에 있음' : '같은 방에 있음', p.party ? '' : '초대', () => send({ t: 'pinvite', id: p.id }))) : [el('li', 'none', '지금 초대할 수 있는 플레이어가 없습니다.')]));
  $('pleave').hidden = !party.length;
}
$('pleave').onclick = () => send({ t: 'pleave' });

// ---------- 입력 ----------
const ARROW = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' };
const typing = () => !$('say').hidden;
const active = () => locked || freeLook;
// 마우스를 붙잡지 못해도 키보드로는 바로 움직일 수 있다. 그때는 누른 채 끌어서 둘러본다
let lockFails = 0;
async function lock() {
  audioOn(); if (locked) return; freeLook = true; $('pause').hidden = true; if (touch || lockFails >= 4) return;
  try { await $('view').requestPointerLock(); } catch { /* 아래에서 다시 확인 */ }
  setTimeout(() => {
    if (locked) { lockFails = 0; return; }
    if (joined && freeLook) { lockFails++; notice(lockFails < 4 ? '화면을 클릭하면 마우스로 둘러볼 수 있어요' : '마우스를 누른 채 끌어서 둘러보세요'); }
  }, 400);
}
function release() { for (const k in keys) keys[k] = false; mouseL = mouseR = fired = false; joy.f = joy.s = 0; joy.run = false; $('baim')?.classList.remove('on'); }
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === $('view'); if (locked) freeLook = false; else release();
  if (joined && !typing() && !shopOpen) $('pause').hidden = locked;
});
$('resume').onclick = lock;
$('leave').onclick = () => { send({ t: 'leave' }); lock(); };
$('view').addEventListener('click', () => { if (joined && !locked && !shopOpen) lock(); });
addEventListener('mousemove', e => {
  if (!joined || !active() || (freeLook && !e.buttons)) return;
  const k = .0022 * sens * (cam.fov / 75); me.yaw = wrap(me.yaw - e.movementX * k); me.pitch = clamp(me.pitch - e.movementY * k, -1.55, 1.55);
});
addEventListener('mousedown', e => { if (!active() || e.target.closest?.('.panel')) return; if (e.button === 0) { mouseL = true; fired = false; } if (e.button === 2) { mouseR = true; useSkill(); } });
addEventListener('mouseup', e => { if (e.button === 0) { mouseL = false; fired = false; } if (e.button === 2) mouseR = false; });
addEventListener('contextmenu', e => { if (joined) e.preventDefault(); });
addEventListener('wheel', e => { if (!active() || !WEAPONS.length) return; const s = slots(); setWeapon(s[(s.indexOf(me.w) + (e.deltaY > 0 ? 1 : s.length - 1)) % s.length]); }, { passive: true });
addEventListener('blur', release);
addEventListener('keydown', e => {
  if (!joined) return;
  if (typing()) {
    if (e.isComposing) return;  // 한글 조합 중 Enter 두 번 전송 방지
    if (e.key === 'Enter' || e.code === 'Escape') { endChat(e.code !== 'Escape'); e.preventDefault(); }
    return;
  }
  if (inviteUntil > now() && (e.code === 'KeyY' || e.code === 'KeyN')) { answer(e.code === 'KeyY'); return; }
  if (shopOpen) { if (opening) return; if (['Escape', panel === 'party' ? 'KeyP' : 'KeyB', 'KeyE'].includes(e.code)) { e.preventDefault(); closeShop(true); } return; }
  if (e.code === 'Escape' && freeLook) { freeLook = false; release(); $('pause').hidden = false; return; }
  if (!active()) return;
  if (['Tab', 'Space', 'Enter'].includes(e.code) || ARROW[e.code] || e.code.startsWith('Key') && !e.ctrlKey) e.preventDefault();
  keys[ARROW[e.code] ?? e.code] = true;
  if (e.repeat) return;
  if (e.code === 'KeyC') me.wantSlide = .4;
  const gk = { KeyQ: 0, KeyE: 1, KeyR: 3 }[e.code]; if (gk !== undefined && gojoOn()) { useGojo(gk); return; }
  if (e.code === 'KeyV') toggleMirror(); if (e.code === 'KeyF') useSkill(true); else if (e.code === 'KeyR') reload(); else if (e.code === 'KeyP') openParty(); else if (e.code.startsWith('Digit')) setWeapon(slots()[+e.code[5] - 1]);
  else if (room === 'lobby' && (e.code === 'KeyB' || (e.code === 'KeyE' && nearShop()))) openShop();
  else if (e.code === 'Tab' && !ended) { $('board').hidden = false; drawBoard('점수판'); }
  else if (e.code === 'Enter') { release(); $('say').hidden = false; $('say').focus(); }
});
addEventListener('keyup', e => { keys[ARROW[e.code] ?? e.code] = false; if (e.code === 'Tab' && !ended) $('board').hidden = true; });

function endChat(go) { const v = $('say').value.trim(); if (go && v) send({ t: 'chat', m: v }); $('say').value = ''; $('say').hidden = true; $('say').blur(); if (!locked && !freeLook) $('pause').hidden = false; if ($('bchat')) text('bchat', '채팅'); }

// ---------- 터치 조작 (휴대폰·태블릿) ----------
// 왼쪽 절반: 누른 자리에 조이스틱이 생긴다. 오른쪽 절반: 끌어서 둘러본다. 발사 단추도 누른 채 끌면 조준이 움직인다
let touchOn = false;
function startTouch() {
  if (touchOn) return; touchOn = touch = true; document.body.classList.add('touch'); $('pad').hidden = false; slotKey = ''; resize();
  const pad = $('pad'), stick = $('stick'), nub = stick.firstElementChild, held = new Map(), REACH = 52;
  pad.addEventListener('touchstart', e => e.preventDefault(), { passive: false });  // 터치가 마우스 클릭으로 한 번 더 들어오지 않게
  const press = {
    bfire: [() => { mouseL = true; fired = false; }, () => setTimeout(() => { if (![...held.values()].some(h => h.id === 'bfire')) mouseL = fired = false; }, 50)],
    baim: [() => { if (W().skill) { useSkill(); return; } mouseR = !mouseR; $('baim').classList.toggle('on', mouseR); }],
    bjump: [() => { keys.Space = true; }, () => { keys.Space = false; }],
    bslide: [() => { keys.KeyC = true; me.wantSlide = .4; }, () => { keys.KeyC = false; }],
    bload: [reload], bblue: [() => useGojo(0)], bred: [() => useGojo(1)], bdom: [() => useGojo(3)], bshop: [openShop], bview: [toggleMirror], bparty: [openParty],
    bboard: [() => { if (!ended) { $('board').hidden = !$('board').hidden; if (!$('board').hidden) drawBoard('점수판'); } }],
    bchat: [() => { if (typing()) { endChat(true); return; } release(); $('say').hidden = false; $('say').focus(); text('bchat', '전송'); }],
    bmenu: [() => { freeLook = false; release(); $('pause').hidden = false; }]
  };
  // 상점·메뉴·글쓰기는 손을 뗄 때 연다. 누를 때 열면 뗀 손가락이 새 화면의 단추를 누른다
  const onUp = new Set(['bshop', 'bparty', 'bchat', 'bmenu']);
  pad.addEventListener('pointerdown', e => {
    const id = e.target.closest('button')?.id; if (typing() && id !== 'bchat') { endChat(false); return; }
    try { pad.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 터치 */ }
    if (id) { if (!onUp.has(id)) press[id][0](); $(id).classList.add('down'); held.set(e.pointerId, { id, look: id === 'bfire', x: e.clientX, y: e.clientY }); return; }
    if (e.clientX < innerWidth * .45 && ![...held.values()].some(h => h.move)) { held.set(e.pointerId, { move: true, x: e.clientX, y: e.clientY }); stick.hidden = false; stick.style.left = e.clientX + 'px'; stick.style.top = e.clientY + 'px'; nub.style.transform = ''; }
    else held.set(e.pointerId, { look: true, x: e.clientX, y: e.clientY });
  });
  pad.addEventListener('pointermove', e => {
    const h = held.get(e.pointerId); if (!h) return; const dx = e.clientX - h.x, dy = e.clientY - h.y;
    if (h.move) {
      const l = Math.hypot(dx, dy), k = l > REACH ? REACH / l : 1; nub.style.transform = `translate(${dx * k}px,${dy * k}px)`;
      const n = l < 8 ? 0 : 1 / REACH; joy.s = dx * k * n; joy.f = -dy * k * n; joy.run = l > REACH * 1.15 && -dy > Math.abs(dx);
    } else if (h.look) {
      const k = .0052 * sens * (cam.fov / 75); me.yaw = wrap(me.yaw - dx * k); me.pitch = clamp(me.pitch - dy * k, -1.55, 1.55); h.x = e.clientX; h.y = e.clientY;
    }
  });
  const up = e => {
    const h = held.get(e.pointerId); if (!h) return; held.delete(e.pointerId); audioOn();
    if (h.move) { joy.f = joy.s = 0; joy.run = false; stick.hidden = true; }
    if (h.id) { $(h.id).classList.remove('down'); if (onUp.has(h.id)) { if (e.type === 'pointerup') press[h.id][0](); } else press[h.id][1]?.(); }
  };
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
  $('slots').addEventListener('pointerdown', e => { const w = e.target.closest('span')?.dataset.w; if (w !== undefined) setWeapon(+w); });
  if (innerHeight > innerWidth) notice('휴대폰을 가로로 돌리면 더 넓게 보여요');
}
if ($('pad')) addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !touchOn) { touch = true; if (joined) { freeLook = true; startTouch(); } } }, true);
// 휴대폰에서는 전체 화면과 가로 화면으로 바꿔 본다 (아이폰은 지원하지 않아 그대로 둔다)
async function wide() { if (!touch) return; try { await document.documentElement.requestFullscreen(); await screen.orientation.lock('landscape'); } catch { /* 안 되면 그대로 */ } }

let color = clamp(+store('color', Math.floor(Math.random() * 6)) || 0, 0, 5); $('nick').value = store('nick', '');
COLORS.forEach((c, i) => {
  const b = document.createElement('button'); b.type = 'button'; b.style.setProperty('--c', c); b.setAttribute('role', 'radio'); b.setAttribute('aria-label', ['노랑', '청록', '주황', '초록', '분홍', '흰색'][i]);
  const mark = () => [...$('colors').children].forEach((x, k) => x.setAttribute('aria-checked', k === color)); b.onclick = () => { color = i; mark(); }; $('colors').append(b); mark();
});
function enter(solo) { if (joined || !link.ready) return; save('nick', $('nick').value); save('color', color);
  const code = solo ? '' : $('code')?.value; if (code && code.length !== 6 && !/^[1-4]$/.test(code)) { text('err', '방 코드는 숫자 6자리, 공개 로비는 1~4입니다.'); return; }
  audioOn(); wide(); send({ t: 'join', name: $('nick').value, color, ...(code && { code }), ...(solo && { solo: 1 }) }); document.activeElement.blur(); if (!$('code')) lock(); }
$('join').onsubmit = e => { e.preventDefault(); enter(false); }; if ($('solo')) $('solo').onclick = () => enter(true);
const slider = (id, get, set) => { $(id).value = get(); const show = () => { $(id + 'v').textContent = Math.round(get() * 100) + '%'; }; show(); $(id).oninput = () => { set(+$(id).value); save(id, $(id).value); show(); }; };
slider('sens', () => sens, v => { sens = v; }); slider('vol', () => volume, v => { volume = v; if (master) master.gain.value = v; });

// ---------- 매 프레임 ----------
function sendState() { if (joined && me.alive) send({ t: 's', p: me.pos.toArray().map(v => +v.toFixed(3)), y: +me.yaw.toFixed(4), i: +me.pitch.toFixed(4), w: me.w, e: me.epoch, c: me.lowOn ? 1 : 0 }); }
setInterval(sendState, 1000 / 30);
let last = now();
function frame() {
  requestAnimationFrame(frame);
  const t = now(), dt = Math.min(t - last, .1); last = t;
  if (joined) {
    const n = Math.max(1, Math.ceil(dt / .012)); for (let i = 0; i < n; i++) physics(dt / n);
    shoot(); me.stepOff *= Math.exp(-dt * 14); drawGun(dt, t);
    cam.position.set(me.pos.x, me.pos.y + (me.alive ? 1.62 - me.low * .5 : .5) - me.stepOff, me.pos.z); cam.rotation.set(me.pitch, me.yaw, me.alive ? (me.slide > 0 ? .05 * me.low : 0) : .5); shake *= Math.exp(-dt * 5); if (shake > .01) { cam.rotation.x += (Math.random() - .5) * shake * .07; cam.rotation.z += (Math.random() - .5) * shake * .07; }
    if (clock !== null) moveAvatars(dt); moveSelf(dt); moveCuts(); moveVoids(dt); hud(t);
  } else { cam.position.set(Math.sin(t * .15) * 3 - 5, 3.4, 11); cam.lookAt(-3.5, 2, -6);  muzzle.visible = false; }
  if (inviteUntil > 0 && t > inviteUntil) { inviteUntil = 0; $('invite').hidden = true; } animateSkins(t);
  drawPads(t); moveFx(dt); moveNades(dt);
  if (inMatch()) world.packs.forEach((g, i) => { g.visible = !!snap?.packs?.[i]; g.rotation.y = t * 1.5; });
  renderer.clear(); renderer.render(scene, cam); renderer.clearDepth(); renderer.render(gunScene, gunCam);
}
frame();
if (location.hash.startsWith('#debug')) window.dbg = { me, net, useGojo, voids, get gcast() { return gcast; }, get stun() { return stunUntil - now(); }, toggleMirror, cuts, get selfA() { return selfA; }, joy, get touch() { return touchOn; }, get mouse() { return [mouseL, mouseR]; }, openShop, openParty, openCase, answer, useSkill, scene, gunScene, setTab(k) { tab = k; drawShop(); }, get party() { return party; }, get nadeLeft() { return nadeUntil - now(); }, get prof() { return prof; }, get kind() { return kind; }, get W() { return WEAPONS; }, slots, keys, avatars, renderer, send, get room() { return room; }, get snap() { return snap; }, get roster() { return roster; }, get ammo() { return ammo; }, set fire(v) { mouseL = v; fired = false; }, set aim(v) { mouseR = v; }, setWeapon, get clock() { return clock; }, now };
