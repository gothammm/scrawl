# Working on Blooddraw

For AI agents that change this repository, and useful to people too. To draw on a board instead, read https://scrawl-board.fly.dev/agents.md.

## What is where

| Folder | What it is |
| --- | --- |
| `app/` | The drawing tool, in Blood, compiled to WebAssembly. `web.blood` is all that the page can call, and `world.blood` holds the drawing. |
| `web/` | The page around it: a thin layer of JavaScript, with the HTML and CSS. No packages, no bundler. |
| `server/` | The server, in Blood with Bloodline: boards, live changes, limits, and MCP at `/mcp`. `guide.blood` is what agents read about drawing. |
| `cli/` | The command-line tool `blooddraw`, in Blood. |
| `checks/` | The browser tests, in Blood: a real Chrome uses the built site. |
| `docs/` | The pictures in the README. `./check.sh pictures` takes them; do not edit them by hand. |

## Rules

- Write it in Blood. JavaScript is only for what a browser cannot do without it, and stays in `web/`. No Node, Python or other language, also not for tests and tools.
- The app, MCP and the command line are equal ways into Blooddraw. What one of them can do to a drawing, the others should be able to do as well.
- Agents never get a list of boards. As for people, the link is what lets them in.
- Never commit secrets, `.env` files, or links of real boards: whoever has a link for editing can edit.
- What comes from others, such as names, text and files, is not to be trusted. Show it as text, never as HTML, and keep limits on its size.
- Whoever uses the app should see that something happened. Say so when something was copied, saved or failed.
- When something changes for those who use it, change the README, the help in the app (`web/index.html`), `blooddraw help` (`cli/words.blood`) and `server/guide.blood` where they speak of it.
- Write comments and texts in plain, short sentences, like those around them.

## Build and test

You need Blood 0.0.23, the version in `.github/workflows/check.yml`, and Chrome. On Linux you also need clang 19.

```sh
blood pkg fetch           # once
./build.sh                # builds site/, which the server and the browser tests use
./test.sh                 # all unit tests; ./test.sh -k arrow runs some of them
./check.sh                # all browser tests, side by side
./check.sh sharing tool   # only these groups
```

Run `./build.sh` again after every change in `app/` or `web/`: `check.sh` tries what is in `site/`. What the browser tests print is in `checks/out/`.

## Tests

- **Unit tests** are in `*_tests.blood`, beside the code. Something private is only visible in its own file, so its test goes there.
- **Browser tests** are in `checks/*_scenario.blood`. The other files there are helpers, and the runs for speed and pictures. A new group also needs a line in `checks/main.blood` and its name in `check.sh`.
- Never wait for a fixed time. Wait until something is so, with `until`, or until the page is done, with `calm` (see `checks/calm.blood`). `SLOW=6 ./check.sh` makes the pages six times slower, which shows tests that depend on speed.
- A fix comes with a test that fails without it.

## Things that are easy to get wrong

- The whole drawing is one `World` of fixed size, just under 8,250,000 bytes. A test fails when it grows beyond that. Run tests with `./test.sh`, which gives them the larger stack that they need.
- The page may not run text as code: its security rules forbid `eval`.
- `./check.sh live` makes a board on the real site, and deletes it again. Run it only after a deployment.

## Sending it in

Make a branch and open a pull request. Say what changes for whoever uses Blooddraw, and what you did not test. GitHub runs all tests on Linux.

A merge into `main` goes online by itself when the tests are right there too. Do not run `fly deploy`, and do not publish a version of the command-line tool unless you were asked to.
