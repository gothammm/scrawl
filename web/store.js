// Keeps drawings, images and the library on this device, in the browser's own database.
// It was called Scrawl before. The names in here stay as they were, because drawings are kept under them.
let opened;
function base() {
  return opened ??= new Promise((done, failed) => {
    const ask = indexedDB.open("scrawl", 1);
    ask.onupgradeneeded = () => {
      ask.result.createObjectStore("drawings", { keyPath: "id" });
      ask.result.createObjectStore("images", { keyPath: "id" });
      ask.result.createObjectStore("library", { keyPath: "id" });
    };
    ask.onsuccess = () => done(ask.result);
    ask.onerror = () => failed(ask.error);
  });
}

async function run(store, mode, work) {
  const db = await base();
  return new Promise((done, failed) => {
    const all = db.transaction(store, mode), ask = work(all.objectStore(store));
    all.oncomplete = () => done(ask.result);
    all.onerror = all.onabort = () => failed(all.error);
  });
}

export const get = (store, id) => run(store, "readonly", (s) => s.get(id));
export const list = (store) => run(store, "readonly", (s) => s.getAll());
export const put = (store, item) => run(store, "readwrite", (s) => s.put(item));
export const remove = (store, id) => run(store, "readwrite", (s) => s.delete(id));
export const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;

/// Small choices, such as dark mode.
export const choices = {
  read(name, other) { try { return JSON.parse(localStorage.getItem(`scrawl:${name}`)) ?? other; } catch { return other; } },
  write(name, value) { try { localStorage.setItem(`scrawl:${name}`, JSON.stringify(value)); } catch { /* Storage is switched off. */ } },
};
