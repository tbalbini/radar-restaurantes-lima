# Radar de Restaurantes Lima

Un dashboard estático para explorar **40 restaurantes ficticios** de Lima y responder: ¿qué opciones de un distrito combinan rating ≥ 4.3 y entrega ≤ 35 minutos?

**[Abrir el sitio](https://tbalbini.github.io/radar-restaurantes-lima/)** · **[Bitácora de las cinco fases](notas/01-como-funciona.md)** · **[PR de verificación](https://github.com/tbalbini/radar-restaurantes-lima/pull/1)**

![Dashboard de Radar Lima](notas/evidencias/dashboard-desktop.png)

## Qué incluye

- Cuatro KPIs recalculados para la vista filtrada: cantidad, rating promedio, entrega promedio y porcentaje abierto.
- Búsqueda sin distinción de acentos, distrito, categoría, solo abiertos y cuatro órdenes.
- Filtros compartibles en el query string y botón para restablecerlos.
- Insignia de buena experiencia con límites inclusivos de 4.3 y 35 minutos.
- Clima actual de Lima desde Open-Meteo: carga, éxito, error, timeout y reintento independientes del listado.
- Estados de carga, vacío y error del dataset, validación de datos y render mediante `textContent`.
- HTML semántico, teclado, foco visible, diseño responsive y tema oscuro del sistema.
- CI con pruebas y publicación automática en GitHub Pages al hacer push a main.

Restaurantes, disponibilidad, pedidos, tiempos y ratings son **datos de demostración**, no recomendaciones ni información en vivo. Solo el clima consulta una API real. No se necesita cuenta, backend ni API key.

## Ejecutar

Requisitos: Node **22.12+** (verificado con 24.14.0) y pnpm **9.14.2**.

```sh
git clone https://github.com/tbalbini/radar-restaurantes-lima.git
cd radar-restaurantes-lima
pnpm install --frozen-lockfile
pnpm dev
```

Abre la URL que imprima Vite, normalmente `http://127.0.0.1:5173`. El HTML no se abre por doble clic: los módulos y fetch necesitan un origen HTTP.

```sh
pnpm test        # contratos, cálculos, filtros, orden y fronteras
pnpm test:e2e    # flujos de navegador a 375 y 1440 px; usa Chrome local
pnpm build      # genera dist/
pnpm preview    # sirve el build de producción
```

Para tests en una máquina sin Chrome:

```sh
pnpm exec playwright install --with-deps chromium
CI=1 pnpm test:e2e
```

Las dependencias son solo herramientas de desarrollo: Vite, Playwright y axe. El sitio publicado ejecuta JavaScript nativo y CSS, sin frameworks ni librerías de interfaz.

## Estructura

```text
index.html                  HTML semántico y template de tarjeta
public/data/restaurants.json Dataset ficticio de 40 registros
src/
  data.js                   Fetch y validación
  logic.js                  Funciones puras de negocio
  render.js                 Escritura segura del DOM
  weather.js                Open-Meteo y estados del widget
  main.js                   Estado, eventos y filtros en URL
  styles.css                Tokens, Flexbox, Grid y modo oscuro
tests/                      Pruebas unitarias y de navegador
notas/                      Enunciado, bitácora y evidencia
.github/workflows/deploy.yml Verificación y publicación
```

## Aprendizajes por fase

| Fase | Aplicación concreta |
| --- | --- |
| Web y HTTP | DNS, TLS, headers, JSON, CORS y diferencia entre error de red y HTTP 400, con salidas reales de terminal |
| HTML y DOM | Semántica, template, estado → render, fragmentos, textContent y orden del evento reset |
| CSS | Tokens, box model, especificidad, cascada de hidden, Flexbox, Grid y adaptación a móvil |
| Entorno | Node, pnpm, lockfile, cinco módulos ES, Vite, hash de assets y build reproducible |
| Git | Commits por tarea, tres ramas fusionadas, conflicto real resuelto, PR y despliegue en Pages |

## Verificación

Se verificaron los cuatro KPIs con dos combinaciones contadas de forma independiente: Miraflores + solo abiertos y Barranco completo. Los tests de navegador comprueban filtros, URL compartida, reset, órdenes, estados de carga, recuperación de errores, render seguro, badges y ausencia de desbordamiento. Axe no detectó violaciones WCAG A/AA en claro y oscuro; **Lighthouse Accessibility: 100/100**.

Las capturas automatizadas usan un clima fijo para ser reproducibles; la aplicación utiliza el clima real. Las salidas y el informe completo están en [notas/evidencias](notas/evidencias).

Resultado final: **10 pruebas unitarias, 20 de navegador y 2 comprobaciones de producción con clima real**, todas correctas. La instalación y build también pasaron en un clon limpio. [Registro de publicación](notas/evidencias/publicacion.json).

## Publicación

Pages utiliza **GitHub Actions** como fuente. El workflow verifica PR y main; publica únicamente main tras pasar las pruebas. `base: './'` y `fetch('data/restaurants.json')` mantienen las rutas correctas bajo el nombre del repositorio. `dist/` y `node_modules/` no se suben a Git.

Para publicar una copia en tu cuenta, cambia los enlaces de este README, activa Pages → Source → GitHub Actions y haz push a main.

## Origen y alcance

Se implementó el enunciado [Proyecto integrador — Radar de Restaurantes Lima](notas/enunciado.md). El ZIP de inicio no estaba disponible, por lo que se creó una base propia y un contrato documentado. Se completó el alcance obligatorio; las extensiones de análisis ponderado, gráficos, pronóstico horario y backend no forman parte de esta versión.

Clima: [Open-Meteo](https://open-meteo.com/), con atribución visible en el widget. El producto no almacena datos personales.
