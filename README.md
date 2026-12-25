# Scrawl

A whiteboard for hand-drawn sketches and diagrams: https://scrawl-board.fly.dev/

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/dark.png">
  <img src="docs/board.png" alt="A plan of an allotment drawn in Scrawl. The tomato bed is selected and its style panel is open.">
</picture>

Drawings are saved in your browser, and uploaded only when you share them. After the first visit it works offline. Press `?` in the app for the keyboard shortcuts.

## Drawing together

**Share** uploads the drawing to the server and gives you links: one to edit and one to only view. Whoever has a link can open the board, without an account, and sees changes as they happen. You can make new links at any time, which stops the old ones, or stop sharing, which deletes the board from the server. A shared board is also deleted when nobody has opened it for 90 days; everyone who edited it keeps a copy in their browser.

## Agents

Scrawl is also an [MCP](https://modelcontextprotocol.io) server, so an AI agent can draw with you. In Claude Code, for example:

```sh
claude mcp add --transport http scrawl https://scrawl-board.fly.dev/mcp
```

The agent can then make boards and open those whose link you give it. To let it use one board only, take the link for agents from the Share dialog instead. Agents say what connects to what, and Scrawl lays it out; they can also look at a picture of the board, move things and take them away.

## Files

Save a drawing as a file, or export it as PNG or SVG. An exported image can hold the drawing itself, so you can open the image in Scrawl later and keep editing.

<img src="docs/export.png" width="640" alt="The export dialog">

## On a phone

The tools move to the bottom. Drag with one finger to draw and pinch to zoom.

<img src="docs/phone.png" width="260" alt="The same plan on a phone">

## Building

The drawing code in `app/` is written in Blood and compiles to WebAssembly. The page around it in `web/` is a thin layer of JavaScript, because browsers need one.

```sh
./test.sh                 # run the tests
./build.sh                # build the static site into site/
./check.sh                # try the built site in headless Chrome
./deploy.sh               # all of the above, then publish to Fly.io
./coverage.sh             # show which lines the tests run
./check.sh pictures       # retake the pictures above
```

You need the Blood compiler. `check.sh` and `deploy.sh` also need Chrome, and `coverage.sh` needs [Bloodwork](https://github.com/gothammm/bloodwork).

## The server

`server/` is written in Blood too, with the web framework [Bloodline](https://github.com/gothammm/bloodline). It serves the built site, keeps shared boards in files, passes changes on, and lets agents in at `/mcp`. It stores only hashes of the links. It runs on Fly.io at https://scrawl-board.fly.dev/.

```sh
./build.sh && blood run server.main    # http://127.0.0.1:8080
```

## Licence

Scrawl is under the [MIT licence](LICENSE). The icons, mostly from [Lucide](https://lucide.dev), and the fonts Shantell Sans, Nunito and JetBrains Mono have licences of their own, which are in `web/`.
