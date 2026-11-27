const VERSION = "surete-v10";
const FICHIERS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/icon.svg",
  "./assets/logo-departement.png",
  "./assets/logo-orezone.jpg",
  "./assets/camp-pattern.svg",
  "./assets/strategie.svg",
  "./assets/dispositif-suivi.svg",
  "./assets/alarme-abri.svg",
  "./css/variables.css",
  "./css/messagerie.css",
  "./css/composants.css",
  "./js/main.js",
  "./js/engine.js",
  "./js/ui.js",
  "./js/state.js",
  "./js/scoring.js",
  "./js/results.js",
  "./content/config.json",
  "./content/lecons.json",
  "./content/lecons/04-strategie.json",
  "./content/lecons/05-urgence.json",
  "./content/lecons/06-deplacements.json",
  "./content/lecons/07-badge.json",
  "./content/lecons/08-alcool.json",
  "./content/lecons/09-champ-tir.json",
  "./content/lecons/10-alarme.json",
  "./content/lecons/11-rumeurs.json",
  "./content/lecons/12-quiz-final.json"
];

self.addEventListener("install", (evenement) => {
  evenement.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FICHIERS)));
  self.skipWaiting();
});

self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((cle) => cle !== VERSION).map((cle) => caches.delete(cle))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evenement) => {
  if (evenement.request.method !== "GET") return;
  evenement.respondWith(
    caches.match(evenement.request).then((cache) => {
      if (cache) return cache;
      return fetch(evenement.request)
        .then((reponse) => {
          if (reponse.ok && new URL(evenement.request.url).origin === self.location.origin) {
            const copie = reponse.clone();
            caches.open(VERSION).then((stockage) => stockage.put(evenement.request, copie));
          }
          return reponse;
        })
        .catch(() => caches.match("./index.html"));
    })
  );
});
