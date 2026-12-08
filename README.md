# TaskFlow

Gestor de tareas hecho con HTML, CSS y JavaScript, sin frameworks.

## Funciones

- Añadir, editar, completar y eliminar tareas (con opción de deshacer)
- Prioridad (alta, media, baja), categoría y fecha límite opcional
- Filtros por estado y por categoría, y búsqueda mientras escribes
- Reordenar arrastrando (ratón o dedo) o con las flechas del teclado
- Tema claro, oscuro o automático (según el sistema)
- Las tareas se guardan en el navegador (`localStorage`)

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

## Comandos

| Comando                | Qué hace                                         |
| ---------------------- | ------------------------------------------------ |
| `npm start`            | Arranca el servidor de desarrollo                |
| `npm test`             | Ejecuta los tests                                |
| `npm run lint`         | Busca errores con ESLint                         |
| `npm run format`       | Formatea el código con Prettier                  |
| `npm run format:check` | Comprueba el formato sin cambiar nada            |
| `npm run check`        | Lint, formato y tests a la vez (antes de commit) |

## Estructura

```
index.html          Estructura de la página
styles.css          Estilos
src/
  app.js            Punto de entrada: estado y eventos
  tasks.js          Lógica de tareas (funciones puras)
  dates.js          Utilidades de fechas (funciones puras)
  storage.js        Guardar y cargar en localStorage
  theme.js          Tema claro, oscuro o automático
  ui.js             Dibujar la página a partir del estado
tests/              Tests de tasks.js, dates.js, storage.js y theme.js
scripts/server.js   Servidor de desarrollo (npm start)
```
