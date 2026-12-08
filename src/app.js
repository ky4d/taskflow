// =================================
// APLICACIÓN
// Punto de entrada: guarda el estado, responde a los eventos
// y usa los demás módulos para cambiar los datos y dibujar la página.
// =================================

import {
    DEFAULT_VIEW,
    addTask,
    createTask,
    getVisibleTasks,
    insertTask,
    isCategoryFilter,
    isFilter,
    isTaskVisible,
    moveTask,
    removeTask,
    toggleTask,
    updateTask
} from "./tasks.js";
import { loadTasks, saveTasks } from "./storage.js";
import { applyTheme, isTheme, loadTheme, saveTheme } from "./theme.js";
import { registerServiceWorker, setupInstallButton, setupOfflineBanner } from "./pwa.js";
import {
    announce,
    focusEditInput,
    focusTaskButton,
    hideToast,
    markTask,
    renderApp,
    restoreFocus,
    showToast
} from "./ui.js";

const UNDO_TIME = 5000; // milisegundos que se muestra el aviso de deshacer
const AUTOSCROLL_MARGIN = 60; // px desde el borde de la ventana para desplazar al arrastrar

// ---------- Elementos de la página ----------

const elements = {
    themeSelect: document.getElementById("theme-select"),
    installButton: document.getElementById("install-button"),
    offlineBanner: document.getElementById("offline-banner"),
    form: document.getElementById("task-form"),
    input: document.getElementById("task-input"),
    priority: document.getElementById("task-priority"),
    category: document.getElementById("task-category"),
    dueDate: document.getElementById("task-due"),
    search: document.getElementById("search-input"),
    categoryFilter: document.getElementById("category-filter"),
    filters: document.getElementById("filters"),
    list: document.getElementById("tasks"),
    counter: document.getElementById("task-counter"),
    emptyState: document.getElementById("empty-state"),
    emptyTitle: document.getElementById("empty-title"),
    emptyMessage: document.getElementById("empty-message"),
    clearViewButton: document.getElementById("clear-view-button"),
    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toast-message"),
    undoButton: document.getElementById("undo-button"),
    announcer: document.getElementById("announcer")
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
    view: { ...DEFAULT_VIEW }, // filtro de estado, de categoría y búsqueda
    editingId: null // id de la tarea que se está editando (o null)
};

let lastDeleted = null; // { task, index } de la última tarea eliminada
let undoTimer = null;
let drag = null; // datos del arrastre en curso (o null)

// Todo cambio de tareas pasa por aquí: actualiza el estado y lo guarda
function setTasks(tasks) {
    state.tasks = tasks;
    saveTasks(storage, tasks);
}

// Todo cambio de lo que se ve pasa por aquí
function setView(changes) {
    state.view = { ...state.view, ...changes };
    state.editingId = null;
    render();
}

function render() {
    renderApp(elements, state);
}

function getVisibleIndex(taskId) {
    return getVisibleTasks(state.tasks, state.view).findIndex((task) => task.id === taskId);
}

// ---------- Tema ----------

function initTheme() {
    const theme = loadTheme(storage);
    elements.themeSelect.value = theme;
    applyTheme(document.documentElement, theme);
}

function handleThemeChange(theme) {
    if (!isTheme(theme)) {
        return;
    }

    applyTheme(document.documentElement, theme);
    saveTheme(storage, theme);
}

// ---------- Acciones sobre tareas ----------

function handleAdd() {
    const task = createTask({
        text: elements.input.value,
        priority: elements.priority.value,
        category: elements.category.value,
        dueDate: elements.dueDate.value
    });

    if (!task) {
        return;
    }

    state.editingId = null;
    setTasks(addTask(state.tasks, task));

    // Si los filtros o la búsqueda ocultarían la tarea nueva, los quitamos
    if (!isTaskVisible(task, state.view)) {
        state.view = { ...DEFAULT_VIEW };
    }

    render();
    markTask(elements.list, task.id, "is-new");
    elements.form.reset(); // vuelve a dejar el formulario con sus valores iniciales
    elements.input.focus();
}

function handleToggle(taskId) {
    const previousIndex = getVisibleIndex(taskId);

    state.editingId = null;
    setTasks(toggleTask(state.tasks, taskId));
    render();

    if (state.tasks.find((task) => task.id === taskId)?.completed) {
        markTask(elements.list, taskId, "just-completed");
    }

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
    const previousIndex = getVisibleIndex(taskId);
    state.editingId = null;
    setTasks(
        updateTask(state.tasks, taskId, {
            text: data.get("text"),
            priority: data.get("priority"),
            category: data.get("category"),
            dueDate: data.get("dueDate")
        })
    );
    render();
    // Al cambiar la categoría o el texto, la tarea puede dejar de verse
    restoreFocus(elements.list, elements.input, taskId, "edit", previousIndex);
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

// ---------- Vista: filtros y búsqueda ----------

function handleFilter(filter) {
    if (isFilter(filter)) {
        setView({ filter });
    }
}

function handleCategoryFilter(category) {
    if (isCategoryFilter(category)) {
        setView({ category });
    }
}

function handleClearView() {
    setView({ ...DEFAULT_VIEW });
    elements.search.focus();
}

// ---------- Reordenar ----------

function announcePosition(taskId) {
    const visible = getVisibleTasks(state.tasks, state.view);
    const index = visible.findIndex((task) => task.id === taskId);

    if (index !== -1) {
        announce(
            elements,
            "«" +
                visible[index].text +
                "» movida a la posición " +
                (index + 1) +
                " de " +
                visible.length +
                "."
        );
    }
}

// Con el teclado: mueve la tarea por encima o por debajo de su vecina visible
function handleKeyboardMove(taskId, direction) {
    const visible = getVisibleTasks(state.tasks, state.view);
    const index = visible.findIndex((task) => task.id === taskId);
    const target = visible[direction === "up" ? index - 1 : index + 1];

    if (index === -1) {
        return;
    }

    if (!target) {
        announce(elements, direction === "up" ? "Ya es la primera." : "Ya es la última.");
        return;
    }

    state.editingId = null;
    setTasks(moveTask(state.tasks, taskId, target.id, direction === "up" ? "before" : "after"));
    render();
    focusTaskButton(elements.list, taskId, "move");
    announcePosition(taskId);
}

// Con ratón o dedo: usamos Pointer Events, que funcionan igual con ambos.
// Mientras se arrastra solo movemos el <li> en la página; al soltar
// guardamos el nuevo orden y volvemos a dibujar desde el estado.
function startDrag(event, handle) {
    const item = handle.closest("li");

    drag = {
        id: item.dataset.id,
        item,
        pointerId: event.pointerId,
        startIndex: Array.from(elements.list.children).indexOf(item)
    };

    // La lista "captura" el puntero: recibe sus eventos aunque salga de ella
    elements.list.setPointerCapture(event.pointerId);
    elements.list.classList.add("is-dragging");
    item.classList.add("dragging");
}

function moveDrag(event) {
    const { item } = drag;
    const others = Array.from(elements.list.children).filter((li) => li !== item);

    // La tarea se coloca antes de la primera cuya mitad esté por debajo del puntero
    const next = others.find((li) => {
        const box = li.getBoundingClientRect();
        return event.clientY < box.top + box.height / 2;
    });

    if (next) {
        if (item.nextElementSibling !== next) {
            elements.list.insertBefore(item, next);
        }
    } else if (elements.list.lastElementChild !== item) {
        elements.list.appendChild(item);
    }

    // Desplaza la ventana si el puntero se acerca al borde superior o inferior
    if (event.clientY < AUTOSCROLL_MARGIN) {
        window.scrollBy(0, -10);
    } else if (event.clientY > window.innerHeight - AUTOSCROLL_MARGIN) {
        window.scrollBy(0, 10);
    }
}

function endDrag(shouldSave) {
    const { id, item, startIndex } = drag;
    drag = null;

    elements.list.classList.remove("is-dragging");
    item.classList.remove("dragging");

    const items = Array.from(elements.list.children);
    const index = items.indexOf(item);
    const moved = shouldSave && index !== startIndex;

    if (moved) {
        const previous = items[index - 1];
        const next = items[index + 1];
        setTasks(
            previous
                ? moveTask(state.tasks, id, previous.dataset.id, "after")
                : moveTask(state.tasks, id, next.dataset.id, "before")
        );
    }

    // Volvemos a dibujar desde el estado (si no se guardó, la tarea vuelve a su sitio)
    render();
    focusTaskButton(elements.list, id, "move");

    if (moved) {
        announcePosition(id);
    }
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

elements.themeSelect.addEventListener("change", (event) => {
    handleThemeChange(event.target.value);
});

// El evento "submit" del formulario cubre el clic en el botón y la tecla Enter.
elements.form.addEventListener("submit", (event) => {
    event.preventDefault(); // evita que la página se recargue
    handleAdd();
});

// "input" se dispara con cada tecla: la lista se filtra mientras escribes
elements.search.addEventListener("input", (event) => {
    setView({ search: event.target.value });
});

elements.categoryFilter.addEventListener("change", (event) => {
    handleCategoryFilter(event.target.value);
});

elements.filters.addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");

    if (button) {
        handleFilter(button.dataset.filter);
    }
});

elements.clearViewButton.addEventListener("click", handleClearView);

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
        // "move" (el asa) no hace nada al hacer clic: se usa arrastrando o con flechas
    }
});

// El evento "submit" también sube hasta la lista desde el formulario de edición
elements.list.addEventListener("submit", (event) => {
    if (event.target.matches(".edit-form")) {
        event.preventDefault();
        handleSaveEdit(event.target);
    }
});

elements.list.addEventListener("keydown", (event) => {
    // Escape cancela la edición
    if (event.key === "Escape" && event.target.closest(".edit-form")) {
        handleCancelEdit();
        return;
    }

    // Flechas sobre el asa: mover la tarea
    if (event.target.matches(".drag-handle")) {
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault(); // que la página no haga scroll
            const taskId = event.target.closest("li").dataset.id;
            handleKeyboardMove(taskId, event.key === "ArrowUp" ? "up" : "down");
        }
    }
});

// Al volver a escribir en el texto de edición, quitamos el mensaje de error
elements.list.addEventListener("input", (event) => {
    if (event.target.matches(".edit-text")) {
        event.target.setCustomValidity("");
    }
});

// Arrastrar: pulsar en el asa, mover y soltar
elements.list.addEventListener("pointerdown", (event) => {
    const handle = event.target.closest(".drag-handle");

    // Solo botón principal del ratón (o un dedo) y un arrastre a la vez
    if (!handle || event.button !== 0 || !event.isPrimary || drag) {
        return;
    }

    event.preventDefault(); // evita seleccionar texto al arrastrar
    startDrag(event, handle);
});

elements.list.addEventListener("pointermove", (event) => {
    if (drag && event.pointerId === drag.pointerId) {
        moveDrag(event);
    }
});

elements.list.addEventListener("pointerup", (event) => {
    if (drag && event.pointerId === drag.pointerId) {
        endDrag(true);
    }
});

// El sistema puede cancelar el gesto (p. ej. una llamada entrante): no se guarda nada
elements.list.addEventListener("pointercancel", (event) => {
    if (drag && event.pointerId === drag.pointerId) {
        endDrag(false);
    }
});

elements.undoButton.addEventListener("click", handleUndo);

// ---------- Inicio ----------

initTheme();
render();

// PWA: funcionar sin conexión, ofrecer la instalación y avisar si no hay red
registerServiceWorker();
setupInstallButton(elements.installButton);
setupOfflineBanner(elements.offlineBanner);
