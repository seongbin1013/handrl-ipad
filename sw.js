// 한 번 열면 다음부터 빨리 열리게 (앱 파일만 저장, 영상·카메라는 저장 안 함)
const V = "handrl-ipad-0.13.0";
const SHELL = ["./", "./index.html", "./css/app.css", "./css/touch.css", "./js/app.js", "./js/touch.js", "./js/pointer.js", "./js/engine.js", "./js/camera.js", "./js/store.js", "./js/draw.js",
  "./js/tutorial.js", "./js/youtube.js", "./js/pdfview.js", "./js/icons.js", "./js/pages.js", "./assets/examples.json",
  "./assets/handrl-logo.png", "./assets/icon-192.png", "./manifest.json"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  const big = /mediapipe|\.task$|\.tflite$|\.wasm$|pdf\.(worker\.)?min\.mjs$/.test(u.pathname) || u.hostname === "storage.googleapis.com";
  if (u.origin !== location.origin && !big) return;
  // 앱 파일: 네트워크 먼저(새 버전), 안 되면 저장본 / 큰 파일(모델·wasm): 저장본 먼저
  e.respondWith((async () => {
    const c = await caches.open(V);
    if (big) { const hit = await c.match(e.request); if (hit) return hit; const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch { return (await c.match(e.request)) || Response.error(); }
  })());
});
