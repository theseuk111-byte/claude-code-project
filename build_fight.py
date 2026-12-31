"""fight/(애니 파이널 격투 원본) → docs/fight/(웹사이트용)"""
import pathlib
R = pathlib.Path(__file__).parent; O = R / "docs/fight"; O.mkdir(parents=True, exist_ok=True)
def sub(s, *pairs):
    for a, b in pairs:
        assert s.count(a) == 1, (s.count(a), a[:80]); s = s.replace(a, b)
    return s
html = sub((R / "fight/index.html").read_text(),
  ('<title>애니 파이널 격투</title>', '<title>애니 파이널 격투</title>\n<link rel="icon" href="icon.svg">\n<meta name="description" content="기술을 사고 캐릭터를 골라 사람들과 5라운드로 싸우는 3D 애니풍 격투 게임. 설치 없이 바로 합니다.">'),
  ('<claude-share></claude-share>', '<button id="bcopy">친구 초대</button>'),
  ('<button class="go" id="sgo" disabled>', '<p class="mut">이름은 접속한 모두에게 보입니다. 실명은 쓰지 마세요.</p><button class="go" id="sgo" disabled>'),
  ('<script type="module" src="game.js"></script>', '<script>window.SITE = 1</script>\n<script src="../vendor/peerjs.min.js"></script>\n<script src="../vendor/mqtt.min.js"></script>\n<script src="net.js"></script>\n<script type="module" src="game.js"></script>'))
game = sub((R / "fight/game.js").read_text(),
  ("https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.min.js", "../vendor/three.module.min.js"),
  ("document.querySelector('claude-share').hidden = f;", "$('bcopy').hidden = f;"))
game += """
// 웹사이트판: 초대 링크(#방번호)
const link = c => location.href.split('#')[0] + (c ? '#' + c : ''), copy = async (b, c) => { const t = b.textContent, u = link(c); try { await navigator.clipboard.writeText(u); b.textContent = '주소 복사됨' } catch { b.textContent = u } setTimeout(() => b.textContent = t, 3000) };
$('bcopy').onclick = e => copy(e.currentTarget, '');
$('bout').addEventListener('click', () => { if (N.type === 'r') $('body').firstChild.after(h('button', { textContent: '이 방 초대 링크 복사', onclick: e => copy(e.currentTarget, N.code.slice(2)) })) });
$('sf').addEventListener('submit', async () => { const c = location.hash.slice(1); if (!/^\\d{4}$/.test(c)) return; for (let i = 0; i < 40 && N.st === 'wait'; i++) await new Promise(f => setTimeout(f, 300)); if (N.st === 'on' && G.mode === 'lobby') enter('r-' + c, 'r') });
"""
# 연결 코드는 잔류층과 같이 쓰되 로비가 섞이지 않게 이름을 나눈다
net = sub((R / "docs/net.js").read_text(), ("SLOTS = 4, TAG = 'zanryu6-'", "SLOTS = 8, TAG = 'aniff1-'"))
(O / "index.html").write_text(html); (O / "game.js").write_text(game); (O / "net.js").write_text(net)
(O / "icon.svg").write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="8" fill="#ff2e4d"/><path d="M36 6 14 36h16l-6 22 26-34H34z" fill="#fff" stroke="#17131f" stroke-width="4" stroke-linejoin="round"/></svg>\n')
print("ok")
