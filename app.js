const taskForm = document.getElementById("task-form");
const taskInput = document.getElementById("task-input");
const taskList = document.getElementById("tasks");
const toast = document.getElementById("toast");
const toastMessage = document.getElementById("toast-message");
const undoButton = document.getElementById("undo-button");

const STORAGE_KEY = "taskflow-tasks";
const UNDO_TIME = 5000; // milisegundos que se muestra el aviso de deshacer

let tasks = [];
let lastDeleted = null; // { task, index } de la última tarea eliminada
let undoTimer = null;

// 1. Crear identificadores únicos
// crypto.randomUUID() solo existe en contextos seguros (https o localhost).
// Si no está disponible, generamos un id a partir de la hora y un número aleatorio.
function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// 2. Cargar tareas guardadas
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

    // Descartamos lo que no tenga forma de tarea y completamos lo que falte
    tasks = savedTasks.filter(isValidTask).map(function(item) {
        return {
            id: typeof item.id === "string" && item.id !== "" ? item.id : createId(),
            text: item.text.trim(),
            completed: item.completed === true
        };
    });
}

// 3. Guardar tareas
function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        // Puede fallar si el almacenamiento está lleno o bloqueado
        console.error("No se pudieron guardar las tareas:", error);
    }
}

// 4. Mostrar tareas en pantalla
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

function renderTasks() {
    taskList.replaceChildren();

    tasks.forEach(function(task) {
        const newTask = document.createElement("li");
        newTask.dataset.id = task.id;

        const taskName = document.createElement("span");
        taskName.textContent = task.text;

        const completeButton = createButton(
            task.completed ? "Deshacer" : "Completar",
            "btn-complete",
            "toggle",
            task
        );

        const deleteButton = createButton("Eliminar", "btn-delete", "delete", task);

        completeButton.addEventListener("click", function() {
            toggleTask(task.id);
        });

        deleteButton.addEventListener("click", function() {
            deleteTask(task.id);
        });

        if (task.completed) {
            newTask.classList.add("completed");
        }

        newTask.appendChild(taskName);
        newTask.appendChild(completeButton);
        newTask.appendChild(deleteButton);

        taskList.appendChild(newTask);
    });
}

// renderTasks() crea botones nuevos, así que el foco del teclado se pierde.
// Esta función lo devuelve al botón indicado de una tarea concreta.
function focusTaskButton(taskId, action) {
    const item = Array.from(taskList.children).find(function(li) {
        return li.dataset.id === taskId;
    });

    if (!item) {
        return false;
    }

    item.querySelector('[data-action="' + action + '"]').focus();
    return true;
}

// 5. Añadir una tarea
function addTask() {
    const taskText = taskInput.value.trim();

    if (taskText === "") {
        return;
    }

    tasks.push({
        id: createId(),
        text: taskText,
        completed: false
    });

    saveTasks();
    renderTasks();

    taskInput.value = "";
    taskInput.focus();
}

// 6. Completar o deshacer una tarea
function toggleTask(taskId) {
    const task = tasks.find(function(item) {
        return item.id === taskId;
    });

    if (!task) {
        return;
    }

    task.completed = !task.completed;

    saveTasks();
    renderTasks();
    focusTaskButton(taskId, "toggle");
}

// 7. Eliminar una tarea (con opción de deshacer)
function deleteTask(taskId) {
    const index = tasks.findIndex(function(item) {
        return item.id === taskId;
    });

    if (index === -1) {
        return;
    }

    const removed = tasks.splice(index, 1)[0];

    saveTasks();
    renderTasks();

    // Llevamos el foco a la tarea que ocupa ahora su lugar, a la anterior
    // o, si la lista quedó vacía, al campo de texto.
    const neighbour = tasks[index] || tasks[index - 1];
    if (neighbour) {
        focusTaskButton(neighbour.id, "delete");
    } else {
        taskInput.focus();
    }

    showUndo(removed, index);
}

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

    saveTasks();
    renderTasks();
    hideUndo();
    focusTaskButton(task.id, "delete");
}

// 8. Eventos
// El evento "submit" del formulario cubre el clic en el botón y la tecla Enter.
taskForm.addEventListener("submit", function(event) {
    event.preventDefault(); // evita que la página se recargue
    addTask();
});

undoButton.addEventListener("click", undoDelete);

// 9. Inicializar aplicación
loadTasks();
renderTasks();
