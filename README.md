# Scrawl

A whiteboard for hand-drawn sketches and diagrams: https://gothammm.github.io/scrawl/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/board.png" alt="A plan of an allotment drawn in Scrawl. The tomato bed is selected and its style panel is open.">
</picture>

Drawings are saved in your browser and never uploaded. After the first visit it works offline. Press `?` in the app for the keyboard shortcuts.

## Files

Save a drawing as a file, or export it as PNG or SVG. An exported image can hold the drawing itself, so you can open the image in Scrawl later and keep editing.

<img src="docs/export.png" width="640" alt="The export dialog">

## On a phone

The tools move to the bottom. Drag with one finger to draw and pinch to zoom.

<img src="docs/phone.png" width="260" alt="The same plan on a phone">

## Building

The drawing code in `app/` is written in Blood and compiles to WebAssembly. The page around it in `web/` is plain JavaScript.

```sh
./test.sh                 # run the tests
./build.sh                # build the static site into site/
./check.sh                # try the built site in headless Chrome
./deploy.sh               # all of the above, then publish to gh-pages
./coverage.sh             # show which lines the tests run
./check.sh pictures       # retake the pictures above
```

You need the Blood compiler. `check.sh` and `deploy.sh` also need Chrome, and `coverage.sh` needs [Bloodwork](https://github.com/gothammm/bloodwork).

## The server

`server/` serves the built site with [Bloodline](https://github.com/gothammm/bloodline), a web framework for Blood. It runs on Fly.io at https://scrawl-board.fly.dev/.

```sh
./build.sh && blood run server.main    # http://127.0.0.1:8080
fly deploy --ha=false                  # publish it, with the app name in fly.toml
```

## Licence

Scrawl is under the [MIT licence](LICENSE). The icons, mostly from [Lucide](https://lucide.dev), and the fonts Shantell Sans, Nunito and JetBrains Mono have licences of their own, which are in `web/`.
