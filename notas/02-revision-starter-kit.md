# Revisión del starter kit

Revisión cerrada el 8 de diciembre de 2026, America/Lima.

El kit se recibió después de la primera entrega. Se revisaron `LEEME.md`, el esqueleto HTML, los TODOs de JavaScript y CSS, la plantilla de bitácora, el dataset y los módulos y workflow de la solución de referencia. Se aplicaron las diferencias funcionales a la implementación existente.

| Aspecto | Diferencia encontrada | Ajuste |
| --- | --- | --- |
| Datos | La primera entrega tenía un dataset propio | Se copia exactamente `starter/data/restaurants.json` a `public/data/restaurants.json`; coincide también con el archivo de la referencia |
| Contrato | `rest-001`, `deliveryMin` y `priceLevel` frente a `r001`, `deliveryMinutes` y `deliveryFee` | Validación, KPIs, órdenes, criterio de buena experiencia y renderer consumen directamente los campos originales |
| Cobertura | El kit tiene 8 distritos y 8 categorías | Las opciones y los contadores se derivan del dataset; incluyen Jesús María, Lince y Magdalena |
| Tarjetas | Faltaban costo de envío y pedidos de 30 días | Se muestran junto a rating y entrega; envío cero se muestra como Gratis y el resto en PEN |
| Semántica | El kit propone lista y definiciones para las métricas | Resultados en `ul`/`li` y métricas en `dl`/`dt`/`dd`, conservando `article` y el diseño |
| KPIs | Nombres y unidad interna distintos | Se usa `{ count, avgRating, avgDelivery, pctOpen }`, con fracción de abiertos entre 0 y 1 |
| Formato | El kit usa `Intl.NumberFormat('es-PE')` | Se formatean rating, promedios, porcentajes, moneda y pedidos con ese locale |
| Orden | Valores diferentes del `select` | Se adoptan los cuatro valores del kit y se aceptan los anteriores al restaurar URLs |
| Enter | El formulario podía enviarse y recargar | Se cancela `submit`; una prueba comprueba `defaultPrevented` y el resultado de la búsqueda |
| Clima | Faltaba el contexto de humedad o precipitación de la referencia | Se piden humedad y precipitación en el mismo request; se valida su respuesta y se muestra una hipótesis de demanda cuando hay garúa o lluvia |
| Documentación | La bitácora describía el dataset reconstruido | Contrato, ejemplos, conteos independientes, capturas y registros se actualizan al kit |

## Integridad de los datos

Los archivos del starter, la referencia y la aplicación tienen el mismo SHA-256:

```text
c7fac0dfb07178370f9706b7d927cbb190b71ed7ad67e2fdc8c469fd48f64373
```

Se conservan los 40 registros, los nueve campos de cada restaurante y los metadatos `generatedAt: "2026-12-01"` y `currency: "PEN"`. La comparación y el inventario están en [contraste-kit.json](evidencias/contraste-kit.json). Una prueba evita alterar el archivo original accidentalmente.

## Decisiones que se conservan

El diseño responsive, tema oscuro, búsqueda sin acentos, validación de datos, timeouts, reintentos, estados vacíos, render mediante `textContent` y carga independiente del clima siguen siendo compatibles con el ejercicio. Se mantienen las versiones ya instaladas y su lockfile: Node 24 cumple «Node 22 LTS o superior»; no hace falta sustituir un entorno reproducible por las versiones exactas de la referencia.

Los IDs y nombres de clases de presentación pueden diferir del esqueleto: se verificó el comportamiento y la semántica, además de conservar los IDs de los cuatro KPIs y el formulario. El módulo de lógica continúa sin acceder al DOM. El workflow existente ya publica en Pages y añade pruebas antes del build, con permisos de escritura limitados al deploy.

El historial previo se conserva como evidencia real de la construcción. No se simula haber partido del kit cuando todavía no estaba adjunto. Las extensiones opcionales siguen fuera de alcance.

## Verificación

- 11 pruebas de Node: dataset exacto, contrato, errores, filtros, órdenes y umbrales.
- 26 comprobaciones de navegador a 375 y 1440 px: incluye envío, pedidos, Enter, enlaces anteriores y contexto de lluvia.
- Axe comprueba ambos temas. Lighthouse Accessibility se vuelve a ejecutar sobre el build actualizado.
- Los KPIs se contrastan independientemente para Miraflores + solo abiertos y Lince completo.
- GitHub Actions ejecuta la suite y publica; se verifican después los bytes del dataset desplegado y el sitio con clima real.

Resultados y capturas en [evidencias](evidencias); estado de publicación en [publicacion.json](evidencias/publicacion.json).
