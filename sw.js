// =================================
// SERVICE WORKER
// Un script que el navegador ejecuta aparte de la página y que se sitúa
// entre la app y la red. Lo usamos para que TaskFlow funcione sin conexión.
//
// Está en la raíz (no en src/) porque un service worker solo controla
// las páginas de su carpeta y las de debajo.
// =================================

// Cambia la versión cuando cambie la lista de archivos: así se borra la caché antigua
const CACHE_NAME = "taskflow-v2";

// Archivos que se guardan al instalar, para poder abrir la app sin conexión.
// Si añades un archivo nuevo a src/, añádelo aquí (un test lo comprueba).
const PRECACHE_URLS = [
    "./",
    "./index.html",
    "./styles.css",
    "./manifest.webmanifest",
    "./src/app.js",
    "./src/dates.js",
    "./src/pwa.js",
    "./src/storage.js",
    "./src/tasks.js",
    "./src/theme.js",
    "./src/ui.js",
    "./icons/favicon.svg",
    "./icons/icon-192.png",
    "./icons/icon-512.png",
    "./icons/maskable-512.png",
    "./icons/apple-touch-icon.png",
    "./fonts/inter-latin.woff2"
];

// 1. Instalación: descarga y guarda todos los archivos de la app
self.addEventListener("install", (event) => {
    event.waitUntil(
        caches
            .open(CACHE_NAME)
            .then((cache) => cache.addAll(PRECACHE_URLS))
            // Activa la versión nueva sin esperar a que se cierren las pestañas abiertas
            .then(() => self.skipWaiting())
    );
});

// 2. Activación: borra las cachés de versiones anteriores
self.addEventListener("activate", (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((names) =>
                Promise.all(
                    names
                        .filter((name) => name.startsWith("taskflow-") && name !== CACHE_NAME)
                        .map((name) => caches.delete(name))
                )
            )
            // Toma el control de las pestañas ya abiertas
            .then(() => self.clients.claim())
    );
});

// 3. Peticiones: primero la red y, si no hay conexión, la caché
self.addEventListener("fetch", (event) => {
    const { request } = event;

    // Solo peticiones GET a nuestro propio servidor
    if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) {
        return;
    }

    event.respondWith(networkFirst(request));
});

// Estrategia "network first": con conexión siempre ves la versión más reciente
// (y la caché se actualiza); sin conexión se usa la copia guardada.
async function networkFirst(request) {
    const cache = await caches.open(CACHE_NAME);

    try {
        const response = await fetch(request);

        if (response.ok) {
            cache.put(request, response.clone()); // clone(): una respuesta solo se puede leer una vez
        }

        return response;
    } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true });

        if (cached) {
            return cached;
        }

        // Al abrir cualquier dirección de la app sin conexión, mostramos la página principal
        if (request.mode === "navigate") {
            const page = await cache.match("./index.html");
            if (page) {
                return page;
            }
        }

        throw error;
    }
}
