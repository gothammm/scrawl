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
node checks/pictures.mjs  # retake the pictures above
```

You need the Blood compiler. The last three also need Chrome and Node 22.

## Licence

Scrawl is under the [MIT licence](LICENSE). The icons, mostly from [Lucide](https://lucide.dev), and the fonts Shantell Sans, Nunito and JetBrains Mono have licences of their own, which are in `web/`.
