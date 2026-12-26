#!/bin/sh
# Publishes a version of the command-line tool, from a Mac: ./release.sh 1.0.0
# The number has to be in cli/words.blood, and what is released has to be on main.
set -eu
cd "$(dirname "$0")"
version=${1:?Which version?}
repo=anything-that-has-blood/blooddraw
grep -q "VERSION: str = \"$version\"" cli/words.blood || { echo "cli/words.blood has another version" >&2; exit 1; }
test -z "$(git status --porcelain)" || { echo "There are changes that are not committed" >&2; exit 1; }
git fetch -q origin main
test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" || { echo "This is not what is on main" >&2; exit 1; }

out=checks/out/release-$version
mkdir -p "$out/blooddraw"
./build.sh
blood --db .blood/cli build tool.main --release -o "$out/blooddraw/blooddraw"
cp -R site LICENSE "$out/blooddraw/"
find "$out/blooddraw/site" -name '*.gz' -delete
COPYFILE_DISABLE=1 tar -C "$out" -czf "$out/blooddraw-mac-arm64.tar.gz" blooddraw

git tag "v$version"
git push origin "v$version"
echo "Waiting for the ones for Linux"
until gh release view "v$version" -R "$repo" --json assets -q '.assets[].name' 2>/dev/null | grep -q linux-arm64; do sleep 10; done
gh release download "v$version" -R "$repo" -D "$out" -p 'blooddraw-linux-*' --clobber
(cd "$out" && shasum -a 256 blooddraw-*.tar.gz > SHA256SUMS)
gh release upload "v$version" -R "$repo" "$out/blooddraw-mac-arm64.tar.gz" "$out/SHA256SUMS" install.sh --clobber
gh release edit "v$version" -R "$repo" --draft=false --latest
