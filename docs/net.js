// 함께하기 연결: 서버 없이 브라우저끼리 WebRTC로 잇는다.
// 서로를 찾을 때만 PeerJS 중개 서버를 거친다. 직접 운영하는 서버를 쓰려면 아래 옵션을 바꾼다.
//   예: { host: 'peer.example.com', port: 443, path: '/', secure: true }
const PEER_OPTIONS = window.ZANRYU_PEER || {};
{
  const SLOTS = 4, TAG = 'zanryu-';
  // 방마다 자리 이름이 1~4로 정해져 있어, 빈 자리를 잡고 나머지 자리에 모두 연결하면 된다.
  const claim = id => new Promise((ok, no) => {
    const p = new Peer(id, { debug: 0, ...PEER_OPTIONS }), t = setTimeout(() => { p.destroy(); no({ code: 'upstream_error' }) }, 12000);
    p.on('open', () => { clearTimeout(t); ok(p) });
    p.on('error', e => { if (e.type === 'peer-unavailable') return; clearTimeout(t); if (!p.open) { p.destroy(); no(e) } });
  });
  async function join(name) {
    if (typeof Peer === 'undefined') throw { code: 'upstream_error' };
    let me, slot = 1; for (; slot <= SLOTS; slot++) { try { me = await claim(`${TAG}${name}-${slot}`); break } catch (e) { if (e.type !== 'unavailable-id') throw { code: 'upstream_error' } } }
    if (!me) throw { code: 'limit_reached' };
    const conns = new Set(), seen = new Map(), subs = new Set(); let mine = {}, seq = 0, left = false, snap = [];
    const entry = (peer, presence) => ({ peer, kind: 'viewer', sameTab: peer === me.id, isMe: peer === me.id, presence });
    const fire = () => { snap = [entry(me.id, mine), ...[...seen].map(([k, v]) => v.e)]; subs.forEach(f => f({ peers: snap })) };
    const pack = () => ({ n: ++seq, p: mine }), send = (c, m) => { if (c.open) try { c.send(m) } catch {} };
    function wire(c) {
      if (!c.peer.startsWith(TAG + name + '-')) return c.close();
      c.on('open', () => { conns.add(c); send(c, pack()) });
      c.on('data', m => { if (left || !m || typeof m !== 'object') return; if (m.bye) { seen.delete(c.peer); return fire() } const o = seen.get(c.peer); if (!m.p || typeof m.p !== 'object' || typeof m.n !== 'number') return; if (o && m.n <= o.n && o.n - m.n < 200) return; seen.set(c.peer, { n: m.n, t: Date.now(), e: entry(c.peer, m.p) }); fire() });
      c.on('close', () => { conns.delete(c); if (![...conns].some(x => x.peer === c.peer) && seen.delete(c.peer)) fire() }); c.on('error', () => {});
    }
    me.on('connection', wire); me.on('disconnected', () => { if (!left) setTimeout(() => { if (!left && !me.destroyed && me.disconnected) try { me.reconnect() } catch {} }, 1500) });
    for (let i = 1; i <= SLOTS; i++) if (i !== slot) wire(me.connect(`${TAG}${name}-${i}`, { serialization: 'json', reliable: false }));
    const beat = setInterval(() => { conns.forEach(c => send(c, pack())); let cut = false; for (const [k, v] of seen) if (Date.now() - v.t > 6000) cut = seen.delete(k); if (cut) fire() }, 1000);
    const bye = () => conns.forEach(c => send(c, { bye: 1 })); addEventListener('pagehide', bye); fire();
    return {
      name, peers: () => snap, connected: () => true, onPeers(f) { subs.add(f); queueMicrotask(() => f({ peers: snap })); return () => subs.delete(f) },
      async presence(patch) { mine = { ...mine }; for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k]; snap = [entry(me.id, mine), ...snap.filter(q => !q.sameTab)]; const m = pack(); conns.forEach(c => send(c, m)) },
      async leave() { left = true; clearInterval(beat); removeEventListener('pagehide', bye); bye(); subs.clear(); setTimeout(() => me.destroy(), 250) }
    };
  }
  const lobby = { peers: () => [], onPeers: () => () => {}, presence: async () => {}, connected: () => true, join };
  window.claude = { use: async n => n === 'room' && window.RTCPeerConnection ? lobby : null };
}
