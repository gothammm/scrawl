// Files, pictures, the clipboard, and the drawings and library that are kept on this device.
import { load } from "./bridge.js";
import { prepare, play, FAMILIES } from "./paint.js";
import * as store from "./store.js";
import { el, icon } from "./ui.js";

const $ = (id) => document.getElementById(id);
const FILE_TYPE = "application/json", FILE_END = ".blooddraw";

export function buildFiles(app) {
  const { tool, ui } = app;

  // ── Images: the drawing only knows their names ──
  const images = new Map(); // name → { id, mimeType, dataURL, created }
  const pictures = new Map(); // name → what the browser can draw, or null while it loads
  const image = (number) => imageNamed(tool.imageName(number));
  function imageNamed(name) {
    if (pictures.has(name)) return pictures.get(name);
    pictures.set(name, null);
    (async () => {
      const file = await imageFile(name);
      if (!file) return;
      const picture = new Image();
      picture.src = file.dataURL;
      await picture.decode();
      pictures.set(name, picture);
      app.repaint();
    })().catch(() => {});
    return null;
  }
  /// An image with this name: from memory, from this device, or from the board that is open.
  async function imageFile(name) {
    if (!images.has(name)) {
      const file = await store.get("images", name).catch(() => null);
      if (file) images.set(name, file);
      else for (let k = 0; k < 4 && !images.has(name); k++) {
        if (k) await new Promise((done) => setTimeout(done, 3000 * k));
        const sent = await app.live.image(name).catch(() => null);
        if (sent) learn({ [name]: sent });
        else if (!app.current.secret) break;
      }
    }
    return images.get(name);
  }
  function learn(files) {
    for (const file of Object.values(files ?? {})) {
      // Only pictures: a file from elsewhere could hold anything.
      if (typeof file?.dataURL !== "string" || !/^data:image\/[^"<>]*$/.test(file.dataURL) || typeof file.id !== "string") continue;
      const kept = { id: file.id, mimeType: file.mimeType, dataURL: file.dataURL, created: file.created ?? Date.now() };
      images.set(file.id, kept);
      if (!pictures.get(file.id)) pictures.delete(file.id);
      store.put("images", kept).catch(() => {});
    }
  }
  /// The images that a drawing uses, as the file wants them.
  async function filesFor(text) {
    const out = {};
    for (const [, name] of text.matchAll(/"fileId":"([^"]+)"/g)) {
      const file = images.get(name) ?? await store.get("images", name).catch(() => null);
      if (file) { images.set(name, file); out[name] = file; }
    }
    return out;
  }
  const filesNow = (text) => {
    const out = {};
    for (const [, name] of text.matchAll(/"fileId":"([^"]+)"/g)) if (images.has(name)) out[name] = images.get(name);
    return out;
  };

  async function insertImages(files, x = innerWidth / 2, y = innerHeight / 2) {
    let k = 0;
    for (const file of files) {
      if (!file.type.startsWith("image/")) continue;
      try {
        let dataURL = await readAs(file, "DataURL");
        const picture = new Image();
        picture.src = dataURL;
        await picture.decode();
        let wide = picture.naturalWidth || 300, high = picture.naturalHeight || 300;
        const most = 2560, by = most / Math.max(wide, high);
        if (by < 1 && file.type !== "image/svg+xml" && file.type !== "image/gif") {
          const canvas = el("canvas", { width: Math.round(wide * by), height: Math.round(high * by) });
          canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
          dataURL = canvas.toDataURL(file.type === "image/png" ? "image/webp" : "image/jpeg", 0.9);
          wide = canvas.width; high = canvas.height;
        }
        const sum = await crypto.subtle?.digest("SHA-1", new TextEncoder().encode(dataURL));
        const id = sum ? [...new Uint8Array(sum)].map((b) => b.toString(16).padStart(2, "0")).join("") : store.newId();
        learn({ [id]: { id, mimeType: dataURL.slice(5, dataURL.indexOf(";")), dataURL, created: Date.now() } });
        tool.insertImage(id, wide, high, x + k * 24, y + k * 24);
        k++;
      } catch { ui.note("This picture could not be read"); }
    }
    app.wake();
  }
  const readAs = (file, how) => new Promise((done, failed) => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = failed; r[`readAs${how}`](file); });

  // ── Files ──
  function download(data, name) {
    const url = URL.createObjectURL(data), a = el("a", { href: url, download: name });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  const fileName = () => app.current.name.replace(/[\\/:*?"<>|]+/g, "-").trim() || "drawing";
  let handle = null;
  async function save() {
    app.finishWriting();
    const bare = tool.save(false, "{}"), text = tool.save(false, JSON.stringify(await filesFor(bare)));
    if (window.showSaveFilePicker) {
      try {
        handle ??= await showSaveFilePicker({ suggestedName: `${fileName()}${FILE_END}`, types: [{ description: "Drawing", accept: { [FILE_TYPE]: [FILE_END] } }] });
        const out = await handle.createWritable();
        await out.write(text); await out.close();
        ui.note(`Saved as ${handle.name}`);
        return;
      } catch (e) { if (e.name === "AbortError") return; handle = null; }
    }
    download(new Blob([text], { type: FILE_TYPE }), `${fileName()}${FILE_END}`);
    ui.note("Saved to Downloads");
  }
  function pickFile() { $("pick-file").value = ""; $("pick-file").click(); }
  $("pick-file").addEventListener("change", (e) => { if (e.target.files[0]) openFile(e.target.files[0]); });
  $("pick-image").addEventListener("change", (e) => insertImages([...e.target.files]));

  /// The drawing that a file holds, or nothing when it is only a picture.
  async function drawingIn(file) {
    if (file.type === "image/png" || /\.png$/i.test(file.name)) return fromPng(new Uint8Array(await file.arrayBuffer()));
    const text = await file.text();
    return file.type === "image/svg+xml" || /\.svg$/i.test(file.name) ? fromSvg(text) : text;
  }
  /// Files that were dropped on the drawing. A drawing is opened, also when it is inside a picture, and other pictures are put in.
  async function drop(files, x, y) {
    for (const file of files) {
      if (!file.type.startsWith("image/") || (/png|svg/.test(file.type) && await drawingIn(file).catch(() => null))) return openFile(file);
    }
    return insertImages(files, x, y);
  }
  /// Opens a file as a new drawing, or a picture that has a drawing inside.
  async function openFile(file) {
    try {
      const text = await drawingIn(file);
      if (!text) { ui.note("There is no drawing inside this picture"); return; }
      const data = JSON.parse(text);
      if (Array.isArray(data.libraryItems) || Array.isArray(data.library)) { await loadLibrary(data); return; }
      if (!Array.isArray(data.elements)) throw new Error("not a drawing");
      learn(data.files);
      if (await app.openNew(text, file.name.replace(/\.(excalidraw|blooddraw|scrawl|json|png|svg)+$/i, ""))) handle = null;
    } catch { ui.note("This file could not be read"); }
  }

  // ── Pictures ──
  function picture(chosen, paper, dark, scale, from = tool) {
    const words = from.picture(chosen, paper, dark, scale), size = new Float32Array(words.buffer, 0, 2);
    const canvas = el("canvas", { width: Math.max(1, Math.ceil(size[0])), height: Math.max(1, Math.ceil(size[1])) }), ctx = canvas.getContext("2d");
    ctx.lineCap = ctx.lineJoin = "round";
    play(ctx, prepare(words.slice(2)), (i) => prepare(from.pictureShape(i, dark)), (number) => imageNamed(from.imageName(number)));
    return canvas;
  }
  const png = (canvas) => new Promise((done, failed) => canvas.toBlob((b) => (b ? done(b) : failed(new Error("too large"))), "image/png"));

  let fonts;
  async function svg(chosen, paper, dark, within) {
    let text = tool.svg(chosen, paper, dark);
    // The file has to look the same where these fonts are not installed.
    fonts ??= Promise.all([["Shantell Sans", "script"], ["Nunito", "plain"], ["JetBrains Mono", "code"]].map(async ([name, file]) => {
      const bytes = new Uint8Array(await (await fetch(`/fonts/${file}-latin.woff2`)).arrayBuffer());
      return [name, `@font-face{font-family:"${name}";src:url(data:font/woff2;base64,${base64(bytes)}) format("woff2")}`];
    }));
    const used = (await fonts).filter(([name]) => text.includes(`font-family="${name}`)).map((f) => f[1]).join("");
    const inside = within ? `<metadata id="drawing">${base64(new TextEncoder().encode(await fileText(chosen)))}</metadata>` : "";
    text = text.replace("<!-- fonts -->", () => (used ? `<style>${used}</style>` : "") + inside);
    for (const [all, number] of [...text.matchAll(/blooddraw-image:(\d+)/g)]) {
      const name = tool.imageName(Number(number)), file = images.get(name) ?? await store.get("images", name).catch(() => null);
      text = text.replace(`${all}"`, () => `${file?.dataURL ?? ""}"`);
    }
    return text;
  }
  async function fileText(chosen) {
    if (!chosen) { const bare = tool.save(false, "{}"); return tool.save(false, JSON.stringify(await filesFor(bare))); }
    const bare = tool.save(true, "{}");
    return JSON.stringify({ ...JSON.parse(tool.save(true, JSON.stringify(await filesFor(bare)))), type: "excalidraw" });
  }
  function base64(bytes) {
    let text = "";
    for (let i = 0; i < bytes.length; i += 32768) text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(text);
  }
  const fromBase64 = (text) => new TextDecoder().decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)));
  function fromSvg(text) {
    const inside = /<metadata id="drawing">([A-Za-z0-9+/=]+)<\/metadata>/.exec(text);
    return inside ? fromBase64(inside[1]) : null;
  }

  // A PNG is a list of parts, each with its length, name, content and check sum. Ours holds the drawing.
  const table = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
  const checkSum = (bytes) => { let c = -1; for (const b of bytes) c = table[(c ^ b) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  // It keeps the name from when this was called Scrawl, so that old and new pictures open everywhere.
  async function withDrawing(blob, text) {
    const bytes = new Uint8Array(await blob.arrayBuffer()), body = new TextEncoder().encode(`tEXtscrawl\0${base64(new TextEncoder().encode(text))}`);
    const part = new Uint8Array(body.length + 8), view = new DataView(part.buffer);
    view.setUint32(0, body.length - 4); part.set(body, 4); view.setUint32(body.length + 4, checkSum(body));
    return new Blob([bytes.subarray(0, 33), part, bytes.subarray(33)], { type: "image/png" });
  }
  async function fromPng(bytes) {
    const view = new DataView(bytes.buffer);
    for (let at = 8; at + 12 <= bytes.length;) {
      const long = view.getUint32(at), text = String.fromCharCode(...bytes.subarray(at + 4, at + 15));
      if (text === "tEXtscrawl\0") return fromBase64(new TextDecoder().decode(bytes.subarray(at + 15, at + 8 + long)));
      at += long + 12;
    }
    return null;
  }

  // ── The dialog for pictures ──
  const wish = () => ({ chosen: $("export-chosen").checked && !$("export-chosen-row").hidden, paper: $("export-paper").checked, dark: $("export-dark").checked, within: $("export-within").checked, scale: Number(document.querySelector('[name="scale"]:checked').value) });
  function preview() {
    const w = wish(), size = new Float32Array(tool.picture(w.chosen, w.paper, w.dark, 1).buffer, 0, 2);
    const canvas = picture(w.chosen, w.paper, w.dark, Math.min(2, 1000 / Math.max(size[0], size[1], 1)));
    canvas.style.aspectRatio = `${size[0]} / ${size[1]}`; canvas.style.width = `${size[0]}px`;
    $("export-view").replaceChildren(canvas);
    $("export-size").textContent = `${Math.ceil(size[0] * w.scale)} × ${Math.ceil(size[1] * w.scale)}`;
  }
  function openExport() {
    app.finishWriting();
    if (!app.panel.count) { ui.note("Draw something first"); return; }
    $("export-chosen-row").hidden = !app.panel.chosen; $("export-chosen").checked = false;
    $("export-dark").checked = app.panel.on.includes("dark");
    $("export-dialog").showModal();
    preview();
  }
  $("export-choices").addEventListener("change", preview);
  const guard = (work) => async () => { try { await work(); } catch { ui.note("This picture is too large. Try a smaller size."); } };
  $("export-png").addEventListener("click", guard(async () => {
    const w = wish();
    let blob = await png(picture(w.chosen, w.paper, w.dark, w.scale));
    if (w.within) blob = await withDrawing(blob, await fileText(w.chosen));
    download(blob, `${fileName()}.png`);
  }));
  $("export-svg").addEventListener("click", guard(async () => {
    const w = wish();
    download(new Blob([await svg(w.chosen, w.paper, w.dark, w.within)], { type: "image/svg+xml" }), `${fileName()}.svg`);
  }));
  $("export-copy").addEventListener("click", () => copyPng(wish()));
  async function copyPng(w = { chosen: true, paper: true, dark: app.panel.on.includes("dark"), scale: 2 }) {
    try {
      // Safari wants the promise itself, not what comes out of it.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": png(picture(w.chosen, w.paper, w.dark, w.scale)) })]);
      ui.note("Copied as PNG");
    } catch { ui.note("The browser did not allow copying"); }
  }
  async function copySvg() {
    try { await navigator.clipboard.writeText(await svg(true, true, app.panel.on.includes("dark"), false)); ui.note("Copied as SVG"); } catch { ui.note("The browser did not allow copying"); }
  }

  // ── The clipboard ──
  function clipText() { const bare = tool.save(true, "{}"); return tool.save(true, JSON.stringify(filesNow(bare))); }
  async function copy() { try { await navigator.clipboard.writeText(clipText()); return true; } catch { ui.note("The browser did not allow copying"); return false; } }
  function pasteText(text, x, y) {
    if (!text) return;
    if (/^\s*\{/.test(text)) {
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data.elements)) { learn(data.files); if (tool.paste(text, x, y)) return; }
      } catch { /* Ordinary words that begin with a bracket. */ }
    }
    tool.pasteText(text.replace(/\r\n?/g, "\n").replace(/\t/g, "    "), x, y);
  }
  async function pasteFromMenu(x, y) {
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) { await insertImages([new File([await item.getType(type)], "pasted", { type })], x, y); return; }
        if (item.types.includes("text/plain")) { pasteText(await (await item.getType("text/plain")).text(), x, y); app.wake(); return; }
      }
    } catch { ui.note("Press the keys for pasting instead"); }
  }

  // ── The library ──
  let items = [];
  async function showLibrary() {
    items = (await store.list("library").catch(() => [])).sort((a, b) => a.time - b.time);
    $("library-empty").hidden = items.length > 0; $("library-save").disabled = !items.length;
    $("library-items").replaceChildren(...items.map((item) => el("div", {},
      el("button", { title: "Insert", "aria-label": "Insert", onclick: () => { learn(JSON.parse(item.text).files); tool.paste(item.text, innerWidth / 2, innerHeight / 2); app.wake(); } }, el("img", { src: item.picture, alt: "" })),
      el("button", { class: "icon", title: "Remove", "aria-label": "Remove from library", onclick: async () => { await store.remove("library", item.id); showLibrary(); } }, icon("x")))));
  }
  function small(chosen, most, from = tool) {
    const size = new Float32Array(from.picture(chosen, false, false, 1).buffer, 0, 2);
    return picture(chosen, false, false, Math.min(1.5, most / Math.max(size[0], size[1], 1)), from).toDataURL("image/webp", 0.8);
  }
  async function addToLibrary() {
    if (!app.panel.chosen) return;
    await store.put("library", { id: store.newId(), time: Date.now(), text: clipText(), picture: small(true, 200) });
    if ($("library").hidden) ui.note("Added to library");
    await showLibrary();
  }
  $("library-add").addEventListener("click", addToLibrary);
  $("library-load").addEventListener("click", pickFile);
  $("library-save").addEventListener("click", () => {
    const drawings = items.map((i) => JSON.parse(i.text)), files = Object.assign({}, ...drawings.map((d) => d.files));
    const libraryItems = items.map((i, k) => ({ id: i.id, status: "unpublished", created: i.time, elements: drawings[k].elements }));
    download(new Blob([JSON.stringify({ type: "excalidrawlib", version: 2, source: "blooddraw", libraryItems, files })], { type: "application/vnd.excalidrawlib+json" }), "library.excalidrawlib");
  });
  async function loadLibrary(data) {
    const lists = data.libraryItems?.map((i) => i.elements) ?? data.library;
    learn(data.files);
    // Their little pictures are made by a drawing tool of their own, so that the open drawing is left alone.
    const other = await load();
    let time = Date.now(), added = 0, full = false;
    for (const elements of lists) {
      if (!Array.isArray(elements) || !other.open(JSON.stringify({ elements }))) continue;
      await app.measureFor(other);
      const used = filesNow(other.save(false, "{}"));
      try {
        await store.put("library", { id: store.newId(), time: time++, text: JSON.stringify({ type: "excalidraw/clipboard", elements, files: used }), picture: small(false, 200, other) });
        added++;
      } catch { full = true; break; }
    }
    await showLibrary();
    $("library").hidden = false; $("library-button").setAttribute("aria-pressed", "true");
    ui.note(full ? `Only ${added} of ${lists.length} could be kept on this device` : `Added ${added} to library`);
  }
  async function toggleLibrary() {
    const opens = $("library").hidden;
    $("library-button").setAttribute("aria-pressed", String(opens));
    // Filled before it is seen, so that nothing jumps.
    if (opens) await showLibrary();
    $("library").hidden = $("library-button").getAttribute("aria-pressed") !== "true";
  }

  return { image, images, imageFile, drop, learn, filesFor, insertImages, openFile, pickFile, save, openExport, copy, copyPng, copySvg, clipText, pasteText, pasteFromMenu, addToLibrary, toggleLibrary, small, forgetHandle: () => { handle = null; } };
}
export { FAMILIES };
