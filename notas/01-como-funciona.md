# Bitácora — Radar de Restaurantes Lima

Fecha: 7 de diciembre de 2026, zona America/Lima.

La primera entrega se realizó en una carpeta vacía y sin el ZIP de inicio. Al recibir posteriormente `radar-restaurantes-kit`, se compararon su starter y su solución de referencia con la implementación. La versión actual utiliza **los datos originales exactos del kit** y el contrato documentado aquí. El contraste completo está en [02-revision-starter-kit.md](02-revision-starter-kit.md). Este documento registra resultados observados y separa las explicaciones de las pruebas ejecutadas.

## Fase 1 — De una URL a un JSON

### Arquitectura

```mermaid
sequenceDiagram
    participant N as Navegador
    participant P as GitHub Pages
    participant O as Open-Meteo
    N->>P: GET /radar-restaurantes-lima/
    P-->>N: HTML, CSS y módulo JavaScript
    N->>P: GET /radar-restaurantes-lima/data/restaurants.json
    P-->>N: JSON de 40 restaurantes
    N->>O: GET /v1/forecast?latitude=-12.05&...
    O-->>N: JSON + Access-Control-Allow-Origin
    Note over N: validar → filtrar → calcular → renderizar
```

No hay backend ni credenciales en el cliente. GitHub Pages entrega archivos y Open-Meteo aporta el clima. El dataset local y el clima se piden en paralelo: son exactamente dos solicitudes Fetch/XHR al cargar producción. HTML, CSS, JavaScript y favicon son recursos adicionales, no solicitudes de datos.

### DNS: evidencia propia

| Consulta | IPv4 observada |
| --- | --- |
| `nslookup api.open-meteo.com` | `167.114.211.86` |
| `nslookup github.com` | `140.82.113.3` |

Las respuestas completas están en [dns-open-meteo.txt](evidencias/dns-open-meteo.txt) y [dns-github.txt](evidencias/dns-github.txt). Las IP son una observación puntual; pueden cambiar por balanceo de carga, región, caché y disponibilidad. Un dominio puede tener varios registros A/AAAA.

### Request desarmado

[http-clima.txt](evidencias/http-clima.txt) contiene la salida real de `curl -v`:

- Conexión: `Connected to api.open-meteo.com (167.114.211.86) port 443`.
- Handshake: Client hello, Server hello, Certificate, Certificate verify y Finished. Se negoció TLS 1.3 y se validó el certificado.
- Request: `GET /v1/forecast?latitude=-12.05&longitude=-77.04&current=temperature_2m,weather_code&timezone=America/Lima HTTP/1.1`.
- Headers enviados: `Host`, `User-Agent: curl/8.7.1` y `Accept: */*`.
- Respuesta: `HTTP/1.1 200 OK`; `Content-Type: application/json; charset=utf-8`.
- La primera llamada de curl no envía `Origin` y no recibió el header CORS. Al repetir con `Origin: http://127.0.0.1:5173`, se observó `access-control-allow-origin: *`; véase [http-cors-headers.txt](evidencias/http-cors-headers.txt). No se inventó ese header en la primera salida.

HTTPS cifra la ruta, los parámetros, los headers y el cuerpo durante el transporte. El proveedor de internet ve la IP y metadatos de conexión; normalmente puede inferir o ver el dominio por DNS/SNI cuando no hay DNS cifrado/ECH, pero no la ruta ni el query string. HTTPS no oculta el tráfico al servidor de destino.

### Errores distintos

| Caso ejecutado | Resultado observado | Manejo en JavaScript |
| --- | --- | --- |
| `latitude=999` | HTTP 400 y JSON con `error: true` y `reason` | `fetch` resuelve; comprobar `response.ok` |
| `radar-restaurantes.invalid` | curl termina con código 6: no puede resolver el host | `fetch` rechaza; capturar con `catch` |

Salidas: [http-latitud-invalida.txt](evidencias/http-latitud-invalida.txt), [dns-inexistente.txt](evidencias/dns-inexistente.txt). Un 400 demuestra que hubo servidor y respuesta HTTP. Un fallo DNS ocurre antes de HTTP. Curl sin `--fail` termina con código 0 aun cuando el status HTTP sea 400: ambos códigos miden cosas diferentes.

### JSON y tipos

[clima.json](evidencias/clima.json) guarda una respuesta real y [clima-formateado.txt](evidencias/clima-formateado.txt) su salida por `python3 -m json.tool`.

| Campo del clima | Tipo JSON | Significado |
| --- | --- | --- |
| `latitude`, `longitude` | number | Coordenadas de la celda del modelo, no necesariamente idénticas a la consulta |
| `generationtime_ms` | number | Tiempo de generación en milisegundos |
| `utc_offset_seconds` | number | Desfase de Lima respecto a UTC, −18000 s |
| `timezone`, `timezone_abbreviation` | string | Zona horaria y abreviatura |
| `elevation` | number | Elevación en metros |
| `current_units` | object | Unidades de cada campo actual |
| `current_units.time`, `interval`, `temperature_2m`, `weather_code` | string | iso8601, seconds, °C y wmo code |
| `current` | object | Observación actual |
| `current.time` | string | Fecha y hora local ISO 8601 |
| `current.interval` | number | Intervalo de la observación en segundos |
| `current.temperature_2m` | number | Temperatura a dos metros, en °C |
| `current.weather_code` | number | Código WMO |

Esta respuesta exitosa no contiene boolean, null ni array. La respuesta de error sí contiene un boolean (`error: true`). El archivo de restaurantes contiene un array (`restaurants`) y booleanos (`isOpen`). `null` es un valor JSON válido para ausencia explícita; en los KPIs vacíos se usa internamente para que la interfaz muestre «—» y no un promedio ficticio de cero. La petición de clima del producto también incluye ahora `relative_humidity_2m` (porcentaje de humedad) y `precipitation` (milímetros); ambos son números. Las salidas originales de curl se conservan como evidencia histórica de la consulta de la Fase 1.

### Contrato de restaurantes

Raíz original del kit: objeto con `generatedAt: "2026-12-01"`, `currency: "PEN"` y `restaurants` (array de 40 objetos). `validateRestaurants` valida el límite de confianza antes del render. Se verifica mediante SHA-256 que el archivo conserva exactamente los bytes del starter y de la referencia.

| Campo por restaurante | Tipo | Unidad / regla | Ejemplo |
| --- | --- | --- | --- |
| `id` | string | Llave primaria única: `r` + tres dígitos | `r001` |
| `name` | string | Nombre ficticio, no vacío | La Brasa de Don Lucho |
| `district` | string | Distrito de Lima | San Borja |
| `category` | string | Categoría gastronómica | Pollo a la brasa |
| `rating` | number | Puntos de 0 a 5 | 4.2 |
| `deliveryMinutes` | number | Minutos, mayor que cero | 31 |
| `deliveryFee` | number | Costo de envío en PEN, ≥ 0; cero se muestra como Gratis | 2.9 |
| `isOpen` | boolean | Disponibilidad ficticia | false |
| `orders30d` | number | Pedidos de los últimos 30 días; entero ≥ 0 | 1560 |

Comprobación: 40 registros y 40 IDs únicos; 8 distritos y 8 categorías. La comprobación se repite en `tests/logic.test.js`. Ninguno de los nueve campos obligatorios debe ser `null`, en particular la llave primaria `id`.

### Checkpoints

- **CORS:** el navegador bloquea el acceso del JavaScript a una respuesta de otro origen si el servidor no lo autoriza. No es una restricción de curl ni una forma de autenticar una API. Un GET simple puede alcanzar al servidor aunque el navegador luego impida leer la respuesta.
- **BigQuery:** una clave privada en el cliente quedaría expuesta en el código o Network. Se usaría un backend que custodie credenciales y aplique autorización; los flujos OAuth para usuarios requieren un diseño distinto, no pegar una clave de servicio en JavaScript.
- **HTTP frente a HTTPS:** HTTPS agrega autenticación del servidor y cifrado del transporte mediante TLS. HTTP transmite el contenido sin esa protección. En ambos casos el navegador sigue siendo cliente y aplica las reglas de origen.

## Fase 2 — HTML, DOM y estado

`index.html` usa `header`, `nav`, `main`, `section`, `article`, `aside`, `footer`, `form` y `template`. Los resultados son una lista `ul` con un `li` por tarjeta; las cuatro métricas de cada restaurante se organizan en `dl`, `dt` y `dd`. Cada control tiene una etiqueta; el orden también está asociado al formulario por `form="filters"`. Hay enlace para saltar a los resultados, foco visible, anuncios de estado y un aviso para JavaScript desactivado.

La fuente inicial contiene la plantilla y los mensajes de carga. El DOM que muestra Elements contiene las 40 tarjetas clonadas y los KPIs calculados: «Ver código fuente» no incorpora las mutaciones posteriores.

### Prueba real de file://

La prueba de navegador abrió el HTML con protocolo `file://`. Chrome bloqueó el módulo desde origen `null` por CORS: [file-origin.txt](evidencias/file-origin.txt). La página necesita HTTP; los módulos y `fetch` no son un conjunto de archivos para abrir con doble clic.

Para servir la versión nativa sin build: `python3 -m http.server 8000`. La estructura actual usa `public/data/`, por lo que esa variante requiere apuntar el fetch a `public/data/restaurants.json` o servir el build de Vite. En el producto final se utiliza `pnpm dev`; para servir el resultado con Python: `python3 -m http.server 8000 --directory dist`. No se afirma haber desarrollado una fase histórica previa con archivos que no se recibieron.

### Lógica y render

El estado conserva `all` y la disponibilidad de los datos. `readFilters`, `applyFilters` y `computeKpis` reciben y devuelven datos sin tocar `document`. El orquestador lee `FormData`, calcula la vista, actualiza la URL y llama al renderer. El render clona el template, escribe mediante `textContent`, acumula en `DocumentFragment` y utiliza `replaceChildren`.

Se probó un nombre malicioso `<img src=x onerror=alert(1)>`: se muestra literalmente; no se crea ninguna imagen ni se ejecuta código. No se usa `innerHTML`.

Los eventos `input` y `change` recalculan la vista. El `select` de orden, ubicado fuera del formulario, tiene un listener propio porque la asociación mediante `form` no cambia su ascendencia en el DOM. `reset` usa `setTimeout(update, 0)`: deja terminar la acción predeterminada del navegador antes de leer controles ya restablecidos. Se cancela el evento `submit` con `preventDefault` para que Enter no recargue la página. Los valores de orden coinciden con el kit (`rating-desc`, `delivery-asc`, `orders-desc`, `name-asc`); los enlaces publicados con los nombres anteriores se normalizan al leerlos.

El clima tiene su propio `try/catch`, timeout de 10 segundos y reintento. Los datos locales tienen timeout de 12 segundos, validación de forma y valores, y estados de carga, error y vacío. Un error de cualquiera de los dos recursos no detiene el otro.

### KPIs contrastados con conteo independiente

Los cálculos de la tabla se hicieron con Python sobre el JSON y se contrastaron en navegador con las tarjetas. [comprobacion-kpis.json](evidencias/comprobacion-kpis.json) incluye IDs, nombres, sumas y resultados sin redondear.

| Filtros | Visibles | Rating | Entrega | Abiertos |
| --- | --- | --- | --- | --- |
| Miraflores + solo abiertos | 4 | 17.1 / 4 = **4.3** mostrado | 147 / 4 = **37** min mostrado | 4 / 4 = **100%** |
| Lince, abiertos y cerrados | 7 | 30.4 / 7 = **4.3** mostrado | 233 / 7 = **33** min mostrado | 5 / 7 = **71%** |

El rating se muestra con un decimal; los minutos y porcentajes, como enteros. La buena experiencia usa los valores originales: rating ≥ 4.3 y entrega ≤ 35. El redondeo visual no cambia los umbrales.

`computeKpis` devuelve el contrato del kit: `{ count, avgRating, avgDelivery, pctOpen }`; `pctOpen` es una fracción entre cero y uno, formateada mediante `Intl.NumberFormat('es-PE', { style: 'percent' })`. El envío se formatea como moneda PEN y los pedidos como número entero con el mismo locale.

### Checkpoints

- `.toSorted()` devuelve otro array. `.sort()` modifica el array sobre el que se invoca y sería peligroso si ordenase `state.all`: la vista alteraría el dataset fuente. En esta implementación se filtra primero, por lo que cambiar solo `.toSorted()` por `.sort()` ordenaría el array nuevo de `.filter()` y **no** produciría ese bug. Se mantiene `.toSorted()` para expresar el contrato de no mutación, verificado con pruebas.
- No se expone `window.dbg` en producción. En DevTools se puede importar `logic.js` en desarrollo o detenerse en `applyFilters`; los módulos no son variables globales.

## Fase 3 — CSS y diseño responsive

Colores, espacios y radio se definen en `:root`. Los componentes usan `var(...)` para colores y el tema oscuro redefine únicamente tokens. La tipografía usa fuentes del sistema y Georgia, sin requests a fuentes externas. Los símbolos son texto/SVG locales.

El header y los filtros usan Flexbox; `flex-wrap` y `flex: 1.6 1 220px` dejan crecer el buscador. Los KPIs y restaurantes usan Grid con `auto-fit` y `minmax`. Hay una sola media query de tamaño, a 640 px, para apilar el header, ajustar filtros y mostrar dos columnas de KPIs cuando hay espacio. La media query de tema solo redefine tokens.

### Box model y cascada

- `border-box`: una caja de `width: 260px`, `padding: 24px` y borde de 1 px mide 260 px por fuera; con `content-box` mide 310 px. Diferencia: 24 × 2 + 1 × 2 = 50 px. En una card con ancho `auto`, el Grid puede mantener el ancho externo ajustando el contenido; no debe asumirse que siempre aumenta 50 px al quitar la regla.
- `.card .card-name` tiene especificidad (0,2,0); `h3`, (0,0,1). Gana la primera si coinciden origen, importancia y capa.
- `.badge { display: inline-block }` puede anular la regla de ocultación del navegador. `.badge[hidden] { display: none }` vuelve explícito el estado oculto con mayor especificidad. Se prueba el número exacto de badges visibles.
- `auto-fit` colapsa pistas vacías y estira las ocupadas. `auto-fill` conserva las pistas vacías: con dos tarjetas en una grilla ancha, no se expanden de la misma manera.

### Checkpoints

- Los KPIs pasan de cuatro a dos columnas cuando no caben cuatro mínimos de 240 px más sus gaps; el Grid lo calcula sin una media query para tablet.
- Flexbox sirve para distribuir controles en una fila que puede envolver. Grid convendría si se necesitasen columnas alineadas entre varias filas de filtros.
- No hay desbordamiento horizontal a 375 ni a 1440 px, comprobado en los tests. Se revisaron visualmente las capturas claras y oscuras de ambos tamaños.

Capturas reproducibles de navegador (con clima simulado a 22 °C para estabilidad, no son mediciones meteorológicas):

- [Escritorio](evidencias/dashboard-desktop.png) y [móvil a 375 px](evidencias/dashboard-mobile.png).
- [Miraflores filtrado en escritorio](evidencias/filtro-desktop.png) y [móvil](evidencias/filtro-mobile.png).
- [Tema oscuro en escritorio](evidencias/oscuro-desktop.png) y [móvil](evidencias/oscuro-mobile.png).

## Fase 4 — Entorno reproducible y herramientas

[entorno.txt](evidencias/entorno.txt) registra `pwd`, listado, ubicaciones de ejecutables, `node -v`, `pnpm -v` y PATH. Se usaron Node 24.14.0 y pnpm 9.14.2 ya instalados mediante nvm/Homebrew, sin reinstalar herramientas globales. PATH es la lista ordenada de directorios en los que la shell busca un ejecutable: `which node` muestra el primero encontrado.

`pwd` muestra la carpeta actual, `ls -la` lista incluso archivos ocultos, `cd` cambia de carpeta, `mkdir` la crea, `mv` mueve/renombra y `cat` muestra un archivo. Crear y mover archivos son operaciones del working directory, independientes de Git.

### Reproducción

```sh
pnpm install --frozen-lockfile
pnpm dev
pnpm test
pnpm test:e2e
pnpm build
pnpm preview
```

El navegador de los tests locales es Google Chrome instalado. En CI se instala Chromium con `pnpm exec playwright install --with-deps chromium`. En una máquina sin Chrome, usar ese comando y `CI=1 pnpm test:e2e`.

`package.json` define scripts, módulos ES, versión de pnpm y Node mínimo. `pnpm-lock.yaml` fija el árbol exacto y la integridad de las dependencias; `node_modules/` contiene los paquetes descargados y enlaces, regenerables desde el lockfile. `^8.4.1` permite versiones compatibles antes de 9.0.0 al resolver de nuevo; `--frozen-lockfile` evita resolver otras versiones en CI.

### Cinco módulos

| Módulo | Responsabilidad |
| --- | --- |
| `data.js` | Fetch del dataset y validación del contrato |
| `logic.js` | KPIs, búsqueda, filtros, orden y criterio de buena experiencia |
| `render.js` | Opciones del form, tarjetas, indicadores y mensajes |
| `weather.js` | API externa, códigos WMO y estados del widget |
| `main.js` | Estado, eventos, URL y arranque independiente de ambos recursos |

`public/data/restaurants.json` se sirve como `data/restaurants.json` en Vite y se copia así al build. `base: './'` y rutas relativas permiten desplegar bajo `/radar-restaurantes-lima/`. Con `/data/restaurants.json` el navegador iría a la raíz de `tbalbini.github.io`, perdiendo el nombre del repositorio.

`pnpm dev` sirve módulos de desarrollo y recarga en caliente. `pnpm build` genera `dist/` con CSS y JS agrupados/minificados y nombres con hash de contenido. Cuando cambia el contenido cambia la URL del asset: una caché que aún tiene el nombre anterior no se reutiliza para el nuevo. `pnpm preview` sirve esos archivos de producción sin HMR. `node_modules/` y `dist/` se ignoran en Git; el lockfile sí se versiona.

### Evidencia de navegador y accesibilidad

- Los tests registran que hay exactamente dos requests Fetch/XHR iniciales, esperan las dos respuestas y verifican ausencia de errores JavaScript.
- Para carga lenta se retienen ambas respuestas y se comprueban los mensajes antes de liberarlas; es determinista y no depende de una velocidad de red aproximada.
- Se aborta la petición de Open-Meteo para verificar que siguen apareciendo 40 tarjetas; luego se reintenta y se recupera el widget.
- Se devuelve HTTP 500 para el dataset y se comprueba recuperación mediante el botón de reintento.
- Axe revisa WCAG A/AA en claro y oscuro, a 375 y 1440 px; no detectó violaciones. Es una revisión automática, no sustituye una evaluación completa con usuarios.
- Lighthouse Accessibility obtuvo **100/100**. El informe completo está en [lighthouse.json](evidencias/lighthouse.json); se ejecutó con Chrome headless y la API real.
- Para inspeccionar manualmente: Network → Fetch/XHR; ver `restaurants.json` y `forecast`. En Sources → `src/logic.js`, breakpoint en `applyFilters`; cambiar distrito y revisar `filters`. En Elements → Computed, consultar `box-sizing`; en Styles, comprobar `.badge[hidden]`. Las capturas de UI anteriores son del navegador automatizado; no se presentan como capturas manuales del panel DevTools.
- También se abrió **DevTools real de la versión pública** en Google Chrome for Testing. Con `resource-type:fetch`, Network mostró **2 / 6 requests**: `restaurants.json` (200, 3 ms, caché de disco) y `forecast` (200, 110 ms, 1.0 kB transferidos). La captura de ventana se mostró en la conversación; el registro está en [devtools-network.txt](evidencias/devtools-network.txt). Es independiente de las capturas de tests con clima simulado.
- La verificación pública sin mocks pasó a 375 y 1440 px: clima real, filtros, KPIs, URL persistente tras recarga y consola sin errores. Evidencias: [pruebas-publicas.txt](evidencias/pruebas-publicas.txt), [escritorio](evidencias/publico-desktop.json), [móvil](evidencias/publico-mobile.json), [captura pública en escritorio](evidencias/publico-desktop.png) y [móvil](evidencias/publico-mobile.png).

## Fase 5 — Historia, ramas y publicación

Se inició Git antes del código y se cerraron tareas con commits descriptivos. Las fusiones conservan sus commits mediante merge, sin squash ni historial simulado o fechas falsas.

| Rama | Trabajo y resultado |
| --- | --- |
| `feat/filtros-en-url` | `URLSearchParams`, `replaceState`, restauración inicial, validación de opciones y reset; fusionada con `--no-ff` |
| `style/color-marca` | Variante de `--brand` contra otra modificación en main; conflicto real resuelto y fusionado |
| `test/verificacion-dashboard` | Pruebas de lógica, navegador y accesibilidad; fusionada mediante [PR #1](https://github.com/tbalbini/radar-restaurantes-lima/pull/1) |

[conflicto-marca.txt](evidencias/conflicto-marca.txt) conserva los marcadores reales. Se eligió el color de main y se creó un commit de merge con ambos padres. No se usó `reset --hard` ni force push.

### Las tres zonas y deshacer

El working directory contiene las ediciones; el índice contiene exactamente la próxima instantánea preparada; HEAD apunta al último commit. `git diff` compara working directory con índice; `git diff --staged` compara índice con HEAD. `git add -p` puede preparar solo un hunk. Después de preparar un hunk y dejar otro sin preparar, ambos diffs muestran partes diferentes del mismo archivo.

`git restore --staged archivo` saca el cambio del índice sin borrar el trabajo. `git restore archivo` reemplaza el contenido de trabajo por el índice y descarta las ediciones no preparadas: conviene revisar el diff primero. `git revert HASH` agrega un commit inverso y conserva la historia compartida; `reset --hard` y un force push pueden borrar trabajo y reescribir la base sobre la que colaboran otros.

Se ejecutó la práctica de las tres zonas con dos hunks reales y se verificó que solo uno estaba preparado: [git-tres-zonas.txt](evidencias/git-tres-zonas.txt). Se publicó el commit temporal `dc1d201` y luego se revirtió con `0cfe383`, conservando ambos en el remoto: [git-revert.txt](evidencias/git-revert.txt). El archivo de práctica volvió a su contenido correcto.

### Deploy

Repositorio: [tbalbini/radar-restaurantes-lima](https://github.com/tbalbini/radar-restaurantes-lima).

Sitio: [Radar de Restaurantes Lima](https://tbalbini.github.io/radar-restaurantes-lima/).

`.github/workflows/deploy.yml` instala con lockfile congelado, ejecuta pruebas unitarias y de navegador, construye `dist/` y lo publica con las acciones de Pages. Los PR solo verifican; únicamente main despliega. Los permisos de escritura de Pages e ID token se limitan al job de deploy. No hay tokens de GitHub en el repositorio.

### Checkpoints

- Una rama es un puntero a un commit. `git log --graph --all --oneline` muestra la bifurcación y el regreso de cada rama; el merge tiene dos padres. El conflicto no es un tipo especial de commit, es una situación que se resuelve antes de crear el merge.
- La laptop prepara archivos, commits y push. Los servidores de GitHub ejecutan el workflow, instalan dependencias, verifican y construyen; Pages sirve el artefacto. La laptop no tiene que permanecer encendida.
- El resumen de publicación y los resultados finales se guardan en `evidencias/publicacion.json` y `evidencias/git-historia.txt` tras verificar el despliegue.
- La instalación congelada y el build se ejecutaron también en un clon limpio independiente: [clon-limpio.txt](evidencias/clon-limpio.txt).

## Referencias primarias consultadas

- [API Forecast de Open-Meteo](https://open-meteo.com/en/docs): parámetros `current`, zona horaria y códigos WMO.
- [Guía de Vite](https://vite.dev/guide/): requisitos de Node, servidor de desarrollo y build.
- [Workflows de GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages): permisos, artefactos y deploy.

## Límites y diferencias respecto al taller

La primera entrega reconstruyó el starter porque el ZIP aún no estaba disponible. La revisión posterior lo alinea con el archivo original y documenta los cambios sin reescribir el historial. El PR de la tercera rama incorpora la verificación; el badge de buena experiencia ya formaba parte de la implementación inicial. Las prácticas de navegador se cubren con pruebas, capturas y registros reproducibles; no se atribuyen observaciones manuales no realizadas. El registro de DevTools de la primera entrega se mantiene identificado como histórico. Las extensiones opcionales (rating ponderado, gráfico, pronóstico horario y backend) quedan fuera del producto obligatorio.
