// =================================
// PWA (aplicación web progresiva)
// Registra el service worker, ofrece instalar la app
// y avisa cuando no hay conexión.
// =================================

// El service worker guarda la app para que funcione sin conexión
export function registerServiceWorker() {
    if (!("serviceWorker" in navigator)) {
        return; // navegador sin soporte: la app funciona igual, pero no sin conexión
    }

    const register = () => {
        navigator.serviceWorker.register("./sw.js").catch((error) => {
            console.error("No se pudo registrar el service worker:", error);
        });
    };

    // Lo registramos cuando la página ha terminado de cargar, para no retrasarla
    if (document.readyState === "complete") {
        register();
    } else {
        window.addEventListener("load", register);
    }
}

// Botón "Instalar app". Chrome, Edge y Android avisan con "beforeinstallprompt"
// cuando la app se puede instalar; guardamos ese aviso y lo usamos al pulsar.
// Safari no tiene este evento: allí se instala desde "Compartir → Añadir a pantalla de inicio".
export function setupInstallButton(button) {
    let installPrompt = null;

    window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault(); // no mostrar el aviso automático del navegador
        installPrompt = event;
        button.hidden = false;
    });

    button.addEventListener("click", async () => {
        if (!installPrompt) {
            return;
        }

        button.hidden = true;
        installPrompt.prompt(); // muestra el diálogo de instalación del navegador
        await installPrompt.userChoice; // espera a que el usuario acepte o cancele
        installPrompt = null;
    });

    window.addEventListener("appinstalled", () => {
        button.hidden = true;
        installPrompt = null;
    });
}

// Aviso visible mientras no hay conexión
export function setupOfflineBanner(banner) {
    const update = () => {
        banner.hidden = navigator.onLine;
    };

    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    update();
}
