// Service worker mínimo: guarda la «cáscara» de la app para que abra rápido.
// Los datos siempre se piden a Google (nunca se guardan aquí).
var CACHE = "llr-admin-v1";
var ARCHIVOS = ["./", "./index.html", "./admin.css", "./admin.js", "./manifest.webmanifest", "./icono-192.png", "../assets/icono.svg", "../js/config.js"];
self.addEventListener("install", function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ARCHIVOS); })); self.skipWaiting(); });
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
// Primero la red (para tener siempre la última versión); si no hay conexión, lo guardado
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copia); }); return r;
  }).catch(function () { return caches.match(e.request); }));
});
