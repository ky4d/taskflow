// Tests de src/tasks.js. Ejecutar con: npm test
import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
    DEFAULT_VIEW,
    addTask,
    countPending,
    createId,
    createTask,
    filterTasks,
    getVisibleTasks,
    hasActiveView,
    insertTask,
    isCategoryFilter,
    isFilter,
    matchesSearch,
    moveTask,
    normalizeTasks,
    normalizeText,
    removeTask,
    toggleTask,
    updateTask
} from "../src/tasks.js";

// Lista de ejemplo que reutilizan varios tests
function sampleTasks() {
    return [
        {
            id: "a",
            text: "Comprar pan",
            completed: false,
            priority: "media",
            dueDate: "",
            category: "hogar"
        },
        {
            id: "b",
            text: "Llamar al banco",
            completed: true,
            priority: "alta",
            dueDate: "",
            category: ""
        },
        {
            id: "c",
            text: "Estudiar comunicación",
            completed: false,
            priority: "baja",
            dueDate: "2026-12-20",
            category: "estudios"
        }
    ];
}

// Ids de una lista, para comparar órdenes de forma legible
const ids = (tasks) => tasks.map((task) => task.id);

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
        const task = createTask(
            { text: "  Leer  ", priority: "alta", dueDate: "2026-12-20", category: "estudios" },
            "x"
        );
        assert.deepEqual(task, {
            id: "x",
            completed: false,
            text: "Leer",
            priority: "alta",
            dueDate: "2026-12-20",
            category: "estudios"
        });
    });

    test("devuelve null si el texto está vacío o solo tiene espacios", () => {
        assert.equal(createTask({ text: "   " }), null);
        assert.equal(createTask({ text: "" }), null);
    });

    test("corrige una prioridad, una fecha o una categoría inválidas", () => {
        const task = createTask(
            { text: "Algo", priority: "urgente", dueDate: "mañana", category: "ocio" },
            "x"
        );
        assert.equal(task.priority, "media");
        assert.equal(task.dueDate, "");
        assert.equal(task.category, "");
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
            dueDate: "",
            category: "" // las tareas anteriores a la fase 4 quedan sin categoría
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
        const filtered = (filter) => ids(filterTasks(sampleTasks(), filter));

        assert.deepEqual(filtered("all"), ["a", "b", "c"]);
        assert.deepEqual(filtered("pending"), ["a", "c"]);
        assert.deepEqual(filtered("completed"), ["b"]);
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

describe("moveTask", () => {
    test("mueve una tarea antes de otra", () => {
        assert.deepEqual(ids(moveTask(sampleTasks(), "c", "a", "before")), ["c", "a", "b"]);
    });

    test("mueve una tarea después de otra", () => {
        assert.deepEqual(ids(moveTask(sampleTasks(), "a", "c", "after")), ["b", "c", "a"]);
    });

    test("funciona con vecinas que no están juntas (lista filtrada)", () => {
        // Con el filtro "Pendientes" solo se ven a y c; subir c la deja antes de a
        assert.deepEqual(ids(moveTask(sampleTasks(), "c", "a", "before")), ["c", "a", "b"]);
        // Bajar a por debajo de c la deja después de c, saltando b (oculta)
        assert.deepEqual(ids(moveTask(sampleTasks(), "a", "c", "after")), ["b", "c", "a"]);
    });

    test("no cambia nada con ids inexistentes o iguales", () => {
        const tasks = sampleTasks();
        assert.equal(moveTask(tasks, "zzz", "a", "before"), tasks);
        assert.equal(moveTask(tasks, "a", "zzz", "before"), tasks);
        assert.equal(moveTask(tasks, "a", "a", "after"), tasks);
    });

    test("no modifica la lista original", () => {
        const tasks = sampleTasks();
        moveTask(tasks, "c", "a", "before");
        assert.deepEqual(ids(tasks), ["a", "b", "c"]);
    });
});

describe("búsqueda", () => {
    test("normalizeText quita tildes y mayúsculas", () => {
        assert.equal(normalizeText("Comunicación ÁRBOL"), "comunicacion arbol");
    });

    test("encuentra sin importar mayúsculas ni tildes", () => {
        const [, , task] = sampleTasks();
        assert.equal(matchesSearch(task, "COMUNICACION"), true);
        assert.equal(matchesSearch(task, "comunicación"), true);
    });

    test("exige todas las palabras, en cualquier orden", () => {
        const [task] = sampleTasks();
        assert.equal(matchesSearch(task, "pan comprar"), true);
        assert.equal(matchesSearch(task, "pan leche"), false);
    });

    test("busca también en el nombre de la categoría", () => {
        const [task] = sampleTasks();
        assert.equal(matchesSearch(task, "hogar"), true);
    });

    test("una búsqueda vacía coincide con todo", () => {
        const [task] = sampleTasks();
        assert.equal(matchesSearch(task, ""), true);
        assert.equal(matchesSearch(task, "   "), true);
    });
});

describe("vista combinada", () => {
    const visible = (view) => ids(getVisibleTasks(sampleTasks(), { ...DEFAULT_VIEW, ...view }));

    test("sin filtros se ven todas", () => {
        assert.deepEqual(visible({}), ["a", "b", "c"]);
    });

    test("filtra por categoría y por sin categoría", () => {
        assert.deepEqual(visible({ category: "hogar" }), ["a"]);
        assert.deepEqual(visible({ category: "none" }), ["b"]);
        assert.deepEqual(visible({ category: "trabajo" }), []);
    });

    test("combina estado, categoría y búsqueda", () => {
        assert.deepEqual(visible({ filter: "pending", search: "estudiar" }), ["c"]);
        assert.deepEqual(visible({ filter: "completed", category: "hogar" }), []);
    });

    test("isCategoryFilter acepta all, none y las categorías", () => {
        assert.equal(isCategoryFilter("all"), true);
        assert.equal(isCategoryFilter("none"), true);
        assert.equal(isCategoryFilter("trabajo"), true);
        assert.equal(isCategoryFilter("ocio"), false);
    });

    test("hasActiveView detecta si algo restringe la lista", () => {
        assert.equal(hasActiveView(DEFAULT_VIEW), false);
        assert.equal(hasActiveView({ ...DEFAULT_VIEW, search: "  " }), false);
        assert.equal(hasActiveView({ ...DEFAULT_VIEW, search: "pan" }), true);
        assert.equal(hasActiveView({ ...DEFAULT_VIEW, category: "hogar" }), true);
    });
});
