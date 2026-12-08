// Configuración de ESLint: revisa el código en busca de errores.
// Uso: npm run lint
import js from "@eslint/js";
import globals from "globals";

export default [
    // Carpetas que no se revisan
    { ignores: ["node_modules/"] },

    // Reglas recomendadas: variables sin usar o sin declarar, código inalcanzable...
    js.configs.recommended,

    // Código que se ejecuta en el navegador (window, document, localStorage...)
    {
        files: ["src/**/*.js"],
        languageOptions: { globals: globals.browser }
    },

    // Service worker: script clásico (sin import) con sus propias variables (self, caches...)
    {
        files: ["sw.js"],
        languageOptions: { sourceType: "script", globals: globals.serviceworker }
    },

    // Código que se ejecuta en Node (process, console...)
    {
        files: ["tests/**/*.js", "scripts/**/*.js", "eslint.config.js"],
        languageOptions: { globals: globals.node }
    },

    // Reglas extra para escribir código más claro
    {
        rules: {
            "no-var": "error", // usar let o const, nunca var
            "prefer-const": "error", // const si la variable no se reasigna
            eqeqeq: "error", // === en vez de ==
            curly: "error" // llaves siempre en if, for, while...
        }
    }
];
