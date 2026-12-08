// =================================
// SERVIDOR DE DESARROLLO
// Sirve los archivos del proyecto en http://localhost:3000.
// Los módulos de JavaScript (import/export) no funcionan abriendo
// index.html con doble clic: el navegador exige un servidor.
// Uso: npm start
// =================================

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = Number(process.env.PORT) || 3000;
const HOST = "127.0.0.1"; // solo accesible desde este ordenador
const ROOT = fileURLToPath(new URL("..", import.meta.url));

const CONTENT_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".webmanifest": "application/manifest+json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".ico": "image/x-icon"
};

const server = createServer(async (request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const relativePath = pathname === "/" ? "index.html" : decodeURIComponent(pathname);
    const filePath = normalize(join(ROOT, relativePath));

    // Seguridad: no servir nada fuera de la carpeta del proyecto (p. ej. "/../secreto")
    if (!filePath.startsWith(ROOT.endsWith(sep) ? ROOT : ROOT + sep)) {
        response.writeHead(403).end("Prohibido");
        return;
    }

    try {
        const content = await readFile(filePath);
        const type = CONTENT_TYPES[extname(filePath)] || "application/octet-stream";
        response.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" });
        response.end(content);
    } catch {
        response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        response.end("No encontrado");
    }
});

server.listen(PORT, HOST, () => {
    console.log(`TaskFlow disponible en http://localhost:${PORT}`);
    console.log("Pulsa Ctrl+C para detener el servidor.");
});
