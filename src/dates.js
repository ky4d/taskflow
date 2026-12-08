// =================================
// FECHAS
// Funciones puras: no tocan la página ni el almacenamiento.
// Reciben "now" como parámetro para poder probarlas con cualquier fecha.
// =================================

// Las fechas se guardan como texto "AAAA-MM-DD", el formato de <input type="date">
export function isDateString(value) {
    return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

// Fecha en formato "AAAA-MM-DD" según la hora local.
// (toISOString() usa la hora UTC y a ciertas horas daría el día equivocado.)
export function toDateString(date) {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return date.getFullYear() + "-" + month + "-" + day;
}

// "2026-12-15" → "15 dic" (o "15 dic 2027" si no es del año de "now")
export function formatDate(dateString, now = new Date()) {
    const [year, month, day] = dateString.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    const options = { day: "numeric", month: "short" };

    if (year !== now.getFullYear()) {
        options.year = "numeric";
    }

    return date.toLocaleDateString("es-ES", options);
}

// Devuelve "overdue" (vencida), "today" (vence hoy), "upcoming" o null.
// Con el formato "AAAA-MM-DD" comparar textos equivale a comparar fechas.
export function getDueStatus(dueDate, now = new Date()) {
    if (!dueDate) {
        return null;
    }

    const today = toDateString(now);

    if (dueDate < today) {
        return "overdue";
    }

    if (dueDate === today) {
        return "today";
    }

    return "upcoming";
}
