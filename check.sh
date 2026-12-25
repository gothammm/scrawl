#!/bin/sh
# Checks the built site in a headless Chrome, which CHROME can name. Needs Node 22 or newer.
set -u
cd "$(dirname "$0")"
mkdir -p checks/out
bad=0
all=""
# Each has a port and a browser of its own, so they run side by side.
for name in editing files modes touch touch-pad formats keeping drawings; do
  case $name in touch-pad) set -- touch pad ;; *) set -- "$name" ;; esac
  script=$1; shift
  node "checks/$script.mjs" "$@" > "checks/out/$name.log" 2>&1 & all="$all $name:$!"
done
for one in $all; do
  if wait "${one#*:}"; then echo "ok     ${one%:*}: $(grep right "checks/out/${one%:*}.log" | cut -d';' -f1)"
  else bad=1; echo "FAILED ${one%:*}"; cat "checks/out/${one%:*}.log"; fi
done
exit $bad
