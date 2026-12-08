// Tests de src/dates.js. Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { formatDate, getDueStatus, isDateString, toDateString } from "../src/dates.js";

// Fijamos "hoy" para que los tests den siempre el mismo resultado
const NOW = new Date(2026, 11, 8, 10, 30); // 8 de diciembre de 2026 (los meses empiezan en 0)

test("isDateString acepta solo el formato AAAA-MM-DD", () => {
    assert.equal(isDateString("2026-12-08"), true);
    assert.equal(isDateString("08/12/2026"), false);
    assert.equal(isDateString("mañana"), false);
    assert.equal(isDateString(""), false);
    assert.equal(isDateString(null), false);
});

test("toDateString usa la fecha local y rellena con ceros", () => {
    assert.equal(toDateString(new Date(2026, 0, 5)), "2026-01-05");
});

test("toDateString no cambia de día a última hora de la noche", () => {
    // Con toISOString() (hora UTC) esto podría dar el día siguiente
    assert.equal(toDateString(new Date(2026, 11, 8, 23, 59)), "2026-12-08");
});

test("formatDate omite el año si es el actual y lo muestra si no", () => {
    assert.match(formatDate("2026-12-15", NOW), /^15 dic/);
    assert.doesNotMatch(formatDate("2026-12-15", NOW), /2026/);
    assert.match(formatDate("2027-01-03", NOW), /2027/);
});

test("getDueStatus distingue vencida, hoy y futura", () => {
    assert.equal(getDueStatus("2026-12-07", NOW), "overdue");
    assert.equal(getDueStatus("2026-12-08", NOW), "today");
    assert.equal(getDueStatus("2026-12-09", NOW), "upcoming");
});

test("getDueStatus devuelve null si no hay fecha", () => {
    assert.equal(getDueStatus("", NOW), null);
});
