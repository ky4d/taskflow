// =================================
// TAREAS
// Funciones puras: reciben la lista de tareas y devuelven una lista NUEVA,
// sin modificar la original ni tocar la página. Así son fáciles de probar.
// =================================

import { isDateString } from "./dates.js";

// Valores de prioridad permitidos y el texto que se muestra para cada uno
export const PRIORITY_LABELS = {
    alta: "Alta",
    media: "Media",
    baja: "Baja"
};

export const DEFAULT_PRIORITY = "media";

// Cada filtro es una función que decide si una tarea se muestra
export const FILTERS = {
    all: () => true,
    pending: (task) => !task.completed,
    completed: (task) => task.completed
};

export function isPriority(value) {
    return Object.keys(PRIORITY_LABELS).includes(value);
}

export function isFilter(value) {
    return Object.keys(FILTERS).includes(value);
}

// crypto.randomUUID() solo existe en contextos seguros (https o localhost).
// Si no está disponible, generamos un id a partir de la hora y un número aleatorio.
export function createId(cryptoApi = globalThis.crypto) {
    if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
        return cryptoApi.randomUUID();
    }

    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// Limpia los campos editables: texto sin espacios sobrantes,
// prioridad válida (o la de por defecto) y fecha válida (o ninguna).
function sanitizeFields({ text, priority, dueDate }) {
    return {
        text: typeof text === "string" ? text.trim() : "",
        priority: isPriority(priority) ? priority : DEFAULT_PRIORITY,
        dueDate: isDateString(dueDate) ? dueDate : ""
    };
}

// Crea una tarea nueva. Devuelve null si el texto está vacío.
export function createTask(fields, id = createId()) {
    const clean = sanitizeFields(fields);

    if (clean.text === "") {
        return null;
    }

    return { id, completed: false, ...clean };
}

// Convierte lo que haya en el almacenamiento en una lista de tareas válida.
// Descarta lo que no tenga forma de tarea y completa lo que falte
// (por ejemplo, las tareas antiguas sin prioridad ni fecha).
export function normalizeTasks(data) {
    if (!Array.isArray(data)) {
        return [];
    }

    return data
        .filter((item) => item !== null && typeof item === "object")
        .map((item) => ({
            id: typeof item.id === "string" && item.id !== "" ? item.id : createId(),
            completed: item.completed === true,
            ...sanitizeFields(item)
        }))
        .filter((task) => task.text !== "");
}

export function addTask(tasks, task) {
    return [...tasks, task];
}

export function toggleTask(tasks, id) {
    return tasks.map((task) => (task.id === id ? { ...task, completed: !task.completed } : task));
}

// Cambia el texto, la prioridad y la fecha de una tarea.
// Si el texto nuevo está vacío, la lista se devuelve sin cambios.
export function updateTask(tasks, id, fields) {
    const clean = sanitizeFields(fields);

    if (clean.text === "") {
        return tasks;
    }

    return tasks.map((task) => (task.id === id ? { ...task, ...clean } : task));
}

// Devuelve la lista sin la tarea, la tarea eliminada y la posición que ocupaba
// (para poder deshacer). Si no existe, removed es null.
export function removeTask(tasks, id) {
    const index = tasks.findIndex((task) => task.id === id);

    if (index === -1) {
        return { tasks, removed: null, index: -1 };
    }

    return {
        tasks: tasks.filter((task) => task.id !== id),
        removed: tasks[index],
        index
    };
}

// Inserta una tarea en una posición (se usa para deshacer una eliminación)
export function insertTask(tasks, task, index) {
    const position = Math.min(Math.max(index, 0), tasks.length);
    return [...tasks.slice(0, position), task, ...tasks.slice(position)];
}

export function filterTasks(tasks, filter) {
    return tasks.filter(FILTERS[filter] || FILTERS.all);
}

export function countPending(tasks) {
    return tasks.filter(FILTERS.pending).length;
}
