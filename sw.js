// ===== Service worker: gjør at appen virker uten nett =====
// Første gang appen åpnes, lagres alle filene i en cache på telefonen.
// Etterpå hentes de derfra (raskt, og virker uten nett), mens en ny versjon
// hentes i bakgrunnen når det er nett. Den nye versjonen vises neste gang appen åpnes.
//
// Øk tallet i CACHE når du vil tvinge alle til å laste alt på nytt.

const CACHE = "jobb-huskeliste-v9";

const FILER = [
  "./",
  "./index.html",
  "./style.css",
  "./data.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png"
];

// Installering: lagre alle filene
self.addEventListener("install", function (hendelse) {
  hendelse.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(FILER); })
  );
  self.skipWaiting();
});

// Aktivering: rydd bort gamle cacher
self.addEventListener("activate", function (hendelse) {
  hendelse.waitUntil(
    caches.keys().then(function (navn) {
      return Promise.all(navn
        .filter(function (n) { return n !== CACHE; })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Henting: svar fra cachen med en gang, oppdater cachen i bakgrunnen
self.addEventListener("fetch", function (hendelse) {
  if (hendelse.request.method !== "GET") return;
  if (new URL(hendelse.request.url).origin !== location.origin) return;

  hendelse.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(hendelse.request, { ignoreSearch: true }).then(function (lagret) {
        const fraNett = fetch(hendelse.request).then(function (svar) {
          if (svar.ok) cache.put(hendelse.request, svar.clone());
          return svar;
        }).catch(function () { return lagret; });
        return lagret || fraNett;
      });
    })
  );
});
