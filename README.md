# TaskFlow

Gestor de tareas hecho con HTML, CSS y JavaScript, sin frameworks.

**👉 Pruébala en <https://ky4d.github.io/taskflow/>** (se puede instalar y funciona sin conexión).

## Funciones

- Añadir, editar, completar y eliminar tareas (con opción de deshacer)
- Prioridad (alta, media, baja), categoría y fecha límite opcional
- Filtros por estado y por categoría, y búsqueda mientras escribes
- Reordenar arrastrando (ratón o dedo) o con las flechas del teclado
- Tema claro, oscuro o automático (según el sistema)
- Las tareas se guardan en el navegador (`localStorage`)
- Se puede instalar como app y funciona sin conexión (PWA)

## Requisitos

[Node.js](https://nodejs.org/) 20 o superior.

## Uso

Instala las herramientas de desarrollo (solo la primera vez):

```bash
npm install
```

Arranca la aplicación y abre <http://localhost:3000>:

```bash
npm start
```

> El código usa módulos de JavaScript (`import`/`export`), así que no funciona
> abriendo `index.html` con doble clic: hace falta el servidor.

## Instalar la app (PWA)

TaskFlow es una aplicación web progresiva: se puede instalar y funciona sin conexión.

- **Chrome o Edge (ordenador):** botón «Instalar app» de la página o icono de
  instalar en la barra de direcciones.
- **Android:** botón «Instalar app» o menú ⋮ → «Instalar aplicación».
- **iPhone/iPad (Safari):** Compartir → «Añadir a pantalla de inicio».

El service worker (`sw.js`) guarda los archivos de la app la primera vez que se
abre. Con conexión siempre se carga la versión más reciente; sin conexión se usa
la copia guardada.

> Si añades un archivo a `src/` o `fonts/`, añádelo también a `PRECACHE_URLS` en `sw.js`.
> Un test lo comprueba.

## Publicación

La app se publica con **GitHub Pages** desde la rama `main`. Cada `git push`
actualiza <https://ky4d.github.io/taskflow/> en uno o dos minutos.

## Comandos

| Comando                | Qué hace                                         |
| ---------------------- | ------------------------------------------------ |
| `npm start`            | Arranca el servidor de desarrollo                |
| `npm test`             | Ejecuta los tests                                |
| `npm run lint`         | Busca errores con ESLint                         |
| `npm run format`       | Formatea el código con Prettier                  |
| `npm run format:check` | Comprueba el formato sin cambiar nada            |
| `npm run icons`        | Vuelve a generar los iconos PNG de la app        |
| `npm run check`        | Lint, formato y tests a la vez (antes de commit) |

## Estructura

```
index.html              Estructura de la página
styles.css              Estilos
manifest.webmanifest    Datos para instalar la app (nombre, iconos, colores)
sw.js                   Service worker: funcionamiento sin conexión
icons/                  Iconos de la app
fonts/                  Fuente Inter (licencia SIL OFL en LICENSE-Inter.txt)
src/
  app.js                Punto de entrada: estado y eventos
  tasks.js              Lógica de tareas (funciones puras)
  dates.js              Utilidades de fechas (funciones puras)
  storage.js            Guardar y cargar en localStorage
  theme.js              Tema claro, oscuro o automático
  pwa.js                Registro del service worker, instalar y aviso sin conexión
  ui.js                 Dibujar la página a partir del estado
tests/                  Tests de la lógica y de la configuración PWA
scripts/
  server.js             Servidor de desarrollo (npm start)
  generate-icons.js     Generador de iconos (npm run icons)
```
