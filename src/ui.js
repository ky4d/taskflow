// =================================
// INTERFAZ
// Dibuja la página a partir del estado. No cambia el estado ni escucha
// eventos: los botones llevan data-action y app.js decide qué hacer.
// =================================

import { formatDate, getDueStatus } from "./dates.js";
import {
    ALL_CATEGORIES,
    CATEGORY_LABELS,
    PRIORITY_LABELS,
    countPending,
    getVisibleTasks
} from "./tasks.js";

const EMPTY_MESSAGES = {
    all: "No tienes tareas todavía. Escribe arriba la primera.",
    pending: "No tienes nada pendiente. ¡Buen trabajo!",
    completed: "Aún no has completado ninguna tarea."
};

const SVG_NS = "http://www.w3.org/2000/svg";

// ---------- Piezas pequeñas ----------

function createButton(label, className, action, task) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = className;
    button.dataset.action = action;
    button.textContent = label;

    // El lector de pantalla dirá "Eliminar: Comprar pan" en vez de solo "Eliminar"
    button.setAttribute("aria-label", label + ": " + task.text);

    return button;
}

// Asa con seis puntos para arrastrar. También funciona con el teclado:
// con el foco en el asa, las flechas arriba y abajo mueven la tarea.
function createDragHandle(task) {
    const handle = document.createElement("button");
    handle.type = "button";
    handle.className = "drag-handle";
    handle.dataset.action = "move";
    handle.setAttribute(
        "aria-label",
        "Reordenar: " + task.text + ". Usa las flechas arriba y abajo para moverla."
    );
    handle.title = "Arrastra para reordenar (o usa las flechas ↑ ↓)";

    // Los SVG se crean con createElementNS porque no son HTML
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 14 20");
    svg.setAttribute("aria-hidden", "true");

    for (const x of [3, 11]) {
        for (const y of [4, 10, 16]) {
            const dot = document.createElementNS(SVG_NS, "circle");
            dot.setAttribute("cx", x);
            dot.setAttribute("cy", y);
            dot.setAttribute("r", 1.8);
            svg.appendChild(dot);
        }
    }

    handle.appendChild(svg);
    return handle;
}

// Desplegable creado a partir de un objeto { valor: "Texto" }
function createSelect(name, labels, selected, emptyLabel) {
    const select = document.createElement("select");
    select.name = name;

    const entries = Object.entries(labels);
    if (emptyLabel) {
        entries.unshift(["", emptyLabel]);
    }

    for (const [value, label] of entries) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = label;
        option.selected = value === selected;
        select.appendChild(option);
    }

    return select;
}

// Envuelve un campo en su <label>: así no hace falta un id para conectarlos
function createField(labelText, control) {
    const label = document.createElement("label");
    label.className = "field";

    const text = document.createElement("span");
    text.textContent = labelText;

    label.append(text, control);
    return label;
}

function createBadge(className, text) {
    const badge = document.createElement("span");
    badge.className = "badge " + className;
    badge.textContent = text;
    return badge;
}

function createDueDate(task) {
    const status = getDueStatus(task.dueDate);

    if (!status) {
        return null;
    }

    const element = document.createElement("span");
    element.className = "due-date";
    const formatted = formatDate(task.dueDate);

    // Una tarea completada ya no se considera vencida
    if (status === "overdue" && !task.completed) {
        element.classList.add("is-overdue");
        element.textContent = "Vencida: " + formatted;
    } else if (status === "today" && !task.completed) {
        element.classList.add("is-today");
        element.textContent = "Vence hoy";
    } else {
        element.textContent = "Vence: " + formatted;
    }

    return element;
}

// ---------- Una tarea ----------

// Tarea en modo normal: asa, texto, etiquetas, fecha y botones
function createTaskItem(task) {
    const item = document.createElement("li");
    item.className = "task priority-" + task.priority;
    item.dataset.id = task.id;

    if (task.completed) {
        item.classList.add("completed");
    }

    const content = document.createElement("div");
    content.className = "task-content";

    const taskName = document.createElement("span");
    taskName.className = "task-text";
    taskName.textContent = task.text;

    const meta = document.createElement("div");
    meta.className = "task-meta";

    // La prioridad se indica con color Y con texto: no depende solo del color
    meta.appendChild(
        createBadge(
            "badge-" + task.priority,
            "Prioridad " + PRIORITY_LABELS[task.priority].toLowerCase()
        )
    );

    if (task.category) {
        meta.appendChild(createBadge("badge-category", CATEGORY_LABELS[task.category]));
    }

    const dueDate = createDueDate(task);
    if (dueDate) {
        meta.appendChild(dueDate);
    }

    content.append(taskName, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(
        createButton(task.completed ? "Deshacer" : "Completar", "btn-complete", "toggle", task),
        createButton("Editar", "btn-edit", "edit", task),
        createButton("Eliminar", "btn-delete", "delete", task)
    );

    item.append(createDragHandle(task), content, actions);
    return item;
}

// Tarea en modo edición: un pequeño formulario con sus campos.
// Los campos llevan "name" para leerlos con FormData al guardar.
function createEditItem(task) {
    const item = document.createElement("li");
    item.className = "task editing priority-" + task.priority;
    item.dataset.id = task.id;

    const form = document.createElement("form");
    form.className = "edit-form";

    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.name = "text";
    textInput.className = "edit-text";
    textInput.value = task.text;
    textInput.autocomplete = "off";

    const textLabel = document.createElement("label");
    const textLabelText = document.createElement("span");
    textLabelText.className = "visually-hidden";
    textLabelText.textContent = "Texto de la tarea";
    textLabel.append(textLabelText, textInput);

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.name = "dueDate";
    dateInput.value = task.dueDate;

    const row = document.createElement("div");
    row.className = "form-row";
    row.append(
        createField("Prioridad", createSelect("priority", PRIORITY_LABELS, task.priority)),
        createField(
            "Categoría",
            createSelect("category", CATEGORY_LABELS, task.category, "Sin categoría")
        ),
        createField("Fecha límite", dateInput)
    );

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "btn-save";
    saveButton.textContent = "Guardar";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn-cancel";
    cancelButton.dataset.action = "cancel";
    cancelButton.textContent = "Cancelar";

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.append(saveButton, cancelButton);

    form.append(textLabel, row, actions);
    item.appendChild(form);

    return item;
}

// ---------- La página completa ----------

function renderCounter(element, tasks) {
    const pending = countPending(tasks);

    if (tasks.length === 0) {
        element.textContent = "";
    } else if (pending === 0) {
        element.textContent = "Todo completado";
    } else if (pending === 1) {
        element.textContent = "1 tarea pendiente";
    } else {
        element.textContent = pending + " tareas pendientes";
    }
}

function renderEmptyState(elements, state, visibleCount) {
    const { tasks, view } = state;
    const search = view.search.trim();
    const isNarrowed = search !== "" || view.category !== ALL_CATEGORIES;

    let message;
    if (tasks.length === 0) {
        message = EMPTY_MESSAGES.all;
    } else if (search !== "") {
        message = "Ninguna tarea coincide con «" + search + "».";
    } else if (isNarrowed) {
        message = "No hay tareas en esta categoría con este filtro.";
    } else {
        message = EMPTY_MESSAGES[view.filter];
    }

    elements.emptyState.hidden = visibleCount > 0;
    elements.emptyMessage.textContent = message;
    // El botón para quitar filtros solo tiene sentido si hay tareas ocultas por ellos
    elements.clearViewButton.hidden = tasks.length === 0 || !isNarrowed;
}

// Mantiene los controles de la vista al día con el estado
// (por ejemplo, al quitar filtros desde el botón del mensaje vacío)
function renderControls(elements, view) {
    for (const button of elements.filters.querySelectorAll("[data-filter]")) {
        button.setAttribute("aria-pressed", String(button.dataset.filter === view.filter));
    }

    if (elements.search.value !== view.search) {
        elements.search.value = view.search;
    }

    elements.categoryFilter.value = view.category;
}

// state = { tasks, view: { filter, category, search }, editingId }
export function renderApp(elements, state) {
    const visibleTasks = getVisibleTasks(state.tasks, state.view);

    elements.list.replaceChildren(
        ...visibleTasks.map((task) =>
            task.id === state.editingId ? createEditItem(task) : createTaskItem(task)
        )
    );

    renderCounter(elements.counter, state.tasks);
    renderEmptyState(elements, state, visibleTasks.length);
    renderControls(elements, state.view);
}

// ---------- Foco del teclado ----------

// renderApp() crea botones nuevos, así que el foco del teclado se pierde.
// Esta función lo devuelve al botón indicado de una tarea concreta.
export function focusTaskButton(list, taskId, action) {
    const item = Array.from(list.children).find((li) => li.dataset.id === taskId);
    const button = item && item.querySelector('[data-action="' + action + '"]');

    if (!button) {
        return false;
    }

    button.focus();
    return true;
}

// Si la tarea sigue visible, enfocamos su botón. Si ha desaparecido
// (eliminada u ocultada por el filtro), enfocamos la que ocupa su lugar,
// la anterior o, si no queda ninguna, el elemento de reserva.
export function restoreFocus(list, fallback, taskId, action, previousIndex) {
    if (focusTaskButton(list, taskId, action)) {
        return;
    }

    const neighbour = list.children[previousIndex] || list.children[previousIndex - 1];
    const button = neighbour && neighbour.querySelector('[data-action="' + action + '"]');

    (button || fallback).focus();
}

export function focusEditInput(list) {
    const input = list.querySelector(".edit-text");

    if (input) {
        input.focus();
        input.select(); // selecciona el texto para poder reescribirlo directamente
    }
}

// ---------- Avisos ----------

export function showToast(elements, message) {
    elements.toastMessage.textContent = message;
    elements.toast.hidden = false;
}

export function hideToast(elements) {
    elements.toast.hidden = true;
    elements.toastMessage.textContent = "";
}

// Mensaje solo para lectores de pantalla (región aria-live oculta)
export function announce(elements, message) {
    elements.announcer.textContent = message;
}
