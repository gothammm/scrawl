#!/bin/sh
# Tests, builds, checks and publishes to Fly.io, which builds it again from the Dockerfile.
set -eu
cd "$(dirname "$0")"
./test.sh
./build.sh
./check.sh
fly deploy --ha=false --remote-only
