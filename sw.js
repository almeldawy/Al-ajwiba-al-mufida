/* Service worker — lecture hors connexion (fichier généré automatiquement par build.py) */
"use strict";
var VERSION = "7811107e31f7";
var CACHE = "ajwiba-mufida-" + VERSION;
var PREFIX = "ajwiba-mufida-";
var FILES = [
"./",
"assets/icons/apple-touch-icon.png",
"assets/icons/favicon-32.png",
"assets/icons/icon-192.png",
"assets/icons/icon-512.png",
"assets/icons/icon-maskable-192.png",
"assets/icons/icon-maskable-512.png",
"chapitres/01-introductions.html",
"chapitres/02-centres-groupes-salafiyya.html",
"chapitres/03-predication-conseil-critique.html",
"chapitres/04-journaux-sectes-surur.html",
"chapitres/05-jahiliyya-aqida-tamthil.html",
"chapitres/06-ibn-abd-al-wahhab-ikhwan-firqa-najiya.html",
"chapitres/07-mise-en-garde-methodes-conseil.html",
"chapitres/08-salafiyya-bidaa-unite.html",
"chapitres/09-alliance-savants-unite.html",
"chapitres/10-allegeance-obeissance-violence.html",
"chapitres/11-imams-qussas-tabligh-salafiyya.html",
"chapitres/12-conseils-finaux-savants.html",
"css/style.css",
"fonts/amiri-arabic-400-normal.woff2",
"fonts/amiri-arabic-700-normal.woff2",
"fonts/amiri-latin-400-normal.woff2",
"fonts/amiri-latin-700-normal.woff2",
"fonts/amiri-latin-ext-400-normal.woff2",
"fonts/amiri-latin-ext-700-normal.woff2",
"fonts/fonts.css",
"fonts/literata-latin-400-italic.woff2",
"fonts/literata-latin-400-normal.woff2",
"fonts/literata-latin-600-normal.woff2",
"fonts/literata-latin-ext-400-italic.woff2",
"fonts/literata-latin-ext-400-normal.woff2",
"fonts/literata-latin-ext-600-normal.woff2",
"index.html",
"js/app.js",
"js/sommaire.js",
"manifest.webmanifest",
"sw.js"
];

function urlOf(p){ return new URL(p, self.registration.scope).href; }
function broadcast(msg){
  return self.clients.matchAll({includeUncontrolled:true, type:"window"}).then(function(cs){ cs.forEach(function(c){ c.postMessage(msg); }); });
}
function status(){
  return caches.open(CACHE).then(function(c){
    return Promise.all(FILES.map(function(f){ return c.match(urlOf(f), {ignoreSearch:true}).then(function(r){ return r ? 1 : 0; }); }))
      .then(function(a){ var n=a.reduce(function(x,y){ return x+y; }, 0); return {type:"offline-progress", done:n, total:FILES.length, version:VERSION}; });
  });
}

self.addEventListener("install", function(event){
  self.skipWaiting();
  event.waitUntil(caches.open(CACHE).then(function(cache){
    var done = 0, last = 0;
    // fichier par fichier : un échec isolé ne bloque pas le reste
    return Promise.all(FILES.map(function(f){
      var u = urlOf(f);
      return cache.match(u).then(function(hit){
        if (hit) return;
        return fetch(new Request(u, {cache:"reload"})).then(function(r){ if (r && r.ok) return cache.put(u, r); });
      }).catch(function(){}).then(function(){
        done++;
        var now = Date.now();
        if (now - last > 150 || done === FILES.length){ last = now; return broadcast({type:"offline-progress", done:done, total:FILES.length, version:VERSION}); }
      });
    }));
  }));
});

self.addEventListener("activate", function(event){
  event.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.filter(function(k){ return k.indexOf(PREFIX) === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
  }).then(function(){ return self.clients.claim(); }).then(function(){ return status().then(broadcast); }));
});

self.addEventListener("message", function(event){
  if (event.data === "status") status().then(function(s){ if (event.source) event.source.postMessage(s); });
});

self.addEventListener("fetch", function(event){
  var req = event.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith(
    caches.match(req, {ignoreSearch:true}).then(function(hit){
      if (hit) return hit;
      return fetch(req).then(function(res){
        if (res && res.ok && res.type === "basic"){
          var copy = res.clone();
          caches.open(CACHE).then(function(c){ c.put(req, copy); });
        }
        if (req.mode === "navigate" && res && res.status === 404) return Response.redirect(urlOf("index.html"), 302);
        return res;
      }).catch(function(){
        // hors ligne : toute page inconnue renvoie vers l'accueil
        if (req.mode === "navigate" || (req.headers.get("accept") || "").indexOf("text/html") >= 0)
          return Response.redirect(urlOf("index.html"), 302);
        return new Response("", {status:503, statusText:"Hors connexion"});
      });
    })
  );
});
