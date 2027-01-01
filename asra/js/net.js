'use strict';
/* 온라인 연결. 공개 MQTT 중계 서버 여러 곳에 동시에 붙고, 상대와 겹치는 가장 적은 수의 서버로만 보낸다.
   중계 서버는 누구나 볼 수 있으므로 닉네임과 게임 상태 말고는 아무것도 보내지 않는다. */
const NET = (() => {
  const BR = window.ASRA_BROKERS || ['wss://public:public@public.cloud.shiftr.io', 'wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'], ROOT = 'asra-isle-1/';
  const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
  const id = rid(), peers = new Map(), seen = new Map(), links = []; let n = 0, subs = new Set(), mine = null, lastP = 0, started = false, soon = 0;
  const up = () => links.reduce((m, c, i) => m | (c.connected ? 1 << i : 0), 0);
  /* 모든 상대에게 닿는 최소한의 서버 묶음 */
  const cover = () => { const have = up(); let left = [...peers.values()].map(p => p.b & have).filter(Boolean), out = 0; for (let i = 0; i < links.length && left.length; i++) { const bit = 1 << i; if (!(have & bit)) continue; const rest = left.filter(b => !(b & bit)); if (rest.length < left.length && (left.every(b => b & bit) || !links.some((_, j) => j > i && left.every(b => b & 1 << j)))) { out |= bit; left = rest; } } return out; };
  const put = (mask, topic, o) => { o.i = id; o.n = ++n; const s = JSON.stringify(o); links.forEach((c, i) => { if (mask & 1 << i && c.connected) c.publish(ROOT + topic, s, { qos: 0 }); }); };
  const api = {
    id, peers, rid, onmsg: null, onpeer: null, can: typeof mqtt !== 'undefined', get on() { return up() > 0; }, get started() { return started; }, out: 0,
    /* 알림판 정보. 2.5초마다 모두에게 보낸다 */
    set(p) { mine = p; }, hello() { if (!mine) return; lastP = Date.now(); put(up(), 'p', { k: 'p', b: up(), p: mine }); },
    send(topic, o) { const m = cover(); if (m) { api.out++; put(m, topic, o); } }, to(who, o) { api.send('u/' + who, o); }, all(o) { api.send('p', o); },
    sub(list) { const w = new Set(list); for (const t of subs) if (!w.has(t)) links.forEach(c => c.connected && c.unsubscribe(ROOT + t)); for (const t of w) if (!subs.has(t)) links.forEach(c => c.connected && c.subscribe(ROOT + t, { qos: 0 })); subs = w; },
    start() {
      if (started || !api.can) return; started = true;
      BR.forEach(u => { let c; try { c = mqtt.connect(u, { clientId: 'asra-' + rid(), clean: true, keepalive: 25, reconnectPeriod: 4000, connectTimeout: 9000, queueQoSZero: false, resubscribe: false }); } catch { return; } links.push(c);
        c.on('connect', () => { c.subscribe([ROOT + 'p', ROOT + 'u/' + id, ...[...subs].map(t => ROOT + t)], { qos: 0 }, () => api.hello()); }); c.on('error', () => {}); c.on('message', (t, b) => { if (b.length > 6000) return; let m; try { m = JSON.parse(b.toString()); } catch { return; } take(t.slice(ROOT.length), m); }); });
      setInterval(() => { const t = Date.now(); if (t - lastP > 2500 || soon && t > soon) { soon = 0; api.hello(); } for (const [k, p] of peers) if (t - p.t > 10000) drop(k); }, 500);
      addEventListener('pagehide', () => put(up(), 'p', { k: 'bye' })); addEventListener('pageshow', e => { if (e.persisted) api.hello(); });
      document.addEventListener('visibilitychange', () => { if (!document.hidden) { links.forEach(c => { if (!c.connected) try { c.reconnect(); } catch {} }); api.hello(); } });
    }
  };
  const drop = k => { const p = peers.get(k); if (!p) return; peers.delete(k); seen.delete(k); if (api.onpeer) api.onpeer(k, p, false); };
  function take(topic, m) {
    if (!m || typeof m !== 'object' || typeof m.i !== 'string' || !/^[0-9a-f]{12}$/.test(m.i) || m.i === id || !Number.isSafeInteger(m.n)) return;
    let q = seen.get(m.i); if (!q) { if (seen.size > 400) return; seen.set(m.i, q = { s: new Set(), top: 0 }); } if (q.s.has(m.n) || m.n < q.top - 400) return; q.s.add(m.n); q.top = Math.max(q.top, m.n); if (q.s.size > 600) for (const v of q.s) if (v < q.top - 400) q.s.delete(v);
    if (m.k === 'bye') return drop(m.i);
    if (m.k === 'p') { if (!m.p || typeof m.p !== 'object') return; const o = peers.get(m.i); if (!o && peers.size >= 200) return; const p = { b: m.b | 0, t: Date.now(), p: m.p }; peers.set(m.i, p); if (!o && !soon) soon = Date.now() + 200 + Math.random() * 500; if (api.onpeer) api.onpeer(m.i, p, true, !o); return; }
    const o = peers.get(m.i); if (!o) return; o.t = Date.now(); if (api.onmsg) api.onmsg(m.k, m, m.i, topic);
  }
  return api;
})();
