// =================================
// APLICACIÓN
// Punto de entrada: guarda el estado, responde a los eventos
// y usa los demás módulos para cambiar los datos y dibujar la página.
// =================================

import {
    FILTERS,
    addTask,
    createTask,
    filterTasks,
    insertTask,
    isFilter,
    removeTask,
    toggleTask,
    updateTask
} from "./tasks.js";
import { loadTasks, saveTasks } from "./storage.js";
import {
    focusEditInput,
    focusTaskButton,
    hideToast,
    renderApp,
    restoreFocus,
    showToast
} from "./ui.js";

const UNDO_TIME = 5000; // milisegundos que se muestra el aviso de deshacer

// ---------- Elementos de la página ----------

const elements = {
    form: document.getElementById("task-form"),
    input: document.getElementById("task-input"),
    priority: document.getElementById("task-priority"),
    dueDate: document.getElementById("task-due"),
    list: document.getElementById("tasks"),
    counter: document.getElementById("task-counter"),
    emptyState: document.getElementById("empty-state"),
    filters: document.getElementById("filters"),
    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toast-message"),
    undoButton: document.getElementById("undo-button")
};

// ---------- Estado ----------

// Acceder a localStorage puede lanzar un error si el navegador lo bloquea
function getStorage() {
    try {
        return window.localStorage;
    } catch (error) {
        console.error("El almacenamiento no está disponible:", error);
        return null;
    }
}

const storage = getStorage();

const state = {
    tasks: loadTasks(storage),
    filter: "all",
    editingId: null // id de la tarea que se está editando (o null)
};

let lastDeleted = null; // { task, index } de la última tarea eliminada
let undoTimer = null;

// Todo cambio de tareas pasa por aquí: actualiza el estado y lo guarda
function setTasks(tasks) {
    state.tasks = tasks;
    saveTasks(storage, tasks);
}

function render() {
    renderApp(elements, state);
}

function getVisibleIndex(taskId) {
    return filterTasks(state.tasks, state.filter).findIndex((task) => task.id === taskId);
}

// ---------- Acciones ----------

function handleAdd() {
    const task = createTask({
        text: elements.input.value,
        priority: elements.priority.value,
        dueDate: elements.dueDate.value
    });

    if (!task) {
        return;
    }

    state.editingId = null;
    setTasks(addTask(state.tasks, task));

    // Si el filtro actual ocultaría la tarea nueva, mostramos todas
    if (!FILTERS[state.filter](task)) {
        state.filter = "all";
    }

    render();
    elements.form.reset(); // vuelve a dejar el formulario con sus valores iniciales
    elements.input.focus();
}

function handleToggle(taskId) {
    const previousIndex = getVisibleIndex(taskId);

    state.editingId = null;
    setTasks(toggleTask(state.tasks, taskId));
    render();
    restoreFocus(elements.list, elements.input, taskId, "toggle", previousIndex);
}

function handleStartEdit(taskId) {
    state.editingId = taskId;
    render();
    focusEditInput(elements.list);
}

function handleSaveEdit(form) {
    const data = new FormData(form);
    const textInput = form.querySelector(".edit-text");

    if (String(data.get("text")).trim() === "") {
        // Mensaje nativo del navegador junto al campo
        textInput.setCustomValidity("Escribe el texto de la tarea.");
        textInput.reportValidity();
        return;
    }

    const taskId = state.editingId;
    state.editingId = null;
    setTasks(
        updateTask(state.tasks, taskId, {
            text: data.get("text"),
            priority: data.get("priority"),
            dueDate: data.get("dueDate")
        })
    );
    render();
    focusTaskButton(elements.list, taskId, "edit");
}

function handleCancelEdit() {
    const taskId = state.editingId;
    state.editingId = null;
    render();
    focusTaskButton(elements.list, taskId, "edit");
}

function handleDelete(taskId) {
    const previousIndex = getVisibleIndex(taskId);
    const result = removeTask(state.tasks, taskId);

    if (!result.removed) {
        return;
    }

    state.editingId = null;
    setTasks(result.tasks);
    render();
    restoreFocus(elements.list, elements.input, taskId, "delete", previousIndex);

    showUndo(result.removed, result.index);
}

function handleFilter(filter) {
    if (!isFilter(filter)) {
        return;
    }

    state.filter = filter;
    state.editingId = null;
    render();
}

// ---------- Deshacer eliminación ----------

function showUndo(task, index) {
    lastDeleted = { task, index };
    showToast(elements, 'Tarea eliminada: "' + task.text + '"');

    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, UNDO_TIME);
}

function hideUndo() {
    clearTimeout(undoTimer);
    hideToast(elements);
    lastDeleted = null;
}

function handleUndo() {
    if (!lastDeleted) {
        return;
    }

    const { task, index } = lastDeleted;
    state.editingId = null;
    setTasks(insertTask(state.tasks, task, index));
    render();
    hideUndo();

    if (!focusTaskButton(elements.list, task.id, "delete")) {
        elements.input.focus();
    }
}

// ---------- Eventos ----------

// El evento "submit" del formulario cubre el clic en el botón y la tecla Enter.
elements.form.addEventListener("submit", (event) => {
    event.preventDefault(); // evita que la página se recargue
    handleAdd();
});

// Delegación de eventos: un solo listener para todos los botones de la lista.
// closest() sube por el árbol hasta encontrar el botón y su tarea.
elements.list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");

    if (!button) {
        return;
    }

    const taskId = button.closest("li").dataset.id;

    switch (button.dataset.action) {
        case "toggle":
            handleToggle(taskId);
            break;
        case "edit":
            handleStartEdit(taskId);
            break;
        case "delete":
            handleDelete(taskId);
            break;
        case "cancel":
            handleCancelEdit();
            break;
    }
});

// El evento "submit" también sube hasta la lista desde el formulario de edición
elements.list.addEventListener("submit", (event) => {
    if (event.target.matches(".edit-form")) {
        event.preventDefault();
        handleSaveEdit(event.target);
    }
});

// Escape cancela la edición
elements.list.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && event.target.closest(".edit-form")) {
        handleCancelEdit();
    }
});

// Al volver a escribir en el texto de edición, quitamos el mensaje de error
elements.list.addEventListener("input", (event) => {
    if (event.target.matches(".edit-text")) {
        event.target.setCustomValidity("");
    }
});

elements.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");

    if (button) {
        handleFilter(button.dataset.filter);
    }
});

elements.undoButton.addEventListener("click", handleUndo);

// ---------- Inicio ----------

render();
