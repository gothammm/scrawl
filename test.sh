#!/bin/sh
# Runs the tests. A whole drawing lives in one record of several megabytes, so they need a larger stack.
set -eu
cd "$(dirname "$0")"
ulimit -s 65520
blood test scrawl --release "$@"
