// Tests de src/storage.js. Ejecutar con: npm test
import { test } from "node:test";
import assert from "node:assert/strict";

import { STORAGE_KEY, loadTasks, saveTasks } from "../src/storage.js";

// Almacenamiento falso que imita a localStorage, guardando en memoria
function createFakeStorage(initial = {}) {
    const data = { ...initial };
    return {
        getItem: (key) => (key in data ? data[key] : null),
        setItem: (key, value) => {
            data[key] = String(value);
        },
        data
    };
}

test("loadTasks devuelve una lista vacía si no hay nada guardado", () => {
    assert.deepEqual(loadTasks(createFakeStorage()), []);
});

test("loadTasks devuelve una lista vacía si no hay almacenamiento", () => {
    assert.deepEqual(loadTasks(null), []);
});

test("saveTasks y loadTasks conservan las tareas", () => {
    const storage = createFakeStorage();
    const tasks = [
        {
            id: "a",
            text: "Leer",
            completed: true,
            priority: "alta",
            dueDate: "2026-12-20",
            category: "estudios"
        }
    ];

    assert.equal(saveTasks(storage, tasks), true);
    assert.deepEqual(loadTasks(storage), tasks);
});

test("loadTasks no falla con JSON roto", (t) => {
    // Silenciamos console.error durante este test y comprobamos que se llamó
    const consoleError = t.mock.method(console, "error", () => {});
    const storage = createFakeStorage({ [STORAGE_KEY]: "{roto" });

    assert.deepEqual(loadTasks(storage), []);
    assert.equal(consoleError.mock.callCount(), 1);
});

test("saveTasks devuelve false si el almacenamiento falla", (t) => {
    t.mock.method(console, "error", () => {});
    const brokenStorage = {
        setItem: () => {
            throw new Error("Almacenamiento lleno");
        }
    };

    assert.equal(saveTasks(brokenStorage, []), false);
});
