#!/bin/sh
# 커밋된 docs/ 폴더를 gh-pages 브랜치 위에 얹어 사이트에 반영한다.
# 사이트에만 있는 파일(예: 따로 올린 asra/)은 지우지 않고 그대로 둔다.
set -e
cd "$(dirname "$0")"
git fetch -q origin main
git merge-base --is-ancestor FETCH_HEAD HEAD || { echo "origin/main에 아직 받지 않은 변경이 있습니다. 먼저 합친 뒤 올리세요."; exit 1; }
git fetch -q origin gh-pages
base=$(git rev-parse FETCH_HEAD)
GIT_INDEX_FILE=$(mktemp -u); export GIT_INDEX_FILE
trap 'rm -f "$GIT_INDEX_FILE"' EXIT
git read-tree "$base"
git ls-tree -r "HEAD:docs" | git update-index --index-info
tree=$(git write-tree)
gone=$(git diff --name-only --diff-filter=D "$base" "$tree")
[ -z "$gone" ] || { echo "사이트에서 사라질 파일이 있어 멈춥니다:"; echo "$gone"; exit 1; }
echo "바뀌는 파일:"; git diff --name-status "$base" "$tree"
[ -z "$DRY" ] || exit 0
c=$(git commit-tree "$tree" -p "$base" -m "Publish website from $(git rev-parse --short HEAD)")
git push origin "$c:refs/heads/gh-pages"
