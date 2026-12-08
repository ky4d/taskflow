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

// Categorías disponibles. Una tarea sin categoría tiene category: ""
export const CATEGORY_LABELS = {
    trabajo: "Trabajo",
    personal: "Personal",
    estudios: "Estudios",
    hogar: "Hogar"
};

// Valores especiales del filtro de categoría
export const ALL_CATEGORIES = "all";
export const NO_CATEGORY = "none";

// Lo que el usuario está viendo: filtro de estado, de categoría y búsqueda
export const DEFAULT_VIEW = { filter: "all", category: ALL_CATEGORIES, search: "" };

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

export function isCategory(value) {
    return Object.keys(CATEGORY_LABELS).includes(value);
}

// Valores válidos para el filtro de categoría: "all", "none" o una categoría
export function isCategoryFilter(value) {
    return value === ALL_CATEGORIES || value === NO_CATEGORY || isCategory(value);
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
// prioridad válida (o la de por defecto), fecha válida (o ninguna)
// y categoría válida (o ninguna).
function sanitizeFields({ text, priority, dueDate, category }) {
    return {
        text: typeof text === "string" ? text.trim() : "",
        priority: isPriority(priority) ? priority : DEFAULT_PRIORITY,
        dueDate: isDateString(dueDate) ? dueDate : "",
        category: isCategory(category) ? category : ""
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
// (por ejemplo, las tareas antiguas sin prioridad, fecha o categoría).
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

// Cambia el texto, la prioridad, la fecha y la categoría de una tarea.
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

// Mueve una tarea justo antes o justo después de otra.
// Se usa al reordenar: funciona aunque haya filtros y solo se vea parte de la lista,
// porque se coloca junto a la tarea vecina que el usuario está viendo.
export function moveTask(tasks, id, targetId, position) {
    const task = tasks.find((item) => item.id === id);

    if (!task || id === targetId || !tasks.some((item) => item.id === targetId)) {
        return tasks;
    }

    const rest = tasks.filter((item) => item.id !== id);
    const targetIndex = rest.findIndex((item) => item.id === targetId);
    const index = position === "after" ? targetIndex + 1 : targetIndex;

    return insertTask(rest, task, index);
}

export function filterTasks(tasks, filter) {
    return tasks.filter(FILTERS[filter] || FILTERS.all);
}

export function countPending(tasks) {
    return tasks.filter(FILTERS.pending).length;
}

// ---------- Búsqueda ----------

// Minúsculas y sin tildes: así "Comunicacion" encuentra "comunicación".
// normalize("NFD") separa cada letra de su tilde y luego quitamos las tildes.
export function normalizeText(text) {
    return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Una tarea coincide si contiene TODAS las palabras buscadas, en cualquier orden,
// en su texto o en el nombre de su categoría.
export function matchesSearch(task, search) {
    const words = normalizeText(search).split(/\s+/).filter(Boolean);
    const haystack = normalizeText(task.text + " " + (CATEGORY_LABELS[task.category] || ""));

    return words.every((word) => haystack.includes(word));
}

function matchesCategory(task, category) {
    if (category === ALL_CATEGORIES) {
        return true;
    }

    if (category === NO_CATEGORY) {
        return task.category === "";
    }

    return task.category === category;
}

// ---------- Vista: los tres filtros a la vez ----------

export function isTaskVisible(task, view) {
    return (
        (FILTERS[view.filter] || FILTERS.all)(task) &&
        matchesCategory(task, view.category) &&
        matchesSearch(task, view.search)
    );
}

export function getVisibleTasks(tasks, view) {
    return tasks.filter((task) => isTaskVisible(task, view));
}

// ¿El usuario ha restringido lo que ve (además del filtro de estado)?
export function hasActiveView(view) {
    return (
        view.filter !== DEFAULT_VIEW.filter ||
        view.category !== DEFAULT_VIEW.category ||
        view.search.trim() !== ""
    );
}
