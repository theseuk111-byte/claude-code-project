// build_site.ps1이 만든 파일. 직접 고치지 않는다
{
// 핵쟁이 98 - 게임 규칙 (server.cs와 같은 내용). 방장의 브라우저에서 돈다. 여기를 고친 뒤 build_site.ps1을 실행한다.
const rnd = n => Math.floor(Math.random() * n), cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[rnd(a.length)];
const num = o => { const v = Number(o); if (!Number.isFinite(v)) throw new Error('숫자가 아님'); return v; };
const clean = (o, max) => (typeof o === 'string' ? o : '').replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim().slice(0, max);

/* ---------- 맵 ---------- */
// 맵의 1/4. 좌우/상하로 뒤집어 전체 맵이 된다. # 벽, T 높은 건물, B 컨테이너, c 상자, a b d e f 계단
const Outer = [
        "########################",
        "#.......................",
        "#..TT.....c......BBB....",
        "#..TT..........c........",
        "#.......##..............",
        "#..c....#....abdefB..c..",
        "#.......#...............",
        "#BB..c......c...###.....",
        "#B......................" ];
const Side = [ "#....c...", "#........", "#..##....", "#..#...c.", "#........", "#.....B..", "#..c..B..", "#.....B..", "#........", "#.###....", "#........", "#....cc..", "#........", "#..B.....", "#..B...c." ];
const Inner = [
        "################",
        "#...............",
        "#..c......##....",
        "#...BBB...#.....",
        "#.........#..cc.",
        "#.##..c.........",
        "#.#.......BB....",
        "#.#..##.........",
        "#....#....#..##.",
        "#.c..#..c.#..#..",
        "#.........#.....",
        "###..BB.........",
        "#......c...##...",
        "#....#.....#..c.",
        "#.BB.#..c.....cB",
        "#...........c.BB" ];
const N = 48, HEIGHTS = { '#': 4.5, T: 7, B: 2.4, c: 1.1, a: 0.4, b: 0.8, d: 1.2, e: 1.6, f: 2, '.': 0 };
const ROWS = (() => { const half = [...Outer, ...Side.map((q, i) => q + Inner[i + 1].slice(1))].map(r => r + [...r].reverse().join('')); return [...half, ...[...half].reverse()]; })();
const HS = ROWS.map(r => [...r].map(c => HEIGHTS[c]));
const H = (x, z) => x < 0 || z < 0 || x >= N || z >= N ? 4.5 : HS[z][x];
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
function flood(sx, sz) {
  const d = new Int16Array(N * N).fill(-1); if (H(sx, sz) > 0) return d;
  const q = [sx + sz * N]; d[q[0]] = 0;
  for (let i = 0; i < q.length; i++) { const x = q[i] % N, z = q[i] / N | 0; for (const [a, b] of DIRS) { const X = x + a, Z = z + b, k = X + Z * N; if (H(X, Z) > 0 || d[k] >= 0) continue; d[k] = d[q[i]] + 1; q.push(k); } }
  return d;
}
const SPAWNS = []; flood(1, 1).forEach((v, i) => { if (v >= 0) SPAWNS.push([i % N, i / N | 0]); });
function clear(ax, ay, az, bx, by, bz) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, n = Math.floor(Math.hypot(dx, dy, dz) / 0.25) + 1;
  for (let i = 1; i < n; i++) { const t = i / n; if (ay + dy * t < H(Math.floor((ax + dx * t) / 2), Math.floor((az + dz * t) / 2))) return false; }
  return true;
}

/* ---------- 가격과 수치 ---------- */
const WEAPONS = [{ cd: .11, dmg: 16, head: 2, pel: 1 }, { cd: .8, dmg: 11, head: 1.5, pel: 8 }, { cd: 1.3, dmg: 85, head: 2, pel: 1 }, { cd: .2, dmg: 30, head: 2, pel: 1 }, { cd: .07, dmg: 11, head: 1.8, pel: 1 }, { cd: .09, dmg: 15, head: 1.7, pel: 1 }];
const PRICES = {
  aim: [200, 400, 800, 1500, 3000], esp: [200, 500, 1000], wall: [400, 900, 1800], fly: [300, 800, 2000], speed: [200, 500, 1100], recoil: [150, 350, 700],
  rapid: [300, 700, 1500], trigger: [300, 700, 1400], spin: [250, 600, 1300], tp: [400, 900, 1800], bypass: [300, 800, 1800], head: [300, 700, 1600],
  load: [200, 500, 1400], jump: [150, 400, 900], regen: [250, 600, 1300], vamp: [300, 700, 1500], dmg: [400, 900, 2000], tank: [400, 900, 2000],
  radar: [150, 400, 800], boom: [500, 1100, 2200], cloak: [400, 900, 1900], magic: [500, 1200, 2400], money: [500, 1200, 2500], back: [350, 800, 1700],
  g1: [300], g2: [700], g4: [400], g5: [900] // 총. 소총(0)과 권총(3)은 공짜
};
const has = k => Object.prototype.hasOwnProperty.call(PRICES, k);
const DMG = [1, 1.25, 1.5, 2], TANK = [1, .8, .65, .5], VAMP = [0, .2, .4, .7], REGEN = [0, 12, 25, 45], BOOMR = [0, 3, 4.5, 6], BOOMK = [0, .4, .6, .8], HIDE = [999, 20, 13, 7], PAY = [60, 90, 120, 180], PEN = [0, .35, .65, 1], BYPASS = [1, .7, .45, .25];
const BAN = 30, END = 12, MAXHUMANS = 12, FILL = 10;
const lv = (f, k) => f.hacks[k] || 0;
const on = (p, k) => p.prof && !p.prof.off.has(k) ? lv(p.prof, k) : 0;
const hasGun = (f, w) => !has('g' + w) || lv(f, 'g' + w) > 0;
const mate = (a, b) => a.team >= 0 && a.team === b.team;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/* ---------- 봇의 말 ---------- */
const BotNames = [ "민초단장", "라면두개", "새벽감성", "느린거북", "포도맛사탕", "감자튀김", "치킨은사랑", "junseo07", "dark_kim", "no1jun", "하늘다람쥐", "겨울이조아", "김치워리어", "졸린고양이", "방구석전사", "minji_02", "떡볶이먹자", "은하수99", "hoya", "서준이형", "밤샘중", "복숭아아이스티", "지나가던행인", "초코우유", "xX준호Xx", "월요일싫어", "두부한모", "bora", "참치마요", "강아지발바닥", "태풍이", "sunny88", "아이스크림", "전학생", "옆집철수", "슬리퍼", "야식킬러", "noob_hunter", "구름빵", "현우임" ];
const Idle = [ "심심한데 수다나 떨죠", "이 맵 은근 넓네", "저격 든 사람 누구임", "오늘 컨디션 좋은데?", "배고프다", "산탄총이 제일 재밌음", "컨테이너 뒤에 숨어야지", "경기관총 진짜 시끄럽다", "한 판만 더 하고 잔다", "내일 학교 가기 싫다", "노을 예쁘네 여기", "손 시려워서 조준이 안 됨", "엄마가 밥 먹으래", "숙제 안 했는데 큰일", "물 떠온 사이에 죽었네", "마우스 바꿨더니 적응 안 됨", "누가 내 뒤에 있는 거 같은데", "상자 위에 올라가는 거 꿀팁임", "가운데 너무 위험해", "벽 낙서 누가 했냐", "라면 끓이는 중", "오늘 진짜 안 맞는다", "권총으로만 해볼까", "다들 어디 숨었어", "나 방금 내 발소리에 놀람", "친구 불러야겠다", "이 총 반동 왜 이래", "아까 그 판 아까웠는데",
        "{top} 잡으러 간다", "{top} 너무 잘하는데", "{top} 혼자 다른 게임 하네", "아직 {left}나 남았네", "{left} 남았다 달려", "나 지금 {kills}킬", "{kills}킬이면 잘하는 거 아님?", "{top} 어디 있는지 아는 사람", "오늘 {top}한테 몇 번 죽는 거야" ];
const TeamIdle = [ "우리 팀 뭉쳐서 가자", "가운데 먼저 먹자", "왼쪽으로 돌아갈게", "우리 팀 저격 있어?", "나 혼자 싸우고 있음", "지원 좀", "이기고 있는 거 맞지?", "레드 대 블루면 당연히 우리지", "같이 밀자", "{left} 남았어 집중", "뒤는 내가 볼게" ];
const Won = [ "방금 그거 봤음?", "나이스", "잡았다", "미안 ㅎㅎ", "{n} 수고", "{n} 거기서 뭐 해", "한 명 컷", "이게 맞네", "손 풀렸다", "{n} 다음엔 조심해", "럭키" ];
const Lost = [ "아 뭐야 어디서 쐈어", "아깝다", "와 {n} 잘하네", "복수하러 간다", "방금 건 봐준 거임", "{n} 기다려라", "뒤에 있었어?", "장전 중이었는데", "피 조금 남았었는데", "아니 이걸 죽네", "인정", "{n} 거기 숨어 있었네", "한 번만 봐줘" ];
const Talks = [
        [ "저녁 뭐 먹을까", "치킨", "맨날 치킨이야 ㅋㅋ", "치킨은 질리지 않음" ], [ "다들 무슨 총 씀?", "난 소총이 편해", "기관단총이 짱임" ], [ "이 게임 언제부터 함?", "어제부터", "근데 왜 이렇게 잘해" ],
        [ "숨바꼭질 할 사람", "이미 하고 있음", "ㅋㅋㅋ 그래서 안 보였구나" ], [ "민초 좋아하는 사람", "민초는 치약이지", "너 어디야 지금" ], [ "왼쪽 벽 쪽에 누구 있음", "나임 쏘지 마", "이미 쐈는데" ],
        [ "렉 걸리는 사람?", "난 괜찮은데", "그럼 내 실력 탓이네" ], [ "탕수육 부먹 찍먹", "찍먹", "부먹이지 무슨 소리야", "이건 총으로 정하자" ], [ "{top} 좀 막아봐", "네가 막아", "같이 가자" ], [ "잠깐 휴전 어때", "좋아", "응 거짓말이야" ],
        [ "비행핵 쓰면 무서울 거 같아", "떨어지면 아픈가?", "안 아픔 내가 봤음" ], [ "키보드 소리 때문에 혼남", "나도 ㅠㅠ", "무소음으로 바꿔" ] ];
const Replies = [
        [ "신고|밴", "신고는 조준하고 V 누르면 됨", "세 명이 신고하면 바로 밴이래", "난 신고할 줄 몰라 ㅋㅋ" ],
        [ "렉|느려|끊", "인터넷 확인해 봐", "나도 가끔 끊겨", "다른 창 좀 꺼봐" ],
        [ "핵|에임|치트", "핵은 상점에서 사는 거임", "난 핵 안 써 맨손이야", "너무 티 나게 쓰면 신고당함", "{n} 너도 쓰잖아 ㅋㅋ" ],
        [ "봇|AI|ai|인공지능|사람이", "응 나 봇이야 들켰네", "봇 맞아. 그래도 친하게 지내자", "AI인데 마음은 있음" ],
        [ "안녕|ㅎㅇ|하이|반가|hi|hello", "ㅎㅇㅎㅇ", "안녕 {n}", "ㅎㅇ {n} 살살 해줘", "오 {n} 왔네", "어서 와" ],
        [ "잘가|ㅂㅂ|바이|나감|나갈|잘자", "ㅂㅂ", "{n} 잘가~", "벌써 가?", "내일 또 해" ],
        [ "이름|닉네임", "내 이름? 그냥 지었어", "{n}? 그 이름도 괜찮은데?", "닉 바꿀까 고민 중" ],
        [ "몇 살|몇살|나이", "비밀", "태어난 지 얼마 안 됐어 봇이라서", "그게 중요해? ㅋㅋ" ],
        [ "밥|배고|먹|치킨|피자|라면", "난 치킨", "나도 배고파졌잖아", "먹고 와 기다릴게", "라면에 계란 넣음?" ],
        [ "학교|숙제|시험|공부", "숙제부터 해 ㅋㅋ", "시험 얘기 금지", "공부는 내일의 내가" ],
        [ "ㅋ|ㅎㅎ|웃", "ㅋㅋㅋㅋㅋ", "뭐가 웃겨 ㅋㅋ", "웃다가 죽는다", "ㅋㅋ 인정" ],
        [ "ㅠ|ㅜ|아파|죽|졌", "힘내 ㅠㅠ", "다음 판에 복수 ㄱㄱ", "누가 그랬어", "그럴 때도 있지" ],
        [ "잘하|고수|굿|나이스|ㄴㅇㅅ|짱", "고마워 ㅎㅎ", "{n}도 잘하는데?", "운이 좋았음", "칭찬 받으니까 힘난다" ],
        [ "못하|허접|바보|멍청", "말이 심하네 ㅠ", "한 판 붙자", "그래도 재밌잖아" ],
        [ "총|저격|산탄|소총|권총|기관", "난 경기관총파", "저격은 한 방이 맛이지", "산탄은 붙어야 됨", "권총도 은근 셈" ],
        [ "어디|위치|어딨", "비밀 ㅋㅋ", "네 뒤", "가운데 컨테이너 쪽", "찾아봐" ],
        [ "팀|같이|친구|휴전", "좋아 근데 내가 먼저 쏨", "콜", "개인전인데 ㅋㅋ", "나중에 배신 금지" ],
        [ "고마|감사|ㄱㅅ", "별말씀을", "ㅎㅎ 뭘", "그럼 한 번 봐줘" ],
        [ "왜", "그냥", "이유가 있어야 돼?", "나도 궁금" ],
        [ "\\?|뭐|누구|언제|어떻게", "글쎄", "그건 나도 모름", "좋은 질문이네", "음.. 다음에 알려줄게", "검색해 봐" ],
        [ "", "ㅇㅇ", "ㄹㅇ", "인정", "그건 좀", "집중해 {n} 죽는다", "오 그렇구나", "나도 그 생각 함", "ㅋㅋ 그래", "갑자기?", "말하다가 죽을 뻔" ] ];

/* ---------- 방 ---------- */
class Room {
  constructor(game, name, team, pub) { Object.assign(this, { game, name, team, pub, score: [0, 0], ps: [], ended: false, nextId: 1, shots: [], lines: [], said: [], lastLine: -99, nextWatch: 0 }); this.until = game.now() + this.len; this.nextIdle = game.now() + 6; }
  get len() { return this.team ? 240 : 180; } // 개인전은 3분 동안 킬이 가장 많은 사람이 이긴다
  get goal() { return this.team ? 50 : 0; }
  get humans() { return this.ps.filter(p => !p.bot).length; }
  send(o) { const s = JSON.stringify(o); for (const p of this.ps) if (p.client) p.client.raw(s); }
  count(f) { return this.ps.filter(f).length; }

  player(o) { return Object.assign({ id: this.nextId++, team: -1, w: 0, flags: 0, kills: 0, deaths: 0, seq: 0, bot: false, alive: false, client: null, prof: null, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, hp: 0, respawnAt: 0, protectUntil: 0, lastHurt: 0, lastShot: -99, lastChat: -99, nextBoom: 0, reported: {}, sentSus: -1, path: null, nextPath: 0, seenAt: -1, nextFire: 0, target: null }, o); }
  add(client, prof, name) {
    const p = this.player({ client, prof, name }); p.color = p.id % 8;
    if (this.team) { // 실제 사람이 적은 팀으로. 색은 팀 색(0 레드, 1 블루)
      const h = t => this.count(q => q.team === t && !q.bot), a = t => this.count(q => q.team === t);
      p.color = p.team = h(0) !== h(1) ? (h(0) < h(1) ? 0 : 1) : a(0) <= a(1) ? 0 : 1;
    }
    this.ps.push(p); this.balance(); this.spawn(p); return p;
  }
  drop(p) { this.ps = this.ps.filter(q => q !== p); }
  remove(p) { this.drop(p); this.balance(); }
  balance() {
    const want = this.humans ? Math.max(0, FILL - this.humans) : 0; let bots = this.ps.filter(p => p.bot); const size = t => this.count(q => q.team === t);
    while (bots.length > want) { const q = this.team ? bots.find(b => b.team === (size(0) >= size(1) ? 0 : 1)) || bots[0] : bots[bots.length - 1]; this.drop(q); bots = bots.filter(b => b !== q); }
    while (bots.length < want) {
      let name, i = 0; do name = pick(BotNames); while (this.ps.some(p => p.name === name) && i++ < 50);
      const b = this.player({ bot: true, kind: bots.length % 5, name }); b.color = b.id % 8; if (this.team) b.color = b.team = size(0) <= size(1) ? 0 : 1;
      this.ps.push(b); bots.push(b); this.spawn(b);
    }
    while (this.team) { const d = size(0) - size(1), m = bots.find(b => b.team === (d > 0 ? 0 : 1)); if (Math.abs(d) < 2 || !m) break; m.color = m.team = 1 - m.team; m.target = null; }
    this.roster();
  }
  roster() { this.send({ t: 'roster', team: this.team, goal: this.goal, ps: this.ps.map(p => ({ id: p.id, name: p.name, bot: p.bot, c: p.color, tm: p.team })) }); }
  spawn(p) {
    let best = null, bd = -1;
    for (let i = 0; i < 10; i++) {
      let s = pick(SPAWNS); for (let k = 0; p.team >= 0 && k < 60 && (p.team === 0 ? s[0] > 9 : s[0] < N - 10); k++) s = pick(SPAWNS);
      let d = 99; for (const o of this.ps) if (o !== p && o.alive && !mate(o, p)) d = Math.min(d, Math.abs(o.x - s[0] * 2 - 1) + Math.abs(o.z - s[1] * 2 - 1));
      if (d > bd) { bd = d; best = s; }
    }
    const x = best[0] * 2 + 1, z = best[1] * 2 + 1;
    Object.assign(p, { x, y: 0, z, pitch: 0, yaw: Math.atan2(x - N, z - N), hp: 100, alive: true, seq: p.seq + 1, protectUntil: this.game.now() + 1.5, path: null, target: null, seenAt: -1 });
    if (p.client) p.client.send({ t: 'spawn', x, y: 0, z, yaw: p.yaw, q: p.seq });
  }

  boom(a, v, dmg) {
    const l = on(a, 'boom'), now = this.game.now(); if (!l || this.ended || mate(a, v) || now < v.protectUntil || now < a.nextBoom) return;
    a.nextBoom = now + .25; const r = q => Math.round(q * 10) / 10; this.send({ t: 'boom', x: r(v.x), y: r(v.y), z: r(v.z), r: BOOMR[l] });
    for (const o of [...this.ps]) if (o !== v && o !== a && o.alive && dist(o, v) <= BOOMR[l]) this.damage(a, o, dmg * BOOMK[l], false, false, false, true);
  }
  damage(a, v, dmg, head, wall, aim, boom) {
    const now = this.game.now(); if (this.ended || !v.alive || a === v || mate(a, v) || now < v.protectUntil) return;
    const spin = !v.bot && v.flags & 2 ? lv(v.prof, 'spin') : 0;
    if (spin && Math.random() < .15 * spin) { if (a.client) a.client.send({ t: 'miss', id: v.id }); return; }
    dmg *= DMG[on(a, 'dmg')] * TANK[on(v, 'tank')];
    if (a.alive) a.hp = Math.min(100, a.hp + Math.min(dmg, v.hp) * VAMP[on(a, 'vamp')]);
    v.hp -= dmg; v.lastHurt = now;
    if (a.client) a.client.send({ t: 'hit', id: v.id, d: Math.round(dmg), head, kill: v.hp <= 0 });
    if (v.client) v.client.send({ t: 'hurt', x: a.x, z: a.z, hp: Math.max(0, Math.round(v.hp)) });
    if (v.hp > 0) return;
    v.hp = 0; v.alive = false; v.deaths++; v.respawnAt = now + 3; a.kills++; if (a.alive) a.hp = Math.min(100, a.hp + 30);
    if (a.prof) { a.prof.money += PAY[on(a, 'money')]; a.prof.kills++; a.prof.dirty = true; a.client.wallet(); }
    const fly = a.flags & 1, tags = []; if (head) tags.push('헤드샷'); if (wall) tags.push('관통'); if (aim) tags.push('에임핵'); if (boom) tags.push('폭발탄'); if (fly) tags.push('플라이');
    this.send({ t: 'kill', a: a.id, v: v.id, w: a.w, tags });
    if (a.bot && !rnd(3)) this.say(a, this.line(Won).replaceAll('{n}', v.name), .8);
    if (v.bot && !rnd(2)) this.say(v, wall ? '벽 뚫고 쏜 거 실화?' : aim ? a.name + ' 에임 돌아가는 거 봤음' : fly ? '하늘에 ' + a.name + ' 떠 있는데?' : this.line(Lost).replaceAll('{n}', a.name), 1);
    if (this.team && ++this.score[a.team] >= this.goal) this.end();
  }
  end() {
    if (this.ended) return; this.ended = true; this.until = this.game.now() + END;
    const s = this.score, won = !this.team || s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1, w = p => this.team && p.team === won ? 1 : 0;
    const rows = [...this.ps].sort((a, b) => w(b) - w(a) || b.kills - a.kills || a.deaths - b.deaths).map((p, i) => {
      let r = this.team ? (won < 0 ? 300 : p.team === won ? 700 : 200) : [800, 400, 250][i] || 100; const victor = this.team ? p.team === won : i === 0;
      if (p.prof) {
        if (p.kills + p.deaths === 0) r = 0; // 켜놓기만 한 사람은 상금 없음
        p.prof.money += r;
        if (victor && p.kills > 0) { p.prof.wins++; const f = Object.keys(PRICES).filter(k => k[0] !== 'g' && !lv(p.prof, k)); if (f.length) { const k = pick(f); p.prof.hacks[k] = 1; p.client.send({ t: 'gain', k }); } }
        p.prof.dirty = true; p.client.wallet();
      }
      return { id: p.id, name: p.name, c: p.color, bot: p.bot, k: p.kills, d: p.deaths, r, tm: p.team };
    });
    this.send({ t: 'end', rows, sec: END, team: this.team, won, score: s });
  }
  tick(dt) {
    const now = this.game.now();
    for (const p of this.ps.filter(q => q.banNow)) p.client.ban();
    this.watch(now); this.chatter(now);
    if (this.ended && now >= this.until) { this.ended = false; this.until = now + this.len; this.score = [0, 0]; for (const p of this.ps) { p.kills = p.deaths = 0; this.spawn(p); } this.send({ t: 'start' }); }
    else if (!this.ended && now >= this.until) this.end();
    if (!this.ended) for (const p of [...this.ps]) {
      if (!p.alive) { if (now >= p.respawnAt) this.spawn(p); continue; }
      const rg = on(p, 'regen'); if (rg && now - p.lastHurt > 1.5) p.hp = Math.min(100, p.hp + REGEN[rg] * dt);
      if (now - p.lastHurt > 5) p.hp = Math.min(100, p.hp + 8 * dt);
      if (p.bot) this.think(p, now, dt);
    }
    this.snapshot(now);
  }
  // 위치와 총알 묶음. index.html의 decode()와 순서가 같아야 한다
  snapshot(now) {
    const list = this.shots.slice(-40); this.shots = [];
    const v = new DataView(new ArrayBuffer(13 + this.ps.length * 16 + list.reduce((n, q) => n + 4 + q.e.length * 6, 0))); let i = 0;
    const u8 = x => v.setUint8(i++, x), u16 = x => { v.setUint16(i, x, true); i += 2; }, i16 = x => { v.setInt16(i, x, true); i += 2; }, S = x => i16(cl(Math.round(x * 100), -32768, 32767));
    u8(1); u8(0); v.setUint32(i, now * 1000, true); i += 4; u8(this.ended ? 1 : 0); u16(Math.max(0, this.until - now) * 10); u8(Math.min(255, this.score[0])); u8(Math.min(255, this.score[1])); u8(this.ps.length);
    for (const p of this.ps) {
      u16(p.id); S(p.x); S(p.y); S(p.z); i16(Math.atan2(Math.sin(p.yaw), Math.cos(p.yaw)) / Math.PI * 32767); v.setInt8(i++, cl(p.pitch, -1.6, 1.6) / 1.6 * 127);
      u8(p.w); u8(Math.ceil(p.hp)); u8(p.flags & 23 | (now < p.protectUntil ? 8 : 0) | (p.alive ? 32 : 0) | on(p, 'cloak') << 6); u8(Math.min(255, p.kills)); u8(Math.min(255, p.deaths));
    }
    u8(list.length); for (const q of list) { u16(q.id); u8(q.w); u8(q.e.length); for (const e of q.e) { S(e[0]); S(e[1]); S(e[2]); } }
    for (const p of this.ps) if (p.client) p.client.snap(v.buffer.slice(0, i));
  }

  // 봇은 핵을 쓰지 않는다: 땅에서 걷고, 눈에 보이는 적만 쏜다
  think(b, now, dt) {
    b.y = 0; b.flags = 4; b.w = [1, 0, 4, 5, 2][b.kind]; let best = null, bd = 34;
    for (const o of this.ps) { if (o === b || !o.alive || now < o.protectUntil || mate(o, b)) continue; const d = dist(b, o); if (d > HIDE[on(o, 'cloak')]) continue; if (d < bd && clear(b.x, b.y + 1.6, b.z, o.x, o.y + 1.2, o.z)) { bd = d; best = o; } }
    if (best !== b.target) { b.target = best; b.seenAt = now; }
    const cx = Math.floor(b.x / 2), cz = Math.floor(b.z / 2);
    if (!b.path || now > b.nextPath || b.path[cx + cz * N] <= 0) {
      let s = pick(SPAWNS); const foes = this.ps.filter(o => o !== b && o.alive && !mate(o, b) && dist(o, b) <= HIDE[on(o, 'cloak')]);
      if (foes.length && rnd(3)) { const f = pick(foes), x = Math.floor(f.x / 2), z = Math.floor(f.z / 2); if (H(x, z) === 0) s = [x, z]; }
      b.path = flood(s[0], s[1]); b.nextPath = now + 11;
    }
    let tx = cx, tz = cz; const v = b.path[cx + cz * N];
    for (const [a, c] of DIRS) { const x = cx + a, z = cz + c, k = b.path[x + z * N]; if (H(x, z) === 0 && k >= 0 && k < v) { tx = x; tz = z; break; } }
    const gx = tx * 2 + 1 - b.x, gz = tz * 2 + 1 - b.z, gl = Math.hypot(gx, gz), sp = Math.min((best ? 2.6 : 4.6) * dt, gl);
    if (gl > .05) { b.x += gx / gl * sp; b.z += gz / gl * sp; }
    let ty = b.yaw, tp = 0;
    if (best) { const ax = best.x - b.x, ay = best.y - b.y - .4, az = best.z - b.z; ty = Math.atan2(-ax, -az); tp = Math.atan2(ay, Math.hypot(ax, az)); } else if (gl > .05) ty = Math.atan2(-gx, -gz);
    b.yaw += Math.atan2(Math.sin(ty - b.yaw), Math.cos(ty - b.yaw)) * Math.min(1, dt * 9); b.pitch += (tp - b.pitch) * Math.min(1, dt * 9);
    if (!best || now - b.seenAt < .55 || now < b.nextFire) return;
    b.nextFire = now + [.3, 1.1, 1.8, .5, .2, .24][b.w] * (.8 + Math.random() * .6);
    const hit = Math.random() < .42 * (1 - bd / 70), j = () => (Math.random() - .5) * 2 * (hit ? .1 : 1.1);
    this.shots.push({ id: b.id, w: b.w, e: [[best.x + j(), best.y + 1.1 + j(), best.z + j()]] });
    if (hit) this.damage(b, best, [9, 26, 40, 14, 6, 7][b.w], false, false, false);
  }

  // 봇 채팅. 최근에 한 말은 되도록 다시 하지 않는다
  line(a, from = 0) { let r = ''; for (let i = 0; i < 12; i++) { r = a[from + rnd(a.length - from)]; if (!this.said.includes(r)) break; } this.said.push(r); if (this.said.length > 30) this.said.shift(); return r; }
  fill(m, b) { const top = [...this.ps].sort((a, c) => c.kills - a.kills)[0], l = Math.max(0, this.until - this.game.now()); return m.replaceAll('{top}', top === b ? '나' : top.name).replaceAll('{kills}', b.kills).replaceAll('{left}', l >= 60 ? Math.floor(l / 60) + '분' : Math.floor(l) + '초'); }
  say(b, m, wait) { if (b && b.bot && this.lines.length < 6) this.lines.push({ at: this.game.now() + wait, id: b.id, m }); }
  reply(who, m) { const r = Replies.find(x => new RegExp(x[0]).test(m)); this.say(pick(this.ps.filter(p => p.bot)), this.line(r, 1).replaceAll('{n}', who.name), 1 + Math.random() * 1.5); }
  chat(p, m) { this.send({ t: 'chat', id: p.id, name: p.name, c: p.color, bot: p.bot, m }); }
  chatter(now) {
    if (now > this.nextIdle) {
      this.nextIdle = now + 9 + Math.random() * 13; const bots = this.ps.filter(p => p.bot).sort(() => Math.random() - .5);
      if (bots.length > 1 && !this.lines.length && rnd(5) < 2) { const t = pick(Talks); if (!this.said.includes(t[0])) { this.said.push(t[0]); t.forEach((m, i) => this.say(bots[i % Math.min(3, bots.length)], m, i * (2.2 + Math.random()))); this.nextIdle += 8; } }
      else if (bots.length) this.say(bots[0], this.line(this.team && rnd(2) ? TeamIdle : Idle), 0);
    }
    const i = this.lines.findIndex(x => x.at <= now); if (i < 0 || now - this.lastLine < 1.8) return;
    const l = this.lines.splice(i, 1)[0], b = this.ps.find(p => p.id === l.id); if (b) { this.lastLine = now; this.chat(b, this.fill(l.m, b)); }
  }

  // 의심도는 실제 플레이어의 신고로만 오른다
  report(by, v) {
    const now = this.game.now();
    if (v && mate(v, by)) return '같은 팀은 신고할 수 없습니다';
    if (!v || v === by) return '신고할 사람을 찾지 못했습니다';
    if (v.bot) return '봇은 핵을 쓰지 않습니다';
    if (now - (by.reported[v.id] ?? -99) < 20) return '같은 사람은 20초 뒤에 다시 신고할 수 있습니다';
    by.reported[v.id] = now; this.send({ t: 'sys', m: `${by.name} 님이 ${v.name} 님을 핵으로 신고했습니다` });
    if (v.banNow) return ''; v.prof.sus = Math.min(100, v.prof.sus + 34 * BYPASS[lv(v.prof, 'bypass')]); if (v.prof.sus >= 100) v.banNow = true; return '';
  }
  watch(now) {
    if (now < this.nextWatch) return; this.nextWatch = now + 1;
    for (const p of this.ps) if (!p.bot) { if (!p.banNow) p.prof.sus = Math.max(0, p.prof.sus - .5); const q = Math.ceil(p.prof.sus); if (q !== p.sentSus) { p.sentSus = q; p.client.send({ t: 'sus', v: q }); } }
  }
}

/* ---------- 접속한 사람 하나 ---------- */
class Client {
  constructor(game, raw) { Object.assign(this, { game, raw, p: null, room: null, prof: null, sent: 0, acked: 0, half: false, budget: 120, last: game.now() }); }
  send(o) { this.raw(JSON.stringify(o)); }
  world() { this.send({ t: 'world', rows: ROWS, h: HEIGHTS, prices: PRICES }); }
  wallet() { const f = this.prof; this.send({ t: 'wallet', money: f.money, hacks: f.hacks, wins: f.wins, kills: f.kills }); }
  // 밀린 연결에는 덜 보낸다 (렉이 쌓이지 않게)
  snap(b) { const late = this.sent - this.acked & 255; this.half = !this.half; if (late >= 12 || late >= 6 && this.half) return; this.sent = this.sent + 1 & 255; new DataView(b).setUint8(1, this.sent); this.raw(b); }
  message(data) {
    const now = this.game.now(); this.budget = Math.min(120, this.budget + (now - this.last) * 90); this.last = now; if (--this.budget < 0) return;
    if (typeof data !== 'string') return this.state(data);
    if (data.length > 8192) return; try { this.handle(JSON.parse(data)); } catch (e) { /* 잘못된 메시지는 무시 */ }
  }
  state(b) {
    if (b.byteLength !== 14) return; const v = new DataView(b), p = this.p; if (v.getUint8(0) !== 1) return; this.acked = v.getUint8(13);
    if (!p || !p.alive || v.getUint8(1) !== (p.seq & 255)) return; const g = (i, a, c) => cl(v.getInt16(i, true) / 100, a, c);
    p.x = g(2, 2, N * 2 - 2); p.y = g(4, 0, 16); p.z = g(6, 2, N * 2 - 2); p.yaw = v.getInt16(8, true) / 32767 * Math.PI; p.pitch = v.getInt8(10) / 127 * 1.6; p.w = Math.min(5, v.getUint8(11));
    let f = v.getUint8(12) & 23; if (!lv(this.prof, 'fly')) f &= ~1; if (!lv(this.prof, 'spin')) f &= ~2; p.flags = f; // 1 비행, 2 스핀, 4 이동, 16 스피드핵
  }
  // 기록은 각자 브라우저에 있다. 받은 값은 범위 안으로 맞춘다
  login(o) {
    const int = (v, d) => Number.isFinite(v) ? Math.floor(cl(v, 0, 1e9)) : d, hacks = {};
    for (const k in PRICES) { const l = Math.min(PRICES[k].length, int((o.hacks || {})[k], 0)); if (l) hacks[k] = l; }
    if (!hacks.aim) hacks.aim = 1; // 첫 핵은 에임핵 하나
    const was = this.prof; this.prof = this.game.profile({ money: int(o.money, 500), wins: int(o.wins, 0), kills: int(o.kills, 0), hacks });
    if (was) { this.prof.off = was.off; this.prof.bannedUntil = was.bannedUntil; }
    this.wallet();
  }
  handle(m) {
    const t = m.t; if (t === 'ping') return this.send({ t: 'pong', c: m.c });
    if (t === 'login') { if (!this.p) this.login(m.p || {}); return; }
    const f = this.prof, p = this.p, now = this.game.now(); if (!f) return;
    if (t === 'buy') { const k = m.k; if (!has(k)) return; const l = lv(f, k); if (l >= PRICES[k].length || f.money < PRICES[k][l]) return; f.money -= PRICES[k][l]; f.hacks[k] = l + 1; f.dirty = true; return this.wallet(); }
    if (t === 'equip') { f.off = new Set(m.off.filter(has)); return; }
    if (t === 'join') return this.join(m);
    if (t === 'leave') return this.leave();
    if (!p) return; const room = this.room;
    if (t === 'fire') {
      if (!p.alive || room.ended) return; const wi = Math.floor(cl(num(m.w), 0, 5)), w = WEAPONS[wi]; if (!hasGun(f, wi) || now - p.lastShot < w.cd * (1 - .18 * lv(f, 'rapid')) * .6) return;
      p.lastShot = now; p.w = wi; p.protectUntil = 0;
      const e = m.e.slice(0, w.pel).map(o => o.slice(0, 3).map(q => cl(num(q), -200, 300))); if (e.every(q => q.length === 3)) room.shots.push({ id: p.id, w: wi, e });
      let left = w.pel; const wl = lv(f, 'wall'), aim = !!m.a && lv(f, 'aim') > 0;
      for (const h of m.h.slice(0, 8)) {
        const v = room.ps.find(o => o.id === h[0]); if (!v) continue;
        const hd = Math.floor(cl(num(h[1]), 0, left)); left -= hd; const bd = Math.floor(cl(num(h[2]), 0, left)); left -= bd; const wall = num(h[3]) > 0; if (wall && !wl) continue;
        const dmg = (hd * w.head + bd) * w.dmg * (wall ? PEN[wl] : 1); if (dmg > 0) { room.boom(p, v, dmg); room.damage(p, v, dmg, hd > 0, wall, aim); }
      }
    } else if (t === 'report') { const r = room.report(p, room.ps.find(o => o.id === m.id)); if (r) this.send({ t: 'sys', m: r }); }
    else if (t === 'chat') {
      const s = clean(m.m, 120); if (!s || now - p.lastChat < .6) return; p.lastChat = now;
      if (s.startsWith('/신고')) { const who = s.slice(3).trim(), r = room.report(p, room.ps.find(o => o !== p && o.name === who)); if (r) this.send({ t: 'sys', m: r }); return; }
      room.chat(p, s); if (room.count(q => q.bot)) room.reply(p, s);
    }
  }
  join(m) {
    const g = this.game, now = g.now(); if (this.p) return;
    if (this.prof.bannedUntil > now) return this.send({ t: 'ban', sec: Math.ceil(this.prof.bannedUntil - now) });
    const name = clean(m.name, 12) || '손님' + (100 + rnd(900)), team = !!m.team; let rn = clean(m.room, 16); const pub = !rn;
    if (pub) { // 게임 돌리기: 사람이 가장 많은 공개방에 합류, 없으면 새로 만든다
      const o = [...g.rooms.values()].filter(q => q.pub && q.team === team && q.humans < MAXHUMANS).sort((a, b) => b.humans - a.humans)[0];
      if (o) rn = o.name; else { const pre = team ? '팀전 ' : '공개방 '; let i = 1; while (g.rooms.has(pre + i)) i++; rn = pre + i; }
    }
    let r = g.rooms.get(rn);
    if (!r && g.rooms.size >= 20) return this.send({ t: 'err', m: '방이 너무 많습니다. 다른 방에 들어가 주세요.' });
    if (r && r.humans >= MAXHUMANS) return this.send({ t: 'err', m: '이 방은 가득 찼습니다 (12명). 다른 방 이름을 써 주세요.' });
    if (!r) { r = new Room(g, rn, team, pub); g.rooms.set(rn, r); }
    this.prof.name = name; this.sent = this.acked = 0; this.room = r; this.p = r.add(this, this.prof, name);
    this.send({ t: 'joined', id: this.p.id, room: rn }); this.wallet(); r.roster(); r.send({ t: 'sys', m: name + ' 님이 들어왔습니다' });
  }
  leave() { const p = this.p, r = this.room; if (!p) return; this.p = this.room = null; r.remove(p); r.send({ t: 'sys', m: p.name + ' 님이 나갔습니다' }); if (!r.humans) this.game.rooms.delete(r.name); }
  ban() { this.prof.bannedUntil = this.game.now() + BAN; this.prof.sus = 0; this.room.send({ t: 'sys', m: `[안티치트] ${this.p.name} 님이 핵 사용 의심으로 밴 당했습니다` }); this.send({ t: 'ban', sec: BAN }); this.leave(); }
}

/* ---------- 게임 전체 ---------- */
class Game {
  constructor() { this.t0 = Date.now(); this.rooms = new Map(); this.clients = new Set(); this.prev = this.told = 0; }
  now() { return (Date.now() - this.t0) / 1000; }
  profile(o) { return { name: '', money: 0, wins: 0, kills: 0, v: 2, ...o, sus: 0, bannedUntil: 0, off: new Set(), dirty: false }; }
  connect(raw) { const c = new Client(this, raw); this.clients.add(c); return c; }
  disconnect(c) { if (!this.clients.delete(c)) return; c.leave(); }
  online() { const w = t => [...this.rooms.values()].filter(r => r.pub && r.team === t).flatMap(r => r.ps).filter(p => !p.bot).map(p => p.name), a = w(false), b = w(true); return { t: 'online', solo: { n: a.length, names: a.slice(0, 5) }, team: { n: b.length, names: b.slice(0, 5) } }; }
  tick() {
    const n = this.now(), dt = cl(n - this.prev, 0, .2); this.prev = n;
    for (const r of [...this.rooms.values()]) try { r.tick(dt); } catch (e) { console.error(e); }
    if (n - this.told > 2) { this.told = n; const o = JSON.stringify(this.online()); for (const c of this.clients) if (!c.p) c.raw(o); }
  }
}

window.HackGame = Game;
}
