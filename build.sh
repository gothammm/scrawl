#!/bin/sh
# Builds the site into site/: static files that any web server can host.
set -eu
cd "$(dirname "$0")"
rm -rf site
mkdir -p site
blood build blooddraw --release --target wasm32-unknown-unknown --emit cdylib -o site/blooddraw.wasm
cp -R web/* site/
# Names each build in its links, so that a browser never mixes files from two of them.
id=$(find site -type f | sort | xargs cat | shasum -a 256 | cut -c1-10)
for file in site/*.js site/index.html; do
  sed -E "s/([a-z-]+\.(wasm|js|css|svg))\"/\1?v=$id\"/g; s/BUILD_ID/$id/g" "$file" > site/new && mv site/new "$file"
done
# Packed copies for the server to send. Any other web server can leave them alone.
find site -type f \( -name '*.wasm' -o -name '*.js' -o -name '*.css' -o -name '*.svg' -o -name '*.html' -o -name '*.webmanifest' \) -exec gzip -9nk {} +
