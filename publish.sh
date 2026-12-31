#!/bin/sh
# 커밋된 docs/ 폴더를 gh-pages 브랜치로 올려 사이트에 반영한다
set -e
cd "$(dirname "$0")"
git fetch -q origin main
git merge-base --is-ancestor FETCH_HEAD HEAD || { echo "origin/main에 아직 받지 않은 변경이 있습니다. 먼저 합친 뒤 올리세요."; exit 1; }
git fetch -q origin gh-pages
# 사이트에만 있고 docs/에는 없는 파일이 지워지지 않게 멈춘다. 일부러 지울 때는 FORCE=1
gone=$(git diff --name-only --diff-filter=D FETCH_HEAD HEAD:docs)
[ -z "$gone" ] || [ -n "$FORCE" ] || { echo "사이트에서 사라질 파일이 있어 멈춥니다:"; echo "$gone"; exit 1; }
c=$(git commit-tree "HEAD:docs" -p FETCH_HEAD -m "Publish website from $(git rev-parse --short HEAD)")
git push origin "$c:refs/heads/gh-pages"
