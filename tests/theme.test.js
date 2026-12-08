// Tests de src/theme.js. Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { THEME_KEY, applyTheme, loadTheme, saveTheme } from "../src/theme.js";

function createFakeStorage(initial = {}) {
    const data = { ...initial };
    return {
        getItem: (key) => (key in data ? data[key] : null),
        setItem: (key, value) => {
            data[key] = String(value);
        }
    };
}

test("loadTheme devuelve 'auto' si no hay nada guardado o no hay almacenamiento", () => {
    assert.equal(loadTheme(createFakeStorage()), "auto");
    assert.equal(loadTheme(null), "auto");
});

test("loadTheme ignora valores desconocidos", () => {
    assert.equal(loadTheme(createFakeStorage({ [THEME_KEY]: "rosa" })), "auto");
});

test("saveTheme y loadTheme conservan el tema", () => {
    const storage = createFakeStorage();
    saveTheme(storage, "dark");
    assert.equal(loadTheme(storage), "dark");
});

test("loadTheme no falla si el almacenamiento lanza un error", () => {
    const broken = {
        getItem: () => {
            throw new Error("Bloqueado");
        }
    };
    assert.equal(loadTheme(broken), "auto");
});

test("applyTheme pone data-theme para claro y oscuro y lo quita en automático", () => {
    // Imitamos document.documentElement: solo necesitamos su "dataset"
    const root = { dataset: {} };

    applyTheme(root, "dark");
    assert.equal(root.dataset.theme, "dark");

    applyTheme(root, "light");
    assert.equal(root.dataset.theme, "light");

    applyTheme(root, "auto");
    assert.equal("theme" in root.dataset, false);
});
