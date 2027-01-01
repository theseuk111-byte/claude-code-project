// 핵쟁이 98 - 함께하기. 서버 없이 플레이어 브라우저끼리 직접 잇는다(WebRTC).
// 방마다 정해진 이름이 있고, 그 이름을 먼저 잡은 사람이 방장이 되어 game.js(게임 규칙)를 돌린다.
// 방장이 나가면 남은 사람 중 하나가 같은 이름을 잡아 방을 이어 간다. 서로를 찾을 때만 PeerJS 공개 서버를 쓴다.
// 기록(돈, 핵)은 각자 자기 브라우저에 저장한다.
const NET = (() => {
  const PRE = 'hack98v1-', SLOTS = 4, OPT = { debug: 0 }, MAXCONN = 40;
  const game = new HackGame(), sec = () => performance.now() / 1000;
  let out = () => {}, reset = () => {}, note = () => {}, lib = null;
  let profile = null, want = null, gen = 0, hosting = null, guest = null, lobbyPeer = null;
  const probes = { solo: null, team: null };

  const script = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.append(s); });
  const load = () => lib = lib || script('../vendor/peerjs.min.js').catch(() => script('https://theseuk111-byte.github.io/claude-code-project/vendor/peerjs.min.js')).catch(e => { lib = null; throw e; });

  // 내 브라우저에서 도는 게임. 로비의 상점도 이것이 처리한다
  const mine = game.connect(d => queueMicrotask(() => { if (!guest) out(d); }));
  const send = d => guest ? guest.send(d) : mine.message(d);
  const local = o => mine.message(JSON.stringify(o));

  // 탭이 뒤로 가도 멈추지 않는 시계
  const beat = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })));
  let n = 0; beat.onmessage = () => {
    if (game.rooms.size) game.tick();
    if (++n % 40) return;
    const ping = '{"t":"ping"}'; for (const c of [guest && guest.conn, probes.solo, probes.team]) if (c && c.open) try { c.send(ping); } catch (e) { /* 닫히는 중 */ }
    if (guest && sec() - guest.seen > 5) lost(guest);
    if (hosting) for (const g of hosting.guests) if (sec() - g.seen > 12) g.conn.close();
  };

  /* ---------- 방장 ---------- */
  const key = o => o.room ? 'r' + [...new TextEncoder().encode(o.room.toLowerCase())].map(b => b.toString(16).padStart(2, '0')).join('') : o.team ? 'team' : 'solo';
  function claim(id) {
    return new Promise((ok, no) => {
      const p = new Peer(PRE + id, OPT), t = setTimeout(() => { p.destroy(); no('timeout'); }, 9000);
      p.on('open', () => { clearTimeout(t); ok(p); });
      p.on('error', e => { if (p.ready) { if (e.type === 'unavailable-id' && hosting && hosting.peer === p && !hosting.guests.size) again(); return; } clearTimeout(t); p.destroy(); no(e.type); });
    });
  }
  function serve(peer) {
    peer.ready = true; const h = hosting = { peer, guests: new Set() };
    peer.on('connection', conn => {
      if (h.guests.size >= MAXCONN) return conn.close();
      conn.on('open', () => {
        const g = { conn, seen: sec() }; h.guests.add(g);
        g.c = game.connect(d => { const q = conn.dataChannel; if (!conn.open || typeof d !== 'string' && q && q.bufferedAmount > 150000) return; try { conn.send(d); } catch (e) { /* 닫히는 중 */ } });
        g.c.send(game.online());
        conn.on('data', d => {
          g.seen = sec(); const room = mine.room;
          if (typeof d === 'string' && d.length < 8192 && d.includes('"join"')) {
            let m; try { m = JSON.parse(d); } catch (e) { return; }
            if (m.t === 'join') { if (!room || room.humans >= 12) return conn.send('{"t":"full"}'); m.room = room.name; m.team = room.team; d = JSON.stringify(m); }
          }
          g.c.message(d);
        });
        const bye = () => { if (h.guests.delete(g)) game.disconnect(g.c); }; conn.on('close', bye); conn.on('error', bye);
      });
    });
    peer.on('disconnected', () => { if (hosting === h && !peer.destroyed) setTimeout(() => { if (hosting === h && !peer.destroyed) try { peer.reconnect(); } catch (e) { /* 다음에 다시 */ } }, 1500); });
  }
  function unhost() { const h = hosting; if (!h) return; hosting = null; for (const g of h.guests) { try { g.conn.send('{"t":"bye"}'); } catch (e) { /* 이미 끊김 */ } game.disconnect(g.c); } setTimeout(() => h.peer.destroy(), 300); }

  /* ---------- 손님 ---------- */
  async function client() { // 남에게 전화를 걸 때 쓰는 이름 없는 연결
    await load(); if (lobbyPeer && !lobbyPeer.destroyed && !lobbyPeer.disconnected) return lobbyPeer; if (lobbyPeer) lobbyPeer.destroy();
    return new Promise((ok, no) => { const p = new Peer(OPT); p.calls = {}; const t = setTimeout(() => { p.destroy(); no('timeout'); }, 9000); p.on('open', () => { clearTimeout(t); lobbyPeer = p; ok(p); });
      p.on('error', e => { if (e.type === 'peer-unavailable') { for (const id in p.calls) if (String(e.message).includes(id)) p.calls[id](); return; } clearTimeout(t); if (!p.open) no(e.type); }); });
  }
  async function dial(id) {
    const p = await client(); id = PRE + id;
    return new Promise(ok => { const c = p.connect(id, { serialization: 'raw', reliable: true }); if (!c) return ok(null); const t = setTimeout(() => { c.close(); ok(null); }, 9000), fail = () => { clearTimeout(t); delete p.calls[id]; ok(null); };
      p.calls[id] = fail; c.on('open', () => { clearTimeout(t); delete p.calls[id]; ok(c); }); c.on('error', fail); c.on('close', fail); });
  }
  // 방장에게 들어가겠다고 한다. 들어가지면 그때 내 게임에서 저쪽 게임으로 바꾼다
  function attach(conn, o, g) {
    return new Promise(ok => {
      const self = { conn, seen: sec(), send: d => { if (conn.open) try { conn.send(d); } catch (e) { /* 닫히는 중 */ } } }, held = []; let inside = false;
      const t = setTimeout(() => { done(false); }, 6000), done = v => { clearTimeout(t); if (!v) conn.close(); ok(v); };
      conn.on('data', d => {
        self.seen = sec();
        if (inside) { if (guest !== self) return; if (typeof d === 'string' && d === '{"t":"bye"}') return lost(self); return out(d); }
        if (typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'full') return done(false); if (m.t === 'world' || m.t === 'online') return;
        held.push(d); if (m.t !== 'joined') return;
        if (g !== gen) return done(false);
        inside = true; local({ t: 'leave' }); guest = self; reset(); held.forEach(out); done(true);
      });
      conn.on('close', () => { if (guest === self) lost(self); else if (!inside) done(false); });
      self.send(JSON.stringify({ t: 'login', p: profile })); self.send(JSON.stringify(o));
    });
  }
  function lost(self) { if (guest !== self) return; guest = null; self.conn.close(); again(); note('방장이 나가서 방을 다시 이었습니다'); }
  const again = () => { if (want) join(want); };

  /* ---------- 들어가기: 일단 바로 시작하고, 방장이 이미 있으면 그쪽으로 옮겨 간다 ---------- */
  async function join(o) {
    const g = ++gen; want = o; unhost(); const msg = { ...o, t: 'join' }, kind = o.room ? null : o.team ? 'team' : 'solo', ready = kind && probes[kind];
    if (ready && ready.open) { probes[kind] = null; if (await attach(ready, msg, g)) return; if (g !== gen) return; }
    local({ t: 'leave' }); reset(); local({ t: 'login', p: profile }); local(msg);
    try { await load(); } catch (e) { if (g === gen) note('다른 사람과 연결할 수 없어 AI와 시작합니다'); return; }
    for (let i = 1; i <= SLOTS; i++) for (let k = 0; k < 2; k++) {
      if (g !== gen) return; const id = key(o) + '-' + i; let full = false;
      try { const p = await claim(id); if (g !== gen) return p.destroy(); return serve(p); } catch (why) { if (why !== 'unavailable-id') { if (g === gen) note('다른 사람과 연결할 수 없어 AI와 시작합니다'); return; } }
      const c = await dial(id).catch(() => null); if (g !== gen) { if (c) c.close(); return; }
      if (c) { if (await attach(c, msg, g)) return; full = true; } if (full) break; await new Promise(f => setTimeout(f, 2000)); // 나간 방장의 이름이 풀리기를 잠깐 기다린다
    }
    if (g === gen) note('다른 사람의 방에 연결하지 못해 AI와 합니다');
  }
  function leave() { gen++; want = null; const q = guest; guest = null; if (q) q.conn.close(); local({ t: 'leave' }); unhost(); local({ t: 'login', p: profile }); setTimeout(look, 600); }

  /* ---------- 로비: 지금 누가 하고 있는지 미리 연결해 본다 ---------- */
  const nobody = { n: 0, names: [] }, seen = { solo: nobody, team: nobody }; const tell = () => out(JSON.stringify({ t: 'online', ...seen }));
  let looking = false; async function look() {
    if (looking || want || document.hidden) return; looking = true;
    await Promise.all(['solo', 'team'].map(async k => {
      if (probes[k] && probes[k].open) return; const c = await dial(k + '-1').catch(() => null);
      if (!c) { seen[k] = nobody; return tell(); } if (want) return c.close();
      probes[k] = c; c.on('data', d => { if (probes[k] !== c || typeof d !== 'string') return; const m = JSON.parse(d); if (m.t === 'online') { seen[k] = m[k]; tell(); } });
      c.on('close', () => { if (probes[k] === c) { probes[k] = null; seen[k] = nobody; tell(); } });
    })); looking = false;
  }
  setInterval(look, 7000);
  addEventListener('pagehide', () => { unhost(); if (guest) guest.conn.close(); if (lobbyPeer) lobbyPeer.destroy(); });

  /* ---------- 저장 코드: 기록을 짧은 글자로 바꾼다 ---------- */
  const KEYS = 'aim esp wall fly speed recoil rapid trigger spin tp bypass head load jump regen vamp dmg tank radar boom cloak magic money back g1 g2 g4 g5'.split(' '); // 순서를 바꾸면 안 된다. 새 핵은 맨 뒤에
  const sum = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 46656; return h.toString(36).padStart(3, '0'); }, b36 = s => { let v = 0n; for (const c of s) v = v * 36n + BigInt(parseInt(c, 36)); return v; };
  const encode = p => { let v = 1n; for (const k of KEYS) v = v * 6n + BigInt(p.hacks[k] || 0); const s = [p.money, p.wins, p.kills, v].map(x => x.toString(36)).join('-'); return (s + '-' + sum(s)).toUpperCase(); };
  function decode(code) {
    const s = code.trim().toLowerCase(), i = s.lastIndexOf('-'), a = s.slice(0, i).split('-'); if (!/^[0-9a-z]+(-[0-9a-z]+){4}$/.test(s) || sum(s.slice(0, i)) !== s.slice(i + 1)) return null;
    let v = b36(a[3]); const hacks = {}; for (const k of [...KEYS].reverse()) { const l = Number(v % 6n); v /= 6n; if (l) hacks[k] = l; } return v === 1n ? { money: parseInt(a[0], 36), wins: parseInt(a[1], 36), kills: parseInt(a[2], 36), hacks } : null;
  }

  return {
    encode, decode, send, join, leave,
    state: () => ({ role: guest ? 'guest' : hosting ? 'host' : 'local', guests: hosting ? hosting.guests.size : 0, game, probes }),
    keep(w) { profile = { money: w.money, wins: w.wins, kills: w.kills, hacks: w.hacks }; return profile; },
    start(h, saved) { out = h.out; reset = h.reset; note = h.note; profile = saved; mine.world(); local({ t: 'login', p: saved || {} }); load().then(look).catch(() => {}); },
    login(p) { local({ t: 'login', p }); }
  };
})();
