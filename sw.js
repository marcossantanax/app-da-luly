/* App da Luly — service worker (offline + atualização automática).
   Publique este arquivo como sw.js na MESMA pasta do index.html
   (raiz do GitHub Pages) para ele controlar o app inteiro.
   Estratégia: navegação network-first (online sempre pega a versão
   nova e regrava o cache; offline abre a última versão salva).
   Ícones/manifesto: cache-first com atualização em segundo plano.
   O banco de questões (Gist) NÃO passa por aqui: o app busca direto
   e guarda no aparelho, então offline usa as questões já salvas. */
var CACHE = "app-da-luly-v2026-12-28-1";
var SCOPE = self.registration.scope;
var ROOT = /\/assets\/$/.test(SCOPE) ? SCOPE.replace(/assets\/$/, "") : SCOPE;
var PRECACHE = [
  ROOT,
  ROOT + "index.html",
  ROOT + "manifest.webmanifest",
    ROOT + "icon.svg",
  ROOT + "manifest.webmanifest",
    ];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return Promise.all(PRECACHE.map(function (url) {
        return cache.add(new Request(url, { cache: "reload" })).catch(function () {});
      }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        return key === CACHE ? null : caches.delete(key);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("message", function (event) {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
});

function offlineFallback() {
  return caches.match(ROOT + "index.html", { ignoreSearch: true })
    .then(function (hit) { return hit || caches.match(ROOT, { ignoreSearch: true }); });
}

self.addEventListener("fetch", function (event) {
  var req = event.request;
  if (req.method !== "GET") return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* Gist e afins: rede direta */

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) {
            cache.put(ROOT + "index.html", copy);
          });
        }
        return res;
      }).catch(offlineFallback)
    );
    return;
  }

  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(function (hit) {
      var network = fetch(req).then(function (res) {
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(req, copy); });
        }
        return res;
      }).catch(function () { return hit; });
      return hit || network;
    })
  );
});
