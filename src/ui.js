// =================================
// INTERFAZ
// Dibuja la página a partir del estado. No cambia el estado ni escucha
// eventos: los botones llevan data-action y app.js decide qué hacer.
// =================================

import { formatDate, getDueStatus } from "./dates.js";
import { PRIORITY_LABELS, filterTasks, countPending } from "./tasks.js";

const EMPTY_MESSAGES = {
    all: "No tienes tareas todavía. Escribe arriba la primera.",
    pending: "No tienes nada pendiente. ¡Buen trabajo!",
    completed: "Aún no has completado ninguna tarea."
};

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

// Desplegable de prioridad para el modo edición, creado desde PRIORITY_LABELS
function createPrioritySelect(selected) {
    const select = document.createElement("select");
    select.name = "priority";

    for (const [value, label] of Object.entries(PRIORITY_LABELS)) {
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

// Tarea en modo normal: texto, prioridad, fecha y botones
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
    const badge = document.createElement("span");
    badge.className = "badge badge-" + task.priority;
    badge.textContent = "Prioridad " + PRIORITY_LABELS[task.priority].toLowerCase();
    meta.appendChild(badge);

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

    item.append(content, actions);
    return item;
}

// Tarea en modo edición: un pequeño formulario con sus tres campos.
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
        createField("Prioridad", createPrioritySelect(task.priority)),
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

function renderEmptyState(element, state, visibleCount) {
    element.hidden = visibleCount > 0;
    element.textContent =
        state.tasks.length === 0 ? EMPTY_MESSAGES.all : EMPTY_MESSAGES[state.filter];
}

function renderFilters(container, filter) {
    for (const button of container.querySelectorAll("[data-filter]")) {
        button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
    }
}

// state = { tasks, filter, editingId }
export function renderApp(elements, state) {
    const visibleTasks = filterTasks(state.tasks, state.filter);

    elements.list.replaceChildren(
        ...visibleTasks.map((task) =>
            task.id === state.editingId ? createEditItem(task) : createTaskItem(task)
        )
    );

    renderCounter(elements.counter, state.tasks);
    renderEmptyState(elements.emptyState, state, visibleTasks.length);
    renderFilters(elements.filters, state.filter);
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

// ---------- Aviso para deshacer ----------

export function showToast(elements, message) {
    elements.toastMessage.textContent = message;
    elements.toast.hidden = false;
}

export function hideToast(elements) {
    elements.toast.hidden = true;
    elements.toastMessage.textContent = "";
}
