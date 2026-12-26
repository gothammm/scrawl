// Keeps the page on the device, so that it opens without a connection. Each build has its own store.
const STORE = "blooddraw-BUILD_ID";
const FILES = ["./", "style.css", "page.js", "bridge.js", "paint.js", "store.js", "ui.js", "files.js", "live.js", "blooddraw.wasm", "icons.svg", "icon.svg", "manifest.webmanifest",
  "fonts/code-cyrillic.woff2", "fonts/code-latin-ext.woff2", "fonts/code-latin.woff2", "fonts/plain-bold.woff2", "fonts/plain-cyrillic.woff2", "fonts/plain-latin-ext.woff2", "fonts/plain-latin.woff2", "fonts/script-cyrillic.woff2", "fonts/script-latin-ext.woff2", "fonts/script-latin.woff2"];

addEventListener("install", (e) => {
  e.waitUntil(caches.open(STORE).then((store) => store.addAll(FILES)).then(() => skipWaiting()));
});
addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (/^(blooddraw|scrawl)-/.test(name) && name !== STORE) await caches.delete(name);
    await clients.claim();
  })());
});
addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  // Boards that are shared come from the server only.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/mcp") || ["/agents.md", "/llms.txt"].includes(url.pathname)) return;
  if (e.request.mode === "navigate") {
    // The newest page when there is a connection, and the kept one when there is none.
    // The same when the server has to rest: drawing goes on without it.
    e.respondWith((async () => {
      const kept = () => caches.match("./", { ignoreSearch: true });
      let answer;
      try { answer = await fetch(e.request); } catch { return (await kept()) ?? Response.error(); }
      return [429, 503].includes(answer.status) ? (await kept()) ?? answer : answer;
    })());
    return;
  }
  e.respondWith((async () => {
    const store = await caches.open(STORE), kept = await store.match(e.request);
    if (kept) return kept;
    const answer = await fetch(e.request);
    if (answer.ok) store.put(e.request, answer.clone());
    return answer;
  })());
});
