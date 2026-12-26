// Connects the browser to the drawing tool, which is written in Blood: the pointer, the keys, and time go in, and
// drawing orders come out. Everything about shapes is decided there.
import { load } from "./bridge.js";
import { prepare, play, FAMILIES } from "./paint.js";
import { buildUi, el, icon } from "./ui.js";
import { buildFiles } from "./files.js";
import { buildLive, pathOf, secretIn } from "./live.js";
import * as store from "./store.js";

const $ = (id) => document.getElementById(id);
const SHIFT = 1, CONTROL = 2, ALT = 4, SPACE = 8;
const POINTERS = ["default", "grab", "grabbing", "crosshair", "move", "text", "nwse-resize", "ns-resize", "nesw-resize", "ew-resize", "none", "pointer"];
const NEW_NAME = "New drawing";

const app = { busy: true, current: { id: null, name: NEW_NAME }, panel: { values: {}, show: [], on: [], off: [], count: 0, chosen: 0 } };

function broken(error) {
  if (app.broken) return;
  app.broken = true;
  const reload = el("button", { class: "main", onclick: () => location.reload() }, "Reload");
  $("problem").replaceChildren(el("p", {}, app.current.id ? "Something went wrong. Your drawing was kept as it was a moment ago." : `Blooddraw could not start: ${error.message}`), reload);
  $("problem").hidden = false;
  throw error;
}

try {
  const [tool, icons] = await Promise.all([load(), fetch("/icons.svg").then((r) => r.text())]);
  $("icons").innerHTML = icons;
  app.tool = new Proxy(tool, { get: (t, name) => (...all) => { try { return t[name](...all); } catch (e) { broken(e); } } });
  app.commands = tool.commands();
  app.pageCommands = [
    ["drawings", "ctrl+b", "My drawings", "File"], ["new", "", "New drawing", "File"], ["open", "ctrl+o", "Open file", "File"], ["save", "ctrl+s", "Save to file", "File"], ["export", "ctrl+shift+e", "Export image", "File"],
    ["share", "", "Share", "File"], ["me", "", "Change your name", "File"], ["agent", "", "Connect an AI agent", "File"], ["library", "", "Library", "File"], ["add-library", "", "Add to library", "Edit"], ["copy-png", "shift+alt+c", "Copy as PNG", "Edit"], ["copy-svg", "", "Copy as SVG", "Edit"],
    ["palette", "ctrl+/ ctrl+shift+p", "All commands", "View"], ["find", "ctrl+f", "Find text", "View"], ["help", "?", "Help and shortcuts", "View"],
  ].map(([id, keys, name, part]) => ({ id, keys, name, part }));
  start(app.tool);
} catch (error) { broken(error); }

async function start(tool) {
  // ── Showing ──
  const scene = $("scene").getContext("2d", { alpha: false }), over = $("over").getContext("2d");
  let ratio = 1, waiting = false, shapes = new Map(), turn = 0, changed = false;

  app.wake = () => { if (!waiting && !app.broken) { waiting = true; requestAnimationFrame(frame); } };
  app.repaint = () => { changed = true; app.wake(); };

  function fit() {
    ratio = devicePixelRatio || 1;
    for (const c of [scene, over]) {
      c.canvas.width = Math.round(innerWidth * ratio); c.canvas.height = Math.round(innerHeight * ratio);
    }
    tool.window(innerWidth, innerHeight, ratio);
    makeRoom();
    if (!$("words").hidden) placeWords();
    app.wake();
  }
  addEventListener("resize", fit);
  matchMedia("(resolution: 1dppx)").addEventListener?.("change", fit);

  // A shape is asked for once and then drawn from what was made of it, until it looks different.
  function shape(i, key) {
    let kept = shapes.get(key);
    if (!kept) shapes.set(key, kept = { steps: prepare(tool.shape(i)), turn });
    kept.turn = turn;
    return kept.steps;
  }
  function draw(ctx, words) {
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.lineCap = ctx.lineJoin = "round";
    ctx.save();
    play(ctx, prepare(words), shape, app.files.image);
    ctx.restore();
  }
  function frame(now) {
    waiting = false;
    if (app.busy) return;
    const news = tool.pass(now);
    if (news & 1 || changed) {
      const orders = tool.scene(changed);
      changed = false; turn++;
      draw(scene, orders);
      if (shapes.size > 4000) for (const [key, s] of shapes) if (s.turn < turn - 60) shapes.delete(key);
    }
    if (news & 2) {
      over.setTransform(1, 0, 0, 1, 0, 0);
      over.clearRect(0, 0, over.canvas.width, over.canvas.height);
      draw(over, tool.over());
      if (!$("words").hidden) placeWords();
    }
    if (news & 32) app.live.showPeople();
    if (news & 4) refresh();
    if (news & 16) { keepSoon(); app.live.changed(); }
    app.live.say();
    measure();
    if (news & 8) app.wake();
  }
  function refresh() {
    app.panel = tool.panel();
    app.ui.show(app.panel);
    if (app.panel.full && !app.told) { app.told = true; app.ui.note("This drawing is full. Start a new one for more."); }
    remember();
  }

  // ── Letters: Blood breaks lines, and needs to know how wide each letter is ──
  const ruler = document.createElement("canvas").getContext("2d");
  let measuring = null;
  function measure() {
    if (measuring) return measuring;
    const work = measureAll(tool);
    // Cleared once the work is over, which can be before this line when there was none.
    return measuring = work.finally(() => { measuring = null; });
  }
  async function measureAll(tool) {
    for (let wanted = tool.wanted(); wanted.length; wanted = tool.wanted()) {
      const texts = ["", "", ""];
      for (const w of wanted) texts[w >>> 24] += String.fromCodePoint(w & 0xffffff || 32);
      await Promise.all(texts.map((t, k) => t && document.fonts.load(`20px ${FAMILIES[k]}`, t).catch(() => {})));
      const wide = [...wanted].map((w) => {
        ruler.font = `100px ${FAMILIES[w >>> 24]}`; ruler.fontKerning = "none";
        if (w & 0xffffff) return ruler.measureText(String.fromCodePoint(w & 0xffffff)).width / 100;
        // How far below the middle of the line letters stand.
        const m = ruler.measureText("x");
        return (m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 200;
      });
      tool.measured(wide);
      app.wake();
      if (!$("words").hidden) placeWords();
    }
  }
  app.measureFor = measureAll;

  // ── Commands ──
  app.act = (command) => { tool.act(command); after(command); };
  function after(command) {
    // What only the browser can do.
    const ask = tool.ask();
    if (ask === 1) openWords();
    if (ask === 2) openLink(tool.note());
    if (ask === 3) app.ui.ask({ title: "Rename frame", value: tool.note(), yes: "Rename" }).then((name) => { if (name) { tool.setNote(name, true); app.wake(); } });
    if (ask === 4) app.files.copy();
    if (ask === 5) app.files.pasteFromMenu(...middle());
    if (ask === 6) { $("pick-image").value = ""; $("pick-image").click(); }
    if (ask === 7) app.ui.ask({ title: "Link", text: "Leave empty to remove it.", value: tool.note(), yes: "Save" }).then((link) => { if (link !== null) { tool.setNote(link, false); app.wake(); } });
    if (ask === 9) app.ui.note("Only the colours of this theme are different, and you keep yours.", 8000, { label: "Change the colours", run: () => { if (app.panel.on.includes("theme-keep")) app.act("theme-keep"); app.act(command); } });
    if (ask === 8) app.files.copy().then((done) => { if (done) app.act("delete"); });
    app.wake();
  }
  function openLink(link) {
    let url;
    try { url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(link) ? link : `https://${link}`); } catch { return; }
    // Nothing but pages and mail: a link in a file from elsewhere could be a script.
    if (["http:", "https:", "mailto:"].includes(url.protocol)) open(url, "_blank", "noopener,noreferrer");
  }
  app.page = (id) => {
    if (id === "find") return openFind();
    if (id === "palette") return app.ui.palette();
    finishWords();
    ({ drawings: () => openSide($("sidebar").hidden), new: () => newDrawing(), open: app.files.pickFile, save: app.files.save, export: app.files.openExport, share: app.live.openDialog, me: app.live.renameMe, agent: app.live.openAgent, library: app.files.toggleLibrary, "add-library": app.files.addToLibrary, "copy-png": () => app.files.copyPng(), "copy-svg": app.files.copySvg, help: app.ui.help })[id]?.();
  };
  app.ui = buildUi(app);
  app.files = buildFiles(app);
  app.live = buildLive(app);

  // ── The hand ──
  const board = $("over");
  let at = null, held = 0, pressed = null, longPress = 0;
  const mods = (e) => (e.shiftKey ? SHIFT : 0) | (e.ctrlKey || e.metaKey ? CONTROL : 0) | (e.altKey ? ALT : 0) | held;
  const kind = (e) => (e.pointerType === "touch" ? 1 : e.pointerType === "pen" ? 2 : 0);
  const id = (e) => e.pointerId >>> 0;
  const middle = () => (at && !matchMedia("(pointer: coarse)").matches ? at : [innerWidth / 2, innerHeight / 2]);
  board.addEventListener("pointerdown", (e) => {
    finishWords();
    document.activeElement?.blur?.();
    if (e.button === 2) return;
    try { board.setPointerCapture(e.pointerId); } catch { /* It is gone already. */ }
    const second = pressed !== null;
    at = [e.clientX, e.clientY]; pressed = e;
    tool.pass(performance.now());
    tool.down(id(e), kind(e), e.clientX, e.clientY, e.pressure, e.button, mods(e));
    clearTimeout(longPress);
    if (e.pointerType === "touch" && !second) longPress = setTimeout(() => {
      if (!pressed || !app.panel.on.includes("select") || Math.hypot(at[0] - e.clientX, at[1] - e.clientY) > 8) return;
      pressed = null; tool.lost(); openContext(e.clientX, e.clientY);
    }, 550);
    app.wake();
  });
  board.addEventListener("pointermove", (e) => {
    // A pen reports more often than the screen is drawn, and lines need all of it.
    const all = (pressed && app.panel.on.includes("pen") && e.getCoalescedEvents?.()) || [], steps = all.length ? all : [e];
    let pointer = 0;
    for (const s of steps) pointer = tool.drag(id(e), s.clientX, s.clientY, s.pressure, mods(e));
    if (e.isPrimary) at = [e.clientX, e.clientY];
    board.style.cursor = POINTERS[pointer];
    app.wake();
  });
  for (const name of ["pointerup", "pointercancel"]) board.addEventListener(name, (e) => {
    clearTimeout(longPress);
    // The browser tells of the last button that is let go, whichever it is.
    if (e.button === 2 && !pressed) return;
    pressed = null;
    tool.up(id(e), e.clientX, e.clientY);
    after();
  });
  // Others see where the mouse is, until it leaves the window. A finger stays where it was last.
  document.documentElement.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && !pressed) { tool.away(); app.wake(); } });
  board.addEventListener("wheel", (e) => {
    e.preventDefault();
    const by = e.deltaMode === 1 ? 20 : e.deltaMode === 2 ? innerHeight : 1;
    let dx = e.deltaX * by, dy = e.deltaY * by;
    if (e.shiftKey && !dx) [dx, dy] = [dy, 0];
    tool.wheel(e.clientX, e.clientY, dx, dy, e.ctrlKey || e.metaKey);
    app.wake();
  }, { passive: false });
  // The browser must not zoom the page itself, or take the cursor away from words that were just begun.
  document.addEventListener("wheel", (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  for (const name of ["gesturestart", "gesturechange"]) document.addEventListener(name, (e) => e.preventDefault());
  board.addEventListener("mousedown", (e) => e.preventDefault());
  board.addEventListener("touchstart", (e) => e.preventDefault(), { passive: false });
  board.addEventListener("contextmenu", (e) => { e.preventDefault(); if (e.pointerType !== "touch") openContext(e.clientX, e.clientY); });
  function openContext(x, y) {
    if (app.panel.on.includes("view")) return;
    finishWords();
    at = [x, y];
    if (!app.panel.on.includes("select")) tool.act("select");
    tool.menu(x, y);
    refresh();
    app.ui.openMenu($("context"), { x, y });
    app.wake();
  }

  // ── The keys ──
  const typing = (e) => e.target.closest?.("input:not([type='range'], [type='checkbox'], [type='radio']), textarea, [contenteditable]");
  function keyOf(e) {
    let key = e.key.toLowerCase();
    if (/^Digit\d$/.test(e.code) && (e.shiftKey || e.altKey)) key = e.code.slice(5);
    else if (/^Key[A-Z]$/.test(e.code) && (e.altKey || !/^[a-z]$/.test(key))) key = e.code.slice(3).toLowerCase();
    else if (e.code === "BracketLeft") key = "[";
    else if (e.code === "BracketRight") key = "]";
    const sign = key.length === 1 && !/[a-z0-9[\]]/.test(key);
    // The sign tells already that shift is held, as with a question mark.
    return `${e.ctrlKey || e.metaKey ? "ctrl+" : ""}${e.shiftKey && !(sign && !(e.ctrlKey || e.metaKey)) ? "shift+" : ""}${e.altKey ? "alt+" : ""}${key}`;
  }
  const again = () => { if (at) { board.style.cursor = POINTERS[tool.drag(pressed ? id(pressed) : 0, at[0], at[1], pressed?.pressure ?? 0, held | heldMods)]; app.wake(); } };
  let heldMods = 0;
  addEventListener("keydown", (e) => {
    if (e.isComposing) return;
    const key = keyOf(e);
    const own = app.pageCommands.find((c) => c.keys.split(" ").includes(key));
    if (own && (key.startsWith("ctrl+") || !typing(e)) && !app.ui.busy()) { e.preventDefault(); app.page(own.id); return; }
    if (typing(e) || app.ui.busy()) return;
    heldMods = (e.shiftKey ? SHIFT : 0) | (e.ctrlKey || e.metaKey ? CONTROL : 0) | (e.altKey ? ALT : 0);
    if (e.key === " " && !e.target.closest?.("button")) { e.preventDefault(); if (!held) { held = SPACE; again(); } return; }
    if (["Shift", "Control", "Alt", "Meta"].includes(e.key)) { if (pressed) again(); if (e.key === "Alt") e.preventDefault(); return; }
    // The browser's own copy, cut and paste follow.
    if (["ctrl+c", "ctrl+x", "ctrl+v"].includes(key)) return;
    if ((e.key === "Enter" || e.key === " ") && e.target.closest?.("button")) return;
    tool.pass(performance.now());
    if (tool.key(key)) { e.preventDefault(); after(); }
  });
  addEventListener("keyup", (e) => {
    heldMods = (e.shiftKey ? SHIFT : 0) | (e.ctrlKey || e.metaKey ? CONTROL : 0) | (e.altKey ? ALT : 0);
    if (e.key === " ") held = 0;
    if ((e.key === " " || pressed) && !typing(e)) again();
  });
  addEventListener("blur", () => { held = heldMods = 0; if (pressed) { pressed = null; tool.lost(); app.wake(); } });
  for (const name of ["copy", "cut"]) document.addEventListener(name, (e) => {
    if (typing(e) || app.ui.busy() || !app.panel.chosen) return;
    e.clipboardData.setData("text/plain", app.files.clipText());
    e.preventDefault();
    if (name === "cut") app.act("delete");
  });
  document.addEventListener("paste", (e) => {
    if (typing(e) || app.ui.busy()) return;
    e.preventDefault();
    const files = [...e.clipboardData.files], text = e.clipboardData.getData("text/plain");
    if (files.length && !text) app.files.insertImages(files, ...middle());
    else app.files.pasteText(text, ...middle());
    app.wake();
  });
  addEventListener("dragover", (e) => e.preventDefault());
  addEventListener("drop", (e) => {
    e.preventDefault();
    const files = [...e.dataTransfer.files];
    if (!files.length) return;
    app.files.drop(files, e.clientX, e.clientY);
  });

  // ── Writing words: a box of the browser lies where the words will be ──
  const words = $("words");
  function openWords() {
    const pose = tool.pose();
    if (!pose) return;
    const again = !words.hidden;
    words.hidden = false;
    if (!again) words.value = pose.text;
    placeWords(pose);
    words.focus({ preventScroll: true });
    if (!again) words.select();
  }
  function placeWords(pose = tool.pose()) {
    if (!pose) { words.hidden = true; return; }
    const px = pose.size * pose.zoom, pad = Math.ceil(px);
    Object.assign(words.style, {
      left: `${pose.x}px`, top: `${pose.y}px`, width: `${Math.max(pose.w * pose.zoom, 2) + pad * 2 + 1}px`, height: `${Math.max(pose.h, pose.size * pose.leading) * pose.zoom + 2}px`, padding: `0 ${pad}px`,
      transform: `translate(-50%, -50%) rotate(${pose.angle}rad)`, font: `${px}px / ${pose.leading} ${FAMILIES[pose.font]}`, color: pose.colour, opacity: pose.opacity,
      textAlign: ["left", "center", "right"][pose.align], whiteSpace: pose.wraps ? "pre-wrap" : "pre",
    });
    words.scrollTop = words.scrollLeft = 0;
  }
  function finishWords() {
    if (words.hidden) return;
    words.hidden = true;
    tool.stopWriting();
    app.wake();
  }
  app.finishWriting = finishWords;
  words.addEventListener("input", () => { tool.write(words.value); placeWords(); app.wake(); });
  words.addEventListener("blur", (e) => { if (!e.relatedTarget?.closest?.("#panel, #colours, .menu") && document.hasFocus()) finishWords(); });
  words.addEventListener("keydown", (e) => {
    e.stopPropagation();
    if (e.isComposing) return;
    if (e.key === "Escape" || (e.key === "Enter" && (e.ctrlKey || e.metaKey))) { e.preventDefault(); finishWords(); }
    if (e.key === "Tab") { e.preventDefault(); words.setRangeText("    ", words.selectionStart, words.selectionEnd, "end"); words.dispatchEvent(new Event("input")); }
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === ">" || e.key === "<")) { e.preventDefault(); app.act(e.key === ">" ? "bigger" : "smaller"); }
  });
  words.addEventListener("wheel", (e) => board.dispatchEvent(new WheelEvent("wheel", e)), { passive: true });

  // ── Finding words ──
  function openFind() { $("find").hidden = false; $("find-text").select(); $("find-text").focus(); }
  const seek = (step) => { tool.seek($("find-text").value, step); app.wake(); };
  $("find-text").addEventListener("input", () => seek(0));
  $("find").addEventListener("submit", (e) => { e.preventDefault(); seek(1); });
  $("find-back").addEventListener("click", () => seek(-1));
  $("find-close").addEventListener("click", () => { $("find").hidden = true; });
  $("find-text").addEventListener("keydown", (e) => { if (e.key === "Escape") $("find").hidden = true; });

  // ── Keeping the drawing on this device ──
  const line = "BroadcastChannel" in window ? new BroadcastChannel("blooddraw") : null;
  let keepTimer = 0, unkept = false, keeping = Promise.resolve(true), pictureTime = 0, pictureOld = false;
  function keepSoon(wait = 400) { if (!keepTimer) keepTimer = setTimeout(keep, wait); }
  /// Says whether the drawing is kept now. With `fully`, its little picture for the list is made as well.
  function keep(fully) {
    clearTimeout(keepTimer); keepTimer = 0;
    if (app.busy || app.broken || !app.current.id) return keeping;
    const news = tool.pass(performance.now()) & 16;
    fully = fully === true;
    // A board is kept once more when all of it has arrived.
    if (app.current.unsent) { if (app.live.unsent()) keepSoon(1500); else app.renamed = true; }
    if (!news && !app.renamed && !unkept && !(fully && pictureOld)) return keeping;
    if (news && !words.hidden) { keepSoon(); }
    const c = app.current;
    if (news || app.renamed || unkept) { c.text = tool.save(false, "{}"); c.time = Date.now(); }
    app.renamed = unkept = false;
    if (c.secret) { c.unsent = app.live.unsent(); if (c.unsent) keepSoon(1500); }
    // The little picture for the list takes longer, so it is made less often.
    pictureOld = true;
    if (fully || Date.now() - pictureTime > 4000) {
      pictureTime = Date.now(); pictureOld = false;
      try { c.picture = app.panel.count ? app.files.small(false, 360) : ""; } catch { c.picture = ""; }
    }
    tool.kept();
    store.choices.write("last", c.id);
    app.state();
    keeping = store.put("drawings", { ...c }).then(() => { line?.postMessage({ id: c.id, time: c.time }); listSoon(); return true; }, () => {
      // Tried again in a while, unless another drawing is open by then.
      if (c === app.current) { unkept = true; app.state(); keepSoon(5000); }
      return false;
    });
    return keeping;
  }
  app.keepNow = () => { app.renamed = true; return keep(); };
  app.state = () => { document.body.classList.toggle("shared", !!app.current.secret); $("state").textContent = unkept && !app.current.secret ? "Not saved" : app.live.state(); };
  /// Keeps what is on a board now as a drawing of its own, before it is replaced by what the server has.
  app.keepCopy = (c, text) => store.put("drawings", { id: store.newId(), name: `${c.name} (not sent)`, time: Date.now(), text, picture: c.picture ?? "" }).catch(() => {});
  line?.addEventListener("message", async (e) => {
    listSoon();
    // The same drawing was changed in another window.
    if (app.current.secret || e.data.id !== app.current.id || e.data.time <= (app.current.time ?? 0) || pressed || !words.hidden) return;
    const other = await store.get("drawings", e.data.id);
    if (other && !pressed && words.hidden) show(other);
  });
  addEventListener("visibilitychange", () => { if (document.hidden) keep(true); });
  addEventListener("pagehide", () => keep(true));

  /// Whether the drawing that is open can be left: it is kept, or whoever drew it does without it.
  const canLeave = async () => (await app.live.flush(), await keep(true)) || await app.ui.ask({ title: "Leave this drawing?", text: "It could not be saved on this device, so your latest changes will be lost. To keep them, save it to a file first.", yes: "Leave" }) === true;
  /// Opens a drawing. One that cannot be read is left as it is, and what was open stays open.
  async function show(drawing) {
    finishWords();
    app.busy = false;
    if (!drawing || !tool.open(drawing.text)) {
      if (!app.current.id) await show(empty());
      app.ui.note("This drawing could not be read");
      return false;
    }
    app.live.leave();
    app.current = drawing; app.told = false;
    clearTimeout(keepTimer); keepTimer = 0; unkept = false; pictureTime = 0;
    // Whoever opens a drawing wants to have it again.
    if (drawing.archived) { delete drawing.archived; app.renamed = true; keepSoon(); }
    shapes.clear();
    showName();
    if (drawing.secret) {
      // What did not reach the board last time stays here, because the board comes from the server now.
      if (drawing.unsent) {
        await app.keepCopy(drawing, drawing.text);
        drawing.unsent = false;
        app.ui.note(`Changes that were not sent are kept in “${drawing.name} (not sent)”.`, 10000);
      }
      if (drawing !== app.current) return true;
      tool.onlyLook();
      app.live.join(drawing);
    }
    app.address();
    app.state();
    store.choices.write("last", drawing.id);
    app.repaint();
    listSoon();
    refresh();
    const { lost } = app.panel;
    if (lost) { app.ui.note(`This drawing is too large. ${lost} of its shapes were left out.`, 8000); }
    await measure();
    return true;
  }
  /// Puts what is open into the address: a board has its link there, and so can be opened again from it. Each drawing is
  /// a step of its own to go back to, except with `same`.
  let travelling = true;
  app.address = (same = false) => {
    const { id, secret } = app.current, path = pathOf(secret);
    if (history.state?.id === id && location.pathname === path && !location.hash) return;
    history[same || travelling ? "replaceState" : "pushState"]({ id }, "", path);
  };
  /// The browser went back or forward, or to another link.
  addEventListener("popstate", async () => {
    const secret = secretIn(location), id = history.state?.id;
    travelling = true;
    let wrong = null;
    try {
      if (secret) wrong = await app.live.openLink(secret);
      else if (id && id !== app.current.id) { const drawing = await store.get("drawings", id); if (drawing) await app.open(drawing); }
    } finally {
      // Whatever came of it, the address tells what is open.
      app.address(); travelling = false;
    }
    app.live.explain(secret, wrong);
  });
  function showName() {
    const { name } = app.current;
    $("name").textContent = name; document.title = name === NEW_NAME ? "Blooddraw" : `${name} – Blooddraw`;
  }
  /// The board has a new name, or the first one that is known here.
  app.named = (c, name) => { if (c !== app.current || c.name === name) return; c.name = name; app.renamed = true; showName(); keepSoon(); };
  /// All of the board is here now.
  app.arrived = (c, edit) => {
    shapes.clear(); app.repaint();
    if (c.unseen) {
      delete c.unseen; tool.act("zoom-fit");
      if (edit) app.ui.note("This is a shared board. Everyone who has it open sees what you draw.", 6000);
      else app.ui.note("You can look at this board, but not change it.", 10000, { label: "Make my own copy", run: () => { if (c === app.current) app.copyBoard(); } });
    }
    app.keepNow();
  };
  app.open = async (drawing) => await canLeave() && await show(drawing);
  app.openBoard = async (secret) => { app.files.forgetHandle(); return await app.open({ ...empty(), secret, unseen: true }); };
  /// Opens a copy of a board that is only here, and says so.
  app.copyBoard = async () => {
    const board = app.current;
    if (!await app.openNew(tool.save(false, "{}"), `${board.name} (copy)`)) return;
    app.ui.note("This is your own copy. Only you see it.", 10000, { label: "Back to the shared board", run: async () => { const kept = await store.get("drawings", board.id); if (kept) await app.open(kept); } });
  };
  const empty = () => ({ id: store.newId(), name: NEW_NAME, time: 0, text: JSON.stringify({ type: "excalidraw", elements: [], appState: { viewBackgroundColor: "#ffffff" } }), picture: "" });
  async function newDrawing() { if (!await canLeave()) return; app.files.forgetHandle(); await show(empty()); chosen(); }
  app.openNew = async (text, name) => {
    if (!await canLeave()) return false;
    if (!await show({ ...empty(), text, name: name || NEW_NAME })) return false;
    app.renamed = true;
    // A file may have been left looking at an empty place.
    tool.act("zoom-fit");
    await keep();
    return true;
  };
  async function rename(drawing, name) {
    if (!name || name === drawing.name) return;
    if (drawing.secret && !await app.live.rename(drawing, name)) return;
    if (drawing.id === app.current.id) {
      app.current.name = name;
      showName();
      await app.keepNow();
    } else await store.put("drawings", { ...drawing, name });
  }
  $("name").addEventListener("click", async () => { const c = app.current; if (!app.panel.on.includes("guest")) await rename(c, await app.ui.ask({ title: "Rename drawing", value: c.name, yes: "Rename" })); });
  // Both are asked on the drawing itself, not in another dialog over the list.
  function askName(d, card) {
    let over = false;
    const end = async (name) => { if (over) return; over = true; await rename(d, name); card.querySelector(".instead")?.remove(); await showDrawings(); };
    const input = el("input", { value: d.name, "aria-label": "Name", autocomplete: "off", onblur: () => end(input.value.trim()), onkeydown: (e) => {
      if (e.key === "Enter") end(input.value.trim());
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); end(""); }
    } });
    card.append(el("div", { class: "instead" }, input));
    input.select();
  }
  function askDelete(d, card) {
    const no = el("button", { class: "line", onclick: () => { box.remove(); card.querySelector(".tools").lastChild.focus(); } }, "Cancel");
    const box = el("div", { class: "instead", role: "group", "aria-label": `Delete ${d.name}?` }, no, el("button", { class: "danger", onclick: () => remove(d) }, d.secret ? "Remove here" : "Delete forever"));
    card.append(box);
    no.focus();
  }
  /// The drawing that is open goes away, and the latest of the others comes.
  async function leaveFor(d) {
    if (d.id !== app.current.id) return;
    app.live.leave(); tool.kept(); clearTimeout(keepTimer); keepTimer = 0; app.renamed = unkept = false; app.current = { id: null, name: NEW_NAME };
    const next = listOf(await store.list("drawings")).latest;
    travelling = true; await show(next ? await store.get("drawings", next) : empty()); travelling = false;
  }
  /// Puts a drawing away. After a while it is deleted.
  async function archive(d) {
    if (d.id === app.current.id && !await canLeave()) return;
    const kept = await store.get("drawings", d.id);
    if (!kept) return;
    await store.put("drawings", { ...kept, archived: Date.now() });
    await leaveFor(d);
    await showDrawings(false);
    app.ui.note(`“${d.name}” is archived. It is deleted in ${listOf([]).days} days.`, 8000, { label: "Undo", run: () => bringBack(d) });
  }
  async function bringBack(d) {
    const kept = await store.get("drawings", d.id);
    if (!kept) return;
    delete kept.archived;
    await store.put("drawings", kept);
    showDrawings(false);
  }
  /// What the list is made of. `app/list.blood` decides that.
  const listOf = (all, words = "") => tool.list(JSON.stringify({ now: Date.now(), zone: new Date().getTimezoneOffset(), words, drawings: all.map(({ id, name, time, archived = 0, secret }) => ({ id, name, time, archived, shared: !!secret })) }));
  async function sweepArchive() {
    for (const id of listOf(await store.list("drawings").catch(() => [])).over) await store.remove("drawings", id);
  }
  async function remove(d) {
    await store.remove("drawings", d.id);
    $("drawing-list").querySelector(".instead")?.remove();
    await leaveFor(d);
    showDrawings();
  }

  // ── The list of drawings at the side ──
  const NARROW = matchMedia("(max-width: 860px)");
  /// On a phone the list lies over the drawing, and goes once something was chosen.
  function chosen() { if (NARROW.matches) openSide(false); }
  /// The drawing begins beside the list, except where the list lies over it.
  function makeRoom() { tool.cover(NARROW.matches ? 0 : $("sidebar").getBoundingClientRect().right); }
  function openSide(open, still = false) {
    $("sidebar").hidden = !open; $("side-button").setAttribute("aria-pressed", String(open));
    $("side-shade").hidden = !open;
    document.body.classList.toggle("side", open);
    makeRoom();
    app.wake();
    if (!still && !NARROW.matches) store.choices.write("side", open);
    if (open) return showDrawings();
    $("side-text").value = "";
  }
  $("side-shade").addEventListener("click", () => openSide(false));
  $("side-text").addEventListener("input", () => showDrawings(false));
  $("sidebar").addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented) { openSide(false); $("side-button").focus(); } });
  const folded = new Set(store.choices.read("folded", ["archived"]));
  async function showDrawings(asked = true) {
    if ($("sidebar").hidden) return;
    if (asked) await keep(true);
    const all = await store.list("drawings").catch(() => []), words = $("side-text").value;
    // A name that is being typed, or a question, is left alone.
    if ($("drawing-list").querySelector(".instead")) return;
    const row = ({ id, note, archived }) => {
      const d = all.find((d) => d.id === id);
      const card = el("div", { class: `drawing${d.id === app.current.id ? " current" : ""}` },
        el("button", { class: "open", title: `${d.name}\n${new Date(d.time).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}`, "aria-current": d.id === app.current.id && "true", onclick: async () => { chosen(); if (d.id !== app.current.id && await canLeave() && await show(await store.get("drawings", d.id))) { app.files.forgetHandle(); showDrawings(); } } },
          el("span", { class: "picture" }, ...(d.picture ? [el("img", { src: d.picture, alt: "" })] : [])), el("span", { class: "about" }, el("b", {}, d.name), el("small", {}, note))),
        el("span", { class: "tools" },
          ...(archived ? [el("button", { class: "icon", title: "Bring back", "aria-label": `Bring back ${d.name}`, onclick: () => bringBack(d) }, icon("undo-2"))] : [
            el("button", { class: "icon", title: "Rename", "aria-label": `Rename ${d.name}`, onclick: () => askName(d, card) }, icon("pencil")),
            el("button", { class: "icon", title: "Archive", "aria-label": `Archive ${d.name}`, onclick: () => archive(d) }, icon("archive"))]),
          el("button", { class: "icon", title: "Delete", "aria-label": `Delete ${d.name}`, onclick: () => askDelete(d, card) }, icon("trash-2"))));
      return card;
    };
    const { groups, empty: nothing } = listOf(all, words);
    const list = $("drawing-list"), at = list.scrollTop;
    list.replaceChildren(...groups.map(({ key, name, rows }) => {
      const box = el("details", { "data-group": key, open: !folded.has(key) || !!words }, el("summary", {}, icon("chevron-down"), name, el("small", {}, String(rows.length))), ...rows.map(row));
      box.addEventListener("toggle", () => { if ($("side-text").value) return; if (box.open) folded.delete(key); else folded.add(key); store.choices.write("folded", [...folded]); });
      return box;
    }), ...(nothing ? [el("p", {}, nothing)] : []));
    list.scrollTop = at;
  }
  let listTimer = 0;
  /// Something in the list has changed.
  function listSoon() { if (!$("sidebar").hidden && !listTimer) listTimer = setTimeout(() => { listTimer = 0; showDrawings(false); }, 1000); }

  // ── What was chosen last is chosen again next time ──
  const LASTING = ["stroke", "back", "fill", "thick", "dash", "rough", "round", "opacity", "arrow-kind", "head0", "head1", "font", "size", "align"];
  let lasting = "";
  function remember() {
    if (app.busy || app.panel.chosen || app.panel.count === undefined) return;
    const now = { style: Object.fromEntries(LASTING.filter((k) => app.panel.values[k]).map((k) => [k, app.panel.values[k]])), dark: app.panel.on.includes("dark"), snap: app.panel.on.includes("snap"), themeAhead: app.panel.on.includes("theme-for:new"), themeColours: !app.panel.on.includes("theme-keep") };
    const text = JSON.stringify(now);
    if (Object.keys(now.style).length === LASTING.length && text !== lasting) { lasting = text; store.choices.write("choices", now); }
  }
  const choices = store.choices.read("choices", { style: { head1: "1" }, dark: matchMedia("(prefers-color-scheme: dark)").matches, snap: true });

  // ── Beginning ──
  fit();
  for (const [name, value] of Object.entries(choices.style)) tool.act(`${name}:${value}`);
  if (choices.dark) tool.act("dark");
  if (choices.snap) tool.act("snap");
  if (choices.themeAhead) tool.act("theme-for:new");
  if (choices.themeColours) tool.act("theme-keep");
  // The address knows which drawing this was, also when another window opened one since.
  await sweepArchive();
  if (!NARROW.matches && store.choices.read("side", false)) openSide(true, true);
  const last = history.state?.id ?? store.choices.read("last", null);
  let first = null;
  try { first = last && await store.get("drawings", last); } catch { app.ui.note("This browser does not let Blooddraw keep drawings"); }
  const secret = secretIn(location), wrong = secret ? await app.live.openLink(secret) : null;
  if (!app.current.id) await show(first || empty());
  travelling = false;
  app.live.explain(secret, wrong);
  window.launchQueue?.setConsumer?.(async (e) => { if (e.files[0]) app.files.openFile(await e.files[0].getFile()); });
  navigator.storage?.persist?.().catch(() => {});
  if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  showDrawings();
  document.documentElement.dataset.ready = "true";
}
