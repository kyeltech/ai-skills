#!/bin/sh
# What has changed since the last release, and what might be missed.
#
#   sh since.sh [the last release: a tag, a commit or a branch]
#
# Without one it takes the newest tag behind HEAD. It only reads: no fetch, no
# checkout, nothing written.
git rev-parse --git-dir >/dev/null 2>&1 || { echo "since: this is not a git repository" >&2; exit 2; }
cd "$(git rev-parse --show-toplevel)" || exit 2

base=${1:-$(git describe --tags --abbrev=0 2>/dev/null)}
if [ -z "$base" ]; then
  echo "since: no tags here, so say which commit the last release was:" >&2
  echo "       sh since.sh <commit>" >&2
  echo "       Commits that mention a release or a version:" >&2
  git log --no-merges -i -E --grep='release|version|build number' -8 --format='         %h  %cs  %s' >&2
  exit 2
fi
git rev-parse --verify --quiet "$base^{commit}" >/dev/null || { echo "since: no such commit: $base" >&2; exit 2; }
git merge-base --is-ancestor "$base" HEAD || echo "since: careful, $base is not behind HEAD, so this list may be wrong" >&2

echo "From $(git log -1 --format='%h (%cs)' "$base^{commit}") to $(git log -1 --format='%h (%cs)' HEAD): $(git rev-list --count --no-merges "$base..HEAD") commits"
echo ""
echo "COMMITS, oldest first"
git log --reverse --no-merges --format='  %h  %s' "$base..HEAD"

files=$(git diff --name-only "$base" HEAD)
tests='(^|/)(__tests__|tests?|spec|e2e|\.maestro|cypress)/|[._-](test|spec)\.[a-z]+$|_test\.[a-z]+$'
quiet='\.(md|mdx|txt|lock)$|^\.|(^|/)(docs?|scripts?|ci)/|(^|/)(package-lock\.json|pnpm-lock\.yaml|go\.sum)$'
echo ""
echo "FILES A USER COULD NOTICE (read these diffs)"
echo "$files" | grep -vE "$tests" | grep -vE "$quiet" | sed 's/^/  /'
echo ""
echo "THE REST: $(echo "$files" | grep -cE "$tests|$quiet") tests, docs, scripts and settings"

echo ""
echo "NOT IN THIS RELEASE"
dirty=$(git status --porcelain)
[ -n "$dirty" ] && echo "  Not committed:" && echo "$dirty" | sed 's/^/    /'
other=$(git for-each-ref --sort=-committerdate --format='%(refname:short)' refs/heads refs/remotes | grep -v '/HEAD$' | while read -r ref; do
  # Only work newer than the last release: old branches are not news.
  n=$(git rev-list --count --no-merges --since="$(git log -1 --format=%cI "$base^{commit}")" "$ref" --not HEAD 2>/dev/null)
  [ "${n:-0}" -gt 0 ] && echo "    $ref: $n commits"
done)
[ -n "$other" ] && echo "  On other branches, as of the last fetch:" && echo "$other"
[ -z "$dirty$other" ] && echo "  Nothing found."
exit 0
