// Caches the app shell so it opens offline. API calls always go to the network.
const CACHE = "serambi-v2-14";
const SHELL = ["./", "index.html", "styles.css", "app.js", "teach.js", "record.js", "engine/recorder.js", "ask.js", "engine/ask-prompt.js", "engine/store.js", "engine/teach-prompt.js", "engine/providers.js", "engine/prompts.js", "engine/levels.js", "engine/browser-model.js", "engine/llm-worker.js", "engine/stt.js", "engine/palette.js", "engine/sync.js", "engine/csv.js", "engine/zip.js", "engine/i18n.js", "engine/tips.js", "engine/unzip.js", "lang/pack-data.js", "lang/compose.js", "lang/index.js", "lang/_template/base.js", "lang/_template/variety/index.js", "lang/_template/variety/sample.js", "lang/_template/variety/recorded.js", "lang/ms/base.js", "lang/ms/sg/index.js", "lang/ms/sg/sample.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-180.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  if (url.pathname.includes("/models/")) return;  // model files are large; WebLLM keeps its own copy
  if (/\/(sync|llm|stt)\//.test(url.pathname)) return;  // private or live: never cached
  // Network first so updates land; fall back to cache offline.
  e.respondWith(
    fetch(e.request).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy));
      return res;
    }).catch(() => caches.match(e.request))
  );
});
