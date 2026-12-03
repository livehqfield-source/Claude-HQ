#!/usr/bin/env bash
# Run every FIVE STACK test: selene, Rojo build, and all Luau tests on Roblox servers (against the LATEST place
# version, live or Saved, so upload with ./publish.sh Saved first when testing new code). ~12 minutes.
# Prints one line per test and exits non-zero if anything failed. Usage: tools/run_all_tests.sh [--quick]
# (--quick skips the 4-minute walking simulator).
cd "$(dirname "$0")/.."
export PATH="$HOME/.cargo/bin:$PATH"
fails=0
line() { printf '%-16s %s\n' "$1" "$2"; }
out=$(selene src 2>&1 | tail -3)
if echo "$out" | grep -q "^0 errors"; then line selene "PASS ($(echo "$out" | tr '\n' ' '))"; else line selene "FAIL $out"; fails=$((fails+1)); fi
mkdir -p build
if rojo build default.project.json -o build/FiveStack.rbxl >/dev/null 2>&1; then line rojo-build PASS; else line rojo-build FAIL; fails=$((fails+1)); fi
tests="test_maps:280 test_defenders:200 test_fakes:200 test_mapvote:60 test_speed:90 test_diag:90"
[ "$1" != "--quick" ] && tests="$tests test_walk:290"
for t in $tests; do
  name=${t%%:*}; secs=${t##*:}
  res=$(timeout $((secs + 120)) python3 tools/run_luau.py "tools/$name.luau" "$secs" 2>&1 | grep -v '^LOG' | sed 's/\\n/\n/g')
  summary=$(echo "$res" | grep -o 'RESULT: [0-9]* failure(s)' | head -1)
  if [ "$summary" = "RESULT: 0 failure(s)" ]; then
    line "$name" PASS
  else
    line "$name" "FAIL ${summary:-no result: $(echo "$res" | grep -E 'STATE|ERROR' | head -2 | tr '\n' ' ')}"
    echo "$res" | grep '^FAIL' | sed 's/^/                 /'
    fails=$((fails+1))
  fi
done
echo "-- $fails failing"
exit $fails
