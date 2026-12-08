// =================================
// TEMA (claro, oscuro o automático)
// "auto" sigue la preferencia del sistema operativo.
// =================================

export const THEME_KEY = "taskflow-theme";
export const THEMES = ["auto", "light", "dark"];

export function isTheme(value) {
    return THEMES.includes(value);
}

export function loadTheme(storage) {
    try {
        const saved = storage ? storage.getItem(THEME_KEY) : null;
        return isTheme(saved) ? saved : "auto";
    } catch {
        return "auto";
    }
}

export function saveTheme(storage, theme) {
    try {
        if (storage) {
            storage.setItem(THEME_KEY, theme);
        }
    } catch (error) {
        console.error("No se pudo guardar el tema:", error);
    }
}

// Con "auto" quitamos el atributo y manda la media query del CSS.
// Con "light" o "dark" el atributo data-theme fuerza ese tema.
export function applyTheme(root, theme) {
    if (theme === "light" || theme === "dark") {
        root.dataset.theme = theme;
    } else {
        delete root.dataset.theme;
    }
}
