// =================================
// GENERADOR DE ICONOS
// Dibuja los iconos de la app (fondo morado con una marca de verificación)
// y los guarda como PNG en icons/. No necesita dependencias.
// Uso: npm run icons
// =================================

import { mkdir, writeFile } from "node:fs/promises";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const OUTPUT_DIR = fileURLToPath(new URL("../icons/", import.meta.url));

const BACKGROUND = [79, 70, 229]; // #4f46e5, el color principal
const MARK = [255, 255, 255];

// Marca de verificación en un lienzo de 512 × 512: tres puntos unidos por dos trazos
const CHECK_POINTS = [
    [150, 265],
    [225, 340],
    [370, 180]
];
const STROKE_WIDTH = 48;
const SAMPLES = 4; // 4 × 4 muestras por píxel para suavizar los bordes (antialiasing)

const ICONS = [
    // rounded: esquinas redondeadas (icono normal) o fondo completo
    { file: "icon-192.png", size: 192, rounded: true },
    { file: "icon-512.png", size: 512, rounded: true },
    // "maskable": el sistema recorta el icono con su propia forma (círculo, gota...),
    // así que el fondo debe llenar todo y el dibujo quedar en la zona central
    { file: "maskable-512.png", size: 512, rounded: false },
    // iOS redondea las esquinas por su cuenta
    { file: "apple-touch-icon.png", size: 180, rounded: false }
];

// ---------- Geometría ----------

function isInsideRoundedSquare(x, y, size, radius) {
    const dx = Math.max(radius - x, 0, x - (size - radius));
    const dy = Math.max(radius - y, 0, y - (size - radius));
    return dx * dx + dy * dy <= radius * radius;
}

function distanceToSegment(px, py, [ax, ay], [bx, by]) {
    const vx = bx - ax;
    const vy = by - ay;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
    return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function isOnCheckMark(x, y) {
    for (let i = 0; i < CHECK_POINTS.length - 1; i++) {
        if (distanceToSegment(x, y, CHECK_POINTS[i], CHECK_POINTS[i + 1]) <= STROKE_WIDTH / 2) {
            return true;
        }
    }
    return false;
}

// ---------- Dibujo ----------

// Devuelve los píxeles en formato RGBA (4 bytes por píxel)
function drawIcon(size, rounded) {
    const pixels = Buffer.alloc(size * size * 4);
    const radius = rounded ? size * 0.22 : 0;
    const scale = 512 / size; // la marca está definida para 512 px

    for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
            let background = 0;
            let mark = 0;

            // Contamos cuántas muestras del píxel caen en el fondo y en la marca
            for (let sy = 0; sy < SAMPLES; sy++) {
                for (let sx = 0; sx < SAMPLES; sx++) {
                    const px = x + (sx + 0.5) / SAMPLES;
                    const py = y + (sy + 0.5) / SAMPLES;

                    if (!isInsideRoundedSquare(px, py, size, radius)) {
                        continue;
                    }

                    background++;
                    if (isOnCheckMark(px * scale, py * scale)) {
                        mark++;
                    }
                }
            }

            const total = SAMPLES * SAMPLES;
            const markShare = background === 0 ? 0 : mark / background;
            const offset = (y * size + x) * 4;

            for (let c = 0; c < 3; c++) {
                pixels[offset + c] = Math.round(
                    BACKGROUND[c] * (1 - markShare) + MARK[c] * markShare
                );
            }
            pixels[offset + 3] = Math.round((background / total) * 255);
        }
    }

    return pixels;
}

// ---------- Formato PNG ----------

// Tabla para calcular el CRC32, la suma de control que exige cada bloque PNG
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) {
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    return c >>> 0;
});

function crc32(buffer) {
    let crc = 0xffffffff;
    for (const byte of buffer) {
        crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
}

// Un PNG es una firma seguida de bloques: longitud, tipo, datos y CRC
function chunk(type, data) {
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(size, pixels) {
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0); // ancho
    header.writeUInt32BE(size, 4); // alto
    header[8] = 8; // 8 bits por canal
    header[9] = 6; // color RGBA
    // compresión, filtro y entrelazado: 0 (los valores estándar)

    // Cada fila empieza con un byte de filtro (0 = sin filtro)
    const rows = [];
    for (let y = 0; y < size; y++) {
        rows.push(Buffer.from([0]), pixels.subarray(y * size * 4, (y + 1) * size * 4));
    }

    return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), // firma PNG
        chunk("IHDR", header),
        chunk("IDAT", deflateSync(Buffer.concat(rows))),
        chunk("IEND", Buffer.alloc(0))
    ]);
}

// ---------- Programa ----------

await mkdir(OUTPUT_DIR, { recursive: true });

for (const { file, size, rounded } of ICONS) {
    await writeFile(OUTPUT_DIR + file, encodePng(size, drawIcon(size, rounded)));
    console.log(`icons/${file} (${size} × ${size})`);
}
