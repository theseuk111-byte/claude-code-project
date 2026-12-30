"""game/index.html(게임 원본) → docs/play.html(독립 웹사이트용)"""
import pathlib
R=pathlib.Path(__file__).parent; s=(R/"game/index.html").read_text()
def r(a,b):
    global s
    assert s.count(a)==1,(s.count(a),a[:80]); s=s.replace(a,b)
r("<title>잔류층</title>","<title>잔류층 플레이</title>\n<link rel=\"icon\" href=\"icon.svg\">")
r("for (const u of ['https://cdn","for (const u of ['./vendor/three.module.min.js','https://cdn")
r('<script type="module">\n// ───────── 라이브러리','<script src="vendor/peerjs.min.js"></script>\n<script src="vendor/mqtt.min.js"></script>\n<script src="net.js"></script>\n<script src="acct.js"></script>\n<script type="module">\n// ───────── 라이브러리')
r('<claude-share><button id="inv">친구에게 공유</button></claude-share>','<button id="inv">초대 링크 복사</button>')
r('친구가 로비에서 내 아이디를 치면 이 방으로 들어옵니다. 방 번호를 알려 줘도 됩니다.','친구가 로비에서 내 아이디를 치면 이 방으로 들어옵니다. 초대 링크나 방 번호를 보내도 됩니다.')
r('<button id="bset">설정</button></div>','<button id="bset">설정</button><button id="bhome">소개</button></div>')
r("if (location.hash === '#debug')","""$('bhome').onclick = () => location.href = './';
$('inv').onclick = async () => { const u = location.href.split('#')[0] + '#' + NET.code; try { await navigator.clipboard.writeText(u); $('inv').textContent = '복사했습니다' } catch { $('inv').textContent = u } setTimeout(() => $('inv').textContent = '초대 링크 복사', 4000) };
const invited = async () => { const c = location.hash.slice(1); if (!/^\\d{4}$/.test(c) || NET.room || G_.mode !== 'menu') return; NET.want = c; await openMulti(); if (NET.id) { NET.want = ''; enter(c) } else say(`${c}번 방에 초대받았습니다. 아이디를 정하고 들어가세요.`) }; addEventListener('hashchange', invited); invited();
if (location.hash === '#debug')""")
(R/"docs/play.html").write_text(s); print('ok')
