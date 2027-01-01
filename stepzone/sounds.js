// 총마다 다른 소리. 파일 없이 합성한다. 숫자를 바꾸면 소리가 바뀐다.
//  crack [크기, 높이Hz, 길이]          : 처음의 날카로운 "탁"
//  body  [크기, 시작Hz, 끝Hz, 길이, 울림]: 총성의 중심
//  thump [크기, 시작Hz, 끝Hz, 길이]     : 가슴을 치는 낮은 소리
//  tail  [크기, Hz, 길이]              : 뒤에 남는 메아리
//  ring  [크기, Hz, 길이]              : 쇠 울림
//  mech  [[언제, 크기, Hz], ...]        : 노리쇠, 펌프, 탄피 같은 기계음
//  fly   [종류, 시작Hz, 끝Hz, 길이, 크기]: 총알이 날아가는 소리
export const SOUNDS = {
  ak: { crack: [.5, 2600, .03], body: [.9, 1500, 260, .17, .8], thump: [.75, 165, 48, .13], tail: [.2, 700, .38], ring: [.05, 620, .09], mech: [[.055, .14, 1900]], fly: ['air', 2600, 700, .2, .5] },
  pistol: { crack: [.55, 4200, .02], body: [.55, 2700, 900, .075, 1.2], thump: [.3, 260, 110, .06], tail: [.07, 1500, .14], mech: [[.045, .16, 4200]], fly: ['air', 4200, 1800, .11, .35] },
  smg: { crack: [.32, 3400, .015], body: [.5, 1900, 750, .055, 1.6], thump: [.28, 210, 100, .045], tail: [.05, 1000, .1], mech: [[.028, .15, 3000]], fly: ['air', 3800, 1900, .1, .55] },
  shotgun: { crack: [.4, 1800, .04], body: [1, 900, 130, .34, .5], thump: [1, 115, 30, .28], tail: [.38, 450, .7], mech: [[.33, .24, 1100], [.47, .3, 1700]], fly: ['swarm', 2400, 900, .22, 1.6] },
  m4: { crack: [.7, 5200, .022], body: [.7, 2400, 520, .11, 1], thump: [.45, 200, 70, .09], tail: [.14, 1200, .28], ring: [.07, 2350, .16], mech: [[.04, .1, 3600]], fly: ['snap', 5200, 1500, .13, .55] },
  deagle: { crack: [.6, 2300, .035], body: [1, 1200, 200, .24, .9], thump: [.95, 145, 36, .22], tail: [.3, 800, .55], ring: [.12, 1180, .28], mech: [[.09, .16, 2400]], fly: ['air', 1400, 260, .36, 1.1] },
  scar: { crack: [.55, 1900, .035], body: [.95, 1900, 420, .14, 1.8], thump: [.6, 230, 60, .1], tail: [.24, 1000, .32], ring: [.16, 470, .13], mech: [[.06, .2, 1300]], fly: ['snap', 3400, 800, .2, .6] },
  sniper: { crack: [1, 3800, .05], body: [1, 1700, 110, .45, .6], thump: [1, 98, 26, .4], tail: [.45, 620, 1.5], mech: [[.5, .2, 2300], [.68, .24, 1500], [.86, .2, 2800]], fly: ['snap', 7000, 300, .6, 1] },
  minigun: { crack: [.25, 2200, .012], body: [.55, 1300, 520, .05, 2.2], thump: [.45, 125, 80, .045], tail: [.08, 420, .12], ring: [.06, 310, .06], fly: ['air', 1300, 700, .055, .6] },
  laser: { zap: [[.3, 'sawtooth', 2100, 190, .17], [.22, 'square', 1050, 95, .22], [.18, 'sine', 3400, 900, .1]], crack: [.12, 6500, .02], tail: [.05, 2600, .2], fly: ['beam', 2800, 420, .3, .4] },
  knife: { swish: [.4, 1700, 4200, .13] },
  machete: { swish: [.5, 800, 2300, .2] },
  infinity: { swish: [.46, 1900, 5200, .24], ring: [.06, 2300, .6] },
  sukuna: { swish: [.4, 700, 3000, .1], thump: [.55, 130, 50, .11] },
  meguna: { swish: [.6, 1400, 6200, .2], thump: [.4, 170, 50, .14], ring: [.05, 2700, .3] },
  gojo: { swish: [.34, 900, 2600, .1], thump: [.45, 150, 60, .09] },
  mahora: { swish: [.6, 700, 3600, .22], thump: [.35, 120, 45, .16], ring: [.05, 1500, .4] },
  katana: { swish: [.42, 2600, 7200, .24], ring: [.07, 3100, .5] },
  nade: { swish: [.22, 500, 1100, .14], mech: [[0, .2, 3300]] },
  bignade: { swish: [.3, 300, 750, .2], mech: [[0, .24, 1900]] }
};

export function makeNoise(ac) { const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; }

// 연주 도구: 모든 층은 한 곳(좌우 위치)으로 모인다
function desk(ac, out, noise, pan) {
  const p = ac.createStereoPanner(); p.pan.value = pan; p.connect(out); const t0 = ac.currentTime + .002; let end = t0;
  const fade = (v, at, len, soft = 0) => { const g = ac.createGain(), a = t0 + at; g.gain.setValueAtTime(soft ? .0005 : v, a); if (soft) g.gain.exponentialRampToValueAtTime(v, a + soft); g.gain.exponentialRampToValueAtTime(.0005, a + len); g.connect(p); end = Math.max(end, a + len); return g; };
  return {
    hiss(v, type, f1, f2, len, q = .7, at = 0, soft = 0) {
      if (v < .004) return; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), a = t0 + at; s.buffer = noise; f.type = type; f.Q.value = q;
      f.frequency.setValueAtTime(f1, a); f.frequency.exponentialRampToValueAtTime(f2, a + len); s.connect(f).connect(fade(v, at, len, soft)); s.start(a, Math.random() * .5, len + .02);
    },
    note(v, type, f1, f2, len, at = 0, soft = 0) {
      if (v < .004) return; const o = ac.createOscillator(), a = t0 + at; o.type = type; o.frequency.setValueAtTime(f1, a); o.frequency.exponentialRampToValueAtTime(f2, a + len); o.connect(fade(v, at, len, soft)); o.start(a); o.stop(a + len + .01);
    },
    done() { setTimeout(() => p.disconnect(), (end - ac.currentTime + .3) * 1000); }
  };
}

// 발사 소리. v는 크기(멀수록 작다). 멀리서는 날카로운 소리가 먼저 사라지고 낮은 소리와 메아리가 남는다
export function playShot(ac, out, noise, model, v = 1, pan = 0) {
  const s = SOUNDS[model] ?? SOUNDS.ak, d = desk(ac, out, noise, pan), near = v * Math.min(1, v * 1.6), r = .96 + Math.random() * .08;  // 매번 아주 조금씩 다르게
  if (s.crack) d.hiss(s.crack[0] * near * .55, 'highpass', s.crack[1] * r, s.crack[1] * .7, s.crack[2]);
  if (s.body) d.hiss(s.body[0] * v * 1.9, 'bandpass', s.body[1] * r, s.body[2], s.body[3], s.body[4]);
  if (s.thump) d.note(s.thump[0] * v * .55, 'sine', s.thump[1] * r, s.thump[2], s.thump[3]);
  if (s.tail) d.hiss(s.tail[0] * Math.sqrt(v) * v ** .2 * .8, 'lowpass', s.tail[1], s.tail[1] * .3, s.tail[2], .3, .012);
  if (s.ring) { d.note(s.ring[0] * near, 'triangle', s.ring[1] * r, s.ring[1] * .97, s.ring[2]); d.note(s.ring[0] * near * .5, 'sine', s.ring[1] * 2.76, s.ring[1] * 2.7, s.ring[2] * .6); }
  if (v > .25) for (const [at, a, f] of s.mech ?? []) { d.hiss(a * near, 'bandpass', f, f * .8, .035, 4, at); d.note(a * near * .3, 'square', f * .5, f * .35, .018, at); }
  for (const [a, type, f1, f2, len] of s.zap ?? []) d.note(a * v, type, f1 * r, f2, len);
  if (s.swish) d.hiss(s.swish[0] * v * 2.4, 'bandpass', s.swish[1] * r, s.swish[2], s.swish[3], 1.4, 0, s.swish[3] * .4);
  d.done();
}

// 총알이 날아가는 소리. at: 발사 뒤 몇 초에 들리나, near: 남이 쏜 총알이 내 옆을 스칠 때
export function playFly(ac, out, noise, model, v = 1, pan = 0, at = .03, near = false) {
  const f = (SOUNDS[model] ?? SOUNDS.ak).fly; if (!f) return;
  const d = desk(ac, out, noise, pan), [type, f1, f2, len, a] = f, k = a * v * (near ? 1 : .45), soft = near ? len * .25 : .008;
  if (type === 'beam') { d.note(k * .5, 'sawtooth', f1, f2, len, at, soft); d.note(k * .5, 'sine', f1 * 1.5, f2 * 1.5, len, at, soft); }
  else if (type === 'swarm') for (let i = 0; i < 5; i++) d.hiss(k * .5, 'bandpass', f1 * (.7 + i * .2), f2 * (.7 + i * .15), len * (.7 + i * .1), 5, at + i * .014, soft);  // 산탄 여러 알
  else {
    d.hiss(k * 1.6, 'bandpass', f1, f2, len, 3.5, at, soft);
    if (type === 'snap') d.hiss(k * .8, 'highpass', 4500, 3000, .018, .7, at + soft);  // 소리보다 빠른 총알의 "딱"
  }
  d.done();
}
