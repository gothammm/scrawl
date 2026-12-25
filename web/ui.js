// Buttons, menus and dialogs. Each button names a command in `data-do`, which the drawing tool carries out, or one of
// the page's own in `data-page`. What is pressed, shown or switched off comes from the drawing tool.
const $ = (id) => document.getElementById(id);
export const isMac = /Mac|iP(hone|ad|od)/.test(navigator.platform);

export function icon(name) {
  const i = document.createElement("i");
  i.innerHTML = `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
  return i;
}
export function el(tag, attributes = {}, ...inside) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attributes)) {
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, "");
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  e.append(...inside);
  return e;
}

export function keyName(keys) {
  const first = keys.split(" ")[0];
  if (!first) return "";
  const names = { ctrl: isMac ? "⌘" : "Ctrl", shift: isMac ? "⇧" : "Shift", alt: isMac ? "⌥" : "Alt", arrowleft: "←", arrowright: "→", arrowup: "↑", arrowdown: "↓", delete: "Del", backspace: "⌫", enter: "Enter", escape: "Esc" };
  const parts = first.endsWith("++") ? [...first.slice(0, -2).split("+"), "+"] : first.split("+");
  return parts.map((p) => names[p] ?? p.toUpperCase()).join(isMac ? "" : "+");
}

const TOOLS = [["hand", "hand"], ["select", "mouse-pointer-2"], ["rectangle", "square"], ["diamond", "diamond"], ["ellipse", "circle"], ["arrow", "move-up-right"], ["line", "minus"], ["pen", "pencil"], ["text", "type"], ["image", "image"], ["eraser", "eraser"]];
const LINES = ["#1e1e1e", "#e03131", "#2f9e44", "#1971c2", "#f08c00"], BACKS = ["transparent", "#ffc9c9", "#b2f2bb", "#a5d8ff", "#ffec99"];
const PAPERS = ["#ffffff", "#f8f9fa", "#f5faff", "#fffce8", "#fdf8f6"];
const MANY_COLOURS = [
  "transparent", "#ffffff", "#e9ecef", "#ced4da", "#868e96", "#343a40", "#1e1e1e",
  "#ffc9c9", "#fcc2d7", "#eebefa", "#d0bfff", "#a5d8ff", "#99e9f2", "#96f2d7",
  "#ff8787", "#f783ac", "#da77f2", "#9775fa", "#4dabf7", "#3bc9db", "#38d9a9",
  "#e03131", "#c2255c", "#9c36b5", "#6741d9", "#1971c2", "#0c8599", "#099268",
  "#b2f2bb", "#d8f5a2", "#ffec99", "#ffd8a8", "#eaddd7", "#d2bab0", "#a18072",
  "#69db7c", "#a9e34b", "#ffd43b", "#ffa94d", "#2f9e44", "#66a80f", "#f08c00",
];
const HEADS = [["none", "None"], ["arrow", "Arrow"], ["triangle", "Triangle"], ["hollow", "Hollow triangle"], ["bar", "Bar"], ["dot", "Dot"], ["kite", "Diamond"], ["crow", "Crow's foot"]];
const PANEL = [
  ["stroke", "Stroke", LINES.map((c) => ["stroke", c]).concat([["stroke"]])],
  ["back", "Fill", BACKS.map((c) => ["back", c]).concat([["back"]])],
  ["fill", "Fill pattern", [["fill:0", "fill-hachure", "Hachure"], ["fill:1", "fill-crossed", "Cross-hatch"], ["fill:3", "fill-zigzag", "Zigzag"], ["fill:2", "fill-solid", "Solid"]]],
  ["thick", "Stroke width", [["thick:1", "thin", "Thin"], ["thick:2", "medium", "Medium"], ["thick:4", "thick", "Thick"]]],
  ["dash", "Stroke style", [["dash:0", "dash-solid", "Solid"], ["dash:1", "dash-dashed", "Dashed"], ["dash:2", "dash-dotted", "Dotted"]]],
  ["rough", "Roughness", [["rough:0", "rough-0", "Smooth"], ["rough:1", "rough-1", "Rough"], ["rough:2", "rough-2", "Very rough"]]],
  ["round", "Corners", [["round:0", "edge-sharp", "Sharp"], ["round:1", "edge-round", "Round"]]],
  ["arrow-kind", "Arrow", [["arrow-kind:0", "way-straight", "Straight"], ["arrow-kind:1", "way-curved", "Curved"], ["arrow-kind:2", "way-elbow", "Square corners"]]],
  ["heads", "Arrowheads", [["head0"], ["head1"]]],
  ["text", "Font", [["font:0", "pencil", "Handwritten"], ["font:1", "type", "Plain"], ["font:2", "command", "Code"]]],
  ["text", "Font size", [["size:16", null, "S"], ["size:20", null, "M"], ["size:28", null, "L"], ["size:36", null, "XL"], ["size"]]],
  ["text", "Text align", [["align:0", "text-align-start", "Left"], ["align:1", "text-align-center", "Centre"], ["align:2", "text-align-end", "Right"]]],
  ["valign", "Vertical align", [["valign:0", "align-vertical-justify-start", "Top"], ["valign:1", "align-vertical-justify-center", "Middle"], ["valign:2", "align-vertical-justify-end", "Bottom"]]],
  ["opacity", "Opacity", [["opacity"]]],
  ["chosen", "Order", [["to-back", "send-to-back"], ["backward", "arrow-down"], ["forward", "arrow-up"], ["to-front", "bring-to-front"]]],
  ["many", "Align", [["align-left", "align-start-vertical"], ["align-centre", "align-center-vertical"], ["align-right", "align-end-vertical"], ["align-top", "align-start-horizontal"], ["align-middle", "align-center-horizontal"], ["align-bottom", "align-end-horizontal"], ["spread-across", "align-horizontal-space-between", null, "several"], ["spread-down", "align-vertical-space-between", null, "several"]]],
  ["chosen", "Actions", [["duplicate", "copy"], ["delete", "trash-2"], ["group", "group", null, "many"], ["ungroup", "ungroup", null, "grouped"], ["link", "link", null, "one"], ["lock", "lock"], ["flip-across", "flip-vertical-2"], ["flip-down", "flip-horizontal-2"]]],
];
const CONTEXT = [
  ["cut", "scissors", "chosen"], ["copy", "copy", "chosen"], ["paste", "clipboard-paste"], ["page:copy-png", "image"], ["page:copy-svg", "image"], null,
  ["copy-style", "paintbrush", "chosen"], ["paste-style", "paintbrush", "styled"], ["page:add-library", "library", "chosen"], null,
  ["group", "group", "many"], ["ungroup", "ungroup", "grouped"], ["frame-selection", "frame", "chosen"], null,
  ["to-front", "bring-to-front", "chosen"], ["forward", "arrow-up", "chosen"], ["backward", "arrow-down", "chosen"], ["to-back", "send-to-back", "chosen"], null,
  ["flip-across", "flip-vertical-2", "chosen"], ["flip-down", "flip-horizontal-2", "chosen"], null,
  ["link", "link", "one"], ["duplicate", "copy", "chosen"], ["lock", "lock", "chosen"], ["unlock-all", "lock-open", "some-locked"], ["delete", "trash-2", "chosen"], null,
  ["select-all", "check", "nothing"], ["grid", "grid-3x3", "nothing"], ["snap", "magnet", "nothing"], ["zen", "focus", "nothing"], ["view", "eye", "nothing"],
];
const MAIN = [
  ["page:new", "file-plus"], ["page:share", "share-2"], ["page:agent", "bot"], ["page:open", "folder-open"], ["page:save", "download"], ["page:export", "image"], ["page:library", "library"], null,
  ["page:palette", "command"], ["page:find", "search"], ["page:help", "help-circle"], null,
  ["grid", "grid-3x3"], ["snap", "magnet"], ["dark", "moon"], ["zen", "focus"], ["view", "eye"], null, "themes", "paper", null, ["clear", "trash-2"],
];
const MORE = [["hand", "hand", undefined, "narrow-only"], ["frame", "frame"], ["laser", "laser"], ["lasso", "lasso"], ["picker", "pipette"], null, ["keep", "lock"]];

export function buildUi(app) {
  const names = new Map(app.commands.map((c) => [c.id, c]));
  const tip = (id, name) => { const c = names.get(id); return c ? `${name ?? c.name}${c.keys ? ` (${keyName(c.keys)})` : ""}` : name; };
  for (const i of document.querySelectorAll("i[data-icon]")) i.replaceWith(icon(i.dataset.icon));
  for (const b of document.querySelectorAll("[data-do]:not([title])")) { b.title = tip(b.dataset.do); if (!b.textContent.trim()) b.setAttribute("aria-label", names.get(b.dataset.do).name); }
  for (const k of document.querySelectorAll("#welcome kbd")) if (isMac) k.textContent = k.textContent.replace("Ctrl+", "⌘");

  // ── The tools ──
  const tools = $("tools");
  for (const [id, sign] of TOOLS) {
    const b = el("button", { class: "icon", "data-do": id, title: tip(id), "aria-label": names.get(id).name }, icon(sign));
    tools.append(b);
    if (id === "select") tools.append(el("hr"));
  }
  tools.append(el("hr"), el("button", { class: "icon", id: "more-button", title: "More tools", "aria-haspopup": "menu", "aria-expanded": "false" }, icon("ellipsis")));

  // ── The panel ──
  const panel = $("panel");
  for (const [show, title, items] of PANEL) {
    const row = el("div", { class: "row" });
    for (const [id, sign, name, only] of items) {
      if (sign?.startsWith("#") || sign === "transparent") {
        row.append(el("button", { class: "swatch", "data-do": `${id}:${sign}`, "data-c": sign, style: `--c:${sign}`, title: sign, "aria-label": `${title} ${sign}` }));
      } else if (id === "stroke" || id === "back") {
        row.append(el("button", { class: "swatch current", "data-colour": id, title: "More colours", "aria-label": `${title}: more colours`, "aria-haspopup": "dialog" }));
      } else if (id === "opacity") {
        row.append(el("input", { type: "range", min: 0, max: 100, step: 5, "data-value": "opacity", "aria-label": "Opacity" }));
      } else if (id === "size") {
        row.append(el("input", { class: "number", inputmode: "decimal", "data-value": "size", "aria-label": "Font size" }));
      } else if (id === "head0" || id === "head1") {
        row.append(el("button", { class: "word", "data-heads": id, title: id === "head0" ? "Start" : "End", "aria-haspopup": "menu" }));
      } else {
        const text = sign === null && name;
        row.append(el("button", { class: text ? "word" : "", "data-do": id, "data-show": only, title: tip(id, text ? `Size ${id.split(":")[1]}` : name), "aria-label": name ?? names.get(id).name }, text ? name : icon(sign)));
      }
    }
    panel.append(el("section", { "data-show": show, class: items.length > 4 ? "long" : "" }, el("h3", {}, title), row));
  }
  // The words that are being written keep the cursor while their look is changed.
  panel.addEventListener("mousedown", (e) => { if (!e.target.closest("input")) e.preventDefault(); });

  // ── Menus ──
  function fill(menu, items) {
    menu.replaceChildren();
    for (const item of items) {
      if (item === null) { menu.append(el("hr")); continue; }
      if (item === "themes") {
        const all = app.commands.filter((c) => c.id.startsWith("theme:"));
        menu.append(el("div", { class: "looks" },
          el("h3", {}, "Theme"),
          el("div", { class: "either", role: "group", "aria-label": "Apply a theme to" },
            el("button", { "data-do": "theme-for:all" }, el("span", { "data-show": "nothing" }, "Whole drawing"), el("span", { "data-show": "chosen" }, "Selected shapes")),
            el("button", { "data-do": "theme-for:new" }, "New shapes")),
          el("button", { class: "item", role: "menuitemcheckbox", "data-do": "theme-keep" }, icon("palette"), "Keep the colours", el("span", { class: "tick" }, icon("check"))),
          el("p", { class: "everyone" }, "Everyone on this board sees the change."),
          el("div", { class: "themes" }, ...all.map((c) => el("button", { "data-do": c.id, title: c.about, class: `font-${c.font}`, style: `--line:${c.stroke};--back:${c.back};--night-line:${c["night-stroke"]};--night-back:${c["night-back"]};--thick:${c.thick}px;--round:${c.round ? 6 : 0}px` }, el("span", {}, "Aa"), c.id.slice(6))))));
        continue;
      }
      if (item === "paper") {
        const row = el("div", { class: "row" });
        for (const c of PAPERS) row.append(el("button", { class: "swatch", "data-do": `paper:${c}`, style: `--c:${c}`, title: c, "aria-label": `Background ${c}` }));
        row.append(el("button", { class: "swatch current", "data-colour": "paper", title: "More colours", "aria-label": "Background: more colours" }));
        menu.append(el("h3", {}, "Background"), row);
        continue;
      }
      const [id, sign, only, where] = item, page = id.startsWith("page:"), c = page ? app.pageCommands.find((p) => p.id === id.slice(5)) : names.get(id);
      const toggles = ["grid", "snap", "dark", "zen", "view", "keep"].includes(id);
      menu.append(el("button", { class: `item ${where ?? ""}`, role: toggles ? "menuitemcheckbox" : "menuitem", [page ? "data-page" : "data-do"]: page ? id.slice(5) : id, "data-show": only }, icon(sign), c.name, ...(toggles ? [el("span", { class: "tick" }, icon("check"))] : c.keys ? [el("kbd", {}, keyName(c.keys))] : [])));
    }
  }
  fill($("main-menu"), MAIN);
  fill($("more-menu"), MORE);
  fill($("context"), CONTEXT);

  let opener = null;
  function closeMenus() {
    for (const m of document.querySelectorAll(".menu")) m.hidden = true;
    opener?.setAttribute("aria-expanded", "false");
    opener = null;
  }
  /// Shows a menu next to a button or a place, where there is room for it.
  function openMenu(menu, at, from) {
    closeMenus();
    menu.hidden = false;
    // Lines that would be next to each other, or at an end, are left out.
    let last = null;
    for (const e of menu.children) {
      if (e.tagName === "HR") { e.hidden = !last || last.tagName === "HR"; if (!e.hidden) last = e; }
      else if (!e.hidden) last = e;
    }
    if (last?.tagName === "HR") last.hidden = true;
    const box = menu.getBoundingClientRect(), r = at.getBoundingClientRect?.() ?? { left: at.x, right: at.x, top: at.y, bottom: at.y };
    const beside = from === "side" && r.right + box.width + 14 < innerWidth;
    let x = beside ? r.right + 10 : r.left, y = beside ? r.top : r.bottom + (at.x !== undefined && !at.tagName ? 0 : 6);
    if (y + box.height > innerHeight - 8) y = Math.max(8, (beside || !at.tagName ? innerHeight - 8 : r.top - 6) - box.height);
    x = Math.max(8, Math.min(x, innerWidth - box.width - 8));
    menu.style.left = `${x}px`; menu.style.top = `${y}px`;
    if (at.setAttribute) { opener = at; at.setAttribute("aria-expanded", "true"); }
    menu.querySelector("button:not([hidden])")?.focus({ preventScroll: true, focusVisible: false });
  }
  for (const [button, menu] of [["menu-button", "main-menu"], ["more-button", "more-menu"]]) {
    $(button).addEventListener("click", (e) => { if ($(menu).hidden) openMenu($(menu), e.currentTarget); else closeMenus(); });
  }
  addEventListener("pointerdown", (e) => { if (!e.target.closest(".menu") && !e.target.closest("[aria-expanded='true']")) closeMenus(); }, true);
  addEventListener("keydown", (e) => {
    const menu = document.querySelector(".menu:not([hidden])");
    if (!menu) return;
    if (e.key === "Escape") { const back = opener; closeMenus(); back?.focus(); e.stopPropagation(); }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      const all = [...menu.querySelectorAll("button")].filter((b) => b.offsetParent), k = all.indexOf(document.activeElement);
      all[(k + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
      e.preventDefault(); e.stopPropagation();
    }
  }, true);

  // ── Colours ──
  function openColours(what, at) {
    const now = app.panel.values[what] || "#1e1e1e", box = $("colours");
    const choose = (c) => { app.act(`${what}:${c}`); };
    const text = el("input", { type: "text", value: now, "aria-label": "Colour as a number", spellcheck: "false", onchange: (e) => { const v = e.target.value.trim(); if (/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v)) choose(v.startsWith("#") ? v : `#${v}`); } });
    text.addEventListener("keydown", (e) => { if (e.key === "Enter") { text.blur(); closeMenus(); } });
    box.replaceChildren(
      el("div", { class: "grid" }, ...MANY_COLOURS.filter((c) => what !== "paper" || c !== "transparent").map((c) => el("button", { class: "swatch", "data-c": c, style: `--c:${c}`, title: c, "aria-label": c, "aria-pressed": String(c === now), onclick: () => { choose(c); closeMenus(); } }))),
      el("div", { class: "row" }, text, el("input", { type: "color", value: /^#[0-9a-f]{6}$/.test(now) ? now : "#000000", "aria-label": "Any colour", oninput: (e) => { text.value = e.target.value; choose(e.target.value); } })),
    );
    openMenu(box, at, "side");
  }
  function openHeads(which, at) {
    const box = $("colours");
    box.replaceChildren(el("div", { class: "row", style: "padding:0;flex-wrap:wrap" }, ...HEADS.map(([sign, name], k) => el("button", { class: "icon", title: name, "aria-label": name, "aria-pressed": String(app.panel.values[which] === String(k)), onclick: () => { app.act(`${which}:${k}`); closeMenus(); } }, headIcon(sign, which)))));
    openMenu(box, at, "side");
  }
  function headIcon(sign, which) { const i = icon(`head-${sign}`); if (which === "head0") i.style.transform = "scaleX(-1)"; return i; }

  // ── Clicks ──
  addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b || b.disabled) return;
    if (b.dataset.do) {
      const menu = b.closest(".menu");
      app.act(b.dataset.do);
      // Several themes can be tried one after the other.
      if (menu && !b.classList.contains("swatch") && !b.closest(".looks")) closeMenus();
    } else if (b.dataset.page) { closeMenus(); b.closest("dialog")?.close(); app.page(b.dataset.page); }
    else if (b.dataset.colour) openColours(b.dataset.colour, b);
    else if (b.dataset.heads) openHeads(b.dataset.heads, b);
    else if ("close" in b.dataset) b.closest("dialog").close();
  });
  for (const input of panel.querySelectorAll("[data-value]")) {
    input.addEventListener(input.type === "range" ? "input" : "change", () => {
      const v = parseFloat(input.value.replace(",", "."));
      if (v >= 0 && (input.type === "range" || v >= 1)) app.act(`${input.dataset.value}:${v}`);
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") input.blur(); });
  }
  $("style-button").addEventListener("click", () => {
    const open = panel.classList.toggle("open");
    $("style-button").setAttribute("aria-pressed", String(open));
  });
  for (const d of document.querySelectorAll("dialog")) d.addEventListener("pointerdown", (e) => { if (e.target === d) { const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close(); } });

  // ── Showing how things stand ──
  function show(p) {
    const on = new Set(p.on), off = new Set(p.off), shown = new Set(p.show);
    const toggles = new Set(["grid", "snap", "dark", "zen", "view", "keep", "theme-keep", "lock", ...TOOLS.map((t) => t[0]), ...MORE.filter(Boolean).map((t) => t[0])]);
    for (const b of document.querySelectorAll("[data-do]")) {
      const id = b.dataset.do;
      if (toggles.has(id) || id.includes(":")) b.setAttribute(b.getAttribute("role") === "menuitemcheckbox" ? "aria-checked" : "aria-pressed", String(on.has(id)));
      if (b.getAttribute("role") === "menuitemcheckbox") b.setAttribute("aria-pressed", String(on.has(id)));
      b.disabled = off.has(id) || off.has(id.replace(/:.*/, ":"));
    }
    for (const e of document.querySelectorAll("[data-show]")) e.hidden = !shown.has(e.dataset.show);
    panel.hidden = !shown.has("panel");
    $("style-button").disabled = panel.hidden;
    $("more-button").setAttribute("aria-pressed", String(MORE.some((m) => m && m[0] !== "keep" && m[0] !== "hand" && on.has(m[0]))));
    for (const b of document.querySelectorAll("[data-colour]")) {
      b.disabled = off.has(`${b.dataset.colour}:`);
      const c = p.values[b.dataset.colour];
      b.style.setProperty("--c", c || "conic-gradient(red, yellow, lime, cyan, blue, magenta, red)"); b.dataset.c = c;
    }
    for (const b of document.querySelectorAll("[data-heads]")) {
      const k = p.values[b.dataset.heads];
      b.replaceChildren(headIcon(HEADS[k === "" || k === undefined ? 0 : k][0], b.dataset.heads));
    }
    for (const i of panel.querySelectorAll("[data-value]")) if (i !== document.activeElement || i.type === "range") i.value = p.values[i.dataset.value] ?? "";
    $("zoom").textContent = p.values.zoom;
    $("size").textContent = p.box ? `${p.box[2]} × ${p.box[3]}${p.box[4] ? `, ${p.box[4]}°` : ""}` : "";
    $("welcome").hidden = p.count > 0 || on.has("view") || app.busy;
    $("leave-zen").hidden = !on.has("zen"); $("leave-view").hidden = !on.has("view") || on.has("guest");
    document.documentElement.classList.toggle("dark", on.has("dark"));
    document.body.classList.toggle("zen", on.has("zen")); document.body.classList.toggle("view", on.has("view")); document.body.classList.toggle("guest", on.has("guest"));
    document.querySelector('meta[name="theme-color"]').content = p.back;
    document.body.style.background = p.back;
    $("library-add").disabled = !shown.has("chosen");
    $("find-count").textContent = $("find-text").value ? `${p.found}/${p.finds}` : "";
  }

  // ── Questions and notes ──
  let noteTimer;
  /// Says something for a moment. With an `action`, there is also a button to do something about it.
  function note(text, long = 3500, action) {
    clearTimeout(noteTimer);
    $("note").replaceChildren(text, ...(action ? [el("button", { onclick: () => { $("note").hidden = true; action.run(); } }, action.label)] : []));
    $("note").hidden = false;
    // Shown anew each time, so that it lies over a dialog that was opened since.
    if ($("note").showPopover) { if ($("note").matches(":popover-open")) $("note").hidePopover(); $("note").showPopover(); }
    noteTimer = setTimeout(() => { $("note").hidden = true; }, long);
  }
  /// Asks for a word, or only for a yes when there is no `value`. Gives null when it was called off. With `only`, there is
  /// nothing to call off.
  function ask({ title, text = "", value, yes, only = false }) {
    const box = $("question"), input = $("question-input");
    $("question-title").textContent = title; $("question-text").textContent = text; $("question-yes").textContent = yes;
    $("question-no").hidden = only;
    input.hidden = value === undefined; input.value = value ?? "";
    box.returnValue = "";
    box.showModal();
    if (value !== undefined) input.select(); else $("question-yes").focus();
    return new Promise((done) => box.addEventListener("close", () => done(box.returnValue === "yes" ? (value === undefined ? true : input.value.trim()) : null), { once: true }));
  }
  $("question-no").addEventListener("click", () => $("question").close());

  // ── Help, and the list of all commands ──
  function help() {
    const parts = new Map();
    for (const c of [...app.commands, ...app.pageCommands]) if (c.name && c.keys) (parts.get(c.part) ?? parts.set(c.part, []).get(c.part)).push([c.name, c.keys.split(" ").slice(0, 2).map(keyName).join(" or ")]);
    parts.set("Mouse", [["Move the canvas", "Space + drag"], ["Zoom", `${keyName("ctrl")} + wheel`], ["Duplicate", `${keyName("alt")} + drag`], ["Keep proportions or angle", `${keyName("shift")} + drag`], ["Ignore snapping", `${keyName("ctrl")} + drag`], ["Open group or edit text", "Double-click"], ["Add points to a line", "Click repeatedly"], ["Remove a point", `${keyName("alt")} + click`]]);
    $("help-list").replaceChildren(...[...parts].map(([name, all]) => el("section", {}, el("h3", {}, name), ...all.map(([what, keys]) => el("div", {}, el("span", {}, what), el("kbd", {}, keys))))));
    $("help-dialog").showModal();
    $("help-scroll").scrollTop = 0;
  }
  let picked = 0, found = [];
  function listCommands() {
    const words = $("palette-text").value.toLowerCase().split(/\s+/).filter(Boolean);
    found = [...app.pageCommands.map((c) => ({ ...c, page: true })), ...app.commands].filter((c) => c.name && c.id !== "palette" && words.every((w) => `${c.name} ${c.part}`.toLowerCase().includes(w)));
    picked = Math.max(0, Math.min(picked, found.length - 1));
    $("palette-list").replaceChildren(...found.map((c, k) => el("li", { role: "option", id: `command-${k}`, "aria-selected": String(k === picked), onclick: () => runCommand(c), onpointermove: () => { if (picked !== k) { picked = k; mark(); } } }, c.name, el("small", {}, c.part), ...(c.keys ? [el("kbd", {}, keyName(c.keys))] : []))));
    $("palette-text").setAttribute("aria-activedescendant", `command-${picked}`);
  }
  function mark() {
    [...$("palette-list").children].forEach((li, k) => li.setAttribute("aria-selected", String(k === picked)));
    $("palette-text").setAttribute("aria-activedescendant", `command-${picked}`);
  }
  function runCommand(c) { $("palette-dialog").close(); if (c.page) app.page(c.id); else app.act(c.id); }
  function palette() { $("palette-text").value = ""; picked = 0; listCommands(); $("palette-dialog").showModal(); $("palette-text").focus(); }
  $("palette-text").addEventListener("input", () => { picked = 0; listCommands(); });
  $("palette-text").addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      picked = (picked + (e.key === "ArrowDown" ? 1 : -1) + found.length) % Math.max(found.length, 1);
      mark(); $("palette-list").children[picked]?.scrollIntoView({ block: "nearest" }); e.preventDefault();
    }
    if (e.key === "Enter" && found[picked]) { e.preventDefault(); runCommand(found[picked]); }
  });

  return { show, note, ask, help, palette, openMenu, closeMenus, busy: () => !!document.querySelector("dialog[open]") };
}
