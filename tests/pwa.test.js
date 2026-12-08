// Tests de la configuración PWA: manifest, iconos y service worker.
// No prueban el navegador, sino que los archivos estén bien conectados:
// un icono que falta o un archivo nuevo sin cachear rompen la app sin avisar.
// Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (path) => readFileSync(ROOT + path, "utf8");

const manifest = JSON.parse(read("manifest.webmanifest"));

// Saca la lista PRECACHE_URLS del texto de sw.js (el service worker no es un módulo
// que podamos importar desde Node, así que leemos el archivo como texto)
function getPrecacheUrls() {
    const match = read("sw.js").match(/const PRECACHE_URLS = \[([\s\S]*?)\];/);
    assert.ok(match, "sw.js debe definir PRECACHE_URLS");
    return [...match[1].matchAll(/"([^"]+)"/g)].map(([, url]) => url);
}

// Lee el ancho y el alto de un PNG (están en los bytes 16 a 23 del archivo)
function getPngSize(path) {
    const data = readFileSync(ROOT + path);
    return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

test("el manifest tiene los campos necesarios para instalar la app", () => {
    for (const field of ["name", "short_name", "start_url", "display", "icons"]) {
        assert.ok(manifest[field], `falta "${field}" en el manifest`);
    }
    assert.equal(manifest.display, "standalone");
});

test("el manifest incluye iconos de 192 y 512 px y uno maskable", () => {
    const sizes = manifest.icons.map((icon) => icon.sizes);
    assert.ok(sizes.includes("192x192"));
    assert.ok(sizes.includes("512x512"));
    assert.ok(manifest.icons.some((icon) => icon.purpose === "maskable"));
});

test("cada icono del manifest existe y mide lo que dice", () => {
    for (const icon of manifest.icons) {
        assert.ok(existsSync(ROOT + icon.src), `no existe ${icon.src}`);
        const [width, height] = getPngSize(icon.src);
        assert.equal(`${width}x${height}`, icon.sizes, `${icon.src} no mide ${icon.sizes}`);
    }
});

test("index.html enlaza el manifest y los iconos", () => {
    const html = read("index.html");
    assert.match(html, /<link rel="manifest" href="manifest.webmanifest"/);
    assert.match(html, /<link rel="icon" href="icons\/favicon.svg"/);
    assert.match(html, /<link rel="apple-touch-icon" href="icons\/apple-touch-icon.png"/);
});

test("todos los archivos que cachea el service worker existen", () => {
    for (const url of getPrecacheUrls()) {
        const path = url === "./" ? "index.html" : url.replace("./", "");
        assert.ok(existsSync(ROOT + path), `sw.js cachea ${url}, pero no existe`);
    }
});

test("el service worker cachea todos los módulos de src/", () => {
    // Si añades un archivo a src/ y olvidas cachearlo, la app fallará sin conexión
    const cached = getPrecacheUrls();
    for (const file of readdirSync(ROOT + "src")) {
        assert.ok(cached.includes("./src/" + file), `falta ./src/${file} en PRECACHE_URLS`);
    }
});

test("el service worker cachea las fuentes de fonts/", () => {
    // Sin la fuente en caché, la app sin conexión se vería con otra letra
    const cached = getPrecacheUrls();
    const fonts = readdirSync(ROOT + "fonts").filter((file) => file.endsWith(".woff2"));
    assert.ok(fonts.length > 0, "fonts/ debe contener al menos una fuente .woff2");
    for (const file of fonts) {
        assert.ok(cached.includes("./fonts/" + file), `falta ./fonts/${file} en PRECACHE_URLS`);
    }
});

test("el service worker cachea los iconos del manifest", () => {
    const cached = getPrecacheUrls();
    for (const icon of manifest.icons) {
        assert.ok(cached.includes("./" + icon.src), `falta ./${icon.src} en PRECACHE_URLS`);
    }
});
