// Service worker mínimo: guarda la «cáscara» de la app para que abra sin conexión.
// Los datos siempre se piden a Google (nunca se guardan aquí).
// Cambia VERSION cada vez que subas archivos nuevos de admin/ (así los celulares descartan lo viejo).
var VERSION = "20261214a";
var CACHE = "llr-admin-" + VERSION;
var ARCHIVOS = ["./", "./index.html", "./admin.css", "./admin.js", "./manifest.webmanifest", "./icono-192.png", "../assets/icono.svg", "../js/config.js"];
self.addEventListener("install", function (e) {
  // cache: "reload" = baja cada archivo de nuevo, sin usar la caché del navegador
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(ARCHIVOS.map(function (u) { return fetch(new Request(u, { cache: "reload" })).then(function (r) { return c.put(u, r); }); }));
  }));
  self.skipWaiting();
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); })); }));
  self.clients.claim();
});
// Siempre primero la red, preguntando al servidor si hay versión nueva (no-cache); sin conexión, lo guardado
self.addEventListener("fetch", function (e) {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(function (r) {
    var copia = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copia); }); return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
