#!/bin/sh
# Installs the command-line tool of Scrawl, or a newer version of it:
#
#   curl -fsSL https://github.com/anything-that-has-blood/blooddraw/releases/latest/download/install.sh | sh
#
# It goes into ~/.scrawl/app, with a link to it in ~/.local/bin. To take it away, delete both.
set -eu

# All of it is read before any of it runs.
main() {
  from=${SCRAWL_FROM:-https://github.com/anything-that-has-blood/blooddraw/releases/latest/download}
  case "$(uname -s) $(uname -m)" in
    "Darwin arm64") name=scrawl-mac-arm64 ;;
    "Linux x86_64") name=scrawl-linux-x64 ;;
    "Linux aarch64" | "Linux arm64") name=scrawl-linux-arm64 ;;
    *) echo "There is no Scrawl for $(uname -s) on $(uname -m) yet. It runs on Macs with Apple silicon and on Linux." >&2; exit 1 ;;
  esac

  home="${HOME:?}/.scrawl"
  bin="$HOME/.local/bin"
  (umask 077 && mkdir -p "$home")
  new="$home/new-$$"
  mkdir "$new"
  trap 'rm -rf "${new:?}"' EXIT

  echo "Getting $name"
  curl -fsSL -o "$new/$name.tar.gz" "$from/$name.tar.gz"
  curl -fsSL -o "$new/SHA256SUMS" "$from/SHA256SUMS"
  sum=$(grep " $name.tar.gz\$" "$new/SHA256SUMS" | cut -d' ' -f1)
  if command -v sha256sum >/dev/null; then is=$(sha256sum "$new/$name.tar.gz"); else is=$(shasum -a 256 "$new/$name.tar.gz"); fi
  if [ -z "$sum" ] || [ "${is%% *}" != "$sum" ]; then echo "The download is damaged. Try again." >&2; exit 1; fi

  tar -C "$new" -xzf "$new/$name.tar.gz"
  "$new/scrawl/scrawl" version
  if [ -d "$home/app" ]; then mv "$home/app" "$new/old"; fi
  mv "$new/scrawl" "$home/app"
  mkdir -p "$bin"
  ln -sf "$home/app/scrawl" "$bin/scrawl"

  case ":$PATH:" in
    *":$bin:"*) echo "Installed. Begin with: scrawl help" ;;
    *) echo "Installed as $bin/scrawl. Add that folder to your PATH to run it as scrawl:"
       echo "  export PATH=\"\$HOME/.local/bin:\$PATH\"" ;;
  esac
}

main "$@"
