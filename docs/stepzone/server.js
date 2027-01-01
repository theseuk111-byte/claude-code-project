// 게임 규칙 전체. 방장의 브라우저 안에서 돌아간다 (server 폴더의 C# 코드를 옮긴 것)

// ---- 무기: 새 무기는 반드시 맨 끝에 추가하세요. 순서가 저장 번호입니다 ----
const G = o => ({ kind: 'gun', model: 'ak', desc: '', cls: '', price: 0, mag: 1, pellets: 1, spread: 0, range: 120, kick: .008, slow: 1, reload: 0, auto: false, scope: false, ...o });
export const WEAPONS = [
  G({ name: 'AK47', model: 'ak', cls: '소총', dmg: 24, rate: .1, mag: 30, reload: 2, spread: .015, auto: true, desc: '기본 지급. 무난한 연사 소총' }),
  G({ name: '칼', kind: 'melee', model: 'knife', dmg: 55, rate: .5, range: 2.3, desc: '기본 지급. 두 번 베면 처치' }),
  G({ name: '수류탄', kind: 'nade', model: 'nade', dmg: 110, rate: .8, mag: 2, reload: 40, range: 6, desc: '기본 지급. 2개. 쓰면 40초마다 하나씩 충전' }),
  G({ name: '글록 권총', model: 'pistol', cls: '권총', price: 150, dmg: 23, rate: .14, mag: 17, reload: 1.2, spread: .012, desc: '재장전이 빠른 보조 무기' }),
  G({ name: 'MP5', model: 'smg', cls: '기관단총', price: 300, dmg: 20, rate: .07, mag: 30, reload: 1.6, spread: .022, auto: true, kick: .006, desc: '가까운 거리에서 빠른 연사' }),
  G({ name: '펌프 샷건', model: 'shotgun', cls: '샷건', price: 450, dmg: 13, rate: .8, mag: 6, reload: 2.2, spread: .06, pellets: 8, kick: .035, desc: '바로 앞에서는 한 방' }),
  G({ name: 'M4A1', model: 'm4', cls: '소총', price: 600, dmg: 26, rate: .085, mag: 30, reload: 1.8, spread: .009, auto: true, kick: .006, desc: '반동이 작고 정확한 소총' }),
  G({ name: '데저트 이글', model: 'deagle', cls: '권총', price: 750, dmg: 56, rate: .32, mag: 7, reload: 1.6, spread: .01, kick: .03, desc: '머리에 맞으면 한 방인 권총' }),
  G({ name: 'SCAR-H', model: 'scar', cls: '소총', price: 1000, dmg: 35, rate: .11, mag: 25, reload: 2, spread: .009, auto: true, kick: .01, desc: '세 발이면 끝나는 소총' }),
  G({ name: 'AWP 저격총', model: 'sniper', cls: '저격총', price: 1500, dmg: 115, rate: 1.3, mag: 5, reload: 2.6, spread: .05, scope: true, kick: .05, slow: .88, desc: '어디든 맞으면 한 방' }),
  G({ name: '미니건', model: 'minigun', cls: '중화기', price: 2500, dmg: 21, rate: .045, mag: 150, reload: 4, spread: .028, auto: true, kick: .003, slow: .75, desc: '총알 150발. 대신 느려짐' }),
  G({ name: '레이저 소총', model: 'laser', cls: '소총', price: 4000, dmg: 42, rate: .12, mag: 40, reload: 1.5, spread: .001, auto: true, kick: .002, desc: '퍼지지 않는 최고급 무기' }),
  G({ name: '마체테', kind: 'melee', model: 'machete', price: 400, dmg: 75, rate: .5, range: 2.7, desc: '더 길고 더 아픈 칼' }),
  G({ name: '카타나', kind: 'melee', model: 'katana', cls: '반사 스킬', skill: 'parry', price: 1200, dmg: 100, rate: .55, range: 3.2, desc: '한 번 베면 처치. 우클릭하면 1초 동안 총알 반사' }),
  G({ name: '고폭 수류탄', kind: 'nade', model: 'bignade', price: 500, dmg: 160, rate: .8, mag: 3, reload: 40, range: 8, desc: '3개. 더 큰 폭발, 40초마다 충전' }),
  G({ name: '무한한 검', kind: 'melee', model: 'infinity', cls: '거대 구슬 스킬', skill: 'blast', orb: 60, blast: 100, price: 3000, dmg: 100, rate: .5, range: 3.2, desc: '안대를 두른 검. 한 번 베면 처치. 우클릭하면 5초마다 엄청 큰 보라색 구슬이 날아가 100 피해. 벨 때 가끔 작은 구슬도 발사' }),
  // only: 이 닉네임만 쓸 수 있다. 장착하면 변신해서 체력이 hp가 되고, 총을 못 쓰는 대신 한 번 맞은 총에 적응한다
  G({ name: '마허라의 손', kind: 'melee', model: 'mahora', cls: '세계참 스킬', skill: 'world', only: '마허라', hp: 150, price: 5000, dmg: 100, rate: .5, range: 3.2, desc: '닉네임 마허라 전용. 변신해서 체력 150, 한 번 맞은 총에는 적응. 대신 총을 못 쓴다. 우클릭: 15초마다 맵을 가르는 세계참', adapt: true }),
  G({ name: '고죠의 주먹', kind: 'melee', model: 'gojo', cls: '무라사키 · 영역전개', skill: 'gojo', only: '고죠', hp: 100, price: 5000, dmg: 50, rate: .32, range: 2.6, desc: '닉네임 고죠 전용. 고죠로 변신해 주먹으로 싸운다. 총은 못 쓴다. 아오는 끌어당기고, 아카는 날려 버리고, 무라사키는 즉사, 영역전개는 상대를 멈춘다' }),
  G({ name: '스쿠나의 손', kind: 'melee', model: 'sukuna', cls: '푸가 · 영역전개', skill: 'sukuna', only: '스쿠나', hp: 190, price: 5000, dmg: 60, rate: .32, range: 2.6, desc: '닉네임 스쿠나 전용. 스쿠나로 변신해 체력 190. 총은 못 쓴다. 참격을 날리고, 푸가는 넓게 터지는 불꽃 화살, 영역전개 복마어주자는 안의 상대를 계속 벤다' }),
  G({ name: '메구나의 손', kind: 'melee', model: 'meguna', cls: '마허라 소환 · 세계참', skill: 'meguna', only: '메구나', hp: 150, price: 5000, dmg: 100, rate: .9, range: 34, adapt: true, desc: '닉네임 메구나 전용. 평타가 멀리 날아가는 참격. 머리 위 바퀴로 한 번 맞은 총에 적응한다. 누에, 세계참, 영역전개, 그리고 궁극기 마허라 소환. 총은 못 쓴다' })
];
const form = e => !e.bot && W[e.prof.load[2]].only ? W[e.prof.load[2]] : null, maxHp = e => form(e)?.hp ?? 100, home = e => e.prof.load[form(e) ? 2 : 0], allowed = (e, w) => !W[w].only || W[w].only === e.name;
// ---- 스킨: 역시 맨 끝에만 추가 ----
const SKINS = [['sand', '모래 위장', 0], ['forest', '숲 위장', 0], ['snow', '눈 위장', 0], ['stripe', '파란 줄무늬', 0], ['diag', '주황 사선', 0], ['hex', '벌집', 1], ['check', '체크무늬', 1], ['city', '도시 위장', 1], ['bolt', '붉은 번개', 1], ['wave', '파도', 2], ['tiger', '호랑이', 2], ['grid', '네온 격자', 2], ['sakura', '벚꽃', 2], ['lava', '용암', 3], ['ice', '얼음 결정', 3], ['galaxy', '은하수', 3], ['gold', '순금', 4], ['rainbow', '무지개', 4],
  // 네 번째 값이 있으면 그 무기에만 입힐 수 있고 모양까지 바뀐다 (1 = 기본 칼)
  // 다섯 번째 값은 버프: 그 스킨을 입히면 무기 능력이 이 숫자로 바뀐다
  ['karambit', '카람빗', 2, 1, { dmg: 100, note: '한 번 베면 처치', desc: '카람빗: 한 번 베면 처치' }],
  ['balisong', '발리송', 2, 1, { dmg: 60, rate: .25, note: '두 배 빠르게 벤다', desc: '발리송: 두 배 빠르게 벤다. 두 번 베면 처치' }],
  ['demon', '마왕의 검', 3, 13]].map(([key, name, rare, only, buff]) => ({ key, name, rare, only, buff }));
const gear = e => { const w = W[e.w], b = e.prof && SKINS[e.prof.skin[e.w]]?.buff; return b ? { ...w, ...b } : w; };
const fits = (s, w) => SKINS[s].only === undefined || SKINS[s].only === w;
const REFUND = [30, 60, 120, 300, 1000];
const CASES = [{ name: '기본 케이스', price: 150, odds: [55, 27, 12, 5, 1] }, { name: '고급 케이스', price: 500, odds: [20, 35, 28, 13, 4] }];

// ---- 여기 숫자를 바꾸면 규칙이 바뀝니다 ----
const COUNTDOWN = 5, JOIN_COUNTDOWN = 3, MATCH_TIME = 300, END_TIME = 9, RESPAWN = 3, PROTECT = 1.5, PACK_RESPAWN = 15;
const READY_TIME = 3, ROUND_TIME = 90, ROUND_GAP = 3.5, ROUNDS = 5, FFA_KILLS = 20, TEAM_KILLS = 40, FFA_SIZE = 4, TEAM_SIZE = 3;
export const MAX_HUMANS = 8;
const PARTY_MAX = 4, INVITE_TIME = 30, REWIND = .8;
const ORB_CHANCE = .3, ORB_SPEED = 16, ORB_LIFE = 1.8, ORB_SIZE = .45;  // 무한한 검의 보라 구슬: 나올 확률, 속도(초당 m), 날아가는 시간, 크기
const BLAST_SPEED = 13, BLAST_LIFE = 2.8, BLAST_SIZE = 2;  // 무한한 검의 스킬: 엄청 큰 구슬
const CUT_COOL = 15, CUT_WAIT = .45, CUT_SPEED = 40, CUT_WIDE = 1.1, CUT_RANGE = 90;  // 세계참: 다시 쓰기까지, 날아가기 전 뜸, 속도, 좌우 폭, 거리
// 고죠 기술: [아오, 아카, 무라사키, 영역전개]
const GOJO_COOL = [6, 6, 15, 30], GOJO_WAIT = [0, 0, 1.15, 1.5], GOJO_NAME = ['아오', '아카', '무라사키', '참격', '푸가', '원거리 참격', '누에'];
// 스쿠나 기술: [참격, 없음, 푸가, 영역전개 복마어주자]
const ARTS = { gojo: { cool: GOJO_COOL, wait: GOJO_WAIT, use: [0, 1, 2, 3] }, sukuna: { cool: [4, 0, 12, 30], wait: [0, 0, 1.1, 1.6], use: [0, 2, 3] },
  // 메구나 기술: [누에, 세계참, 마허라 소환, 영역전개 복마어주자]
  meguna: { cool: [8, CUT_COOL, 45, 30], wait: [0, CUT_WAIT, 1.4, 1.6], use: [0, 1, 2, 3] } };
const EDGE = { speed: 42, life: .8, r: .95, dmg: 100 }, NUE = { speed: 20, life: 1.6, r: 1.2, dmg: 40, stun: 1.2 };
const PET = { hp: 200, time: 15, speed: 6, dmg: 50, rate: 1.1, reach: 2.4, w: 16 };  // 소환된 마허라: 체력, 머무는 시간, 달리기, 한 번 때리는 피해, 공격 간격, 팔 길이
const CLEAVE = { speed: 34, life: 1.3, r: 1.3, dmg: 55 }, FUGA = { speed: 36, life: 2, r: 7, force: 9, dmg: 130, fall: .5 }, SHRINE = { r: 12, time: 4, every: .5, dmg: 16 };
const AO = { speed: 15, fly: .8, life: 1.7, pull: 6.5, force: 9, r: 2.6, dmg: 45 }, AKA = { speed: 28, life: 1.5, r: 3.5, force: 12, dmg: 60 }, MURA = { speed: 24, life: 2.4, r: 1.7, dmg: 150 }, VOID = { r: 11, time: 3.5 };
const PARRY_TIME = 1, PARRY_COOL = 5;  // 카타나 반사: 지속 시간, 다시 쓰기까지 (초)
// 철 보상과 봇 능력: [쉬움, 보통, 어려움], 보상의 마지막은 실제 플레이어 상대
const IRON_KILL = [10, 20, 30, 40], IRON_ROUND = [25, 50, 80, 80], IRON_WIN = [75, 150, 250, 250];
const BOT_SPEED = [3.8, 4.6, 5.4], BOT_ERROR = [.075, .045, .028], BOT_DAMAGE = [.3, .45, .7], BOT_REACT = [.8, .4, .22], BOT_GUNS = [[0], [0, 0, 4, 5], [6, 8]];
const BOTS = ['봇 호랑이', '봇 두루미', '봇 너구리', '봇 반달곰', '봇 살쾡이', '봇 까치', '봇 수달', '봇 고라니'];
const MODES = [['ai0', 'duel', true, 1, 0], ['ai1', 'duel', true, 1, 1], ['ai2', 'duel', true, 1, 2], ['pvp1', 'duel', false, 2, 3], ['pvp2', 'duel', false, 2, 3], ['brawl', 'ffa', true, 1, 1], ['team', 'team', true, 1, 1], ['pvpall', 'ffa', false, 2, 3]].map(([key, kind, bots, min, skill]) => ({ key, kind, bots, min, skill }));
const W = WEAPONS;
export const RULES = { weapons: WEAPONS, ffaKills: FFA_KILLS, teamKills: TEAM_KILLS, rounds: ROUNDS, parryTime: PARRY_TIME, parryCool: PARRY_COOL, skins: SKINS, rares: ['일반', '고급', '희귀', '영웅', '전설'], refund: REFUND, cases: CASES };

// ---------- 저장된 계정 확인 ----------
export function cleanProfile(p) {
  const int = (v, a, b, d) => Number.isInteger(v) && v >= a && v <= b ? v : d, list = (v, n) => [...new Set(Array.isArray(v) ? v.filter(x => Number.isInteger(x) && x >= 0 && x < n) : [])];
  const owned = [...new Set([0, 1, 2, ...list(p?.owned, W.length)])], skins = list(p?.skins, SKINS.length), l = Array.isArray(p?.load) ? p.load : [];
  const slot = (i, kind, d) => owned.includes(l[i]) && W[l[i]].kind === kind ? l[i] : d;
  return { iron: int(p?.iron, 0, 1e7, 100), owned, skins, load: [slot(0, 'gun', 0), -1, slot(2, 'melee', 1), slot(3, 'nade', 2)], skin: W.map((_, i) => skins.includes(p?.skin?.[i]) && fits(p.skin[i], i) ? p.skin[i] : -1) };
}

// ---------- 벡터 ----------
const V = (x, y, z) => ({ x, y, z }), add = (a, b) => V(a.x + b.x, a.y + b.y, a.z + b.z), sub = (a, b) => V(a.x - b.x, a.y - b.y, a.z - b.z), mul = (a, s) => V(a.x * s, a.y * s, a.z * s), len = a => Math.hypot(a.x, a.y, a.z), copy = a => V(a.x, a.y, a.z);
const R = (v, n = 3) => { const k = 10 ** n; return Math.round(v * k) / k; }, arr = (a, n = 3) => [R(a.x, n), R(a.y, n), R(a.z, n)];
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), rnd = Math.random, pick = n => Math.floor(rnd() * n);
const num = v => { if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error('bad number'); return v; };
const vec = v => V(num(v[0]), num(v[1]), num(v[2]));

// ---------- 맵 ----------
function rayBox(o, d, a, b) {
  let t0 = 0, t1 = 1e9;
  for (const k of ['x', 'y', 'z']) {
    if (Math.abs(d[k]) < 1e-9) { if (o[k] < a[k] || o[k] > b[k]) return -1; continue; }
    let u = (a[k] - o[k]) / d[k], v = (b[k] - o[k]) / d[k]; if (u > v) [u, v] = [v, u];
    if (u > t0) t0 = u; if (v < t1) t1 = v; if (t0 > t1) return -1;
  }
  return t0;
}
const DX = [1, -1, 0, 0, 1, 1, -1, -1], DZ = [0, 0, 1, -1, 1, -1, 1, -1];
class Arena {
  constructor(m) {
    [this.hx, this.hz] = m.half; this.boxes = []; this.spawns = []; this.packs = [];
    const box = ([x, z, y, sx, sz, h], s) => this.boxes.push({ a: V(x * s - sx / 2, y, z * s - sz / 2), b: V(x * s + sx / 2, y + h, z * s + sz / 2) });
    m.boxes.forEach(b => box(b, 1)); m.mirror.forEach(b => { box(b, 1); box(b, -1); });
    for (const s of m.spawns ?? []) this.spawns.push(V(s[0], 0, s[1]));
    for (const s of m.spawnsMirror ?? []) this.spawns.push(V(s[0], 0, s[1]), V(-s[0], 0, -s[1]));
    for (const s of m.packsMirror ?? []) this.packs.push(V(s[0], 0, s[1]), V(-s[0], 0, -s[1]));
    this.w = Math.floor(this.hx * 2); this.h = Math.floor(this.hz * 2); this.free = new Uint8Array(this.w * this.h);
    for (let i = 0; i < this.w; i++) for (let j = 0; j < this.h; j++) this.free[i + j * this.w] = this.clear(i + .5 - this.hx, j + .5 - this.hz, .45) ? 1 : 0;
  }
  clear(x, z, r) {
    if (Math.abs(x) > this.hx - r || Math.abs(z) > this.hz - r) return false;
    return !this.boxes.some(b => b.a.y < 1.7 && x + r > b.a.x && x - r < b.b.x && z + r > b.a.z && z - r < b.b.z);
  }
  inside(x, y, z, r) {
    if (y < r || Math.abs(x) > this.hx - r || Math.abs(z) > this.hz - r) return true;
    return this.boxes.some(b => x + r > b.a.x && x - r < b.b.x && y + r > b.a.y && y - r < b.b.y && z + r > b.a.z && z - r < b.b.z);
  }
  ray(o, d, max) {
    let best = max; if (d.y < 0) { const g = -o.y / d.y; if (g >= 0 && g < best) best = g; }
    for (const b of this.boxes) { const t = rayBox(o, d, b.a, b.b); if (t >= 0 && t < best) best = t; }
    return best;
  }
  sees(a, b) { const d = sub(b, a), l = len(d); return l < .01 || this.ray(a, mul(d, 1 / l), l) >= l - .01; }
  path(from, to) {
    const { w, h, free } = this, cl = (v, n) => Math.max(0, Math.min(n - 1, Math.trunc(v)));
    const start = cl(from.x + this.hx, w) + cl(from.z + this.hz, h) * w, ex = cl(to.x + this.hx, w), ez = cl(to.z + this.hz, h);
    const prev = new Int32Array(w * h).fill(-1), q = [start]; prev[start] = start; let best = start, bd = 1e9;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], cx = c % w, cz = (c - cx) / w, dd = (cx - ex) ** 2 + (cz - ez) ** 2;
      if (dd < bd) { bd = dd; best = c; if (!dd) break; }
      for (let k = 0; k < 8; k++) {
        const nx = cx + DX[k], nz = cz + DZ[k], n = nx + nz * w;
        if (nx < 0 || nz < 0 || nx >= w || nz >= h || !free[n] || prev[n] >= 0) continue;
        if (k > 3 && (!free[cx + nz * w] || !free[nx + cz * w])) continue;
        prev[n] = c; q.push(n);
      }
    }
    const res = []; for (let c = best; prev[c] !== c; c = prev[c]) res.push(V(c % w + .5 - this.hx, 0, Math.floor(c / w) + .5 - this.hz));
    return res.reverse();
  }
}

// ---------- 사람과 봇 ----------
class Ent {
  constructor(o) { Object.assign(this, { id: 0, color: 0, w: 0, hp: 100, team: -1, k: 0, d: 0, rw: 0, epoch: 0, skill: 1, name: '', c: null, room: null, prof: null, low: false, party: null, inviter: null, inviteUntil: 0, p: V(0, 0, 0), yaw: 0, pitch: 0, alive: true, respawnAt: 0, protectUntil: 0, reloadUntil: -1, nextFire: 0, parryUntil: 0, parryAt: 0, budget: 5, lastMove: 0, ammo: W.map(w => w.mag), nadeAt: W.map(() => 0), hist: [], target: null, seenAt: 0, thinkAt: 0, burstAt: 0, strafe: 0, strafeAt: 0, path: null, pi: 0, hurtBy: -1, hurtAt: -9, adapt: new Set(), cools: [0, 0, 0, 0], castUntil: 0, stunUntil: 0, shove: null }, o); }
  get bot() { return !this.c; }
  get eye() { return V(this.p.x, this.p.y + (this.low ? 1.12 : 1.62), this.p.z); }
  at(t) {
    const h = this.hist;
    for (let i = h.length - 1; i >= 0; i--) if (h[i].t <= t) { if (i === h.length - 1) return h[i].p; const f = (t - h[i].t) / (h[i + 1].t - h[i].t); return add(h[i].p, mul(sub(h[i + 1].p, h[i].p), f)); }
    return h.length ? h[0].p : this.p;
  }
}
class Room {
  constructor(mode, mapName, map) { Object.assign(this, { mode, mapName, map, ents: [], pets: [], nades: [], cuts: [], casts: [], voids: [], state: 'idle', phase: '', endAt: 0, phaseEnd: 0, round: 0, score: [0, 0], packAt: map.packs.map(() => 0), dirty: true }); }
  get all() { return this.pets.length ? [...this.ents, ...this.pets] : this.ents; }  // 소환수까지: 맞을 수 있는 모두
  get team() { return this.mode.kind === 'team'; }
  get lobby() { return this.mode.kind === 'lobby'; }
  get duel() { return this.mode.kind === 'duel'; }
  get humans() { return this.ents.filter(e => !e.bot).length; }
  get live() { return this.state === 'play' && (!this.duel || this.phase === 'fight'); }
}
const foe = (r, a, b) => a !== b && b.alive && b.owner !== a && !(r.team && a.team === b.team);
const drop = (list, x) => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1); };

export class Game {
  // post(clients, message): 메시지를 접속자들에게 보낸다
  constructor(data, post) {
    this.post = post; this.t0 = performance.now(); this.nextId = 1; this.last = this.now;
    this.arena = new Arena(data.arena); this.duel = new Arena(data.duel);
    this.lobby = new Room({ key: 'lobby', kind: 'lobby', bots: false, min: 0, skill: 0 }, 'lobby', new Arena(data.lobby)); this.rooms = [this.lobby];
    this.pads = data.lobby.pads.map(p => ({ mode: MODES.find(m => m.key === p.mode), room: null, x: p.x, z: p.z, r: p.r, goAt: -1, n: 0 }));
  }
  get now() { return (performance.now() - this.t0) / 1000; }
  send(e, m) { if (e.c) this.post([e.c], m); }
  cast(r, m) { const c = r.ents.filter(e => e.c).map(e => e.c); if (c.length) this.post(c, m); }
  sendProfile(e) { this.send(e, { t: 'profile', ...structuredClone(e.prof) }); }
  reward(e, n, why) { if (e.bot) return; e.prof.iron += n; this.sendProfile(e); this.send(e, { t: 'iron', n, why }); }

  // ---------- 접속 ----------
  onMessage(c, m) { try { this.handle(c, m); } catch (x) { console.warn('잘못된 메시지 무시', x.message); } }
  onClose(c) { const e = c.ent; if (!e) return; const r = e.room; drop(r.ents, e); r.dirty = true; c.ent = null; e.c = null; e.gone = true; this.left(r); this.partyLeave(e); }
  handle(c, m) {
    const e = c.ent, now = this.now;
    if (m.t === 'join') {
      if (e) return;
      const name = String(m.name ?? '').replace(/[\p{C}]/gu, '').trim().slice(0, 12), n = new Ent({ id: this.nextId++, c, color: Math.abs(Math.trunc(num(m.color))) % 6, prof: cleanProfile(m.prof) });
      n.name = name || '플레이어' + n.id; if (!allowed(n, n.prof.load[2])) n.prof.load[2] = 1; c.ent = n; this.send(n, { t: 'welcome', id: n.id }); this.sendProfile(n); this.move(n, this.lobby); return;
    }
    if (!e) return;
    switch (m.t) {
      case 's': return this.state(e, m, now);
      case 'f': return this.fire(e, m, now);
      case 'r': return this.startReload(e, now);
      case 'k': if (now < e.stunUntil) return; return ARTS[W[e.w].skill] ? this.gojo(e, m.n, now) : W[e.w].skill === 'world' ? this.worldCut(e, now) : W[e.w].skill === 'blast' ? this.blast(e, now) : this.parry(e, now);
      case 'buy': return this.buy(e, m.w);
      case 'equip': return this.equip(e, m.w);
      case 'case': return this.openCase(e, m.c);
      case 'skin': return this.setSkin(e, m.w, m.s);
      case 'pinvite': return this.partyInvite(e, m.id);
      case 'panswer': return this.partyAnswer(e, m.yes === 1);
      case 'pleave': return this.partyLeave(e);
      case 'pkick': return this.partyKick(e, m.id);
      case 'leave': if (!e.room.lobby) this.move(e, this.lobby); return;
      case 'chat': { const s = String(m.m).trim().slice(0, 80); if (s) this.cast(e.room, { t: 'chat', id: e.id, name: e.name, m: s }); }
    }
  }

  // ---------- 상점, 스킨, 케이스 ----------
  buy(e, w) { const p = e.prof; if (!e.room.lobby || !W[w] || p.owned.includes(w) || p.iron < W[w].price || !allowed(e, w)) return; p.iron -= W[w].price; p.owned.push(w); this.equip(e, w); this.send(e, { t: 'bought', w }); }
  equip(e, w) { const p = e.prof; if (!e.room.lobby || !W[w] || !p.owned.includes(w) || !allowed(e, w)) return; p.load[{ gun: 0, melee: 2, nade: 3 }[W[w].kind]] = w; e.w = home(e); e.hp = maxHp(e); e.room.dirty = true; this.sendProfile(e); }
  openCase(e, c) {
    const k = CASES[c], p = e.prof; if (!e.room.lobby || !k || p.iron < k.price) return;
    let roll = pick(100), rare = 0; while (rare < 4 && roll >= k.odds[rare]) roll -= k.odds[rare++];
    const pool = SKINS.map((_, i) => i).filter(i => SKINS[i].rare === rare), s = pool[pick(pool.length)], dup = p.skins.includes(s), back = dup ? REFUND[rare] : 0;
    p.iron += back - k.price; if (!dup) p.skins.push(s); this.send(e, { t: 'case', c, skin: s, dup, back }); this.sendProfile(e);
  }
  setSkin(e, w, s) { const p = e.prof; if (!e.room.lobby || !W[w] || W[w].kind === 'nade' || !p.owned.includes(w) || (s !== -1 && (!p.skins.includes(s) || !fits(s, w)))) return; p.skin[w] = s; e.room.dirty = true; this.sendProfile(e); }

  // ---------- 파티: 첫 번째가 파티장 ----------
  find(id) { for (const r of this.rooms) for (const e of r.ents) if (e.id === id && !e.bot) return e; return null; }
  notice(e, m) { this.send(e, { t: 'notice', m }); }
  sendParty(p) { const m = p.map(e => ({ id: e.id, name: e.name, room: e.room.mode.key })); for (const e of p) { this.send(e, { t: 'party', m }); e.room.dirty = true; } }
  partyInvite(e, id) {
    const o = this.find(id); if (!o || o === e) return;
    if (o.party) return this.notice(e, o.party === e.party ? '이미 같은 파티입니다' : o.name + ' 님은 다른 파티에 있습니다');
    if (e.party?.length >= PARTY_MAX) return this.notice(e, `파티는 ${PARTY_MAX}명까지입니다`);
    if (o.inviter && o.inviteUntil > this.now) return this.notice(e, o.name + ' 님은 다른 초대에 답하는 중입니다');
    o.inviter = e; o.inviteUntil = this.now + INVITE_TIME; this.send(o, { t: 'invite', name: e.name, wait: INVITE_TIME }); this.notice(e, o.name + ' 님을 초대했습니다');
  }
  partyAnswer(e, yes) {
    const by = e.inviter; e.inviter = null;
    if (!by || by.gone || this.now > e.inviteUntil) { if (yes) this.notice(e, '초대가 끝났습니다'); return; }
    if (!yes) return this.notice(by, e.name + ' 님이 초대를 거절했습니다');
    if (e.party) return; by.party ??= [by]; if (by.party.length >= PARTY_MAX) return this.notice(e, '파티가 가득 찼습니다');
    by.party.push(e); e.party = by.party; this.sendParty(by.party); for (const o of by.party) if (o !== e) this.notice(o, e.name + ' 님이 파티에 들어왔습니다');
  }
  partyLeave(e) {
    const p = e.party; if (!p) return; const clear = o => { o.party = null; this.send(o, { t: 'party', m: [] }); o.room.dirty = true; };
    drop(p, e); clear(e);
    if (p.length === 1) { clear(p[0]); this.notice(p[0], '파티가 해산됐습니다'); } else { this.sendParty(p); for (const o of p) this.notice(o, e.name + ' 님이 파티를 나갔습니다'); }
  }
  partyKick(e, id) { if (e.party?.[0] !== e) return; const o = e.party.find(x => x.id === id); if (!o || o === e) return; this.partyLeave(o); this.notice(o, '파티에서 내보내졌습니다'); }
  // 파티장이 올라가면 로비에 있는 파티원도 함께 들어간다 (혼자 하는 AI 1대1은 제외)
  withParty(on, m) { if (m.kind === 'duel' && m.bots) return on; const s = new Set(); for (const e of on) { s.add(e); if (e.party?.[0] === e) for (const o of e.party) if (o.room === this.lobby) s.add(o); } return [...s]; }

  // ---------- 이동 ----------
  state(e, m, now) {
    if (!e.alive || m.e !== e.epoch) return;
    const p = vec(m.p); e.budget = Math.min(e.budget + (now - e.lastMove) * 13, 8); e.lastMove = now; e.yaw = num(m.y); e.pitch = num(m.i); e.low = m.c === 1;
    if (m.w !== e.w && m.w >= 0 && e.prof.load.includes(m.w) && !(form(e) && W[m.w].kind === 'gun')) { e.w = m.w; e.reloadUntil = -1; e.nextFire = Math.max(e.nextFire, now + .25); }
    if ((e.room.duel && e.room.phase === 'ready') || now < e.stunUntil) return;  // 라운드 시작 전이나 무량공처 안에서는 제자리
    const dist = Math.hypot(p.x - e.p.x, p.z - e.p.z), map = e.room.map;
    if (dist > e.budget || Math.abs(p.x) > map.hx || Math.abs(p.z) > map.hz || p.y < -1 || p.y > 12) { e.epoch++; this.send(e, { t: 'tp', p: arr(e.p), e: e.epoch }); return; }
    e.budget -= dist; e.p = p;
  }
  move(e, to) {
    const from = e.room; if (from) { drop(from.ents, e); from.dirty = true; }
    e.room = to; e.k = e.d = e.rw = 0; e.team = -1;
    const mate = to.team && e.party ? to.ents.find(o => o.party === e.party) : null, cnt = t => to.ents.filter(o => !o.bot && o.team === t).length;
    if (mate) e.team = mate.team; else if (to.team) e.team = cnt(0) <= cnt(1) ? 0 : 1;
    to.ents.push(e); to.dirty = true; W.forEach((w, i) => { e.ammo[i] = w.mag; e.nadeAt[i] = 0; });
    this.place(e); if (e.party) this.sendParty(e.party);
    this.send(e, { t: 'scene', room: to.mode.key, map: to.mapName, kind: to.mode.kind, team: e.team, p: arr(e.p), yaw: R(e.yaw), e: e.epoch });
    if (from) this.left(from); this.fixBots(to);
  }
  place(e) {
    const r = e.room, now = this.now; let best = r.map.spawns[0], bs = -1e9;
    if (r.duel) best = r.map.spawns[(Math.max(0, r.ents.indexOf(e)) + r.round) % 2];  // 라운드마다 자리를 바꾼다
    else for (const s of r.map.spawns) {
      if (r.team && (e.team === 0 ? s.x > -20 : s.x < 20)) continue;
      let near = 40; for (const o of r.ents) { const d = len(sub(o.p, s)); if (o !== e && o.alive && (!r.team || o.team !== e.team || d < 2)) near = Math.min(near, d); }
      const sc = near + rnd() * 12; if (sc > bs) { bs = sc; best = s; }
    }
    Object.assign(e, { p: copy(best), yaw: r.lobby ? 0 : Math.atan2(best.x, best.z), pitch: 0, hp: maxHp(e), adapt: new Set(), cools: [0, 0, 0, 0], castUntil: 0, stunUntil: 0, shove: null, alive: true, epoch: e.epoch + 1, protectUntil: r.duel ? 0 : now + PROTECT, reloadUntil: -1, nextFire: 0, parryUntil: 0, parryAt: 0, budget: 5, lastMove: now, target: null, path: null, hurtBy: -1, hurtAt: -9, hist: [], low: false });
    if (!e.bot) e.w = home(e); else if (e.gun !== undefined) e.w = e.gun;
    // 수류탄은 죽어도 바로 채워지지 않고 충전 시간을 이어 간다. 1대1은 라운드마다 새로 받는다
    W.forEach((w, i) => { if (w.kind !== 'nade' || r.duel) { e.ammo[i] = w.mag; e.nadeAt[i] = 0; } }); this.sendNades(e);
  }
  spawn(e) { this.place(e); this.send(e, { t: 'spawn', p: arr(e.p), yaw: R(e.yaw), e: e.epoch }); }
  left(r) {
    if (r.lobby) return;
    if (!r.humans) { drop(this.rooms, r); for (const p of this.pads) if (p.room === r) p.room = null; return; }
    if (r.state !== 'play') return;
    if (!r.mode.bots && r.ents.length === 1) this.end(r, this.now, r.ents[0]); else this.fixBots(r);  // 상대가 나가면 남은 사람이 승리
  }
  fixBots(r) {
    if (r.lobby || !r.mode.bots || r.state !== 'play') return;
    if (r.duel) return this.bots(r, -1, 1); if (!r.team) return this.bots(r, -1, Math.max(0, FFA_SIZE - r.humans));
    const h = t => r.ents.filter(e => !e.bot && e.team === t).length, a = h(0), b = h(1), size = Math.max(TEAM_SIZE, a, b); this.bots(r, 0, size - a); this.bots(r, 1, size - b);
  }
  bots(r, team, want) {
    const have = r.ents.filter(e => e.bot && e.team === team);
    while (have.length > want) { drop(r.ents, have.pop()); r.dirty = true; }
    while (have.length < want) {
      const free = BOTS.filter(b => !r.ents.some(x => x.name === b)), g = BOT_GUNS[r.mode.skill], n = new Ent({ id: this.nextId++, name: free[pick(free.length)] ?? '봇', color: pick(6), team, room: r, skill: r.mode.skill, w: g[pick(g.length)] });
      r.ents.push(n); this.place(n); have.push(n); r.dirty = true;
    }
  }

  // ---------- 라운드 (1대1) ----------
  startRound(r, now) { r.round++; r.phase = 'ready'; r.phaseEnd = now + READY_TIME; r.pets = []; r.nades = []; r.cuts = []; r.casts = []; r.voids = []; r.dirty = true; for (const e of r.ents) this.spawn(e); }
  endRound(r, win, now) { r.phase = 'over'; r.phaseEnd = now + ROUND_GAP; r.dirty = true; if (win) { win.rw++; this.reward(win, IRON_ROUND[r.mode.skill], '라운드 승리'); } this.cast(r, { t: 'round', win: win ? win.id : -1, n: r.round }); }
  tickRound(r, now) {
    if (now < r.phaseEnd) return;
    if (r.phase === 'ready') { r.phase = 'fight'; r.phaseEnd = now + ROUND_TIME; }
    else if (r.phase === 'fight') { const [a, b] = r.ents, x = a.hp / maxHp(a), y = b.hp / maxHp(b); this.endRound(r, x === y ? null : x > y ? a : b, now); }  // 시간이 다 되면 체력이 많은 쪽이 이긴다
    else if (r.round >= ROUNDS) this.end(r, now, null); else this.startRound(r, now);
  }

  // ---------- 사격 ----------
  startReload(e, now) { const w = W[e.w]; if (!e.alive || e.reloadUntil > 0 || w.kind !== 'gun' || e.ammo[e.w] >= w.mag) return; e.reloadUntil = now + w.reload; }
  endReload(e, now) { if (e.reloadUntil > 0 && now >= e.reloadUntil - .1) { e.ammo[e.w] = W[e.w].mag; e.reloadUntil = -1; } }
  sendNades(e) { if (e.bot) return; const w = e.prof.load[3]; this.send(e, { t: 'nade', w, n: e.ammo[w], left: e.nadeAt[w] > 0 ? R(Math.max(0, e.nadeAt[w] - this.now), 2) : 0 }); }
  recharge(e, now) { if (e.bot) return; const w = e.prof.load[3]; if (e.nadeAt[w] <= 0 || now < e.nadeAt[w]) return; e.ammo[w]++; e.nadeAt[w] = e.ammo[w] < W[w].mag ? now + W[w].reload : 0; this.sendNades(e); }
  fire(e, m, now) {
    this.endReload(e, now); const w = W[e.w];
    // 인터넷으로 뭉쳐서 도착한 연사도 받아 주되, 전체 발사 속도는 넘지 못하게 한다
    if (!e.room.live || !e.alive || now < e.stunUntil || now < e.castUntil || e.reloadUntil > 0 || m.w !== e.w || e.ammo[e.w] <= 0 || now < e.nextFire - .25) return;
    let o = vec(m.o); if (len(sub(o, e.eye)) > 2.5) o = e.eye;
    const dirs = []; for (const d of m.d) { const v = vec(d), l = len(v); if (l > .5 && l < 2 && dirs.length < w.pellets) dirs.push(mul(v, 1 / l)); }
    if (!dirs.length) return; const at = Math.max(now - REWIND, Math.min(now, num(m.at)));
    if (w.kind === 'melee') this.slash(e, o, dirs[0], now, at); else if (w.kind === 'nade') this.throwNade(e, dirs[0], now); else this.shoot(e, o, dirs, now, at, 1);
  }
  // 카타나 스킬: 켜져 있는 동안 날아온 총알이 쏜 사람에게 돌아간다
  parry(e, now) { if (!e.room.live || !e.alive || W[e.w].skill !== 'parry' || now < e.parryAt - .15) return; e.parryUntil = now + PARRY_TIME + .2;  // 인터넷 지연만큼 조금 넉넉하게
     e.parryAt = now + PARRY_COOL; e.protectUntil = 0; this.cast(e.room, { t: 'parry', id: e.id }); }
  // 무한한 검 스킬: 엄청 큰 구슬. 여러 명을 한 번씩 때리며 지나가고 벽에 닿으면 터진다
  blast(e, now) {
    const r = e.room, w = W[e.w]; if (!r.live || !e.alive || now < e.parryAt - .15) return; e.parryAt = now + PARRY_COOL; e.protectUntil = 0;
    const c = Math.cos(e.pitch), v = V(-Math.sin(e.yaw) * c * BLAST_SPEED, Math.sin(e.pitch) * BLAST_SPEED, -Math.cos(e.yaw) * c * BLAST_SPEED);
    r.nades.push({ id: this.nextId++, orb: w.blast, big: true, hits: new Set(), born: now, w: e.w, by: e, p: copy(e.eye), v, at: now + BLAST_LIFE }); this.cast(r, { t: 'blast', id: e.id, p: arr(e.eye, 2) });
  }
  // ---------- 고죠 ----------
  gojo(e, n, now) {
    const r = e.room, art = ARTS[W[e.w].skill], sk = { sukuna: 1, meguna: 2 }[W[e.w].skill] ?? 0; if (!art.use.includes(n) || !r.live || !e.alive || now < e.castUntil || now < e.cools[n] - .15) return;
    e.cools[n] = now + art.cool[n]; e.castUntil = now + art.wait[n]; e.protectUntil = n === 3 ? e.castUntil : 0;  // 영역전개 연출 동안에는 다치지 않는다
    if (sk === 2 && n === 1) this.worldCut(e, now, true); else if (n < 2) this.spell(e, [n, 3, 6][sk], now); else r.casts.push({ by: e, n, sk, at: e.castUntil });
    this.cast(r, { t: 'gojo', id: e.id, n, p: arr(e.p, 2), cool: art.cool[n], wait: art.wait[n], ...(sk && { k: sk }) });
  }
  spell(e, n, now) {
    const c = Math.cos(e.pitch), d = V(-Math.sin(e.yaw) * c, Math.sin(e.pitch), -Math.cos(e.yaw) * c), k = [AO, AKA, MURA, CLEAVE, FUGA, EDGE, NUE][n], far = add(e.eye, mul(d, n === 2 ? 1.6 : .7)), p = n !== 2 && e.room.map.inside(far.x, far.y, far.z, .1) ? copy(e.eye) : far;
    e.room.nades.push({ id: this.nextId++, spell: n, w: e.w, by: e, p, v: mul(d, k.speed), born: now, at: now + k.life, hits: new Set(), tug: 0 });
  }
  // 밀거나 끌어당긴다. 사람은 자기 화면에서, 봇은 여기서 움직인다
  push(t, d, speed, time, now, up = 0) { const l = Math.max(.1, Math.hypot(d.x, d.z)), x = d.x / l * speed, z = d.z / l * speed; if (t.bot) t.shove = { x, z, until: now + time }; else this.send(t, { t: 'push', x: R(x, 2), z: R(z, 2), s: time, up }); }
  tickSpell(r, n, now, dt) {
    const h = dt / 4, mid = t => V(t.p.x, t.p.y + (t.low ? .6 : 1), t.p.z), near = t => len(sub(V(t.p.x, Math.max(t.p.y + .2, Math.min(t.p.y + (t.low ? 1.1 : 1.6), n.p.y)), t.p.z), n.p));
    const burst = k => { drop(r.nades, n); this.cast(r, { t: 'gpop', n: n.spell, p: arr(n.p, 2) }); for (const t of [...r.all]) if (foe(r, n.by, t) && near(t) < k.r && r.map.sees(n.p, mid(t))) { const d = n.spell ? sub(t.p, n.p) : sub(n.p, t.p); this.push(t, d, k.force, .32, now, n.spell ? 5 : 0); this.hurt(n.by, t, Math.round(k.dmg * (1 - (k.fall ?? 0) * Math.min(1, near(t) / k.r))), false, n.w, now, GOJO_NAME[n.spell]); if (r.state !== 'play') return; } };
    if (n.spell === 3 || n.spell > 4) {  // 참격과 누에: 여러 명을 지나가며 맞히고 벽에서 사라진다
      const K = { 3: CLEAVE, 5: EDGE, 6: NUE }[n.spell];
      for (let s = 0; s < 4; s++) {
        const q = add(n.p, mul(n.v, h)); if (now >= n.at || q.y < .1 || r.map.inside(q.x, q.y, q.z, .1)) { drop(r.nades, n); this.cast(r, { t: 'gpop', n: n.spell, p: arr(n.p, 2) }); return; } n.p = q;
        for (const t of [...r.all]) {
          if (!foe(r, n.by, t) || n.hits.has(t) || near(t) > K.r || !r.map.sees(n.p, mid(t))) continue;
          if (this.parrying(t, now)) { this.cast(r, { t: 'deflect', id: t.id, to: arr(mid(n.by), 1), w: n.w, at: [arr(n.p, 1)] }); const a = sub(mid(n.by), n.p); n.v = mul(a, K.speed / Math.max(.1, len(a))); n.by = t; n.at = now + K.life; n.hits.clear(); return; }
          const safe = now < t.protectUntil; n.hits.add(t); this.hurt(n.by, t, K.dmg, false, n.w, now, GOJO_NAME[n.spell]); if (r.state !== 'play') return;
          if (K.stun && t.alive && !safe) this.freeze(t, K.stun, now, '누에');
        }
      } return;
    }
    if (n.spell === 4) {  // 푸가: 닿으면 넓게 불타오른다. 가운데일수록 아프다
      for (let s = 0; s < 4; s++) { const q = add(n.p, mul(n.v, h)); if (now >= n.at || q.y < .1 || r.map.inside(q.x, q.y, q.z, .1)) return burst(FUGA); n.p = q; if (r.all.some(t => foe(r, n.by, t) && near(t) < .9)) return burst(FUGA); } return;
    }
    if (n.spell === 2) {  // 무라사키: 벽도 지우며 지나간다
      for (let s = 0; s < 4; s++) {
        n.p = add(n.p, mul(n.v, h)); n.p.y = Math.max(1.3, n.p.y);
        for (const t of [...r.all]) { if (!foe(r, n.by, t) || n.hits.has(t) || near(t) > MURA.r + .35) continue; n.hits.add(t); this.hurt(n.by, t, MURA.dmg, false, n.w, now, GOJO_NAME[2]); if (r.state !== 'play') return; }
      }
      if (now >= n.at || Math.abs(n.p.x) > r.map.hx + 3 || Math.abs(n.p.z) > r.map.hz + 3) { drop(r.nades, n); this.cast(r, { t: 'gpop', n: 2, p: arr(n.p, 2) }); } return;
    }
    if (n.spell === 1) {  // 아카: 닿으면 터지며 날려 버린다
      for (let s = 0; s < 4; s++) {
        const q = add(n.p, mul(n.v, h)); if (now >= n.at || q.y < .1 || r.map.inside(q.x, q.y, q.z, .1)) return burst(AKA); n.p = q;
        for (const t of r.all) {
          if (!foe(r, n.by, t) || near(t) > .8) continue;
          if (this.parrying(t, now)) { this.cast(r, { t: 'deflect', id: t.id, to: arr(mid(n.by), 1), w: n.w, at: [arr(n.p, 1)] }); const a = sub(mid(n.by), n.p); n.v = mul(a, AKA.speed / Math.max(.1, len(a))); n.by = t; n.at = now + AKA.life; return; }
          return burst(AKA);
        }
      } return;
    }
    // 아오: 날아가다 멈춰서 끌어당기고, 마지막에 움푹 터진다
    if (now >= n.at) return burst(AO); if (now - n.born > AO.fly) n.v = V(0, 0, 0);
    for (let s = 0; s < 4; s++) { const q = add(n.p, mul(n.v, h)); if (q.y < .6 || r.map.inside(q.x, q.y, q.z, .3)) { n.v = V(0, 0, 0); break; } n.p = q; }
    if (now >= n.tug) { n.tug = now + .1; for (const t of r.all) if (foe(r, n.by, t) && near(t) < AO.pull && r.map.sees(n.p, mid(t))) { const d = sub(n.p, t.p), l = Math.hypot(d.x, d.z); if (l > .7) this.push(t, d, Math.min(AO.force, l * 5), .16, now); if (near(t) < .9) n.v = V(0, 0, 0); } }
  }
  freeze(t, left, now, why) { t.stunUntil = Math.max(why ? t.stunUntil : 0, now + left); t.parryUntil = 0; this.send(t, { t: 'stun', left: R(t.stunUntil - now, 2), ...(why && { why }) }); }
  // ---------- 마허라 소환: 주인 대신 가까운 상대를 쫓아가 벤다. 총에 적응하고, 시간이 다 되거나 주인이 쓰러지면 사라진다 ----------
  summon(e, now) {
    const r = e.room, x = e.p.x - Math.sin(e.yaw) * 1.8, z = e.p.z - Math.cos(e.yaw) * 1.8, p = r.map.clear(x, z, .45) && r.map.sees(e.eye, V(x, 1, z)) ? V(x, 0, z) : copy(e.p);
    const o = new Ent({ id: this.nextId++, name: (e.name + '의 마허라').slice(0, 16), owner: e, color: e.color, team: e.team, room: r, w: PET.w, hp: PET.hp, p, yaw: e.yaw, until: now + PET.time, nextFire: now + .7 });
    r.pets.push(o); r.dirty = true; this.cast(r, { t: 'summon', id: e.id, p: arr(p, 2) });
  }
  dropPet(r, o) { if (!o.alive) return; o.alive = false; drop(r.pets, o); r.dirty = true; this.cast(r, { t: 'petend', p: arr(o.p, 2) }); }
  tickPets(r, now, dt) {
    for (const o of [...r.pets]) {
      if (!o.alive) continue; if (now >= o.until || !o.owner.alive || !r.ents.includes(o.owner)) { this.dropPet(r, o); continue; }
      if (!r.live || now < o.stunUntil) continue; let t = null, bd = 1e9;
      for (const q of r.all) if (foe(r, o.owner, q) && q !== o) { const d = len(sub(q.p, o.p)); if (d < bd) { bd = d; t = q; } }
      if (!t) continue; const low = V(o.p.x, .5, o.p.z), see = r.map.sees(low, V(t.p.x, .5, t.p.z)); let d = sub(t.p, o.p);
      if (bd < PET.reach && r.map.sees(o.eye, add(t.p, V(0, 1, 0)))) {
        o.yaw = Math.atan2(-d.x, -d.z); if (now < o.nextFire) continue; o.nextFire = now + PET.rate; this.cast(r, { t: 'shot', id: o.id, w: o.w, o: arr(o.eye, 2), e: [] });
        this.hurt(o.owner, t, PET.dmg, false, o.w, now, '마허라'); if (!r.live) return; continue;
      }
      if (see && bd > 1.2 && now >= (o.detour ?? 0)) o.path = null; else { if (!o.path || now >= o.thinkAt) { o.thinkAt = now + .5; o.path = r.map.path(o.p, t.p); o.pi = 0; } while (o.pi < o.path.length && Math.hypot(o.path[o.pi].x - o.p.x, o.path[o.pi].z - o.p.z) < .35) o.pi++; if (o.pi < o.path.length) d = sub(o.path[o.pi], o.p); }
      const l = Math.hypot(d.x, d.z); if (l < .05) continue; const s = Math.min(l, PET.speed * dt), x = o.p.x + d.x / l * s, z = o.p.z + d.z / l * s; o.yaw = wrap(o.yaw + wrap(Math.atan2(-d.x, -d.z) - o.yaw) * Math.min(1, dt * 12)); const ox = o.p.x, oz = o.p.z;
      if (r.map.clear(x, z, .4)) { o.p.x = x; o.p.z = z; } else if (r.map.clear(x, o.p.z, .4)) o.p.x = x; else if (r.map.clear(o.p.x, z, .4)) o.p.z = z;
      if (Math.hypot(o.p.x - ox, o.p.z - oz) < s * .4 && now >= (o.detour ?? 0)) { o.detour = now + 1.2; o.path = null; }  // 모서리에 걸리면 길을 찾아 돌아간다
    }
  }
  tickGojo(r, now) {
    for (const c of [...r.casts]) {
      if (c.by.alive && r.ents.includes(c.by) && now < c.at) continue; drop(r.casts, c); if (!c.by.alive || !r.ents.includes(c.by) || !r.live) continue;
      if (c.n === 2 && c.sk === 2) this.summon(c.by, now); else if (c.n === 2) this.spell(c.by, c.sk ? 4 : 2, now); else if (c.sk) { r.voids.push({ by: c.by, w: c.by.w, sk: true, p: copy(c.by.p), until: now + SHRINE.time, next: now + .3 }); this.cast(r, { t: 'void', k: 1, id: c.by.id, p: arr(c.by.p, 2), yaw: R(c.by.yaw, 2), r: SHRINE.r, time: SHRINE.time }); } else { const v = { by: c.by, p: copy(c.by.p), until: now + VOID.time }; r.voids.push(v); this.cast(r, { t: 'void', id: c.by.id, p: arr(v.p, 2), r: VOID.r, time: VOID.time }); }
    }
    // 무량공처: 안에 있는 상대는 영역이 끝날 때까지 아무것도 못 한다
    for (const v of [...r.voids]) {
      const over = !v.by.alive || !r.ents.includes(v.by);
      if (over || now >= v.until) { drop(r.voids, v); if (over) { this.cast(r, { t: 'voidend', id: v.by.id }); if (!v.sk) for (const t of r.ents) if (now < t.stunUntil) this.freeze(t, 0, now); } continue; }
      if (v.sk) {  // 복마어주자: 벽 너머까지 안에 있는 상대를 쉬지 않고 벤다
        if (now < v.next) continue; v.next += SHRINE.every;
        for (const t of [...r.all]) if (foe(r, v.by, t) && Math.hypot(t.p.x - v.p.x, t.p.z - v.p.z) < SHRINE.r) { this.hurt(v.by, t, SHRINE.dmg, false, v.w, now, '복마어주자'); if (r.state !== 'play') return; }
        continue;
      }
      for (const t of r.all) if (foe(r, v.by, t) && now >= t.protectUntil && t.stunUntil < v.until - .05 && Math.hypot(t.p.x - v.p.x, t.p.z - v.p.z) < VOID.r) this.freeze(t, v.until - now, now);
    }
    for (const t of r.all) if (t.shove) { if (now >= t.shove.until) { t.shove = null; continue; } const s = Math.min(.1, now - (t.shove.last ?? now - .033)); t.shove.last = now; const x = t.p.x + t.shove.x * s, z = t.p.z + t.shove.z * s; if (r.map.clear(x, t.p.z, .4)) t.p.x = x; if (r.map.clear(t.p.x, z, .4)) t.p.z = z; t.path = null; }
  }
  // 마허라 스킬, 세계참: 잠깐 뜸을 들인 뒤 세로로 선 참격이 맵 끝까지 벽도 가르며 지나간다. 닿으면 즉사, 반사할 수 없다
  worldCut(e, now, art) {
    const r = e.room; if (!art && (!r.live || !e.alive || now < e.parryAt - .15)) return; if (!art) e.parryAt = now + CUT_COOL; e.protectUntil = 0;
    r.cuts.push({ by: e, w: e.w, o: copy(e.p), x: -Math.sin(e.yaw), z: -Math.cos(e.yaw), at: now + CUT_WAIT, far: 0, hits: new Set() });
    this.cast(r, { t: 'world', id: e.id, p: arr(e.p, 2), yaw: R(e.yaw, 3), wait: CUT_WAIT, speed: CUT_SPEED, cool: CUT_COOL });
  }
  tickCuts(r, now) {
    for (const c of [...r.cuts]) {
      if (now < c.at) { if (!c.by.alive) drop(r.cuts, c); continue; }
      const from = c.far; c.far = (now - c.at) * CUT_SPEED;
      for (const t of [...r.all]) {
        if (!foe(r, c.by, t) || c.hits.has(t)) continue; const dx = t.p.x - c.o.x, dz = t.p.z - c.o.z, f = dx * c.x + dz * c.z;
        if (f < from - .6 || f > c.far + .6 || f < 0 || Math.abs(dx * c.z - dz * c.x) > CUT_WIDE) continue;
        c.hits.add(t); this.hurt(c.by, t, t.hp, false, c.w, now); if (r.state !== 'play') return;
      }
      if (c.far > CUT_RANGE) drop(r.cuts, c);
    }
  }
  parrying(e, now) { return e.alive && now < e.parryUntil && W[e.w].skill === 'parry'; }
  cool(e, w, now) { e.nextFire = Math.max(e.nextFire, now - .1) + w.rate; e.protectUntil = 0; }
  slash(e, o, d, now, at) {
    const w = gear(e), r = e.room; this.cool(e, w, now); this.cast(r, { t: 'shot', id: e.id, w: e.w, o: arr(o, 2), e: [] });
    if (w.skill === 'meguna') { this.spell(e, 5, now); return; }  // 평타가 날아가는 참격이다
    let best = null, bd = w.range + .4;
    for (const v of r.all) {
      if (!foe(r, e, v)) continue;
      const p = v.at(at), c = sub(V(p.x, Math.max(p.y + .3, Math.min(p.y + (v.low ? 1.2 : 1.7), o.y)), p.z), o), l = len(c);
      if (l < bd && (l < .6 || (c.x * d.x + c.y * d.y + c.z * d.z) / l > .72) && r.map.sees(o, add(o, c))) { best = v; bd = l; }
    }
    if (w.orb && rnd() < ORB_CHANCE) { const p = add(o, mul(d, .6)), q = r.map.inside(p.x, p.y, p.z, .1) ? copy(e.eye) : p; r.nades.push({ id: this.nextId++, orb: w.orb, w: e.w, by: e, p: q, v: mul(d, ORB_SPEED), at: now + ORB_LIFE }); this.cast(r, { t: 'orb', p: arr(q, 2) }); }
    if (best) this.hurt(e, best, w.dmg, false, e.w, now);  }
  throwNade(e, d, now) {
    const w = W[e.w]; this.cool(e, w, now); e.ammo[e.w]--; if (e.nadeAt[e.w] <= 0) e.nadeAt[e.w] = now + w.reload; this.sendNades(e);
    let p = add(e.eye, mul(d, .3)); if (e.room.map.inside(p.x, p.y, p.z, .1)) p = e.eye;
    e.room.nades.push({ id: this.nextId++, w: e.w, by: e, p, v: add(mul(d, 17), V(0, 3, 0)), at: now + 2 }); this.cast(e.room, { t: 'shot', id: e.id, w: e.w, o: arr(p, 2), e: [] });
  }
  // 보라 구슬: 곧게 날아가다 처음 닿은 상대를 때리고 터진다. 카타나로 반사하면 주인이 바뀌어 되돌아간다
  tickOrb(r, n, now, dt) {
    const h = dt / 4, pop = () => { drop(r.nades, n); this.cast(r, { t: 'pop', p: arr(n.p, 2), big: n.big ? 1 : 0 }); }, size = n.big ? Math.min(BLAST_SIZE, .5 + (now - n.born) * 5) : ORB_SIZE, speed = n.big ? BLAST_SPEED : ORB_SPEED;
    for (let s = 0; s < 4; s++) {
      n.p = add(n.p, mul(n.v, h)); if (now >= n.at || n.p.y < .05 || r.map.inside(n.p.x, n.p.y, n.p.z, .1)) return pop();
      for (const t of r.all) {
        if (!foe(r, n.by, t) || n.hits?.has(t)) continue;
        const c = V(t.p.x, Math.max(t.p.y + .3, Math.min(t.p.y + (t.low ? 1.1 : 1.6), n.p.y)), t.p.z); if (len(sub(c, n.p)) > size + .4 || (n.big && !r.map.sees(n.p, c))) continue;  // 큰 구슬도 벽 너머는 못 때린다
        if (this.parrying(t, now)) { this.cast(r, { t: 'deflect', id: t.id, to: arr(add(n.by.p, V(0, 1.1, 0)), 1), w: n.w, at: [arr(n.p, 1)] }); const a = sub(add(n.by.p, V(0, 1.1, 0)), n.p); n.v = mul(a, speed / Math.max(.1, len(a))); n.by = t; n.at = now + (n.big ? BLAST_LIFE : ORB_LIFE); n.hits?.clear(); return; }
        if (n.big) { n.hits.add(t); this.hurt(n.by, t, n.orb, false, n.w, now); if (!r.live) return; continue; }
        pop(); this.hurt(n.by, t, n.orb, false, n.w, now); return;
      }
    }
  }
  tickNades(r, now, dt) {
    for (const n of [...r.nades]) {
      if (n.spell !== undefined) { this.tickSpell(r, n, now, dt); if (r.state !== 'play') return; continue; }
      if (n.orb) { this.tickOrb(r, n, now, dt); if (r.state !== 'play') return; continue; }      const m = r.map, h = dt / 4, { p, v } = n;
      for (let s = 0; s < 4; s++) {
        v.y -= 16 * h;
        if (m.inside(p.x + v.x * h, p.y, p.z, .1)) v.x *= -.45; else p.x += v.x * h;
        if (m.inside(p.x, p.y, p.z + v.z * h, .1)) v.z *= -.45; else p.z += v.z * h;
        if (m.inside(p.x, p.y + v.y * h, p.z, .1)) { v.y *= -.4; v.x *= .85; v.z *= .85; } else p.y += v.y * h;
      }
      if (now < n.at) continue;
      drop(r.nades, n); const w = W[n.w]; this.cast(r, { t: 'boom', p: arr(p, 2), r: w.range });
      for (const t of [...r.all]) {
        if (t !== n.by && !foe(r, n.by, t)) continue;
        const c = add(t.p, V(0, t.low ? .6 : .9, 0)), l = len(sub(c, p)); if (l > w.range || !(m.sees(p, c) || m.sees(p, t.eye))) continue;
        const dm = w.dmg * Math.min(1, 1.25 * (1 - l / w.range)) * (t === n.by ? .5 : 1); if (dm >= 1) this.hurt(n.by, t, Math.trunc(dm), false, n.w, now);
      }
    }
  }
  shoot(e, o, dirs, now, at, k) {
    const w = W[e.w], r = e.room, wi = e.w, dmg = new Map(), heads = new Set(), ends = [], back = new Map(); this.cool(e, w, now); e.ammo[wi]--;
    for (const d of dirs) {
      let best = r.map.ray(o, d, w.range), hit = null, head = false;
      for (const v of r.all) {
        if (!foe(r, e, v)) continue; const p = v.at(at), neck = v.low ? .9 : 1.4;
        const tb = rayBox(o, d, V(p.x - .4, p.y, p.z - .4), V(p.x + .4, p.y + neck, p.z + .4)), th = rayBox(o, d, V(p.x - .24, p.y + neck, p.z - .24), V(p.x + .24, p.y + neck + .5, p.z + .24));
        if (tb >= 0 && tb < best) { best = tb; hit = v; head = false; } if (th >= 0 && th < best) { best = th; hit = v; head = true; }
      }
      ends.push([...arr(add(o, mul(d, best)), 1), hit ? 1 : 0]); if (!hit) continue;
      const far = w.pellets > 1 && best > 10 ? Math.max(.25, 1 - (best - 10) / 20) : 1, a = w.dmg * k * (head ? 1.8 : 1) * far;
      if (this.parrying(hit, now)) { const b = back.get(hit) ?? { dmg: 0, at: [] }; b.dmg += w.dmg * far; b.at.push(ends.at(-1).slice(0, 3)); back.set(hit, b); continue; }
      dmg.set(hit, (dmg.get(hit) ?? 0) + a); if (head) heads.add(hit);
    }
    this.cast(r, { t: 'shot', id: e.id, w: wi, o: arr(o, 2), e: ends });
    for (const [v, a] of dmg) this.hurt(e, v, Math.ceil(a - 1e-9), heads.has(v), wi, now);
    for (const [v, b] of back) { this.cast(r, { t: 'deflect', id: v.id, to: arr(add(e.p, V(0, 1.1, 0)), 1), w: wi, at: b.at }); this.hurt(v, e, Math.ceil(b.dmg - 1e-9), false, v.w, now); }
    if (e.ammo[wi] <= 0) this.startReload(e, now);
  }
  hurt(by, v, dmg, head, w, now, how) {
    const r = v.room; if (!r.live || now < v.protectUntil || !v.alive) return; const learn = W[w].kind === 'gun' && (v.owner || form(v)?.adapt);
    if (learn && v.adapt.has(w)) { this.send(by, { t: 'immune', w, name: v.name }); return; }  // 이미 적응한 총은 통하지 않는다
    v.hp -= dmg; v.hurtBy = by.id; v.hurtAt = now; const kill = v.hp <= 0, self = by === v;
    if (!self) this.send(by, { t: 'hit', dmg, head, kill }); this.send(v, { t: 'hurt', dmg, p: arr(by.p, 1) }); if (!kill) { if (learn) { v.adapt.add(w); this.cast(r, { t: 'adapt', id: v.id, w }); } return; }
    if (v.owner) { this.dropPet(r, v); return; }
    v.hp = 0; v.alive = false; v.d++; v.respawnAt = now + RESPAWN; r.dirty = true;
    if (!self) { by.k++; if (by.room === r) this.reward(by, IRON_KILL[v.bot ? v.skill : 3], head ? '헤드샷' : '처치'); if (r.team) r.score[by.team]++; }
    this.cast(r, { t: 'kill', k: by.id, v: v.id, w, h: head, wait: RESPAWN, ...(how && { s: how }) });
    if (r.duel) this.endRound(r, r.ents.find(e => e !== v), now); else if (!self && (r.team ? r.score[by.team] >= TEAM_KILLS : by.k >= FFA_KILLS)) this.end(r, now, null);
  }
  end(r, now, forced) {
    r.state = 'end'; r.endAt = now + END_TIME; r.dirty = true; r.pets = []; r.nades = []; r.cuts = []; r.casts = []; r.voids = []; let win;
    if (r.team) win = r.score[0] === r.score[1] ? -1 : r.score[0] > r.score[1] ? 0 : 1; else if (forced) win = forced.id;
    else { const s = e => r.duel ? e.rw : e.k, o = [...r.ents].sort((a, b) => s(b) - s(a)); win = o.length > 1 && s(o[0]) === s(o[1]) ? -1 : o[0].id; }
    for (const e of r.ents) if (win >= 0 && (r.team ? e.team === win : e.id === win)) this.reward(e, IRON_WIN[r.mode.skill], '경기 승리');
    this.sendRoster(r); this.cast(r, { t: 'end', win, left: !!forced });
  }

  // ---------- 메인 루프: 1초에 30번 ----------
  tick() {
    const now = this.now, dt = Math.min(now - this.last, .1); this.last = now; this.tickPads(now);
    for (const r of [...this.rooms]) {
      if (!r.humans) continue;
      if (r.state === 'play') {
        if (r.duel) this.tickRound(r, now);
        for (const e of [...r.ents]) {
          this.endReload(e, now); this.recharge(e, now);
          if (!e.alive && !r.duel && now >= e.respawnAt) this.spawn(e); else if (e.alive && e.bot && r.live && now >= e.stunUntil) this.think(e, now, dt);
          if (r.state !== 'play') break; if (e.alive) this.packs(r, e, now);
        }
        if (r.state === 'play') this.tickNades(r, now, dt); if (r.state === 'play') this.tickCuts(r, now); if (r.state === 'play') this.tickGojo(r, now); if (r.state === 'play' && r.pets.length) this.tickPets(r, now, dt);
        if (r.state === 'play' && !r.duel && now >= r.endAt) this.end(r, now, null);
      } else if (r.state === 'end' && now >= r.endAt) { for (const e of r.ents.filter(x => !x.bot)) this.move(e, this.lobby); continue; }
      for (const e of r.all) { e.hist.push({ t: now, p: copy(e.p) }); if (e.hist.length > 30) e.hist.shift(); }
      if (r.dirty) this.sendRoster(r);
      const ps = r.all.map(e => [e.id, ...arr(e.p, 2), R(e.yaw, 2), R(e.pitch, 2), e.w, e.hp, e.alive ? 1 : 0, now < e.protectUntil ? 1 : 0, e.low ? 1 : 0]);
      if (r.lobby) this.cast(r, { t: 'snap', now: R(now), ps, pads: this.pads.map(p => [p.n, p.mode.min, p.goAt < 0 ? -1 : R(Math.max(0, p.goAt - now), 1), p.room ? p.room.state : 'idle', p.room ? p.room.humans : 0]) });
      else this.cast(r, { t: 'snap', now: R(now), ps, left: R(Math.max(0, (r.duel && r.state === 'play' ? r.phaseEnd : r.endAt) - now), 1), state: r.state, phase: r.phase, round: r.round, score: [...r.score], packs: r.packAt.map(a => now >= a ? 1 : 0), nades: r.nades.map(n => [n.id, ...arr(n.p, 2), n.spell !== undefined ? 3 + n.spell : n.big ? 2 : n.orb ? 1 : 0, ...(n.spell > 2 ? [R(Math.atan2(-n.v.x, -n.v.z), 2), R(Math.atan2(n.v.y, Math.hypot(n.v.x, n.v.z)), 2)] : [])]) });
    }
  }
  sendRoster(r) { r.dirty = false; this.cast(r, { t: 'roster', ps: r.all.map(e => ({ id: e.id, ...(e.owner && { pet: e.owner.id }), name: e.name, color: e.color, team: e.team, k: e.k, d: e.d, rw: e.rw, bot: e.bot, form: e.owner ? 1 : form(e) ? ({ gojo: 2, sukuna: 3, meguna: 4 }[form(e).skill] ?? 1) : 0, skin: e.prof ? Object.fromEntries(e.prof.skin.map((s, i) => [i, s]).filter(([, s]) => s >= 0)) : {}, party: e.party ? e.party[0].id : 0 })) }); }
  tickPads(now) {
    for (const p of this.pads) {
      const m = p.mode; let r = p.room; const on = this.withParty(this.lobby.ents.filter(e => (e.p.x - p.x) ** 2 + (e.p.z - p.z) ** 2 < p.r * p.r), m); p.n = on.length;
      if (on.length < (r ? 1 : m.min) || (r && (r.state === 'end' || r.humans >= MAX_HUMANS))) { p.goAt = -1; continue; }
      if (p.goAt < 0) p.goAt = now + (r ? JOIN_COUNTDOWN : COUNTDOWN); if (now < p.goAt) continue; p.goAt = -1;
      // 1대1은 매번 새 방: AI전은 한 명씩, 플레이어전은 두 명씩 짝지어 들어간다
      if (m.kind === 'duel') for (let i = 0; i + m.min <= on.length; i += m.min) { const d = new Room(m, 'duel', this.duel); d.state = 'play'; d.phase = 'ready'; this.rooms.push(d); for (let k = 0; k < m.min; k++) this.move(on[i + k], d); this.startRound(d, now); }
      else { if (!r) { r = p.room = new Room(m, 'arena', this.arena); r.state = 'play'; r.endAt = now + MATCH_TIME; this.rooms.push(r); } for (const e of on.slice(0, MAX_HUMANS - r.humans)) this.move(e, r); }
    }
  }
  packs(r, e, now) { const top = maxHp(e); if (e.hp >= top) return; for (let i = 0; i < r.packAt.length; i++) if (now >= r.packAt[i] && len(sub(r.map.packs[i], e.p)) < 1.1) { e.hp = Math.min(top, e.hp + 50); r.packAt[i] = now + PACK_RESPAWN; this.send(e, { t: 'pack' }); return; } }

  // ---------- 봇 ----------
  think(b, now, dt) {
    b.gun ??= b.w; const swapTo = b.target?.adapt.has(b.gun) ? 1 : b.gun; if (b.w !== swapTo) { b.w = swapTo; b.reloadUntil = -1; b.nextFire = now + .4; }  // 총에 적응한 상대에게는 칼을 들고 달려든다
    const r = b.room, gun = W[b.w], g = () => rnd() + rnd() - 1, turn = (to, max) => { b.yaw = wrap(b.yaw + Math.max(-max, Math.min(max, wrap(to - b.yaw)))); return Math.abs(wrap(to - b.yaw)); };
    if (now >= b.thinkAt) {
      b.thinkAt = now + .2 + rnd() * .1; let best = null, bd = 45;
      for (const o of r.all) {
        if (!foe(r, b, o)) continue; const dist = len(sub(o.p, b.p)), off = Math.abs(wrap(Math.atan2(-(o.p.x - b.p.x), -(o.p.z - b.p.z)) - b.yaw));
        const aware = off < 1.1 || dist < 6 || (o.id === b.hurtBy && now - b.hurtAt < 2) || o === b.target;
        if (dist < bd && aware && r.map.sees(b.eye, add(o.p, V(0, o.low ? .7 : 1.1, 0)))) { best = o; bd = dist; }
      }
      if (best && best !== b.target) { b.seenAt = now; b.burstAt = now + BOT_REACT[b.skill] * (1 + rnd() * .8); }
      if (!best && b.target) { b.path = r.map.path(b.p, b.target.p); b.pi = 0; } b.target = best;
    }
    if (b.target && !b.target.alive) b.target = null;
    let mx = 0, mz = 0;
    if (b.target) {
      const d = sub(add(b.target.p, V(0, b.target.low ? .6 : 1.05, 0)), b.eye), flat = Math.hypot(d.x, d.z), dist = len(d), off = turn(Math.atan2(-d.x, -d.z), 6 * dt); b.pitch = Math.atan2(d.y, flat);
      if (now >= b.strafeAt) { b.strafeAt = now + .5 + rnd(); b.strafe = pick(3) - 1; }
      const ux = d.x / Math.max(flat, .01), uz = d.z / Math.max(flat, .01), stab = gun.kind === 'melee', want = stab ? 1.5 : gun.pellets > 1 ? 6 : 14, fwd = flat > want ? (stab ? 1 : .8) : flat < want * .4 ? -.6 : 0;
      mx = ux * fwd - uz * b.strafe * .8; mz = uz * fwd + ux * b.strafe * .8; b.path = null;
      if (stab) { if (dist < 2.3 && off < .5 && now >= b.nextFire) { this.slash(b, b.eye, mul(d, 1 / dist), now, now); b.nextFire = now + .6 + BOT_REACT[b.skill]; } }
      else if (b.reloadUntil < 0 && now >= b.burstAt && off < .25 && now >= b.nextFire + .05 && b.ammo[b.w] > 0) {
        const sp = BOT_ERROR[b.skill] + (now - b.seenAt < 1.2 ? .02 : 0) + (gun.pellets > 1 ? .03 : 0), dirs = Array.from({ length: gun.pellets }, () => { const v = add(mul(d, 1 / dist), mul(V(g(), g(), g()), sp)); return mul(v, 1 / len(v)); });
        this.shoot(b, b.eye, dirs, now, now, BOT_DAMAGE[b.skill]); if (!pick(6)) b.burstAt = now + BOT_REACT[b.skill] * (1 + rnd());
      }
    } else {
      if (b.ammo[b.w] < gun.mag / 2) this.startReload(b, now);
      if (b.hurtBy >= 0 && now - b.hurtAt < .6) { const h = r.ents.find(o => o.id === b.hurtBy); if (h) turn(Math.atan2(-(h.p.x - b.p.x), -(h.p.z - b.p.z)), 6 * dt); }
      if (!b.path || b.pi >= b.path.length) {
        const foes = r.ents.filter(o => foe(r, b, o)), goal = foes.length && pick(4) < (r.duel ? 3 : 2) ? foes[pick(foes.length)].p : V((rnd() * 2 - 1) * (r.map.hx - 2), 0, (rnd() * 2 - 1) * (r.map.hz - 2)); b.path = r.map.path(b.p, goal); b.pi = 0;
      }
      if (b.pi < b.path.length) { const d = sub(b.path[b.pi], b.p), l = Math.hypot(d.x, d.z); if (l < .3) b.pi++; else { mx = d.x / l; mz = d.z / l; if (now - b.hurtAt >= .6) turn(Math.atan2(-mx, -mz), 5 * dt); b.pitch *= .9; } }
    }
    const ml = Math.hypot(mx, mz); if (ml > 1) { mx /= ml; mz /= ml; }
    const s = BOT_SPEED[b.skill] * dt, nx = b.p.x + mx * s, nz = b.p.z + mz * s;
    if (r.map.clear(nx, nz, .4)) { b.p.x = nx; b.p.z = nz; } else if (r.map.clear(nx, b.p.z, .4)) b.p.x = nx; else if (r.map.clear(b.p.x, nz, .4)) b.p.z = nz; else if (ml > 0) b.path = null;  // 벽이면 한 축씩 미끄러지기
  }
}
