#!/bin/sh
# Tests, builds, checks and publishes: site/ becomes the whole of the gh-pages branch.
set -eu
cd "$(dirname "$0")"
./test.sh
./build.sh
./check.sh
touch site/.nojekyll
# A second index, so that nothing you have staged is touched.
export GIT_DIR="$PWD/.git" GIT_INDEX_FILE="$PWD/.git/site-index"
rm -f "$GIT_INDEX_FILE"
git --work-tree="$PWD/site" add -A -f "$PWD/site"
tree=$(git write-tree)
git push -f origin "$(git commit-tree "$tree" -m "Publish $(git rev-parse --short HEAD)"):refs/heads/gh-pages"
