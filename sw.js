// ===== Service worker: gjør at appen virker uten nett =====
// Når appen installeres, lagres alle filene i en cache på telefonen, og appen kjører derfra.
//
// VIKTIG: øk tallet i VERSJON hver gang noe publiseres. Ellers får ingen telefoner endringene.
// Da lastes den nye versjonen ned i bakgrunnen, og appen viser "Ny versjon tilgjengelig".
//
// Denne filen rører bare cachen med appens egne filer. Jobbene (localStorage) og
// bildene (IndexedDB) ligger et annet sted og blir aldri slettet ved oppdatering.

const VERSJON = "v10";
const PREFIKS = "jobb-huskeliste-";
const CACHE = PREFIKS + VERSJON;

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

// Installering: last ned alle filene på nytt fra nettet ("reload" = ikke fra nettleserens cache).
// Etterpå venter den nye versjonen til brukeren trykker "Oppdater".
self.addEventListener("install", function (hendelse) {
  hendelse.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(FILER.map(function (fil) { return new Request(fil, { cache: "reload" }); }));
    }).then(function () { return caches.keys(); }).then(function (navn) {
      // v1–v9 hadde ingen "Oppdater"-knapp, så derfra byttes det av seg selv
      if (navn.some(function (n) { return /^jobb-huskeliste-v[1-9]$/.test(n); })) return self.skipWaiting();
    })
  );
});

// Beskjeder fra appen
self.addEventListener("message", function (hendelse) {
  if (hendelse.data === "aktiver") self.skipWaiting();
  if (hendelse.data === "versjon") hendelse.source.postMessage({ versjon: VERSJON });
});

// Aktivering: rydd bort gamle versjoner av appens filer
self.addEventListener("activate", function (hendelse) {
  hendelse.waitUntil(
    caches.keys().then(function (navn) {
      return Promise.all(navn
        .filter(function (n) { return n.indexOf(PREFIKS) === 0 && n !== CACHE; })
        .map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

// Henting: fra cachen, så alle filene alltid er fra samme versjon. Nettet bare hvis noe mangler.
self.addEventListener("fetch", function (hendelse) {
  if (hendelse.request.method !== "GET") return;
  if (new URL(hendelse.request.url).origin !== location.origin) return;

  hendelse.respondWith(
    caches.open(CACHE).then(function (cache) {
      return cache.match(hendelse.request, { ignoreSearch: true });
    }).then(function (lagret) { return lagret || fetch(hendelse.request); })
  );
});
