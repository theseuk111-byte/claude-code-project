// 함께하기 연결. 여러 길을 동시에 열고, 하나라도 통하면 같은 방에서 만난다.
//  1) WebRTC: 브라우저끼리 직접 잇는다. 빠르다. 서로를 찾을 때만 PeerJS 중개 서버를 쓴다.
//  2) MQTT 중계: 공개 중계 서버로 상태를 주고받는다. 직접 연결이 막힌 망에서도 된다.
// 같은 소식이 여러 길로 와도 번호(n)를 보고 한 번만 받는다.
const OPT = { peer: {}, brokers: ['wss://public:public@public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], ...window.ZANRYU_NET };
{
  const SLOTS = 4, TAG = 'zanryu5-', rid = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');

  // hall: 모두가 모이는 로비. 중계 서버만 쓰고, 사람이 많아도 되게 천천히 알린다
  async function join(name, hall) {
    const id = rid(), seen = new Map(), subs = new Set(), links = [], conns = new Set(), stop = []; let mine = {}, n = 0, left = false, snap = [], lastRelay = 0, dirty = false;
    const entry = (peer, presence) => ({ peer, kind: 'viewer', sameTab: peer === id, isMe: peer === id, presence });
    const fire = () => { snap = [entry(id, mine), ...[...seen].map(([k, v]) => entry(k, v.p))]; subs.forEach(f => f({ peers: snap })) };
    const pack = () => ({ i: id, n: ++n, p: mine });
    const take = (m, conn) => {
      if (left || !m || typeof m !== 'object' || typeof m.i !== 'string' || m.i.length > 32 || m.i === id) return; if (conn) conn.who = m.i;
      const o = seen.get(m.i); if (m.bye) { if (seen.delete(m.i)) fire(); return } if (!m.p || typeof m.p !== 'object' || typeof m.n !== 'number') return;
      if (!o && seen.size > (hall ? 150 : 12)) return; if (o) { o.t = Date.now(); if (m.n <= o.n) return } seen.set(m.i, { n: m.n, p: m.p, t: Date.now() }); fire(); if (!o) hall ? (dirty = true) : relay(true);
    };
    const direct = m => conns.forEach(c => { if (c.open) try { c.send(m) } catch {} });
    const relay = now => {                   // 모두와 직접 이어져 있으면 중계는 1초에 한 번만
      const on = new Set([...conns].filter(c => c.open).map(c => c.who)), all = seen.size && [...seen.keys()].every(k => on.has(k)), t = Date.now();
      if (!now && t - lastRelay < (hall ? 280 : all ? 1000 : 100)) { dirty = true; return } lastRelay = t; dirty = false; const s = JSON.stringify(pack()); links.forEach(c => { if (c.connected) c.publish(topic, s, { qos: 0 }) });
    };
    const topic = `${TAG}v1/${name}`;

    const viaMqtt = url => new Promise((ok, no) => {
      if (typeof mqtt === 'undefined') return no(); const c = mqtt.connect(url, { clientId: 'z' + rid(), clean: true, keepalive: 20, reconnectPeriod: 2000, connectTimeout: 9000, queueQoSZero: false }); links.push(c); stop.push(() => c.end(true));
      c.on('connect', () => c.subscribe(topic, { qos: 0 }, e => { if (e) return; ok('mqtt'); relay(true) })); c.on('message', (t, b) => { if (b.length > 8192) return; try { take(JSON.parse(b.toString())) } catch {} }); c.on('error', () => {}); setTimeout(no, hall ? 12000 : 16000);
    });
    const claim = pid => new Promise((ok, no) => { const p = new Peer(pid, { debug: 0, ...OPT.peer }), t = setTimeout(() => { p.destroy(); no({ type: 'timeout' }) }, 9000); p.on('open', () => { clearTimeout(t); ok(p) }); p.on('error', e => { if (e.type === 'peer-unavailable') return; clearTimeout(t); if (!p.open) { p.destroy(); no(e) } }) });
    const viaPeer = async () => {            // 방마다 자리 이름이 1~4로 정해져 있다. 빈 자리를 잡고 나머지에 모두 연결한다
      if (typeof Peer === 'undefined' || !window.RTCPeerConnection) throw 0; let me, slot = 1;
      for (; slot <= SLOTS && !left; slot++) { try { me = await claim(`${TAG}${name}-${slot}`); break } catch (e) { if (e.type !== 'unavailable-id') throw e } } if (!me) throw 0; if (left) return me.destroy(); const mineSlot = slot;
      stop.push(() => setTimeout(() => me.destroy(), 250));
      const wire = c => { if (!c) return; if (!c.peer.startsWith(`${TAG}${name}-`)) return c.close(); c.on('open', () => { conns.add(c); try { c.send(pack()) } catch {} }); c.on('data', m => take(m, c)); c.on('close', () => conns.delete(c)); c.on('error', () => conns.delete(c)) };
      me.on('connection', wire); me.on('disconnected', () => { if (!left) setTimeout(() => { if (!left && !me.destroyed && me.disconnected) try { me.reconnect() } catch {} }, 1500) });
      const dial = () => { if (left || me.destroyed || me.disconnected) return; const on = new Set([...conns].filter(c => c.open).map(c => c.peer)); for (let i = 1; i <= SLOTS; i++) { const to = `${TAG}${name}-${i}`; if (i !== mineSlot && !on.has(to)) try { wire(me.connect(to, { serialization: 'json', reliable: false })) } catch {} } };
      dial(); const again = setInterval(dial, 6000); stop.push(() => clearInterval(again)); return 'peer';
    };

    const roads = [...OPT.brokers.map(viaMqtt), ...(hall ? [] : [viaPeer()])]; roads.forEach(r => r.catch(() => {}));
    const wake = () => { if (document.hidden || left) return; links.forEach(c => { if (!c.connected) try { c.reconnect() } catch {} }); relay(true) }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake); stop.push(() => { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake) });   // 다른 앱에 다녀오면 바로 다시 잇는다
    const close = () => { left = true; stop.forEach(f => { try { f() } catch {} }) };
    try { await Promise.any(roads) } catch { if (!hall || typeof mqtt === 'undefined') { close(); throw { code: 'no_route' } } }   // 로비는 닿지 못해도 열어 두고 계속 잇는다
    await Promise.race([Promise.allSettled(roads), new Promise(f => setTimeout(f, 1500))]);   // 느린 길에도 잠깐 시간을 준다
    const beat = setInterval(() => { direct(pack()); if (!hall || Date.now() - lastRelay > 4000) relay(); let cut = false; for (const [k, v] of seen) if (Date.now() - v.t > (hall ? 15000 : 7000)) cut = seen.delete(k); if (cut) fire() }, 1000), flush = setInterval(() => { if (dirty) relay() }, 50);
    const bye = () => { const m = { i: id, bye: 1 }; direct(m); links.forEach(c => { if (c.connected) c.publish(topic, JSON.stringify(m)) }) }; addEventListener('pagehide', bye); fire();
    return {
      name, get offline() { return hall && !links.some(c => c.connected) }, peers: () => snap, connected: () => true, roads: () => ({ relay: links.filter(c => c.connected).length, direct: [...conns].filter(c => c.open).length }),
      onPeers(f) { subs.add(f); queueMicrotask(() => f({ peers: snap })); return () => subs.delete(f) },
      async presence(patch) { mine = { ...mine }; for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; snap = [entry(id, mine), ...snap.filter(q => !q.sameTab)]; direct(pack()); relay() },
      async leave() { clearInterval(beat); clearInterval(flush); removeEventListener('pagehide', bye); bye(); subs.clear(); left = true; setTimeout(close, 300) }
    };
  }
  // 로비에 닿지 못해도 방 번호로는 만날 수 있게 빈 로비를 돌려준다
  let lobby = null; const empty = { offline: true, peers: () => [], onPeers: () => () => {}, presence: async () => {}, connected: () => false };
  const open = async () => { if (lobby) return lobby; try { const h = await join('hall', true); h.join = n => join(n); return lobby = h } catch { return { ...empty, join: n => join(n) } } };
  window.claude = { use: async k => k === 'room' ? open() : null };
}
