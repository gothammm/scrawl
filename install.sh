#!/bin/sh
# Installs the command-line tool of Blooddraw, or a newer version of it:
#
#   curl -fsSL https://github.com/anything-that-has-blood/blooddraw/releases/latest/download/install.sh | sh
#
# It goes into ~/.blooddraw/app, with a link to it in ~/.local/bin. To take it away, delete both.
set -eu

# All of it is read before any of it runs.
main() {
  from=${BLOODDRAW_FROM:-https://github.com/anything-that-has-blood/blooddraw/releases/latest/download}
  case "$(uname -s) $(uname -m)" in
    "Darwin arm64") name=blooddraw-mac-arm64 ;;
    "Linux x86_64") name=blooddraw-linux-x64 ;;
    "Linux aarch64" | "Linux arm64") name=blooddraw-linux-arm64 ;;
    *) echo "There is no Blooddraw for $(uname -s) on $(uname -m) yet. It runs on Macs with Apple silicon and on Linux." >&2; exit 1 ;;
  esac

  home="${HOME:?}/.blooddraw"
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
  "$new/blooddraw/blooddraw" version
  if [ -d "$home/app" ]; then mv "$home/app" "$new/old"; fi
  mv "$new/blooddraw" "$home/app"
  # The look that was chosen when this was called Scrawl.
  if [ -f "$HOME/.scrawl/theme" ] && [ ! -e "$home/theme" ]; then cp "$HOME/.scrawl/theme" "$home/theme"; fi
  mkdir -p "$bin"
  ln -sf "$home/app/blooddraw" "$bin/blooddraw"

  case ":$PATH:" in
    *":$bin:"*) echo "Installed. Begin with: blooddraw help" ;;
    *) echo "Installed as $bin/blooddraw. Add that folder to your PATH to run it as blooddraw:"
       echo "  export PATH=\"\$HOME/.local/bin:\$PATH\"" ;;
  esac
}

main "$@"
