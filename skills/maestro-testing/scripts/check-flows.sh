#!/bin/sh
# Finds the ways a Maestro flow can pass over a bug. Exit 1 if there are any.
#
#   sh check-flows.sh [folder]     (default: .maestro)
#
# A line is let through when the comment right above it says "on purpose:" and
# why, such as "# Closed on purpose: the warning only shows once it is away."
dir=${1:-.maestro}
if [ ! -d "$dir" ]; then
  echo "check-flows: no folder called $dir" >&2
  exit 2
fi

list=$(mktemp) || exit 2
trap 'rm -f "$list"' EXIT
find "$dir" -type f \( -name '*.yaml' -o -name '*.yml' \) ! -name 'config.y*ml' | sort > "$list"
if [ ! -s "$list" ]; then
  echo "check-flows: no flows in $dir" >&2
  exit 2
fi

found=0
while IFS= read -r file; do
  awk '
    function report(why) { printf "%s:%d: %s\n", FILENAME, FNR, why; bad = 1 }
    /^[[:space:]]*#/ { if (tolower($0) ~ /on purpose:/) ok = 1; next }
    /^[[:space:]]*$/ { ok = 0; next }
    {
      if (!ok) {
        if ($0 ~ /^[[:space:]]*-[[:space:]]*hideKeyboard/)
          report("closes the keyboard, so nothing behind it is noticed")
        if ($0 ~ /^[[:space:]]*(-[[:space:]]*)?optional:[[:space:]]*true/)
          report("optional: a failure here is ignored")
        if ($0 ~ /^[[:space:]]*(-[[:space:]]*)?when:.*(visible|notVisible):/ ||
            (when && $0 ~ /^[[:space:]]*(visible|notVisible):/))
          report("skipped when the screen is not as expected")
        if ($0 ~ /^[[:space:]]*(-[[:space:]]*)?retryTapIfNoChange:[[:space:]]*true/)
          report("a button that ignores the first tap would pass")
        if ($0 ~ /^[[:space:]]*(-[[:space:]]*)?point:/)
          report("a fixed position breaks on another screen size")
      }
      if ($0 ~ /^[[:space:]]*(-[[:space:]]*)?when:[[:space:]]*$/) { when = 1; next }
      # Only the conditions sit under when: they end at the next key.
      if ($0 ~ /^[[:space:]]*(commands|file|env|label):/ || $0 ~ /^[[:space:]]*-/) when = 0
      ok = 0
    }
    END { exit bad }
  ' "$file" || found=1
done < "$list"

[ "$found" -eq 0 ] && echo "check-flows: $(wc -l < "$list" | tr -d ' ') flows, nothing stepping round a bug"
exit "$found"
