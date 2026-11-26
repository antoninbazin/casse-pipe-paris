#!/bin/sh
# The only way to put a change on line: build, commit, push. Netlify then builds the pushed commit and deploys it
# on the same address; the script waits and checks that the site is that commit, byte for byte.
#   sh tools/release.sh "what changed" ["more lines for the commit message"]
# Run the tests before (README). Nothing is ever uploaded to the host from this machine.
set -e; cd "$(dirname "$0")/.."
[ -n "$1" ] || { echo 'usage: sh tools/release.sh "what changed"'; exit 2; }
git remote get-url origin >/dev/null 2>&1 || { echo "no remote named origin: the repository is not hosted yet, nothing was deployed"; exit 3; }
sh build.sh >/dev/null
git add -A
if git diff --cached --quiet; then echo "nothing new to commit"; elif [ -n "$2" ]; then git commit -q -m "$1" -m "$2"; else git commit -q -m "$1"; fi
[ -z "$(git status --porcelain)" ] || { echo "files left uncommitted, nothing was pushed:"; git status --short; exit 4; }
git push -q origin HEAD:main && echo "pushed $(git rev-parse --short HEAD) to origin/main"
sh tools/check-live.sh
