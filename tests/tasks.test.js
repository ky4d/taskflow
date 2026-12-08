// Tests de src/tasks.js. Ejecutar con: npm test
import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
    addTask,
    countPending,
    createId,
    createTask,
    filterTasks,
    insertTask,
    isFilter,
    normalizeTasks,
    removeTask,
    toggleTask,
    updateTask
} from "../src/tasks.js";

// Lista de ejemplo que reutilizan varios tests
function sampleTasks() {
    return [
        { id: "a", text: "Comprar pan", completed: false, priority: "media", dueDate: "" },
        { id: "b", text: "Llamar al banco", completed: true, priority: "alta", dueDate: "" },
        { id: "c", text: "Estudiar", completed: false, priority: "baja", dueDate: "2026-12-20" }
    ];
}

describe("createId", () => {
    test("usa crypto.randomUUID cuando existe", () => {
        const fakeCrypto = { randomUUID: () => "uuid-de-prueba" };
        assert.equal(createId(fakeCrypto), "uuid-de-prueba");
    });

    test("genera un id alternativo cuando no existe", () => {
        const id = createId({});
        assert.equal(typeof id, "string");
        assert.ok(id.length > 5);
        assert.notEqual(createId({}), id); // dos ids seguidos son distintos
    });
});

describe("createTask", () => {
    test("crea una tarea limpia", () => {
        const task = createTask({ text: "  Leer  ", priority: "alta", dueDate: "2026-12-20" }, "x");
        assert.deepEqual(task, {
            id: "x",
            completed: false,
            text: "Leer",
            priority: "alta",
            dueDate: "2026-12-20"
        });
    });

    test("devuelve null si el texto está vacío o solo tiene espacios", () => {
        assert.equal(createTask({ text: "   " }), null);
        assert.equal(createTask({ text: "" }), null);
    });

    test("corrige una prioridad o una fecha inválidas", () => {
        const task = createTask({ text: "Algo", priority: "urgente", dueDate: "mañana" }, "x");
        assert.equal(task.priority, "media");
        assert.equal(task.dueDate, "");
    });
});

describe("normalizeTasks", () => {
    test("devuelve una lista vacía si los datos no son una lista", () => {
        assert.deepEqual(normalizeTasks(null), []);
        assert.deepEqual(normalizeTasks({}), []);
        assert.deepEqual(normalizeTasks("texto"), []);
    });

    test("descarta elementos inválidos y completa los campos que faltan", () => {
        const result = normalizeTasks([
            { id: "a", text: " Antigua ", completed: false }, // formato de la fase 1
            5,
            null,
            { text: "" },
            { id: "b", text: "Rara", completed: "sí", priority: "urgente" }
        ]);

        assert.equal(result.length, 2);
        assert.deepEqual(result[0], {
            id: "a",
            text: "Antigua",
            completed: false,
            priority: "media",
            dueDate: ""
        });
        assert.equal(result[1].completed, false); // "sí" no es true
        assert.equal(result[1].priority, "media");
    });

    test("crea un id si falta", () => {
        const [task] = normalizeTasks([{ text: "Sin id" }]);
        assert.equal(typeof task.id, "string");
        assert.ok(task.id.length > 0);
    });
});

describe("operaciones sobre la lista", () => {
    test("addTask añade al final sin modificar la lista original", () => {
        const tasks = sampleTasks();
        const result = addTask(tasks, { id: "d", text: "Nueva" });

        assert.equal(result.length, 4);
        assert.equal(result[3].id, "d");
        assert.equal(tasks.length, 3); // la original sigue igual
    });

    test("toggleTask cambia solo la tarea indicada", () => {
        const tasks = sampleTasks();
        const result = toggleTask(tasks, "a");

        assert.equal(result[0].completed, true);
        assert.equal(result[1].completed, true);
        assert.equal(tasks[0].completed, false); // la original sigue igual
    });

    test("updateTask cambia texto, prioridad y fecha", () => {
        const result = updateTask(sampleTasks(), "a", {
            text: " Comprar pan integral ",
            priority: "alta",
            dueDate: "2026-12-10"
        });

        assert.equal(result[0].text, "Comprar pan integral");
        assert.equal(result[0].priority, "alta");
        assert.equal(result[0].dueDate, "2026-12-10");
        assert.equal(result[0].completed, false); // lo que no se edita se mantiene
    });

    test("updateTask no hace nada si el texto nuevo está vacío", () => {
        const tasks = sampleTasks();
        assert.equal(updateTask(tasks, "a", { text: "  " }), tasks);
    });

    test("removeTask devuelve la tarea eliminada y su posición", () => {
        const { tasks, removed, index } = removeTask(sampleTasks(), "b");

        assert.deepEqual(
            tasks.map((task) => task.id),
            ["a", "c"]
        );
        assert.equal(removed.id, "b");
        assert.equal(index, 1);
    });

    test("removeTask con un id inexistente no cambia nada", () => {
        const original = sampleTasks();
        const result = removeTask(original, "zzz");

        assert.equal(result.tasks, original);
        assert.equal(result.removed, null);
    });

    test("eliminar y volver a insertar deja la lista como estaba (deshacer)", () => {
        const original = sampleTasks();
        const { tasks, removed, index } = removeTask(original, "b");

        assert.deepEqual(insertTask(tasks, removed, index), original);
    });

    test("insertTask ajusta posiciones fuera de rango", () => {
        const task = { id: "z", text: "Z" };
        assert.equal(insertTask(sampleTasks(), task, 99).at(-1).id, "z");
        assert.equal(insertTask(sampleTasks(), task, -5)[0].id, "z");
    });
});

describe("filtros y contador", () => {
    test("filterTasks aplica cada filtro", () => {
        const ids = (filter) => filterTasks(sampleTasks(), filter).map((task) => task.id);

        assert.deepEqual(ids("all"), ["a", "b", "c"]);
        assert.deepEqual(ids("pending"), ["a", "c"]);
        assert.deepEqual(ids("completed"), ["b"]);
    });

    test("filterTasks con un filtro desconocido muestra todas", () => {
        assert.equal(filterTasks(sampleTasks(), "inventado").length, 3);
    });

    test("isFilter reconoce solo los filtros existentes", () => {
        assert.equal(isFilter("pending"), true);
        assert.equal(isFilter("constructor"), false);
    });

    test("countPending cuenta las tareas sin completar", () => {
        assert.equal(countPending(sampleTasks()), 2);
        assert.equal(countPending([]), 0);
    });
});
