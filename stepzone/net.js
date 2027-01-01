// 로그인 없는 연결. 방을 연 사람의 브라우저가 게임(server.js)을 돌리고, 친구는 방 코드로 들어온다.
//  1) 직접 연결(WebRTC): 빠르다. 서로를 찾을 때만 PeerJS 공개 서버를 쓴다.
//  2) 중계(MQTT): 직접 연결이 막힌 인터넷에서는 공개 중계 서버를 거친다. 조금 느리다.
import { Game, MAX_HUMANS } from './server.js';

const PREFIX = 'stepzone-kr-', TOPIC = 'stepzone-kr/v1/', WAIT = 20000, RELAY_AFTER = 5000, PUBLIC = 4;  // 공개 로비 수
// 게임 규칙이 바뀌면 이 숫자를 올린다. 옛 버전을 켜 둔 사람과 새 버전이 한 공개 로비에서 섞이지 않는다
const RULE = 11, pubName = n => 'r' + RULE + 'pub' + n, HALL = 'lobby' + RULE;
const BROKERS = ['wss://public:public@public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const newCode = () => String(100000 + crypto.getRandomValues(new Uint32Array(1))[0] % 900000);
const rid = () => [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
const only = location.hash.match(/only=(peer|relay)/)?.[1];  // 시험용: 한 가지 길만 쓰기

export function connect({ data, deliver, profile, status }) {
  const local = { ent: null }, guests = new Set();
  let game = null, peer = null, brokers = [], code = '', host = null, joinMsg = null, state = 'idle', err = '', turn = 0, pub = 0, tries = 0, where = '', tellAt = 0, hid = '', beat = performance.now();

  const give = m => { if (m?.t === 'scene') where = m.room; try { deliver(m); } catch (e) { console.error(e); } };
  const report = () => status({ ready: state !== 'joining', joining: state === 'joining', online: !!code || !!host, host: !!game, count: 1 + guests.size, code: code && pub ? String(pub) : code, pub, err });

  // ---------- 중계 서버 ----------
  function openBrokers(my, topicOf, onReady, onData) {
    if (!window.mqtt || only === 'peer') return;
    for (const url of BROKERS) {
      const c = window.mqtt.connect(url, { clientId: 'sz' + rid(), clean: true, keepalive: 20, reconnectPeriod: 4000, connectTimeout: 9000, queueQoSZero: false }); brokers.push(c);
      c.on('connect', () => { if (my === turn) c.subscribe(topicOf(), { qos: 0 }, e => { if (!e && my === turn) onReady(c); }); });
      c.on('message', (t, b) => { if (my !== turn || b.length > 60000) return; let m; try { m = JSON.parse(b.toString()); } catch { return; } if (m && typeof m === 'object') onData(c, m); });
      c.on('error', () => {});
    }
  }
  // 중계로 이어진 상대 하나. 무료 중계 서버는 메시지를 버리기도 하므로, 열린 중계 서버 모두로 보내고
  // 꼭 전할 것은 상대가 받았다고 할 때까지 다시 보낸다. 위치는 가장 새것만 1초에 10번 보낸다
  const SHORT = { shot: 1000, hit: 1500, hurt: 1500, boom: 1500, orb: 1000, blast: 1500, world: 1000, immune: 1000, gojo: 1000, summon: 1500, petend: 1000, void: 1500, gpop: 1000, push: 400, stun: 1500, pop: 1500, parry: 1500, deflect: 1500, k: 700, f: 700, s: 700 };
  function relayConn(topic, base) {
    const all = x => { const t = JSON.stringify({ ...base, ...x }); for (const b of brokers) if (b.connected) b.publish(topic, t, { qos: 0 }); };
    let q = [], seq = 0, last = null, sent = 0, heard = 0, rcv = 0, owe = false;
    return {
      relay: true, open: true, rush: false,
      send(m) { const at = performance.now(); if (m.t === 'snap' || m.t === 's') { last = m; return; } if ((m.t === 'f' || m.t === 'k') && last) { q.push([++seq, last, at]); last = null; } q.push([++seq, m, at]); this.rush = true; if (q.length > 400) q.shift(); },
      flush() {
        if (!this.open) return; const t = performance.now(); q = q.filter(e => t - e[2] < (SHORT[e[1].t] ?? 30000)); if (!q.length && !last && !owe) return;
        all({ n: ++sent, a: rcv, q: q.slice(0, 40).map(e => [e[0], e[1]]), ...(last && { l: last }) }); last = null; owe = false; this.rush = false;
      },
      // 새로 온 것만 순서대로 돌려준다 (같은 소식이 여러 서버로 온다)
      receive(p) {
        if (typeof p.n !== 'number' || p.n <= heard || !Array.isArray(p.q)) return []; heard = p.n; q = q.filter(e => e[0] > p.a); const out = [];
        for (const e of p.q) if (Array.isArray(e) && e[0] > rcv) { rcv = e[0]; out.push(e[1]); } if (p.q.length) owe = true; if (p.l) out.push(p.l); return out;
      },
      close() { if (!this.open) return; this.flush(); this.open = false; all({ bye: 1 }); }
    };
  }
  // ---------- 방장 ----------
  function post(clients, m) {
    for (const c of clients) {
      if (c === local) { const x = structuredClone(m), g = game; queueMicrotask(() => { if (g === game) give(x); }); continue; }
      if (!c.conn.open || (m.t === 'snap' && c.conn.dataChannel?.bufferedAmount > 30000)) continue;  // 밀리면 위치는 건너뛴다
      c.conn.send(c.conn.relay ? structuredClone(m) : m);
    }
  }
  function startHost(n = 0, ready = null) { drop(); pub = n; hid = rid(); state = 'host'; err = ''; game = new Game(data, post); game.onMessage(local, { ...joinMsg, prof: profile() }); openRoom(turn, ready); report(); }
  function admit(conn) {
    if (!game || guests.size >= MAX_HUMANS - 1) { conn.send({ t: 'full' }); setTimeout(() => conn.close(), 500); return null; }
    const c = { conn, ent: null, seen: performance.now() }; c.bye = () => { if (guests.delete(c)) { game?.onClose(c); report(); } }; guests.add(c); report(); return c;
  }
  const hear = (c, m) => { c.seen = performance.now(); if (guests.has(c) && m && typeof m === 'object') game?.onMessage(c, m); };
  function openRoom(my, ready_) {
    if (my !== turn) return; const want = pub ? pubName(pub) : newCode();
    const relay = () => {  // 코드가 정해진 뒤에 중계 서버에서도 기다린다
      const byId = new Map();
      openBrokers(my, () => TOPIC + want + '/h', c => { if (pub) c.subscribe(TOPIC + HALL + '/+', { qos: 0 }); if (!code) { code = want; report(); } }, (client, m) => {
        if (m.lob) { heardLobby(m); return; }
        if (typeof m.i !== 'string' || !/^[0-9a-f]{16}$/.test(m.i)) return; let g = byId.get(m.i);
        if (m.hi) {
          if (!g) { const conn = relayConn(`${TOPIC}${want}/g/${m.i}`, { h: hid }), c = admit(conn); if (!c) { conn.flush(); return; } g = { c, conn }; byId.set(m.i, g); }
          if (g.conn.open) client.publish(`${TOPIC}${want}/g/${m.i}`, JSON.stringify({ ok: 1, h: hid }), { qos: 0 }); return;
        }
        if (!g || m.h !== hid) return; if (m.bye) { g.conn.open = false; g.c.bye(); return; }
        for (const x of g.conn.receive(m)) hear(g.c, x);
      });
    };
    if (!window.Peer || only === 'relay') { relay(); return; }
    const p = peer = ready_ ?? new window.Peer(PREFIX + want); let ready = false;
    const go = () => { if (!ready && my === turn) { ready = true; relay(); } }, late = setTimeout(go, 6000);  // PeerJS가 멈춰 있어도 중계로 방을 연다
    p.on('open', () => { if (my === turn) { code = want; report(); go(); } });
    if (p.open) { code = want; go(); }
    p.on('disconnected', () => { if (my === turn && !p.destroyed) setTimeout(() => { if (my === turn && !p.destroyed && p.disconnected) p.reconnect(); }, 3000); });
    p.on('error', e => { if (my !== turn) return; if (e.type === 'unavailable-id' && !code && !ready) { clearTimeout(late); if (pub) { autoJoin(++tries > 3 ? pub + 1 : pub); return; } peer = null; p.destroy(); openRoom(my); } else if (!code) go(); else if (e.type !== 'peer-unavailable') console.warn('peer', e.type); });
    p.on('connection', conn => {
      let c = null; const bye = () => c?.bye();
      conn.on('open', () => { if (my === turn) c = admit(conn); }); conn.on('data', m => { if (c) hear(c, m); }); conn.on('close', bye); conn.on('error', bye);
    });
  }

  // ---------- 공개 로비 ----------
  // 로비 자리(이름)를 먼저 맡아 본다. 비어 있으면 내가 열고, 누가 쓰고 있으면 그 로비로 들어간다.
  // 가득 찼거나 대답이 없으면 다음 번호로 간다
  function autoJoin(n) {
    if (n > PUBLIC) { startHost(); return; } if (!window.Peer || only === 'relay') { joinRoom(pubName(n), n); return; }
    drop(); pub = n; state = 'joining'; err = ''; report(); const my = turn, p = peer = new window.Peer(PREFIX + pubName(n));
    const taken = () => { if (my === turn) joinRoom(pubName(n), n); }, late = setTimeout(taken, 5000);
    p.on('open', () => { if (my !== turn) return; clearTimeout(late); peer = null; startHost(n, p); });
    p.on('error', () => { clearTimeout(late); taken(); });
  }
  // 로비를 연 사람은 자기 로비를 알린다. 혼자 있는 사람은 그 소식을 듣고 사람이 있는 쪽으로 옮긴다
  function announce() { const t = JSON.stringify({ lob: pub, c: guests.size + 1, h: hid }); for (const b of brokers) if (b.connected) b.publish(`${TOPIC}${HALL}/${pub}`, t, { qos: 0 }); }
  function heardLobby(m) {
    if (!pub || state !== 'host' || guests.size || where !== 'lobby' || m.h === hid || typeof m.h !== 'string' || !(m.lob >= 1 && m.lob <= PUBLIC) || !(m.c >= 1 && m.c < MAX_HUMANS)) return;
    if (m.c > 1 || m.lob < pub || (m.lob === pub && m.h < hid)) { tries = 0; joinRoom(pubName(m.lob), m.lob); }
  }
  // ---------- 참가자 ----------
  function joinRoom(want, n = 0) {
    drop(); pub = n; const my = turn; state = 'joining'; err = ''; report(); let relayOn = false, noRoom = false, reached = false;
    const fail = why => {
      if (my !== turn) return; clearTimeout(timer); clearTimeout(slow);
      if (n) { if (why === NONE || (!reached && why !== FULL)) startHost(n); else autoJoin(n + 1); return; }
      drop(); state = 'idle'; err = why; report();
    };
    const FULL = '방이 가득 찼습니다.';
    const NONE = '그 코드의 방을 찾지 못했습니다. 코드를 다시 확인하고, 친구가 게임을 켜 두었는지 물어보세요.';
    const lost = () => { if (my !== turn) return; if (state === 'joining') return fail('친구 방과 연결이 끊겼습니다.'); if (n) { regroup(n); return; } startHost(); setTimeout(() => give({ t: 'notice', m: '방장과 연결이 끊겨 내 방으로 돌아왔습니다' }), 300); };
    const take = conn => { if (my !== turn || host) { if (host !== conn) conn.close(); return; } host = conn; conn.lost = lost; conn.seen = performance.now(); conn.send({ ...joinMsg, prof: profile() }); };  // 먼저 이어진 길 하나만 쓴다
    const got = (conn, m) => {
      if (my !== turn || conn !== host || !m || typeof m !== 'object') return; conn.seen = performance.now();
      if (m.t === 'full') return fail(FULL);
      if (m.t === 'welcome') { clearTimeout(timer); clearTimeout(slow); state = 'guest'; code = want; tries = 0; report(); }
      give(m);
    };
    const relay = () => {
      if (relayOn || my !== turn || host) return; relayOn = true; const id = rid(), topic = TOPIC + want; let conn = null, whose = '';
      const hi = c => { if (my === turn && !host && c.connected) { c.publish(topic + '/h', JSON.stringify({ i: id, hi: 1 }), { qos: 0 }); setTimeout(() => hi(c), 1500); } };
      openBrokers(my, () => `${topic}/g/${id}`, c => { if (!host) hi(c); }, (c, m) => {
        if (m.ok) { if (!host) { whose = m.h; conn = relayConn(topic + '/h', { i: id, h: whose }); take(conn); } return; }
        if (!conn && Array.isArray(m.q)) { if (m.q.some(e => e?.[1]?.t === 'full')) fail(FULL); return; }
        if (!conn || conn !== host || m.h !== whose) return; if (m.bye) return lost(); for (const x of conn.receive(m)) got(conn, x);
      });
      if (noRoom) setTimeout(() => { if (state === 'joining' && !host) fail(NONE); }, n ? 2500 : 8000);
    };
    const timer = setTimeout(() => fail(noRoom ? NONE : '친구와 연결하지 못했습니다. 인터넷을 확인하고 다시 해 보세요.'), n ? 9000 : WAIT), slow = setTimeout(relay, n ? 4000 : RELAY_AFTER);
    if (!window.Peer || only === 'relay') { noRoom = true; relay(); return; }
    const p = peer = new window.Peer();
    p.on('error', e => { if (my !== turn || state !== 'joining') return; if (e.type === 'peer-unavailable') noRoom = true; if (n && relayOn && noRoom) setTimeout(() => fail(NONE), 1500); relay(); });
    p.on('open', () => {
      reached = true; if (my !== turn || host || p.dialed) return; p.dialed = true; const conn = p.connect(PREFIX + want, { reliable: true, serialization: 'json' }), gone = () => { if (conn === host) lost(); };
      conn.on('open', () => take(conn)); conn.on('data', m => got(conn, m)); conn.on('close', gone); conn.on('error', gone);
    });
  }
  // 공개 로비를 열던 사람이 나가면 남은 사람끼리 다시 모인다
  function regroup(n) {
    drop(); pub = n; state = 'joining'; tries = 0; report(); const my = turn; give({ t: 'notice', m: '로비를 열던 사람이 나가서 다시 모이는 중입니다' });
    setTimeout(() => { if (my === turn) autoJoin(n); }, 300 + Math.random() * 900);
  }
  function drop() {
    turn++; pub = 0; const p = peer, bs = brokers, live = [host, ...[...guests].map(c => c.conn)].filter(c => c?.relay); for (const c of live) c.close();
    peer = null; brokers = []; host = null; game = null; local.ent = null; guests.clear(); code = ''; p?.destroy(); for (const b of bs) b.end(!live.length);
  }

  // 화면이 가려져도 방장의 게임이 멈추지 않도록 타이머를 따로 돌린다
  let n = 0;
  function step() {
    const at = performance.now(), slept = at - beat > 10000; beat = at;
    if (pub && slept && state === 'host') { regroup(pub); return; }  // 휴대폰을 껐다 켜면 그 사이 다른 사람이 로비를 열었을 수 있다
    if (pub && state === 'host' && at > tellAt) { tellAt = at + 3000; announce(); }
    try { game?.tick(); } catch (e) { console.error(e); }
    n++; for (const c of [host, ...[...guests].map(g => g.conn)]) if (c?.relay && (c.rush || n % 3 === 0)) c.flush();  // 총알과 명중은 기다리지 않고 보낸다
    if (n % 30) return; const t = performance.now();
    if (host?.open && state === 'guest') host.send({ t: 'ping' });  // 죽어 있거나 구경할 때도 살아 있다고 알린다
    for (const c of [...guests]) if (t - c.seen > 12000) { c.conn.close(); c.bye(); }  // 창을 그냥 닫은 친구 정리
    if (host && state === 'guest' && t - host.seen > 8000) host.lost();
  }
  try { const w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),1000/30)'], { type: 'text/javascript' }))); w.onmessage = step; w.onerror = () => { setInterval(step, 1000 / 30); }; } catch { setInterval(step, 1000 / 30); }
  addEventListener('pagehide', () => { host?.relay && host.close(); for (const c of guests) if (c.conn.relay) c.conn.close(); peer?.destroy(); });
  queueMicrotask(report);

  return {
    get delay() { return host?.relay ? .3 : .14; },
    get remote() { return !!host; },
    debug: () => ({ game, code, pub, state, guests: guests.size, host, relay: !!host?.relay, brokers: brokers.map(b => b.connected) }),
    send(m) {
      if (m.t === 'join') { if (state === 'joining') return; const { code: want, solo, ...rest } = m; joinMsg = rest; tries = 0; if (solo) startHost(); else if (want?.length === 1) autoJoin(Math.min(PUBLIC, +want || 1)); else if (want) joinRoom(want); else autoJoin(1); return; }
      if (game) game.onMessage(local, structuredClone(m)); else if (host?.open) { if (m.t === 's' && host.dataChannel?.bufferedAmount > 30000) return; host.send(m); }
    }
  };
}
