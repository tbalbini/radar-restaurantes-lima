# Proyecto integrador — Radar de Restaurantes Lima

Dec 3, 2026 · @miguel

## Resumen

Vas a construir **Radar de Restaurantes Lima**: un dashboard web estático que lista 40 restaurantes ficticios, calcula KPIs operativos en el navegador, permite filtrar y muestra el clima actual de Lima desde una API pública. Cada sesión del Bloque 1 agrega una capa al mismo producto; al final queda publicado en GitHub Pages con un historial de Git limpio.

La pregunta de negocio que responde: *¿qué restaurantes de un distrito ofrecen buena experiencia (rating ≥ 4.3 y entrega ≤ 35 min), y en qué contexto de demanda estamos hoy (clima)?* Es el tipo de vista que harías en Looker, pero aquí ves cada request, cada nodo del DOM y cada regla CSS.

**Definition of done**

- URL pública (GitHub Pages) que se ve bien en móvil y desktop.
- 4 KPIs que se recalculan al filtrar: restaurantes visibles, rating promedio, tiempo de entrega promedio, % abiertos.
- Filtros: texto, distrito, categoría, solo abiertos y orden.
- Widget de clima con estados de carga, éxito y error.
- Repo con 15 commits o más, 3 ramas mergeadas como mínimo y un README.

**Kit de inicio** (`radar-restaurantes-kit.zip`, enviado en el chat): `starter/` trae los datos y el esqueleto con TODOs numerados por fase; `solucion-referencia/` trae una versión terminada para comparar **después** de cada fase, no antes.

**Regla de oro:** haz `git init` en la Fase 1 y un commit al cerrar cada tarea. La Fase 5 profundiza en ramas y remotos, pero el hábito empieza el primer día. Esfuerzo estimado: 2–4 h por fase.

## Arquitectura

El proyecto es 100% del lado del cliente: el servidor solo entrega archivos y todo el cálculo (filtros, KPIs, render) ocurre en el navegador. Eso hace visible cada pieza del modelo cliente-servidor.

&#91;embedded content: arquitectura · cliente, 3 servidores, flujo de deploy\]

Los requests 1 y 2 van al mismo origen (tu dominio); el 3 va a otro origen, por eso el navegador exige que Open-Meteo lo autorice con CORS.

| Fase | Sesión | Pieza que agrega | Entregable principal |
| --- | --- | --- | --- |
| 1 | How the Web Works | Contrato de datos y análisis de requests | `notas/01-como-funciona.md` |
| 2 | HTML & DOM | Estructura semántica y render dinámico | `index.html`, `src/main.js` |
| 3 | CSS Fundamentals | Layout responsive y sistema visual | `src/styles.css` |
| 4 | Development Environment | Proyecto Node con Vite y módulos ES | `package.json`, `src/*.js`, `dist/` |
| 5 | Git & Version Control | Ramas, merge, remoto y publicación | Repo en GitHub + URL de Pages |

## Fase 1 — How the Web Works

**Objetivo:** explicar, con evidencia de tu propia terminal, todo lo que ocurre entre escribir una URL y recibir un JSON. **Entregable:** `notas/01-como-funciona.md` completo (la plantilla viene en el kit).

Analogía de negocio: un request es un pedido en la app. El cliente pide algo concreto (método + ruta + parámetros), el servidor responde con un estado (200 entregado, 404 no existe, 500 falló la cocina) y un cuerpo (el JSON). HTTP no recuerda pedidos anteriores: cada request llega solo, como un pedido sin historial.

**Tareas**

1. **Arranca el repo.** Descomprime el kit, entra a `starter/` y ejecuta `git init`, `git add .` y `git commit -m "chore: estado inicial del starter"`. Solo esos tres comandos por ahora.
2. **DNS.** Ejecuta `nslookup api.open-meteo.com` y `nslookup github.com`. Anota las IPs y explica por qué un dominio puede devolver varias.
3. **Un request desarmado.** Ejecuta: `curl -v "https://api.open-meteo.com/v1/forecast?latitude=-12.05&longitude=-77.04&current=temperature_2m,weather_code&timezone=America/Lima"` En la salida, marca: conexión al puerto 443, handshake TLS, línea del request (método, ruta, versión HTTP), headers enviados, código de estado, `content-type` y `access-control-allow-origin`.
4. **Rompe cosas a propósito.** Cambia `latitude=-12.05` por `latitude=999`: esperas un 4xx con un mensaje en JSON. Luego cambia el host por uno inexistente: ahora falla el DNS y no hay respuesta HTTP. Anota la diferencia entre *no hubo respuesta* y *hubo respuesta con error*; en la Fase 2 la vas a manejar con `try/catch` y `res.ok`.
5. **JSON.** Ejecuta `curl -s "<la URL>" | python3 -m json.tool` y clasifica cada valor por tipo: string, number, boolean, null, object, array.
6. **Contrato de datos.** Abre `data/restaurants.json` y completa la tabla de contrato de la bitácora (campo, tipo, unidad, ejemplo). Verifica que no haya ids duplicados con: `python3 -c "import json;r=json.load(open('data/restaurants.json'))['restaurants'];print(len(r),len({x['id'] for x in r}))"`
7. **Cierra la fase.** Commit con `docs: bitácora fase 1 y contrato de datos`.

**Checkpoint** — deberías poder responder sin mirar:

- En HTTPS, ¿qué parte de la URL puede ver tu proveedor de internet y cuál viaja cifrada?
- ¿Por qué tu página puede llamar a Open-Meteo pero fallaría con una API que no envía el header CORS? ¿Quién bloquea: el servidor o el navegador?
- Si los datos vinieran de BigQuery, ¿por qué no podrías consultarlo directo desde el navegador? (Pista: dónde quedarían las credenciales.)

## Fase 2 — HTML & DOM

**Objetivo:** una página que carga los 40 restaurantes, los pinta como cards, calcula 4 KPIs y reacciona a los filtros sin recargar. **Entregable:** `index.html` (TODOs 2.1–2.6) y `src/main.js` (TODOs 2.7–2.13).

La idea central: el HTML es el documento inicial; el DOM es el árbol vivo que el navegador construye a partir de él y que JS puede modificar. Tu app sigue el patrón **estado → render**: los datos viven en `state.all`, y cada cambio de filtro recalcula y vuelve a pintar. Es lo mismo que un dashboard en Looker: el dataset no cambia, cambia la vista filtrada.

**Tareas**

1. **Estructura semántica (2.1–2.5).** `header`, `main`, `section`, `article`, `aside`, `footer`, `form` con `label`. Elige la etiqueta por significado, no por cómo se ve; si todo es `div`, un lector de pantalla no entiende la página.
2. **Valida el árbol.** En DevTools > Elements, colapsa todo y revisa que la jerarquía cuente la historia de la página sin leer el texto.
3. **Plantilla (2.6).** Arma la card dentro de `<template>`: el navegador la parsea pero no la muestra hasta que JS la clona.
4. **El error de `file://` (2.7).** Abre `index.html` con doble clic y lee el error de la consola. Luego sirve la carpeta con `python3 -m http.server 8000` y abre `http://localhost:8000`. Explica en la bitácora por qué el primer intento falló: es el mismo modelo cliente-servidor de la Fase 1.
5. **Lógica pura (2.8–2.10).** `computeKpis`, `readFilters` y `applyFilters` no tocan el DOM: reciben datos y devuelven datos. Como `main.js` es un módulo, sus funciones no son globales: exponlas un momento con `window.dbg = { computeKpis, state }` y prueba `dbg.computeKpis(dbg.state.all)` en la consola antes de pintar nada.
6. **Render (2.11).** `cloneNode(true)` por restaurante, rellena con `textContent` (nunca `innerHTML` con datos externos: es la puerta a un ataque XSS), acumula en un `DocumentFragment` y termina con `replaceChildren`.
7. **Eventos (2.12).** Escucha `input` y `change` en el form. Luego `reset`: notarás que `update()` muestra los valores viejos porque el evento ocurre antes de limpiar el form. Arréglalo con `setTimeout(update, 0)` y explica por qué funciona.
8. **Clima (2.13).** Segundo `fetch`, ahora a otro origen. Debe fallar de forma aislada: si Open-Meteo no responde, la lista sigue funcionando.
9. Commits sugeridos: `feat: estructura semántica`, `feat: render de cards y KPIs`, `feat: filtros`, `feat: widget de clima`.

**Checkpoint**

- Con todo en "Miraflores" + "Solo abiertos", ¿los 4 KPIs coinciden con lo que contarías a mano en las cards?
- ¿Qué diferencia hay entre el HTML que ves en *Ver código fuente* y el de DevTools > Elements?
- ¿Por qué `applyFilters` usa `.toSorted()` en vez de `.sort()`? Rompe la app con `.sort()` y describe el bug.

## Fase 3 — CSS Fundamentals

**Objetivo:** que el dashboard se lea bien en un iPhone y en un monitor de 1440 px sin duplicar código. **Entregable:** `src/styles.css` (TODOs 3.1–3.10), sin frameworks.

Tres ideas sostienen todo CSS: el **box model** (cada elemento es una caja de contenido + padding + border + margin), la **cascada** (cuando dos reglas chocan, gana la de mayor origen, luego especificidad, luego orden) y el **layout** (Flexbox para una dimensión, Grid para dos). Lo demás son propiedades.

**Tareas**

1. **Tokens (3.1).** Define colores, espacios y radio como custom properties en `:root`. Regla: ninguna regla de componente lleva un color escrito a mano. Es el equivalente de definir métricas una sola vez en tu capa semántica de BI.
2. **Box model (3.2).** Aplica `box-sizing: border-box`, luego coméntalo y mide una card en DevTools > Computed. Anota cuántos píxeles cambió el ancho y por qué.
3. **Flexbox (3.4 y 3.6).** Header: título a la izquierda y clima a la derecha. Filtros: `flex-wrap` para que bajen de línea; el buscador crece con `flex: 1 1 220px`.
4. **Grid (3.5 y 3.7).** KPIs y cards con `repeat(auto-fit, minmax(…, 1fr))`. Redimensiona la ventana: las columnas se reorganizan sin una sola media query. Prueba `auto-fill` vs `auto-fit` con solo 2 cards visibles y explica la diferencia.
5. **Cascada (3.8).** Pon `display: inline-block` en `.badge` y oculta un badge con el atributo `hidden`. No desaparece: tu regla de autor le gana al estilo del navegador para `[hidden]`. Arréglalo con `.badge[hidden] { display: none; }` y verifica en DevTools > Styles qué regla aparece tachada.
6. **Responsive (3.9).** Una sola media query a 640 px para apilar el header. Prueba con DevTools > Toggle device toolbar.
7. **Bonus (3.10).** Modo oscuro con `prefers-color-scheme` redefiniendo solo los tokens. Si tuviste que tocar otra regla, el paso 1 no quedó bien.
8. Commits sugeridos: `style: tokens y reset`, `style: layout con flex y grid`, `style: responsive y modo oscuro`.

**Checkpoint**

- Calcula a mano la especificidad de `.card .card-name` y de `h3` y di cuál gana.
- ¿Por qué los KPIs bajan de 4 a 2 columnas en un tablet si no escribiste esa media query?
- ¿Cuándo usarías Grid en lugar de Flexbox para la fila de filtros?

## Fase 4 — Development Environment

**Objetivo:** pasar de "archivos sueltos servidos con Python" a un proyecto Node reproducible, con dev server, build de producción y código en módulos. **Entregable:** `package.json`, `pnpm-lock.yaml`, `vite.config.js` y `src/` dividido en 5 módulos.

Por qué importa: un proyecto reproducible es uno que otra persona clona, ejecuta `pnpm install` y obtiene exactamente las mismas versiones. Es el mismo principio que fijar versiones de un pipeline de datos para que el número de hoy coincida con el de mañana.

**Tareas**

1. **Terminal.** Practica `pwd`, `ls -la`, `cd`, `mkdir`, `mv`, `cat` y `which`. Explica qué es el `PATH` usando la salida de `echo $PATH` y `which node`.
2. **Node y pnpm.** Instala Node 22 LTS o superior (con `nvm` o `fnm` para poder cambiar de versión) y luego `npm install -g pnpm`. Verifica con `node -v` y `pnpm -v`.
3. **package.json.** Ejecuta `pnpm init`, agrega `"type": "module"` y luego `pnpm add -D vite`. Abre `pnpm-lock.yaml` y `node_modules/` y explica qué guarda cada uno, y qué significa el `^` en la versión.
4. **Scripts.** Define `dev: vite`, `build: vite build` y `preview: vite preview`. Crea `vite.config.js` con `base: './'` (la solución de referencia explica por qué). Corre `pnpm dev` y abre `http://localhost:5173`.
5. **Archivos estáticos.** Mueve `data/` a `public/data/`. El `fetch('data/restaurants.json')` no cambia: Vite sirve `public/` en la raíz. Compruébalo en Network.
6. **Módulos ES.** Divide `main.js` en `data.js` (fetch), `logic.js` (KPIs, filtros, orden), `render.js` (DOM), `weather.js` (API externa) y `main.js` (orquestador). Regla: `logic.js` no puede mencionar `document`.
7. **Build.** Corre `pnpm build` y abre `dist/`: archivos minificados con hash en el nombre. Averigua por qué el hash evita que un usuario vea una versión vieja en caché. Sírvelo con `pnpm preview`.
8. **DevTools a fondo.**
   - Network: filtra por Fetch/XHR, revisa status y tiempos de `restaurants.json` y `forecast`.
   - Network: aplica throttling "Slow 4G" y verifica que se vean los mensajes de carga.
   - Network: bloquea `api.open-meteo.com` (clic derecho > Block request domain); la lista debe seguir funcionando.
   - Sources: pon un breakpoint en `applyFilters` e inspecciona `f` al cambiar un filtro.
   - Lighthouse: corre una auditoría y apunta a 90 o más en Accessibility.
9. Agrega `node_modules/` y `dist/` a `.gitignore`. Commits sugeridos: `build: configurar vite y pnpm`, `refactor: separar en módulos ES`.

**Checkpoint**

- ¿Por qué `node_modules/` no va a Git pero `pnpm-lock.yaml` sí?
- ¿Qué diferencia hay entre lo que sirve `pnpm dev` y lo que queda en `dist/`?
- ¿Qué pasaría en GitHub Pages si usaras `fetch('/data/restaurants.json')` con barra inicial?

## Fase 5 — Git & Version Control

**Objetivo:** el proyecto vive en GitHub, se publica solo en cada push a `main` y su historial cuenta cómo se construyó. **Entregable:** repo público con 15 commits o más, 3 ramas mergeadas (una con conflicto resuelto, una vía pull request), README y URL de GitHub Pages funcionando.

Modelo mental: Git tiene tres zonas. El **working directory** (tus archivos), el **staging area** (lo que irá en el próximo commit) y el **repositorio** (la historia de snapshots). Una rama es solo un puntero móvil a un commit; por eso crear ramas es barato y conviene hacerlo por cada cambio.

**Tareas**

1. **Lee tu historia.** `git log --oneline --graph`. Si vienes haciendo commits desde la Fase 1, ya deberías tener 10 o más.
2. **Las tres zonas.** Edita dos cosas distintas en un archivo. Usa `git diff`, `git add -p` para preparar solo una, y luego `git diff --staged`. Explica qué hay en cada zona.
3. **Rama de feature.** `git switch -c feat/filtros-en-url`. Guarda los filtros en el query string (`?district=Miraflores&openOnly=on`) con `URLSearchParams` y `history.replaceState`, para que un link compartido abra la misma vista. Conecta con la Fase 1: es el mismo query string que usaste en curl. Haz merge a `main`.
4. **Conflicto a propósito.** Crea `style/color-marca` y cambia `--brand` a un color. Vuelve a `main` y cambia `--brand` a otro. Al hacer merge, Git se detiene: abre el archivo, lee los marcadores `<<<<<<<`, `=======` y `>>>>>>>`, decide y haz commit.
5. **Deshacer sin miedo.** Practica `git restore <archivo>` (descartar cambios), `git restore --staged <archivo>` (sacar de staging) y `git revert <hash>` (deshacer un commit ya publicado creando uno nuevo).
6. **Remoto.** Crea un repo vacío en GitHub (sin README), autentícate con `gh auth login` o una llave SSH, y ejecuta `git remote add origin <url>` y `git push -u origin main`.
7. **Deploy.** Copia `.github/workflows/deploy.yml` de la solución de referencia. En GitHub > Settings > Pages > Source elige "GitHub Actions" y haz push. Sigue el job en la pestaña Actions hasta obtener `https://<usuario>.github.io/<repo>/`.
8. **Pull request.** En una rama `feat/badge-buena-experiencia`, marca las cards con rating 4.3 o más y entrega de 35 min o menos. Haz push, abre el PR, revisa el diff en GitHub, mergea allí y luego `git pull` en local.
9. **README.** Qué es, captura de pantalla, URL pública, cómo correrlo (`pnpm install`, `pnpm dev`) y qué aprendiste en cada fase. Commit: `docs: README`.

**Checkpoint**

- Dibuja en papel el grafo de commits después del merge con conflicto y compáralo con `git log --graph`.
- ¿Por qué `git revert` es seguro en una rama compartida y `git reset --hard` + `push --force` no lo es?
- ¿Qué parte del deploy ocurre en tu laptop y qué parte en los servidores de GitHub?

## Rúbrica final y extensiones

El proyecto está terminado cuando cumples los 10 criterios de abajo. Úsalos como checklist; cada uno apunta a la sesión que lo evalúa.

- [ ] La URL pública de GitHub Pages carga sin errores en Console (Sesiones 1 y 5).
- [ ] En Network se ven exactamente 2 requests de datos: `restaurants.json` (mismo origen) y `forecast` (Open-Meteo) (Sesión 1).
- [ ] La bitácora responde los checkpoints de las 5 fases con evidencia propia: salidas de terminal y capturas de DevTools (Sesiones 1 y 4).
- [ ] El HTML no usa `div` donde existe una etiqueta semántica, y cada control del form tiene su `label` (Sesión 2).
- [ ] Ningún dato externo se inserta con `innerHTML` (Sesión 2).
- [ ] Los 4 KPIs cuadran con un conteo a mano para al menos 2 combinaciones de filtros (Sesión 2).
- [ ] Se ve bien a 375 px y a 1440 px, y no hay colores escritos fuera de los tokens (Sesión 3).
- [ ] Lighthouse da 90 o más en Accessibility (Sesión 4).
- [ ] `pnpm install && pnpm build` funciona en un clon limpio del repo (Sesión 4).
- [ ] El historial tiene 15 commits o más con mensajes descriptivos, 3 ramas mergeadas y un PR (Sesión 5).

**Extensiones opcionales**, ordenadas de menor a mayor esfuerzo:

1. **Rating ponderado.** Agrega un KPI de rating ponderado por `orders30d` y compáralo con el promedio simple. ¿Qué restaurantes mueven la diferencia? Es el clásico promedio simple vs ponderado que ves en BI.
2. **Estados vacíos y de carga.** Agrega un skeleton de cards mientras llega el JSON y pruébalo con throttling en DevTools.
3. **Gráfico sin librerías.** Pinta un bar chart de restaurantes por categoría con `div`s y CSS Grid, o con SVG generado desde JS.
4. **Datos reales de clima por hora.** Pide `hourly=precipitation_probability` a Open-Meteo y muestra las próximas 6 horas como "ventana de demanda".
5. **Puente al Bloque 2.** Reemplaza `restaurants.json` por un endpoint propio (por ejemplo, una función serverless) que lea de una fuente real. Ahí aparecen las credenciales del lado del servidor del checkpoint de la Fase 1.
