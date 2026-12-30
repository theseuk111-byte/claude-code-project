#!/bin/sh
# 커밋된 docs/ 폴더를 gh-pages 브랜치로 올려 사이트에 반영한다
set -e
cd "$(dirname "$0")"
git fetch -q origin gh-pages
c=$(git commit-tree "HEAD:docs" -p FETCH_HEAD -m "Publish website from $(git rev-parse --short HEAD)")
git push origin "$c:refs/heads/gh-pages"
