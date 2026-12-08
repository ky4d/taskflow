// =================================
// 1. ELEMENTOS DE LA PÁGINA
// =================================

const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const priorityInput = document.getElementById("task-priority");
const dueDateInput = document.getElementById("task-due");
const taskList = document.getElementById("tasks");
const taskCounter = document.getElementById("task-counter");
const emptyState = document.getElementById("empty-state");
const filterGroup = document.getElementById("filters");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const undoButton = document.getElementById("undo-button");

// =================================
// 2. CONFIGURACIÓN Y ESTADO
// =================================

const STORAGE_KEY = "taskflow-tasks";
const UNDO_TIME = 5000; // milisegundos que se muestra el aviso de deshacer

// Valores de prioridad permitidos y el texto que se muestra para cada uno
const PRIORITY_LABELS = {
    alta: "Alta",
    media: "Media",
    baja: "Baja"
};
const DEFAULT_PRIORITY = "media";

// Cada filtro es una función que decide si una tarea se muestra
const FILTERS = {
    all: function() {
        return true;
    },
    pending: function(task) {
        return !task.completed;
    },
    completed: function(task) {
        return task.completed;
    }
};

const EMPTY_MESSAGES = {
    all: "No tienes tareas todavía. Escribe arriba la primera.",
    pending: "No tienes nada pendiente. ¡Buen trabajo!",
    completed: "Aún no has completado ninguna tarea."
};

let tasks = [];
let currentFilter = "all";
let editingId = null;   // id de la tarea que se está editando (o null)
let lastDeleted = null; // { task, index } de la última tarea eliminada
let undoTimer = null;

// =================================
// 3. UTILIDADES
// =================================

// crypto.randomUUID() solo existe en contextos seguros (https o localhost).
// Si no está disponible, generamos un id a partir de la hora y un número aleatorio.
function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function isPriority(value) {
    return Object.keys(PRIORITY_LABELS).includes(value);
}

// Las fechas se guardan como texto "AAAA-MM-DD", el formato de <input type="date">
function isDateString(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// Fecha de hoy en formato "AAAA-MM-DD" según la hora local.
// (toISOString() usa la hora UTC y a ciertas horas daría el día equivocado.)
function getTodayString() {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return now.getFullYear() + "-" + month + "-" + day;
}

// "2026-12-15" → "15 dic" (o "15 dic 2027" si no es de este año)
function formatDate(dateString) {
    const parts = dateString.split("-").map(Number);
    const date = new Date(parts[0], parts[1] - 1, parts[2]);
    const options = { day: "numeric", month: "short" };

    if (parts[0] !== new Date().getFullYear()) {
        options.year = "numeric";
    }

    return date.toLocaleDateString("es-ES", options);
}

// Devuelve "overdue" (vencida), "today" (vence hoy), "upcoming" o null.
// Con el formato "AAAA-MM-DD" comparar textos equivale a comparar fechas.
function getDueStatus(task) {
    if (!task.dueDate) {
        return null;
    }

    const today = getTodayString();

    if (task.dueDate < today) {
        return "overdue";
    }

    if (task.dueDate === today) {
        return "today";
    }

    return "upcoming";
}

function getVisibleTasks() {
    return tasks.filter(FILTERS[currentFilter]);
}

// =================================
// 4. GUARDAR Y CARGAR
// =================================

// Una tarea es válida si es un objeto con un texto que no esté vacío.
function isValidTask(item) {
    return (
        item !== null &&
        typeof item === "object" &&
        typeof item.text === "string" &&
        item.text.trim() !== ""
    );
}

function loadTasks() {
    let savedTasks;

    try {
        savedTasks = JSON.parse(localStorage.getItem(STORAGE_KEY));
    } catch (error) {
        console.error("No se pudieron cargar las tareas:", error);
        return;
    }

    // Puede ser null (nada guardado) o algo que no es una lista
    if (!Array.isArray(savedTasks)) {
        return;
    }

    // Descartamos lo que no tenga forma de tarea y completamos lo que falte.
    // Las tareas guardadas antes de la fase 2 no tienen prioridad ni fecha:
    // reciben la prioridad por defecto y ninguna fecha.
    tasks = savedTasks.filter(isValidTask).map(function(item) {
        return {
            id: typeof item.id === "string" && item.id !== "" ? item.id : createId(),
            text: item.text.trim(),
            completed: item.completed === true,
            priority: isPriority(item.priority) ? item.priority : DEFAULT_PRIORITY,
            dueDate: isDateString(item.dueDate) ? item.dueDate : ""
        };
    });
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        // Puede fallar si el almacenamiento está lleno o bloqueado
        console.error("No se pudieron guardar las tareas:", error);
    }
}

// =================================
// 5. MOSTRAR EN PANTALLA
// =================================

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

    Object.keys(PRIORITY_LABELS).forEach(function(value) {
        const option = document.createElement("option");
        option.value = value;
        option.textContent = PRIORITY_LABELS[value];
        option.selected = value === selected;
        select.appendChild(option);
    });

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

    const dueStatus = getDueStatus(task);

    if (dueStatus) {
        const dueDate = document.createElement("span");
        dueDate.className = "due-date";
        const formatted = formatDate(task.dueDate);

        // Una tarea completada ya no se considera vencida
        if (dueStatus === "overdue" && !task.completed) {
            dueDate.classList.add("is-overdue");
            dueDate.textContent = "Vencida: " + formatted;
        } else if (dueStatus === "today" && !task.completed) {
            dueDate.classList.add("is-today");
            dueDate.textContent = "Vence hoy";
        } else {
            dueDate.textContent = "Vence: " + formatted;
        }

        meta.appendChild(dueDate);
    }

    content.append(taskName, meta);

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const completeButton = createButton(
        task.completed ? "Deshacer" : "Completar",
        "btn-complete",
        "toggle",
        task
    );
    const editButton = createButton("Editar", "btn-edit", "edit", task);
    const deleteButton = createButton("Eliminar", "btn-delete", "delete", task);

    completeButton.addEventListener("click", function() {
        toggleTask(task.id);
    });

    editButton.addEventListener("click", function() {
        startEdit(task.id);
    });

    deleteButton.addEventListener("click", function() {
        deleteTask(task.id);
    });

    actions.append(completeButton, editButton, deleteButton);
    item.append(content, actions);

    return item;
}

// Tarea en modo edición: un pequeño formulario con sus tres campos
function createEditItem(task) {
    const item = document.createElement("li");
    item.className = "task editing priority-" + task.priority;
    item.dataset.id = task.id;

    const form = document.createElement("form");
    form.className = "edit-form";

    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.className = "edit-text";
    textInput.value = task.text;
    textInput.autocomplete = "off";

    const textLabel = document.createElement("label");
    const textLabelText = document.createElement("span");
    textLabelText.className = "visually-hidden";
    textLabelText.textContent = "Texto de la tarea";
    textLabel.append(textLabelText, textInput);

    const prioritySelect = createPrioritySelect(task.priority);

    const dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.value = task.dueDate;

    const row = document.createElement("div");
    row.className = "form-row";
    row.append(
        createField("Prioridad", prioritySelect),
        createField("Fecha límite", dateInput)
    );

    const actions = document.createElement("div");
    actions.className = "task-actions";

    const saveButton = document.createElement("button");
    saveButton.type = "submit";
    saveButton.className = "btn-save";
    saveButton.textContent = "Guardar";

    const cancelButton = document.createElement("button");
    cancelButton.type = "button";
    cancelButton.className = "btn-cancel";
    cancelButton.textContent = "Cancelar";

    actions.append(saveButton, cancelButton);
    form.append(textLabel, row, actions);
    item.appendChild(form);

    form.addEventListener("submit", function(event) {
        event.preventDefault();

        if (textInput.value.trim() === "") {
            // Mensaje nativo del navegador junto al campo
            textInput.setCustomValidity("Escribe el texto de la tarea.");
            textInput.reportValidity();
            return;
        }

        saveEdit(task.id, textInput.value, prioritySelect.value, dateInput.value);
    });

    // Al volver a escribir, quitamos el mensaje de error
    textInput.addEventListener("input", function() {
        textInput.setCustomValidity("");
    });

    cancelButton.addEventListener("click", cancelEdit);

    // Escape cancela la edición
    form.addEventListener("keydown", function(event) {
        if (event.key === "Escape") {
            cancelEdit();
        }
    });

    return item;
}

function renderCounter() {
    const pending = tasks.filter(FILTERS.pending).length;

    if (tasks.length === 0) {
        taskCounter.textContent = "";
    } else if (pending === 0) {
        taskCounter.textContent = "Todo completado";
    } else if (pending === 1) {
        taskCounter.textContent = "1 tarea pendiente";
    } else {
        taskCounter.textContent = pending + " tareas pendientes";
    }
}

function renderEmptyState(visibleCount) {
    emptyState.hidden = visibleCount > 0;
    emptyState.textContent = tasks.length === 0
        ? EMPTY_MESSAGES.all
        : EMPTY_MESSAGES[currentFilter];
}

function renderFilters() {
    filterGroup.querySelectorAll("[data-filter]").forEach(function(button) {
        const isActive = button.dataset.filter === currentFilter;
        button.setAttribute("aria-pressed", String(isActive));
    });
}

function renderTasks() {
    taskList.replaceChildren();

    const visibleTasks = getVisibleTasks();

    visibleTasks.forEach(function(task) {
        const item = task.id === editingId
            ? createEditItem(task)
            : createTaskItem(task);

        taskList.appendChild(item);
    });

    renderCounter();
    renderEmptyState(visibleTasks.length);
    renderFilters();
}

// =================================
// 6. GESTIÓN DEL FOCO
// =================================

// renderTasks() crea botones nuevos, así que el foco del teclado se pierde.
// Esta función lo devuelve al botón indicado de una tarea concreta.
function focusTaskButton(taskId, action) {
    const item = Array.from(taskList.children).find(function(li) {
        return li.dataset.id === taskId;
    });

    if (!item) {
        return false;
    }

    const button = item.querySelector('[data-action="' + action + '"]');

    if (!button) {
        return false;
    }

    button.focus();
    return true;
}

// Si la tarea sigue visible, enfocamos su botón. Si ha desaparecido
// (eliminada u ocultada por el filtro), enfocamos la que ocupa su lugar,
// la anterior o, si no queda ninguna, el campo de texto.
function restoreFocus(taskId, action, previousIndex) {
    if (focusTaskButton(taskId, action)) {
        return;
    }

    const items = taskList.children;
    const neighbour = items[previousIndex] || items[previousIndex - 1];
    const button = neighbour && neighbour.querySelector('[data-action="' + action + '"]');

    if (button) {
        button.focus();
    } else {
        taskInput.focus();
    }
}

function getVisibleIndex(taskId) {
    return getVisibleTasks().findIndex(function(task) {
        return task.id === taskId;
    });
}

// =================================
// 7. ACCIONES
// =================================

function addTask() {
    const taskText = taskInput.value.trim();

    if (taskText === "") {
        return;
    }

    const newTask = {
        id: createId(),
        text: taskText,
        completed: false,
        priority: isPriority(priorityInput.value) ? priorityInput.value : DEFAULT_PRIORITY,
        dueDate: isDateString(dueDateInput.value) ? dueDateInput.value : ""
    };

    tasks.push(newTask);
    editingId = null;

    // Si el filtro actual ocultaría la tarea nueva, mostramos todas
    if (!FILTERS[currentFilter](newTask)) {
        currentFilter = "all";
    }

    saveTasks();
    renderTasks();

    taskForm.reset(); // vuelve a dejar el formulario con sus valores iniciales
    taskInput.focus();
}

function toggleTask(taskId) {
    const task = tasks.find(function(item) {
        return item.id === taskId;
    });

    if (!task) {
        return;
    }

    const previousIndex = getVisibleIndex(taskId);

    task.completed = !task.completed;
    editingId = null;

    saveTasks();
    renderTasks();
    restoreFocus(taskId, "toggle", previousIndex);
}

function startEdit(taskId) {
    editingId = taskId;
    renderTasks();

    const input = taskList.querySelector(".edit-text");

    if (input) {
        input.focus();
        input.select(); // selecciona el texto para poder reescribirlo directamente
    }
}

function saveEdit(taskId, text, priority, dueDate) {
    const task = tasks.find(function(item) {
        return item.id === taskId;
    });

    if (!task) {
        return;
    }

    task.text = text.trim();
    task.priority = isPriority(priority) ? priority : DEFAULT_PRIORITY;
    task.dueDate = isDateString(dueDate) ? dueDate : "";
    editingId = null;

    saveTasks();
    renderTasks();
    focusTaskButton(taskId, "edit");
}

function cancelEdit() {
    const taskId = editingId;
    editingId = null;

    renderTasks();
    focusTaskButton(taskId, "edit");
}

function deleteTask(taskId) {
    const index = tasks.findIndex(function(item) {
        return item.id === taskId;
    });

    if (index === -1) {
        return;
    }

    const previousIndex = getVisibleIndex(taskId);
    const removed = tasks.splice(index, 1)[0];
    editingId = null;

    saveTasks();
    renderTasks();
    restoreFocus(taskId, "delete", previousIndex);

    showUndo(removed, index);
}

function setFilter(filter) {
    if (!Object.keys(FILTERS).includes(filter)) {
        return;
    }

    currentFilter = filter;
    editingId = null;
    renderTasks();
}

// =================================
// 8. DESHACER ELIMINACIÓN
// =================================

function showUndo(task, index) {
    lastDeleted = { task: task, index: index };

    toastMessage.textContent = 'Tarea eliminada: "' + task.text + '"';
    toast.hidden = false;

    clearTimeout(undoTimer);
    undoTimer = setTimeout(hideUndo, UNDO_TIME);
}

function hideUndo() {
    clearTimeout(undoTimer);
    toast.hidden = true;
    toastMessage.textContent = "";
    lastDeleted = null;
}

function undoDelete() {
    if (!lastDeleted) {
        return;
    }

    const task = lastDeleted.task;
    // Volvemos a colocarla en su posición original
    const position = Math.min(lastDeleted.index, tasks.length);
    tasks.splice(position, 0, task);
    editingId = null;

    saveTasks();
    renderTasks();
    hideUndo();

    if (!focusTaskButton(task.id, "delete")) {
        taskInput.focus();
    }
}

// =================================
// 9. EVENTOS
// =================================

// El evento "submit" del formulario cubre el clic en el botón y la tecla Enter.
taskForm.addEventListener("submit", function(event) {
    event.preventDefault(); // evita que la página se recargue
    addTask();
});

// Delegación de eventos: un solo listener para los tres botones de filtro.
// closest() busca el botón aunque se haga clic en un elemento de dentro.
filterGroup.addEventListener("click", function(event) {
    const button = event.target.closest("[data-filter]");

    if (button) {
        setFilter(button.dataset.filter);
    }
});

undoButton.addEventListener("click", undoDelete);

// =================================
// 10. INICIALIZAR APLICACIÓN
// =================================

loadTasks();
renderTasks();
