# 잔류층

브라우저에서 바로 하는 1인칭 3D 공포게임. 끝없이 이어지는 빈 방에서 퓨즈를 모아 승강기로 돌아갑니다. 혼자 또는 네 명까지 함께할 수 있습니다.

## 폴더

- `docs/` 웹사이트. GitHub Pages가 이 폴더를 그대로 보여 줍니다.
  - `index.html` 소개 페이지, `play.html` 게임, `net.js` 함께하기 연결
  - `vendor/` three.js와 PeerJS (모두 MIT)
- `game/index.html` 게임 원본. claude.ai 아티팩트로도 쓰는 판입니다.
- `build_site.py` 원본에서 `docs/play.html`을 만듭니다.

게임을 고칠 때는 `game/index.html`을 수정하고 `python3 build_site.py`를 실행하세요. `docs/play.html`은 직접 고치지 않습니다.

## 사이트 켜기

Settings → Pages에서 Source를 **Deploy from a branch**, 브랜치를 **main**, 폴더를 **/docs**로 고르고 저장합니다.

로컬에서 볼 때: `cd docs && python3 -m http.server` 후 http://localhost:8000 (파일을 더블클릭해 열면 게임이 실행되지 않습니다)

## 함께하기

플레이어끼리 WebRTC로 직접 연결하며, 서로를 찾을 때 PeerJS의 무료 공개 중개 서버를 씁니다. 같은 방 사람의 브라우저끼리는 서로의 IP 주소가 오갑니다. 회사나 학교망에서는 막힐 수 있습니다. 중개 서버를 직접 운영한다면 `docs/net.js`의 `PEER_OPTIONS`에 주소를 적으세요.
