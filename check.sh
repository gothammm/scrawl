#!/bin/sh
# Checks the built site in a headless Chrome, which CHROME can name.
# Other runs: ./check.sh live (sharing, with the server that is online), ./check.sh speed (times each frame), ./check.sh pictures (takes the pictures in README.md again).
set -eu
cd "$(dirname "$0")"
mkdir -p checks/out
blood build checks --release -o checks/out/checks & one=$!
blood --db .blood/server build server --release -o checks/out/server & two=$!
blood --db .blood/cli build tool.main --release -o checks/out/blooddraw & three=$!
wait $one
wait $two
wait $three
case ${1:-all} in
  all) set -- editing arranging tying gliding files modes touch touch-pad formats keeping drawings sharing breaks limits tool ;;
  pictures) set -- board dark phone together ;;
  speed) exec checks/out/checks speed ;;
esac
bad=0
all=""
# Each has a server and a browser of its own, so they run side by side.
for name in "$@"; do
  checks/out/checks "$name" > "checks/out/$name.log" 2>&1 & all="$all $name:$!"
done
for one in $all; do
  if wait "${one#*:}"; then echo "ok     ${one%:*}: $(grep right "checks/out/${one%:*}.log" | cut -d';' -f1)"
  else bad=1; echo "FAILED ${one%:*}"; cat "checks/out/${one%:*}.log"; fi
done
exit $bad
