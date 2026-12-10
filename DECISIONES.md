# Decisiones del proyecto

Decisiones importantes tomadas durante el desarrollo de Bocado.

## IA

- **Dos proveedores: Gemini (gratis, por defecto) y Claude (de pago).** Se elige en Ajustes → IA; cada uno tiene su clave y su modelo. El código común (prompts, esquemas, limpieza de resultados) está en `src/lib/ia.ts`; cada proveedor en `ia-gemini.ts` / `ia-claude.ts`, cargado solo cuando se usa.
- **Gemini usa el endpoint clásico `generateContent`**, no la nueva Interactions API: esta exige la cabecera `Api-Revision`, que Google no permite en peticiones desde el navegador (CORS, comprobado). `generateContent` sigue soportado oficialmente y sí funciona desde la PWA.
- Gemini: JSON con `generationConfig.responseMimeType` + `responseJsonSchema` (mismo esquema que Claude). Si el modelo rechazara el esquema, se reintenta pidiendo JSON y describiendo el esquema en el texto. Modelo por defecto `gemini-3.5-flash-lite` (estable, gratis, acepta imágenes); alternativa `gemini-4-hydrogen`.
- Quien ya tuviera guardada una clave de Claude antes de existir Gemini sigue con Claude (`normalizarAjustes`).
- **Safari en iOS falla al abrir cursores de IndexedDB** ("UnknownError: Unable to open cursor"). No se usan `orderBy().uniqueKeys()` ni recorridos con cursor: la racha cuenta registros día a día con `count()` y los pesos se ordenan en memoria. `scripts/probar-webkit.mjs` recorre la app en WebKit simulando ese fallo.

- **Claude: salidas estructuradas en vez de `tool_choice` forzado.** El prompt pedía tool use con `tool_choice` forzado (`registrar_comida`). Con `claude-sonnet-5-5` (y Opus 5.5) **la API rechaza el `tool_choice` forzado con un error 400**. Para obtener el mismo JSON fiable uso *structured outputs* (`output_config.format` con un JSON Schema), que garantiza que la respuesta cumple exactamente el esquema pedido: `es_comida`, `nombre`, `items[]`, `confianza`, `nota`. Los totales se calculan en la app sumando los items.
- **SDK oficial de Anthropic** (`@anthropic-ai/sdk`) con `dangerouslyAllowBrowser: true`, que envía la cabecera `anthropic-dangerous-direct-browser-access: true`. El SDK pone solo `x-api-key` y `anthropic-version` correctas, así que no hay que mantener a mano la versión de la cabecera.
- **Reintento automático en otro modelo** (`fallbacks: "default"`, beta `server-side-fallback-2026-07-01`) para los modelos que lo admiten (Sonnet 5.5, Opus 5.5, Fable): si el modelo rechaza la petición por sus filtros de seguridad, la API la repite en otro modelo dentro de la misma llamada. Con otros modelos (p. ej. Haiku) no se envía.
- `effort: "medium"`: buen equilibrio entre precisión y tiempo de respuesta para analizar un plato.
- El análisis de una foto corre en segundo plano: la tarjeta «Analizando…» se guarda en IndexedDB y, si cierras la app a medias, el análisis se relanza al volver a abrirla.
- El progreso en porcentaje de la tarjeta es **simulado** (la API no informa del avance): sube rápido al principio, se frena cerca del 95 % y salta al 100 % al terminar.

## Datos

- Las fotos se guardan como data URL JPEG (≤ 1.568 px, calidad 0,85) y la miniatura (~400 px), para que la copia de seguridad JSON pueda incluirlas sin conversiones.
- Los productos de código de barras usan la imagen de Open Food Facts por URL (sin descargarla), así que esa miniatura solo se ve con conexión.
- La copia de seguridad **no incluye la clave de API por defecto** (hay un interruptor para incluirla). Al importar una copia sin clave se conserva la que ya hay en el iPhone.
- La exportación usa la hoja de compartir de iOS (`navigator.share`) para poder «Guardar en Archivos»; si no está disponible, descarga el archivo.

## Cálculos

- Las kcal se redondean a la decena **antes** de repartir los macros; las grasas se redondean a gramos enteros y los carbohidratos son lo que queda. Así el caso obligatorio da exactamente 2.290 / 170 / 69 / 247.
- Si el gasto diario ya está por debajo del mínimo seguro (1.500 / 1.200 / 1.350 kcal), el objetivo se queda en el mínimo, el ritmo real es 0 y no se muestra fecha estimada.
- Para mantener peso, el objetivo tampoco baja del mínimo seguro.
- **Tira semanal**: verde = dentro de ±10 % del objetivo, rojo = más del 110 %. Si el día tiene registros pero no llega al 90 %, se dibuja un anillo negro parcial con el progreso (no estaba especificado).
- **Racha**: cuenta los días seguidos con al menos una comida o un ejercicio registrado. Si hoy aún no has registrado nada, la racha sigue viva desde ayer.
- Las semanas van de lunes a domingo (formato español), con iniciales L M X J V S D.
- Ejercicio: tabla MET local (Compendium of Physical Activities). Las kcal quemadas **no** suman al objetivo salvo que actives el interruptor en Ajustes.

## Interfaz

- Navegación propia con una pila de pantallas (sin router) para tener transiciones tipo iOS y que no cambie la URL (en una PWA instalada no hay barra de direcciones).
- Selectores tipo rueda hechos con `scroll-snap` (sin librerías), y regla de peso horizontal con precisión de 0,1 kg.
- Icono propio: galleta mordida en negro sobre blanco (se descartó un círculo con rabito porque recordaba a una manzana).
- La pantalla de Progreso (Recharts) se carga bajo demanda para que la app arranque más rápido.
- Datos de ejemplo solo en desarrollo: abre `http://localhost:5173/?demo=1` con un perfil ya creado (borra y sustituye las comidas y pesos).

## Publicación

- GitHub Pages con GitHub Actions (`.github/workflows/deploy.yml`). El workflow pasa `BASE_PATH=/<repositorio>/` a Vite y ejecuta los tests antes de publicar.

## Recetas

- Pestaña propia (Inicio / Progreso / Recetas / Ajustes). Flujo en tres pasos: lo que tienes (texto y/o foto) → la IA reconoce los ingredientes y sugiere 4–8 condimentos o extras saludables, que el usuario elige → la IA crea la receta (raciones, tiempo, dificultad, ingredientes con cantidades, pasos con minutos, nutrición por ración y un consejo).
- Dos llamadas a la IA (`identificarIngredientes` y `crearReceta` en `src/lib/ia.ts`) con salida JSON por esquema, igual que las comidas; funcionan con Gemini y con Claude.
- «Cocinar paso a paso»: un paso por pantalla con letra grande, temporizador cuando el paso tiene minutos (vibra al acabar, si el móvil lo permite) y la pantalla se mantiene encendida con la Wake Lock API si está disponible.
- Las recetas se guardan en la tabla `recetas` (Dexie versión 2; las tablas anteriores no cambian) y entran en la copia de seguridad. «Me he comido una ración» registra una comida con la nutrición por ración.
- La lista de recetas se lee con `toArray()` y se ordena en memoria (sin cursores, por el fallo de Safari en iOS).
