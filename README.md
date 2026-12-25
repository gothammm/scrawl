# Scrawl

A whiteboard for quick, hand-drawn sketches and diagrams, in the browser: **https://gothammm.github.io/scrawl/**

Everything stays on your device. It works offline, with a mouse, a finger or a pen, and reads and writes Excalidraw files.

## Building

The drawing tool in `app/` is written in Blood and runs as WebAssembly. The page around it in `web/` is plain JavaScript.

- `./test.sh` runs the tests.
- `./build.sh` builds the site into `site/`: static files that any web server can host.
- `./check.sh` tries the built site in a headless Chrome. Needs Node 22 or newer.
- `./deploy.sh` does all of that, and publishes the site to the `gh-pages` branch.

The licences of the fonts and icons are next to them in `web/`.
