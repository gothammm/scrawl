#!/bin/sh
# Shows which lines the tests in app/ run, and fails when that is less than it was.
# Needs Bloodwork (https://github.com/gothammm/bloodwork) on the PATH, or named by BLOODWORK.
# The browser checks are not counted: they run the finished WebAssembly file.
set -eu
cd "$(dirname "$0")"
tool=${BLOODWORK:-bloodwork}
if ! command -v "$tool" > /dev/null; then
  echo "Bloodwork is missing. Build it from https://github.com/gothammm/bloodwork and put it on your PATH." >&2
  exit 2
fi
ulimit -s 65520
"$tool" app --test blooddraw --fail-under 92 "$@"
