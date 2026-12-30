// 로그인과 랭킹. 따로 둔 서버가 없어서 공개 중계 서버의 "보관 메시지"에 기록을 둔다.
//  - 비밀번호는 이 기기를 떠나지 않는다. 비밀번호로 만든 열쇠로 저장 기록을 암호화해 올린다.
//  - 랭킹은 계정마다 서명해서 올린다. 남의 기록을 고쳐 쓸 수 없고, 서명이 틀리면 버린다.
//  - 중계 서버가 기록을 잊으면, 갖고 있던 사람의 브라우저가 다시 올린다.
{
  const DB = 'zanryu-db1', enc = new TextEncoder, dec = new TextDecoder, S = crypto.subtle, EC = { name: 'ECDSA', namedCurve: 'P-256' }, SIG = { name: 'ECDSA', hash: 'SHA-256' };
  const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))), un = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join('');
  const sha = async s => hex(await S.digest('SHA-256', enc.encode(s))), norm = id => id.normalize('NFC').trim().toLowerCase(), wait = ms => new Promise(f => setTimeout(f, ms));
  const err = (code, m) => Object.assign(Error(m), { code });
  // ── 연결: 필요할 때만 잇고, 한동안 쓰지 않으면 끊는다
  let links = null, idle; const got = new Map(), hear = new Set();
  function touch() { clearTimeout(idle); idle = setTimeout(() => { links?.forEach(c => c.end()); links = null }, 45000) }
  async function net() {
    touch(); if (!links) { links = typeof mqtt === 'undefined' ? [] : OPT.brokers.map(u => { const c = mqtt.connect(u, { clientId: 'z' + Math.random().toString(36).slice(2, 12), clean: true, reconnectPeriod: 5000, connectTimeout: 8000, queueQoSZero: false }); c.on('error', () => {}); c.on('message', (t, b) => { if (b.length && b.length < 24000) hear.forEach(f => f(t, b)) }); return c }) }
    for (let i = 0; i < 90; i++) { if (links?.some(c => c.connected)) return i ? wait(250) : 0; await wait(100) } throw err('net', '기록 서버에 연결하지 못했습니다. 잠시 뒤에 다시 해 주세요.');
  }
  async function read(topics, ms, enough) {  // 보관된 메시지를 모은다
    await net(); const out = [], f = (t, b) => { if (topics.some(q => q.endsWith('/+') ? t.startsWith(q.slice(0, -1)) : t === q)) try { out.push([t, JSON.parse(dec.decode(b))]) } catch {} }; hear.add(f); const sub = new Set(), go = () => links?.forEach(c => { if (c.connected && !sub.has(c)) { sub.add(c); c.subscribe(topics, { qos: 0 }) } });
    const t0 = Date.now(); let hit = 0; while (Date.now() - t0 < ms) { go(); await wait(80); if (enough?.(out)) { hit ||= Date.now(); if (Date.now() - hit > 500) break } } hear.delete(f); links?.forEach(c => { if (c.connected) c.unsubscribe(topics) }); return out;
  }
  async function write(t, o) { await net(); const s = JSON.stringify(o), on = links.filter(c => c.connected); const r = await Promise.allSettled(on.map(c => Promise.race([new Promise((ok, no) => c.publish(t, s, { qos: 1, retain: true }, e => e ? no(e) : ok())), wait(6000).then(() => { throw 0 })]))); if (!r.some(x => x.status === 'fulfilled')) throw err('net', '기록 서버가 받지 않았습니다. 잠시 뒤에 다시 해 주세요.') }
  // ── 열쇠와 서명
  async function derive(id, pw) { const k = await S.importKey('raw', enc.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']), b = await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(DB + '|' + norm(id)), iterations: 600000 }, k, 512); return { key: b64(b.slice(0, 32)), at: (await sha('at' + hex(b.slice(32)))).slice(0, 40) } }
  const aes = k => S.importKey('raw', un(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const sign = async (priv, s) => b64(await S.sign(SIG, await S.importKey('jwk', priv, EC, false, ['sign']), enc.encode(s)));
  const check = async (pub, s, sig) => { try { return await S.verify(SIG, await S.importKey('raw', un(pub), EC, false, ['verify']), un(sig), enc.encode(s)) } catch { return false } };
  const signed = async (a, kind, d) => { const n = Date.now(), q = JSON.stringify(d); return { n, p: a.pub, d: q, s: await sign(a.priv, `${kind}|${n}|${q}`) } };
  const open = async (kind, r) => { if (!r || typeof r.d !== 'string' || r.d.length > 2000 || !Number.isFinite(r.n) || r.n > Date.now() + 864e5 || typeof r.p !== 'string' || !await check(r.p, `${kind}|${r.n}|${r.d}`, r.s)) return null; try { return JSON.parse(r.d) } catch { return null } };
  const LS = 'zanryu-acct', RS = 'zanryu-rank'; let me = null; const keep = () => { try { me ? localStorage.setItem(LS, JSON.stringify(me)) : localStorage.removeItem(LS) } catch {} };
  async function seal(a, save) { const iv = crypto.getRandomValues(new Uint8Array(12)), n = Math.max(Date.now(), (a.n || 0) + 1), ct = await S.encrypt({ name: 'AES-GCM', iv }, await aes(a.key), enc.encode(JSON.stringify({ priv: a.priv, pub: a.pub, id: a.id, n, save }))); return { n, iv: b64(iv), ct: b64(ct) } }
  async function unseal(key, list) { let best = null; const k = await aes(key); for (const [, r] of list) try { const o = JSON.parse(dec.decode(await S.decrypt({ name: 'AES-GCM', iv: un(r.iv) }, k, un(r.ct)))); if (!best || o.n > best.n) best = o } catch {} return best }
  const nameT = async id => `${DB}/name/${(await sha(norm(id))).slice(0, 40)}`, rankT = async p => `${DB}/rank/${(await sha(p)).slice(0, 40)}`;
  const owner = async id => { let o = null; for (const [, r] of await read([await nameT(id)], 3500, l => l.length)) { const d = await open('name', r); if (d && norm(String(d.id)) === norm(id) && (!o || d.since < o.since)) o = { pub: r.p, since: d.since } } return o };
  // ── 랭킹 보관함
  const board = new Map(); const clean = (d, r) => { const T = a => [0, 1, 2].map(i => { const v = Array.isArray(a) ? +a[i] : 0; return v >= 240 && v < 1e6 ? Math.round(v * 10) / 10 : 0 }); return { id: String(d.id).normalize('NFC').replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u206f]/g, '').slice(0, 10), pub: r.p, f: d.f | 0, s: T(d.s), c: T(d.c), k: Math.max(0, Math.min(9999999, d.k | 0)), w: Math.max(0, Math.min(99999, d.w | 0)), raw: r } };
  const add = async r => { const o = board.get(r?.p); if (o && o.raw.n >= r.n) return; const d = await open('rank', r); if (d && d.id && typeof d.id === 'string') board.set(r.p, clean(d, r)) };
  const stash = () => { try { localStorage.setItem(RS, JSON.stringify([...board.values()].sort((a, b) => b.raw.n - a.raw.n).slice(0, 200).map(e => e.raw))) } catch {} };
  window.ACCT = {
    get id() { return me?.id || null }, get pub() { return me?.pub || null },
    async signup(id, pw, save) {
      const [o, k] = await Promise.all([owner(id), derive(id, pw)]); if (o) throw err('taken', '이미 있는 아이디입니다. 내 것이면 로그인을 눌러 주세요.');
      const kp = await S.generateKey(EC, true, ['sign', 'verify']), a = { id, ...k, priv: await S.exportKey('jwk', kp.privateKey), pub: b64(await S.exportKey('raw', kp.publicKey)) }, rec = await seal(a, save); a.n = rec.n; a.rec = rec; a.reg = await signed(a, 'name', { id, since: Date.now() }); await write(`${DB}/acct/${a.at}`, rec); await write(await nameT(id), a.reg); me = a; keep();
    },
    async login(id, pw) {
      const k = await derive(id, pw), list = await read([`${DB}/acct/${k.at}`], 5000, l => l.length), o = await unseal(k.key, list);
      if (!o) throw await owner(id) ? err('pw', '비밀번호가 다릅니다.') : err('none', '없는 아이디입니다. 처음이면 가입을 눌러 주세요.'); me = { id: o.id, ...k, priv: o.priv, pub: o.pub, n: o.n }; me.rec = list.map(x => x[1]).sort((a, b) => b.n - a.n)[0]; me.reg = await signed(me, 'name', { id: o.id, since: Date.now() }); if (!await owner(id)) write(await nameT(id), me.reg).catch(() => {}); keep(); return o.save;
    },
    resume() { try { const a = JSON.parse(localStorage.getItem(LS)); if (a?.id && a.key && a.priv && a.pub && a.at) me = a } catch {} return me?.id || null },
    async pull() { if (!me) return null; const a = me, o = await unseal(a.key, await read([`${DB}/acct/${a.at}`], 4000, l => l.length)); if (me !== a) return null; if (o && o.n > (a.n || 0)) { a.n = o.n; keep(); return o.save } if (!o || o.n < a.n) if (a.rec) write(`${DB}/acct/${a.at}`, a.rec).then(async () => a.reg && write(await nameT(a.id), a.reg)).catch(() => {}); return null },
    async push(save) { if (!me) return; const a = me, rec = await seal(a, save); a.n = rec.n; a.rec = rec; if (me === a) keep(); await write(`${DB}/acct/${a.at}`, rec) },
    out() { me = null; keep() },
    async score(d) { if (!me) return; const r = await signed(me, 'rank', { ...d, id: me.id }); await add(r); stash(); await write(await rankT(me.pub), r) },
    async ranks() {
      try { for (const r of JSON.parse(localStorage.getItem(RS)) || []) await add(r) } catch {} const T = `${DB}/rank/+`, seen = new Map(), l = await read([T], 3200); for (const [, r] of l.slice(0, 3000)) { if (!r || typeof r.p !== 'string') continue; const o = seen.get(r.p); if (!o || r.n > o) seen.set(r.p, r.n); await add(r) }
      stash(); const lost = [...board.values()].filter(e => (seen.get(e.pub) || 0) < e.raw.n).slice(0, 25); for (const e of lost) write(await rankT(e.pub), e.raw).catch(() => {}); return [...board.values()];
    }, cached: () => [...board.values()]
  };
}
