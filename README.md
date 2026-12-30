# 잔류층

브라우저에서 바로 하는 1인칭 3D 공포게임. 끝없이 이어지는 빈 방에서 퓨즈를 모아 승강기로 돌아갑니다. 혼자 또는 네 명까지 함께할 수 있습니다.

## 폴더

- `docs/` 웹사이트. 이 폴더의 내용이 사이트로 올라갑니다.
  - `index.html` 소개 페이지, `play.html` 게임, `net.js` 함께하기 연결
  - `vendor/` three.js, PeerJS, MQTT.js (모두 MIT)
- `game/index.html` 게임 원본. claude.ai 아티팩트로도 쓰는 판입니다.
- `build_site.py` 원본에서 `docs/play.html`을 만듭니다.

게임을 고칠 때는 `game/index.html`을 수정하고 `python3 build_site.py`를 실행하세요. `docs/play.html`은 직접 고치지 않습니다.

## 사이트

https://theseuk111-byte.github.io/claude-code-project/

GitHub Pages는 `gh-pages` 브랜치를 보여 줍니다. `docs/`를 커밋한 뒤 `./publish.sh`를 실행하면 그 내용이 올라갑니다.

로컬에서 볼 때: `cd docs && python3 -m http.server` 후 http://localhost:8000 (파일을 더블클릭해 열면 게임이 실행되지 않습니다)

## 함께하기

여러 길을 동시에 열어 하나라도 통하면 만납니다.

- **직접 연결(WebRTC)**: 플레이어의 브라우저끼리 잇습니다. 서로를 찾을 때 PeerJS 공개 서버를 쓰며, 같은 방 사람끼리는 IP 주소가 오갑니다.
- **중계(MQTT)**: 직접 연결이 막힌 망에서는 공개 중계 서버(shiftr.io, EMQX, HiveMQ, Mosquitto)를 거칩니다. 게임 상태와 입력한 이름이 이 서버들을 지나가며 비공개가 아니므로, 이름에 실명이나 개인정보를 쓰지 마세요.

모두 무료 공개 서버라 가끔 느리거나 멈출 수 있습니다. 직접 운영하는 서버는 `docs/net.js`의 `OPT`에 적습니다.

로비는 중계 서버를 통해 모두에게 공개됩니다. 3D 로비에서는 아이디, 직업, 서 있는 위치가 다른 사람에게 보입니다. 로비에 들어온 사람의 아이디와 숨기지 않은 방은 누구나 볼 수 있습니다.
