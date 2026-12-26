// Drawing together: keeps an open board in step with the server. The drawing tool decides what a message says and what
// comes of one, and here they only travel. See `app/share.blood`.
//
// A board is opened by its link, /b/ and a secret. It stays in the address while the board is open, so that it can be
// opened again, kept as a bookmark and gone back to. The server's log leaves it out.
import { el, icon } from "./ui.js";
import * as store from "./store.js";

const $ = (id) => document.getElementById(id);
const LINK = /^\/b\/([^/]+)\/?$/;
/// How links looked at first. They still work.
const OLD_LINK = /^#board=(.+)$/;
const JSON_TYPE = "application/json";
/// The server says something at least every 20 seconds. After this long without a word, the connection is dead.
const SILENCE = 50000;
/// How long a message may take, in milliseconds.
const PATIENCE = 60000;

export const secretIn = (address) => OLD_LINK.exec(address.hash)?.[1] ?? LINK.exec(address.pathname)?.[1];
export const pathOf = (secret) => (secret ? `/b/${secret}` : "/");

/// The server's answer when it is a no. `why` is the reason in words when somebody has to wait, and `wait` how long.
class Refused extends Error { constructor(status, why, wait) { super(`refused: ${status}`); Object.assign(this, { status, why, wait }); } }
async function refusal(answer) {
  const { message } = await answer.json().catch(() => ({}));
  return new Refused(answer.status, message, Math.min(60, Number(answer.headers.get("retry-after")) || 5) * 1000);
}
const mustWait = (e) => e.status === 429 || e.status === 503;

export function buildLive(app) {
  const { tool, ui } = app;
  // The board that is open: its drawing `c`, whether it may be changed, the last message it knows, and what waits.
  let now = null;

  async function ask(secret, method, path, { body, type, signal } = {}) {
    const headers = { authorization: `Bearer ${secret}`, ...(type && { "content-type": type }) };
    const answer = await fetch(`/api/board${path}`, { method, headers, body, signal, cache: "no-store", credentials: "omit", referrerPolicy: "no-referrer" });
    if (!answer.ok) throw await refusal(answer);
    return answer;
  }
  // ── Who is here ──
  // Who has the board open tell each other what they are called, where they point, and what they are drawing before it
  // is finished. See `app/here.blood`.
  /// Another key each time a board is opened, so that nothing from before is taken for this. Others never see it.
  let me = "";
  const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, "0")).join("");
  const introduce = () => { tool.me(me, name ?? ""); showMe(); };
  let name = store.choices.read("me", null);
  /// A file of one's own that the command-line tool shows, where nobody needs to ask.
  const own = new URLSearchParams(location.search).has("own");
  function call(text) { name = text.trim().slice(0, 40).trim(); store.choices.write("me", name); introduce(); app.wake(); say(); }
  /// One's own name, beside the faces of the others.
  function showMe() {
    const called = name || "Guest", about = `You are ${called}. Click to change your name.`;
    $("me").hidden = !now || own;
    $("me").title = about; $("me").setAttribute("aria-label", about);
    $("me").querySelector(".face").textContent = [...called][0].toUpperCase();
    $("me").querySelector(".called").textContent = called;
  }
  async function renameMe() {
    const text = await ui.ask({ title: "Your name", text: "Others on a shared board see it at your pointer. Leave it empty to be a guest.", value: name ?? "", yes: "Save" });
    if (text !== null) call(text);
  }
  /// Tells the others what is new, when it is time for that.
  function say() {
    const b = now;
    if (!b?.joined || b.saying || Date.now() < (b.silent ?? 0)) return;
    const text = tool.hereOut();
    if (!text) return;
    b.saying = true;
    ask(b.c.secret, "POST", "/here", { body: text, type: JSON_TYPE, signal: AbortSignal.timeout?.(10000) })
      .catch(() => { b.silent = Date.now() + 3000; if (b === now) tool.greet(); }).finally(() => { b.saying = false; if (b === now) app.wake(); });
  }
  function hear(text) {
    tool.pass(performance.now()); tool.hereIn(text); app.wake();
    // The browser hardly lets time pass in a tab that nobody looks at, so it answers at once.
    if (document.hidden) { tool.pass(performance.now() + 500); say(); }
  }
  // While nothing is drawn there are no frames, and time still passes.
  setInterval(() => { if (now?.joined) { if (tool.pass(performance.now())) app.wake(); say(); } }, 1000);
  function bye(b) {
    if (b?.joined) ask(b.c.secret, "POST", "/here", { body: JSON.stringify({ key: b.me, gone: true }), type: JSON_TYPE, keepalive: true }).catch(() => {});
  }
  addEventListener("pagehide", () => bye(now));
  addEventListener("pageshow", (e) => { if (e.persisted) tool.greet(); });
  function showPeople() {
    const all = tool.people(), most = matchMedia("(max-width: 860px)").matches ? 2 : 5, some = all.length > most ? all.slice(0, most - 1) : all, rest = all.slice(some.length);
    const about = (p) => `${p.name} ${p.about}`;
    $("people").replaceChildren(
      ...some.map((p) => {
        const face = el("button", { class: `face${p.draws ? " draws" : ""}`, title: p.points ? `${about(p)}. Click to go there.` : about(p), "aria-label": about(p), onclick: () => app.act(`visit:${p.id}`) }, p.agent ? icon("bot") : [...p.name][0].toUpperCase());
        face.style.background = p.colour;
        return face;
      }),
      ...(rest.length ? [el("span", { class: "face", title: rest.map(about).join("\n") }, `+${rest.length}`)] : []));
    $("people").hidden = !all.length;
  }
  /// Whoever comes to a board of somebody else says what they are called, once.
  function askName() {
    if (name !== null || own || $("join-dialog").open) return;
    $("join-name").value = "";
    $("join-dialog").showModal();
    $("join-name").focus();
  }
  $("join-form").addEventListener("submit", () => call($("join-name").value));
  // Until there is an answer it is a guest. Without one, it is asked again next time.
  $("join-dialog").addEventListener("close", () => { name ??= ""; });
  $("share-name").addEventListener("change", () => call($("share-name").value));

  // ── A newer Blooddraw ──
  const build = new URL(import.meta.url).searchParams.get("v");
  let old = false, asked = Date.now();
  /// Whoever has a board open for days would not see what others see with a newer version.
  async function lookForNew() {
    asked = Date.now();
    if (old || !build) return;
    const there = await fetch("/api/build", { cache: "no-store" }).then((r) => (r.ok ? r.text() : ""), () => "");
    if (!/^[0-9a-f]{10}$/.test(there) || there === build) return;
    old = true;
    if (document.hidden) return reload();
    ui.note("There is a new version of Blooddraw.", 600000, { label: "Reload", run: reload });
  }
  async function reload() { await flush(); if (unsent()) return; await app.keepNow(); location.reload(); }

  const pause = (b, time) => new Promise((done) => { b.wake = done; setTimeout(done, time); });
  const nameOf = (text) => [...text.matchAll(/"fileId":"([^"]+)"/g)].map((m) => m[1]);

  // ── The connection ──
  function join(c, first) {
    leave(now?.moved);
    now = { c, first, fresh: first !== undefined, joined: false, edit: false, ready: false, seq: -1, inbox: [], sent: new Set(), tries: 0, since: 0, me: me = newKey() };
    introduce();
    keepUp(now);
    if (!now.fresh) askName();
    app.state();
  }
  /// With `gone`, the server knows nothing of the board any more, so nobody is told.
  function leave(gone) {
    const b = now;
    now = null;
    showMe();
    if (!gone) bye(b);
    if (b) { b.line?.abort(); clearTimeout(b.later); clearTimeout(b.soon); b.wake?.(); }
  }
  /// Stays connected until the board is left.
  async function keepUp(b) {
    while (b === now) {
      b.line = new AbortController();
      Object.assign(b, { ready: false, seq: -1, inbox: [], again: false });
      let rest = 0;
      try { await connect(b); } catch (e) {
        if (b !== now) return;
        // A board that this link does not open, or not any more.
        if (e.status === 404) return over(b);
        if (e.status === 409 && !b.full) { b.full = true; ui.note("This board is full: 30 people have it open. It opens for you when somebody leaves.", 15000); }
        if (mustWait(e)) { tell(b, e); rest = e.wait; }
      }
      b.line.abort(); clearTimeout(b.later);
      // Its links are being changed from here.
      while (b === now && b.moving) await pause(b, 50);
      if (b !== now) return;
      const lasted = b.since && Date.now() - b.since > 10000;
      b.ready = false; b.since = 0;
      app.state();
      if (b.again && !b.tries) { b.tries = 1; continue; }
      b.tries = lasted ? 1 : b.tries + 1;
      await pause(b, Math.max(rest, Math.min(30000, 500 * 2 ** b.tries)) * (0.7 + Math.random() * 0.6));
    }
  }
  /// Says why nothing goes on, once for each reason, and not at every try.
  function tell(b, e, more = "") {
    const reason = e.why?.replace(/\d+/g, "");
    if (!reason || (b.told === reason && Date.now() - b.toldAt < 600000)) return;
    Object.assign(b, { told: reason, toldAt: Date.now() });
    ui.note(e.why + more, 15000);
  }
  /// Listens first and then asks for the whole board, so that nothing is missed in between.
  async function connect(b) {
    const { secret } = b.c, { signal } = b.line;
    const events = await ask(secret, "GET", "/events", { signal });
    const heard = listen(b, events.body);
    heard.catch(() => {});
    if (b.fresh && !b.joined) {
      // Made here a moment ago, so it is empty, and everything goes there now.
      Object.assign(b, { edit: true, joined: true, seq: 0 });
      tool.share(b.first);
    } else {
      if (b.joined) lookForNew();
      const text = await (await ask(secret, "GET", "", { signal })).text(), whole = JSON.parse(text);
      const forget = !b.joined || b.forget === true;
      if (!b.joined) {
        const block = whole.edit ? (await (await ask(secret, "POST", "/block", { signal })).json()).n : 0;
        if (b !== now) return;
        b.edit = whole.edit; b.joined = true;
        tool.share(block);
      }
      if (b !== now) return;
      b.forget = false;
      for (const name of nameOf(text)) b.sent.add(name);
      // Some may have come or gone meanwhile.
      tool.greet();
      b.inbox.unshift({ seq: whole.seq, name: whole.name, text, all: true, forget });
    }
    drain(b);
    await heard;
  }
  /// Reads the events of one connection until it ends.
  async function listen(b, body) {
    const reader = body.getReader(), decoder = new TextDecoder(), { line } = b;
    let text = "", watch;
    try {
      for (;;) {
        clearTimeout(watch);
        watch = setTimeout(() => line.abort(), SILENCE);
        const { done, value } = await reader.read();
        if (done || b !== now) return;
        b.heard = Date.now();
        text += decoder.decode(value, { stream: true });
        for (let end; (end = text.indexOf("\n\n")) >= 0; text = text.slice(end + 2)) {
          const lines = text.slice(0, end).split("\n"), of = (key) => lines.find((l) => l.startsWith(`${key}: `))?.slice(key.length + 2);
          if (of("event") === "over") { if (!b.moving) over(b); return; }
          if (of("event") === "here") { if (b.joined) hear(of("data")); continue; }
          if (of("event") !== "change") continue;
          const data = of("data"), { seq, name } = JSON.parse(data);
          b.inbox.push({ seq, name, text: data });
        }
        if (b.seq >= 0) drain(b);
      }
    } finally { clearTimeout(watch); }
  }
  /// Begins the connection anew: something was missed, or nobody knows whether a message arrived.
  function restart(b) { b.ready = false; b.again = true; b.line.abort(); b.wake?.(); app.state(); }

  // ── Coming in ──
  function drain(b) {
    clearTimeout(b.later);
    while (b === now && b.inbox.length) {
      const m = b.inbox[0];
      if (!m.all && m.seq <= b.seq) { b.inbox.shift(); continue; }
      if (!m.all && m.seq !== b.seq + 1) return restart(b);
      // While something is being drawn or moved here, others wait.
      if (tool.shareIn(m.text, m.forget) === 2) { b.later = setTimeout(() => drain(b), 60); break; }
      b.inbox.shift();
      b.seq = m.seq;
      if (m.name) app.named(b.c, m.name);
      if (m.all) app.arrived(b.c, b.edit);
    }
    if (b !== now) return;
    if (!b.ready && !b.inbox.length) { b.ready = true; b.since = Date.now(); app.state(); }
    app.wake();
    send(b);
  }

  // ── Going out ──
  /// Something was changed here.
  function changed() { const b = now; if (b?.ready && b.edit && !b.soon) b.soon = setTimeout(() => { b.soon = 0; send(b); }, 40); }
  /// Sends one message after the other, each once the server has the last.
  async function send(b) {
    if (b !== now || !b.ready || !b.edit) return;
    if (b.sending) { b.more = true; return; }
    b.sending = true;
    const { line } = b, { secret } = b.c;
    const patience = () => setTimeout(() => line.abort(), PATIENCE);
    let watch;
    try {
      do {
        b.more = false;
        for (let text; b === now && b.ready && line === b.line && (text = tool.shareOut());) {
          watch = patience();
          await sendImages(b, nameOf(text), line.signal);
          for (;;) {
            try { await ask(secret, "POST", "/changes", { body: text, type: JSON_TYPE, signal: line.signal }); break; } catch (e) {
              // The server took nothing of it, so the same goes again when it can.
              if (!mustWait(e) || b !== now || line !== b.line) throw e;
              clearTimeout(watch);
              tell(b, e, " Your changes are kept, and sent then.");
              await pause(b, e.wait);
              if (b !== now || line !== b.line || !b.ready) throw e;
              watch = patience();
            }
          }
          clearTimeout(watch);
          b.tries = 0;
          await pause(b, 120);
        }
        if (b === now && b.ready && line === b.line && tool.idsLeft() < 8192) tool.moreIds((await (await ask(secret, "POST", "/block", { signal: line.signal })).json()).n);
      } while (b === now && b.ready && b.more);
      if (b === now && b.ready) b.fresh = false;
    } catch (e) {
      if (b === now && line === b.line) {
        if ([400, 409, 413, 415].includes(e.status)) await refused(b);
        if (b === now) restart(b);
      }
    } finally {
      clearTimeout(watch);
      b.sending = false;
      if (b === now && b.ready && tool.unsent()) changed();
    }
  }
  /// The board does not take this change, mostly because it is full.
  async function refused(b) {
    if (b.fresh) {
      leave();
      tool.unshare();
      closeDialogs();
      ask(await forget(b.c), "DELETE", "").catch(() => {});
      ui.note("This drawing is too large to share", 8000);
      return;
    }
    // Nothing that was drawn may get lost, so it stays here as a drawing of its own.
    if (!b.copied) { b.copied = true; await app.keepCopy(b.c, tool.save(false, "{}")); }
    b.forget = true;
    ui.note(`This board is full. Your last changes are kept in “${b.c.name} (not sent)”.`, 10000);
  }
  async function sendImages(b, names, signal) {
    for (const name of names) {
      if (b.sent.has(name)) continue;
      const file = await app.files.imageFile(name);
      if (file) {
        try { await ask(b.c.secret, "PUT", `/images/${encodeURIComponent(name)}`, { body: file.dataURL, type: "text/plain", signal }); } catch (e) {
          if (![400, 409, 413].includes(e.status)) throw e;
          ui.note("A picture is too large to share. Others will not see it.", 8000);
        }
      }
      b.sent.add(name);
    }
  }
  /// A picture that somebody else put on the board.
  async function image(name) {
    const b = now;
    if (!b) return null;
    const dataURL = await (await ask(b.c.secret, "GET", `/images/${encodeURIComponent(name)}`, { signal: b.line.signal })).text();
    return { id: name, mimeType: dataURL.slice(5, dataURL.indexOf(";")), dataURL, created: Date.now() };
  }

  /// Gives a board another name. Says whether it did.
  async function rename(c, name) {
    try { await ask(c.secret, "POST", "/name", { body: JSON.stringify({ name }), type: JSON_TYPE }); return true; } catch (e) {
      if (e.status === 403) ui.note("You can only view this board"); else failed(e);
      return false;
    }
  }

  // ── The end of it ──
  /// Makes a board a drawing like any other, which is only here.
  async function forget(c) {
    const { secret } = c;
    delete c.secret; delete c.unsent;
    if (c === app.current) app.address(true);
    await app.keepNow();
    app.state();
    return secret;
  }
  function closeDialogs() { $("share-dialog").close(); $("agent-dialog").close(); }
  async function over(b) {
    if (b !== now) return;
    leave(true);
    tool.unshare();
    closeDialogs();
    await forget(b.c);
    ui.note("This board is no longer shared with you. You still have this copy, which only you see.", 10000);
  }

  // ── Opening a link ──
  /// Opens the board that a link is for. Gives nothing when it did, and otherwise what went wrong.
  async function openLink(secret) {
    const kept = (await store.list("drawings").catch(() => [])).find((d) => d.secret === secret);
    if (kept) { if (kept.id !== app.current.id) await app.open(kept); return null; }
    try { await ask(secret, "GET", "/links"); } catch (e) {
      // Whoever may only look is not told the links.
      if (e.status !== 403) return e;
    }
    await app.openBoard(secret);
    return null;
  }
  /// Tells why a link did not open, and tries again if that can help.
  async function explain(secret, wrong) {
    while (wrong) {
      if (wrong.status === 404) { await ui.ask({ title: "This link does not open a board", text: "Sharing was stopped, or the board has new links. Ask whoever sent it to you for the current one.", yes: "OK", only: true }); return; }
      const text = !wrong.status ? "The board could not be loaded. Check your connection and try again." : wrong.why ?? "The server is busy at the moment. Try again in a while.";
      if (!await ui.ask({ title: !wrong.status ? "No connection" : "The board did not open", text, yes: "Try again" })) return;
      wrong = await openLink(secret);
    }
  }

  // ── The dialog ──
  const linkTo = (secret) => location.origin + pathOf(secret);
  const failed = (e) => e.why ? ui.note(e.why, 15000) : ui.note(e.status === 429 ? "That is too much at once. Try again in a while." : e.status ? "The server cannot do that right now" : "No connection");
  /// Does something that takes a moment, and says so on the button.
  const guard = (busy, work) => async (e) => {
    const button = e.currentTarget, was = button.textContent;
    button.disabled = true; button.textContent = busy;
    try { await work(); } catch (error) { failed(error); } finally { button.disabled = false; button.textContent = was; }
  };
  function showLinks(links, news = links.edit ? "Whoever has a link can open this board, without an account." : "You can look at this board, but not change it.") {
    $("share-news").textContent = news;
    $("share-edit-row").hidden = !links.edit;
    $("share-edit").value = links.edit ? linkTo(links.edit) : "";
    $("share-view").value = linkTo(links.view);
  }
  function showParts(shared) {
    $("share-before").hidden = shared; $("share-after").hidden = !shared;
    for (const one of document.querySelectorAll("#share-more .owner")) one.hidden = !now?.edit;
    $("share-more").hidden = false; $("share-sure").hidden = true;
  }
  /// The links of the open board. Who may only look gets only that one.
  async function linksOf(b) {
    try { return await (await ask(b.c.secret, "GET", "/links")).json(); } catch (e) { if (e.status !== 403) throw e; return { view: b.c.secret }; }
  }
  async function openDialog() {
    $("share-name").value = name ?? "";
    if (!now) { showParts(false); $("share-dialog").showModal(); return; }
    const b = now;
    let links;
    try { links = await linksOf(b); } catch (e) { return failed(e); }
    if (b !== now) return;
    showLinks(links); showParts(true);
    $("share-dialog").showModal();
  }
  /// Puts the open drawing on the server. Gives its links, or nothing when another drawing was opened meanwhile.
  async function begin() {
    const c = app.current, first = tool.freeBlock();
    const answer = await fetch("/api/boards", { method: "POST", headers: { "content-type": JSON_TYPE }, body: JSON.stringify({ name: c.name, first }), credentials: "omit" });
    if (!answer.ok) throw await refusal(answer);
    const links = await answer.json();
    if (c !== app.current) return null;
    c.secret = links.edit;
    join(c, first);
    now.edit = true;
    app.address(true);
    await app.keepNow();
    return links;
  }
  $("share-begin").addEventListener("click", guard("Creating…", async () => {
    const links = await begin();
    if (!links) return;
    showLinks(links, "Your drawing is now a shared board. Send a link to draw together."); showParts(true);
  }));
  /// Copies at once from the field, which works in every browser that lets a click copy. The newer way is only asked
  /// when that fails, because some browsers never answer it.
  async function copyText(field) {
    const had = document.activeElement;
    field.focus({ preventScroll: true }); field.setSelectionRange(0, field.value.length);
    let good = false;
    try { good = document.execCommand("copy"); } catch { /* Not in this browser. */ }
    had?.focus({ preventScroll: true });
    if (good) return true;
    const asked = Promise.resolve().then(() => navigator.clipboard.writeText(field.value)).then(() => true, () => false);
    return Promise.race([asked, new Promise((done) => setTimeout(done, 1500, false))]);
  }
  /// Lets a button copy what is in a field, and say so.
  function copies(button, field, told) {
    const was = button.textContent;
    let later;
    button.addEventListener("click", async () => {
      button.style.minWidth = `${button.offsetWidth}px`;
      const good = await copyText(field);
      clearTimeout(later);
      button.textContent = good ? "✓ Copied" : "Not copied"; later = setTimeout(() => { button.textContent = was; }, 2500);
      if (!good) { field.focus(); field.select(); }
      ui.note(good ? told : "The browser did not allow copying. Copy the marked text yourself.");
    });
    field.addEventListener("focus", () => field.select());
  }
  copies($("share-edit-copy"), $("share-edit"), "Link for editing copied");
  copies($("share-view-copy"), $("share-view"), "Link for viewing copied");
  // Both are asked once more, because others lose the board by them.
  let wish = null;
  function sure(text, yes, work) {
    wish = work;
    $("share-sure-text").textContent = text; $("share-sure-yes").textContent = yes;
    $("share-more").hidden = true; $("share-sure").hidden = false;
    $("share-sure-no").focus();
  }
  $("share-sure-no").addEventListener("click", () => showParts(true));
  $("share-sure-yes").addEventListener("click", guard("One moment…", async () => { await wish(); }));
  $("share-reset").addEventListener("click", () => sure("The links that you gave out stop working, and whoever has the board open loses it.", "Make new links", async () => {
    const b = now;
    await flush();
    b.moving = true;
    let links;
    try { links = await (await ask(b.c.secret, "POST", "/links")).json(); } finally { b.moving = false; }
    if (b !== now) return;
    b.c.secret = links.edit; b.moved = true;
    join(b.c);
    now.edit = true;
    app.address(true);
    showLinks(links, "These are the new links. The old ones do not work any more."); showParts(true);
    await app.keepNow();
    ui.note("New links made");
  }));
  $("share-end").addEventListener("click", () => sure("The board is deleted from the server, and its links stop working. This drawing stays on your device.", "Stop sharing", async () => {
    const b = now;
    // Pictures that others put in are only there until now.
    for (const name of nameOf(tool.save(false, "{}"))) await app.files.imageFile(name);
    b.moving = true;
    try { await ask(b.c.secret, "DELETE", "").catch((e) => { if (e.status !== 404) throw e; }); } catch (e) { b.moving = false; throw e; }
    if (b === now) { leave(true); tool.unshare(); await forget(b.c); }
    $("share-dialog").close();
    ui.note("Sharing stopped. The drawing is now only on this device.", 6000);
  }));
  $("share-copy").addEventListener("click", guard("Copying…", async () => { $("share-dialog").close(); await app.copyBoard(); }));

  // ── Agents ──
  /// How to add Blooddraw to an agent: its name, what to do, and what to copy for that.
  const server = `${location.origin}/mcp`;
  const AGENTS = [
    ["Claude Code", "Run this in a terminal.", `claude mcp add --transport http --scope user blooddraw ${server}`],
    ["Claude app or claude.ai", "In Settings, under Connectors, add a custom connector with this address. It needs no sign-in.", server],
    ["Codex", "Run this in a terminal.", `codex mcp add blooddraw --url ${server}`],
    ["Cursor", "Put this into the file ~/.cursor/mcp.json.", `{"mcpServers":{"blooddraw":{"url":"${server}"}}}`],
    ["VS Code", "Run this in a terminal.", `code --add-mcp '{"name":"blooddraw","type":"http","url":"${server}"}'`],
    ["Another agent", "Add a remote MCP server with this address (HTTP, no sign-in).", server],
  ];
  $("agent-app").append(...AGENTS.map(([name], k) => new Option(name, k)));
  function showSetup() { const [, how, line] = AGENTS[$("agent-app").value]; $("agent-how").textContent = how; $("agent-line").value = line; }
  $("agent-app").addEventListener("change", showSetup);
  showSetup();
  copies($("agent-copy"), $("agent-message"), "Message copied. Paste it into your agent.");
  copies($("agent-line-copy"), $("agent-line"), "Copied");
  function showMessage(links) {
    const link = linkTo(links?.edit ?? links?.view);
    $("agent-before").hidden = !!links; $("agent-after").hidden = !links;
    if (!links) return;
    $("agent-news").textContent = links.edit ? "Paste this into your agent and add what you want. It works at once if the agent can run commands, and otherwise once Blooddraw is added to it as below." : "You can only view this board, so an agent can look at it for you, but not draw.";
    $("agent-message").value = links.edit
      ? `Let's draw together on this Blooddraw whiteboard: ${link}\n\nRead ${location.origin}/agents.md first. It says how to read the board, draw on it and look at it, with MCP or with plain HTTP requests.\n\nWhat I want: `
      : `Look at this Blooddraw whiteboard: ${link}\n\nRead ${location.origin}/agents.md first. It says how to read the board and look at it, with MCP or with plain HTTP requests. This link is only for viewing.\n\nWhat I want to know: `;
  }
  async function openAgent() {
    const b = now;
    let links = null;
    if (b) try { links = await linksOf(b); } catch (e) { return failed(e); }
    if (b !== now) return;
    showMessage(links);
    $("agent-dialog").showModal();
  }
  $("agent-begin").addEventListener("click", guard("Creating…", async () => { const links = await begin(); if (links) showMessage(links); }));

  // ── Not losing anything ──
  const unsent = () => !!now && tool.unsent();
  /// Waits a moment for what is still on its way.
  async function flush(most = 2000) { for (const until = Date.now() + most; unsent() && now.ready && Date.now() < until;) await new Promise((done) => setTimeout(done, 40)); }
  addEventListener("beforeunload", (e) => { if (unsent()) e.preventDefault(); });
  const wakeUp = () => { if (now && !now.ready) { now.tries = 0; now.wake?.(); } };
  addEventListener("online", wakeUp);
  addEventListener("visibilitychange", () => {
    if (document.hidden) { if (old) reload(); return; }
    // A phone cuts the connection while it sleeps, and does not tell. The server says something every 20 seconds.
    if (now?.ready && Date.now() - now.heard > 25000) restart(now);
    wakeUp();
    if (now && Date.now() - asked > 300000) lookForNew();
  });

  /// What to say about it next to the name.
  const state = () => (!now ? "" : now.ready ? (now.edit ? "Shared" : "View only") : now.tries ? "Offline" : "Connecting");
  return { say, showPeople, renameMe, join, leave, changed, image, rename, openLink, explain, openDialog, openAgent, unsent, flush, state };
}
