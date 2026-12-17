/* Simple Tools — service worker
   Keeps every page, style, script and background image on the device,
   so the whole site opens with no internet at all.

   Bump CACHE when the files change: a new name makes the browser
   fetch everything again and throw the old copies away.
*/

var CACHE = "simple-tools-v7";

var ASSETS = [
  "./",
  "index.html",
  "date.html",
  "special.html",
  "time-zones.html",
  "calculator.html",
  "colors.html",
  "shopping.html",
  "discount.html",
  "currency.html",
  "manifest.webmanifest",
  "assets/css/style.css",
  "assets/js/common.js",
  "assets/js/home.js",
  "assets/js/date.js",
  "assets/js/special.js",
  "assets/js/timezones.js",
  "assets/js/calculator.js",
  "assets/js/colors.js",
  "assets/js/shopping.js",
  "assets/js/discount.js",
  "assets/js/currency.js",
  "assets/js/notes.js",
  "assets/img/bg-morning.jpg",
  "assets/img/bg-dunes.jpg",
  "assets/img/bg-fog.jpg",
  "assets/img/icon.svg",
  "assets/img/icon-32.png",
  "assets/img/icon-192.png",
  "assets/img/icon-512.png",
  "assets/img/apple-touch-icon.png"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches
      .open(CACHE)
      .then(function (cache) {
        return cache.addAll(ASSETS);
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches
      .keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) {
              return key !== CACHE;
            })
            .map(function (key) {
              return caches.delete(key);
            })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;

  if (request.method !== "GET") return;

  var url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }

  // never touch other origins: rate lookups and Wikipedia go straight out
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.match(request).then(function (cached) {
      var network = fetch(request)
        .then(function (response) {
          if (response && response.ok) {
            var copy = response.clone();
            caches.open(CACHE).then(function (cache) {
              cache.put(request, copy);
            });
          }
          return response;
        })
        .catch(function () {
          // offline and not cached: any page becomes the home page
          if (request.mode === "navigate") {
            return caches.match("index.html");
          }
          return cached;
        });

      return cached || network;
    })
  );
});
