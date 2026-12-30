"""game/index.html(게임 원본) → docs/play.html(독립 웹사이트용)"""
import pathlib
R=pathlib.Path(__file__).parent; s=(R/"game/index.html").read_text()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r("<title>잔류층</title>","<title>잔류층 플레이</title>\n<link rel=\"icon\" href=\"icon.svg\">")
r("for (const u of ['https://cdn","for (const u of ['./vendor/three.module.min.js','https://cdn")
r('<script type="module">\n// ───────── 라이브러리','<script src="vendor/peerjs.min.js"></script>\n<script src="vendor/mqtt.min.js"></script>\n<script src="net.js"></script>\n<script type="module">\n// ───────── 라이브러리')
r('<claude-share><button id="inv">친구에게 공유</button></claude-share>','<button id="inv">초대 링크 복사</button>')
r('친구가 이 페이지를 열 수 있어야 합니다. 공유한 뒤 방 번호를 알려 주세요.','초대 링크를 받은 친구는 바로 이 방으로 들어옵니다. 방 번호를 직접 알려 줘도 됩니다.')
r('아직 연결하는 중입니다. 계속 안 되면 로그인 없이 되는 웹사이트에서 만나세요: theseuk111-byte.github.io/claude-code-project','아직 연결하는 중입니다.')
r('이 링크에서는 함께하기를 쓸 수 없습니다. 로그인 없이 되는 웹사이트에서 만나세요: theseuk111-byte.github.io/claude-code-project','이 브라우저에서는 함께하기를 쓸 수 없습니다. 최신 브라우저로 열어 주세요.')
r('<button id="bset">설정</button></div>','<button id="bset">설정</button><button id="bhome">소개</button></div>')
r("if (location.hash === '#debug')","""$('bhome').onclick = () => location.href = './';
$('inv').onclick = async () => { const u = location.href.split('#')[0] + '#' + NET.code; try { await navigator.clipboard.writeText(u); $('inv').textContent = '복사했습니다' } catch { $('inv').textContent = u } setTimeout(() => $('inv').textContent = '초대 링크 복사', 4000) };
const invited = async () => { const c = location.hash.slice(1); if (!/^\\d{4}$/.test(c) || NET.room || G_.mode !== 'menu') return; await openMulti(); $('jcode').value = c; say(`${c}번 방에 초대받았습니다. 이름을 정하고 들어가세요.`) }; addEventListener('hashchange', invited); invited();
if (location.hash === '#debug')""")
(R/"docs/play.html").write_text(s); print('ok')
