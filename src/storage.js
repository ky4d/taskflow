// =================================
// ALMACENAMIENTO
// Recibe el almacenamiento como parámetro (normalmente localStorage).
// En los tests le pasamos uno falso para no depender del navegador.
// =================================

import { normalizeTasks } from "./tasks.js";

export const STORAGE_KEY = "taskflow-tasks";

export function loadTasks(storage) {
    if (!storage) {
        return [];
    }

    try {
        return normalizeTasks(JSON.parse(storage.getItem(STORAGE_KEY)));
    } catch (error) {
        console.error("No se pudieron cargar las tareas:", error);
        return [];
    }
}

// Devuelve true si se guardó y false si no fue posible
export function saveTasks(storage, tasks) {
    if (!storage) {
        return false;
    }

    try {
        storage.setItem(STORAGE_KEY, JSON.stringify(tasks));
        return true;
    } catch (error) {
        // Puede fallar si el almacenamiento está lleno o bloqueado
        console.error("No se pudieron guardar las tareas:", error);
        return false;
    }
}
