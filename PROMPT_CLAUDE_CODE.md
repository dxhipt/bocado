# Proyecto: app de calorías con IA (PWA para iPhone) — estilo Cal AI

## Contexto
Quiero una app de seguimiento de calorías para **uso personal**, muy parecida a Cal AI en funciones y estética.
- Trabajo en **Windows** y uso un **iPhone**. No tengo Mac.
- Por eso la app será una **PWA** (web app instalable): la publico gratis en internet y en el iPhone la añado desde Safari con "Compartir → Añadir a pantalla de inicio". Tiene que abrirse a pantalla completa y sentirse como una app nativa de iOS.
- Nombre de la app: **Bocado**. No uses el nombre, el logo ni la manzana de Cal AI: crea un nombre/icono propios (icono simple, negro sobre blanco).
- Toda la interfaz en **español de España**, unidades métricas (kg, cm, ml).
- En `referencia/home.png` tienes una captura de Cal AI. **Mírala antes de diseñar nada**: es la estética que quiero (sin copiar su marca).

Trabaja por fases, compila y prueba al final de cada una, y no me preguntes nada salvo que estés bloqueado. Si tomas una decisión importante, apúntala en `DECISIONES.md`.

## Stack
- Vite + React + TypeScript + Tailwind CSS.
- `vite-plugin-pwa` (manifest, service worker, caché del "app shell" para que abra sin conexión).
- Dexie (IndexedDB) para guardar todo en el propio iPhone. Llama a `navigator.storage.persist()`.
- `lucide-react` para iconos. Recharts (o SVG propio) para gráficas.
- Vitest para tests de la lógica de cálculo.
- Comprueba primero que hay Node.js LTS instalado (`node -v`); si no, dime cómo instalarlo en Windows y para.

## Requisitos PWA / iOS
- `manifest`: `display: standalone`, `theme_color` y `background_color` claros, iconos 192/512 y `apple-touch-icon` 180×180.
- Metas: `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style` (default), `viewport-fit=cover`.
- Respeta `env(safe-area-inset-*)` (notch y barra inferior). La barra de pestañas va por encima del indicador de inicio.
- Inputs con `font-size: 16px` como mínimo (evita el zoom de iOS). Sin rebote raro al hacer scroll en el body; el scroll va dentro de cada pantalla.
- Que nada parezca una web: sin subrayados, sin selección de texto en botones, transiciones suaves entre pantallas, `-webkit-tap-highlight-color: transparent`.

## Estética (sacada de la captura)
- Fondo gris muy claro con un degradado sutilísimo (≈ `#F7F7F9` → `#EEF0F4`, con un toque frío/rosado arriba).
- Tarjetas blancas, esquinas muy redondeadas (≈ 24 px), sombra muy suave (≈ `0 4px 24px rgba(0,0,0,.05)`), borde casi invisible.
- Tipografía del sistema (`-apple-system`, SF Pro en el iPhone). Números grandes en negrita (700–800), cifras tabulares. Texto secundario gris (≈ `#8A8A8E`).
- Color principal **negro**: botones principales en píldora negra a todo el ancho (alto ≈ 56 px), anillos de progreso negros.
- Colores de macros: proteína rojo coral (≈ `#E5534B`, icono muslo de pollo), carbohidratos naranja (≈ `#E8A33D`, icono espiga), grasas azul (≈ `#4A90E2`, icono gota). Verde ≈ `#34C759` para "dentro del objetivo" y rojo ≈ `#FF3B30` para "pasado".
- Modo claro (como Cal AI). Mucho aire, poca densidad, todo táctil (objetivos de 44 px como mínimo).

## 1. Onboarding (primera vez que se abre)
Una pregunta por pantalla, como Cal AI: barra de progreso fina arriba, flecha para volver atrás, título grande, opciones en tarjetas grandes seleccionables (la elegida en negro con texto blanco) y botón negro "Continuar" abajo (desactivado hasta responder).
1. **Sexo**: Hombre / Mujer / Otro.
2. **¿Cuántos entrenamientos haces a la semana?** 0–2 ("De vez en cuando") / 3–5 ("Unos cuantos por semana") / 6+ ("Atleta dedicado").
3. **Altura y peso**: selectores tipo rueda (cm y kg con decimal).
4. **Fecha de nacimiento**: selector tipo rueda (día, mes, año). Calcula la edad.
5. **¿Cuál es tu objetivo?** Perder peso / Mantener / Ganar peso.
6. **¿Qué peso quieres alcanzar?** (no aparece si eligió Mantener): número grande + regla horizontal deslizable en kg con decimal.
7. **¿A qué ritmo?** (no aparece si eligió Mantener): deslizador de 0,1 a 1,0 kg por semana, con 0,5 como "Recomendado"; texto que cambie según el valor (lento / recomendado / rápido, avisando de que lo rápido cuesta más).
8. **"Creando tu plan…"**: pantalla animada con un porcentaje que sube y pasos que se van marcando (calculando metabolismo, ajustando macros…), unos 3 segundos.
9. **Tu plan**: "Tu plan está listo" + fecha estimada para llegar a tu peso ("Llegarás a 78 kg el 14 de marzo"). Tarjetas de calorías y de los 3 macros con anillos, editables con un toque. Botón "Empezar".

Guarda las respuestas en el perfil; todo se puede editar después en Ajustes.

### Cálculo (pon esto en una función pura `calcularPlan()` con tests)
- **Metabolismo basal (Mifflin-St Jeor)**: hombre `10·kg + 6,25·cm − 5·edad + 5`; mujer `… − 161`; otro: media de ambos (`… − 78`).
- **Gasto diario** = basal × actividad: 0–2 → 1,375; 3–5 → 1,55; 6+ → 1,725.
- **Ajuste por ritmo**: `ritmo_kg_semana × 7700 / 7` kcal al día. Perder: gasto − ajuste. Ganar: gasto + ajuste. Mantener: gasto.
- **Límites de seguridad**: nunca por debajo de 1.500 kcal (hombre), 1.200 (mujer) o 1.350 (otro), y el déficit nunca mayor del 25 % del gasto. Si hay que recortar, recalcula el ritmo real y la fecha, y díselo al usuario con una frase amable.
- **Peso objetivo**: no permitas uno con IMC por debajo de 18,5 (muestra el mínimo saludable). Tiene que ser menor que el actual para perder y mayor para ganar.
- **Proteína**: 2,0 g/kg si pierde, 1,8 si gana, 1,6 si mantiene. Si el IMC actual es mayor de 30, usa como base el peso correspondiente a IMC 27.
- **Grasas**: 27 % de las kcal (÷ 9). **Carbohidratos**: lo que queda (÷ 4).
- Redondeo: kcal a la decena, gramos al entero.
- **Fecha estimada** = hoy + (|peso actual − objetivo| ÷ ritmo real) semanas.
- **Test obligatorio**: hombre, 30 años, 180 cm, 85 kg, 3–5 entrenos, objetivo 78 kg a 0,5 kg/semana → basal 1.830, gasto ≈ 2.837, **2.290 kcal, 170 g de proteína, 69 g de grasas, 247 g de carbohidratos**, 14 semanas. Añade tests para los límites de seguridad y para el IMC mínimo.
- Al registrar un peso nuevo, ofrece recalcular el plan.

## 2. Inicio (copia la estructura de la captura)
- **Cabecera**: icono + "Bocado" a la izquierda; a la derecha una píldora blanca con 🔥 y la racha (días seguidos con algo registrado).
- **Tira semanal**: 7 días con la inicial dentro de un círculo y el número debajo. Anillo verde = día dentro del objetivo (±10 %), rojo = pasado, gris discontinuo = sin registros; hoy en negrita con anillo parcial según el progreso; días futuros en gris claro. Tocar un día muestra sus datos y deslizar cambia de semana.
- **Tarjetas en carrusel con puntos** (deslizables):
  - Página 1: tarjeta grande "Calorías restantes" (número enorme y anillo negro con una llama en el centro) + fila de 3 tarjetas "Proteína / Carbohidratos / Grasas restantes" con anillo pequeño de su color y su icono en el centro. Si te pasas, muestra "de más" en rojo.
  - Página 2: tarjeta "Calorías quemadas" (ejercicios registrados hoy, con desglose como en la captura) y tarjeta "Agua" (vaso azul, "750 ml (3 vasos)", botones − y + en círculo; cada toque 250 ml, configurable).
- **"Registrado recientemente"**: tarjetas con la foto a la izquierda (esquinas redondeadas), nombre recortado con "…", píldora con la hora, 🔥 kcal y los 3 macros con sus iconos y gramos. Las de ejercicio llevan un icono en círculo, kcal, intensidad y minutos. **Mientras la IA analiza una foto**, la tarjeta muestra la foto oscurecida con un anillo de porcentaje y líneas esqueleto ("Analizando…"), como Cal AI. Estado vacío: "Toca + para registrar tu primera comida".
- **Barra inferior**: Inicio / Progreso / Ajustes, y un **botón negro circular "+"** grande abajo a la derecha que flota sobre la barra. Al tocarlo se abre una hoja con 4 opciones en cuadrícula: Escanear comida, Describir comida, Registrar ejercicio, Registrar peso.

## 3. Escanear comida
- Cámara a pantalla completa con `getUserMedia` (cámara trasera) y esquinas blancas de encuadre en el centro. Abajo, píldoras de modo: "Escanear comida" / "Código de barras" / "Galería", y un botón de disparo blanco grande.
- Si la cámara no está disponible, usa `<input type="file" accept="image/*" capture="environment">`.
- Al disparar, vuelve a Inicio y aparece la tarjeta "Analizando…" (el usuario no se queda esperando en la cámara).
- **Código de barras** (fase 5): lector con `@zxing/browser` + API gratuita de Open Food Facts; pregunta la cantidad en gramos.

## 4. Detalle de comida (al tocar una tarjeta)
- Foto grande arriba con botones de volver y borrar; debajo, hoja blanca redondeada con: hora, nombre (editable), **ración** con − / + (pasos de 0,5) que escala todo, tarjeta de calorías (🔥 y número grande), las 3 tarjetas de macros, y la lista "Ingredientes" (cada uno con cantidad y kcal; se puede editar, borrar y añadir).
- Botones: **"Corregir resultados"** (un campo de texto tipo "era medio plato y sin aceite" que reenvía a la IA la foto, el resultado anterior y la corrección) y **"Hecho"** en negro.
- "Describir comida": pantalla con un campo de texto grande ("2 huevos fritos, una tostada con aceite y un café con leche") que usa la misma IA y abre este mismo detalle.

## 5. IA (análisis de fotos y texto)
- Llamada directa desde el navegador a la **API de Claude (Anthropic)**: `POST https://api.anthropic.com/v1/messages` con las cabeceras `x-api-key`, `anthropic-version` y `anthropic-dangerous-direct-browser-access: true`. **Comprueba en la documentación actual de docs.anthropic.com** la versión de la cabecera y los IDs de modelo vigentes antes de programarlo.
- Modelo por defecto: `claude-sonnet-5-5` (editable en Ajustes).
- La **clave de API la pego yo en Ajustes** y se guarda solo en el iPhone (IndexedDB). **Nunca** la pongas en el código ni en el repositorio. Si no hay clave, al escanear muestra una pantalla que explique cómo conseguirla (console.anthropic.com) y un botón para ir a Ajustes.
- Antes de enviarla, reduce la foto a un máximo de 1.568 px por lado y pásala a JPEG (calidad 0,85) en base64. Guarda también una miniatura (~400 px) para las tarjetas.
- Para obtener JSON fiable usa **tool use con `tool_choice` forzado** (una herramienta `registrar_comida`) con este esquema: `es_comida` (bool), `nombre`, `items[]` {`nombre`, `cantidad` (texto, p. ej. "150 g"), `kcal`, `proteina`, `carbohidratos`, `grasas`}, `confianza` (alta/media/baja), `nota` (una frase con los supuestos). Los totales los calculas tú sumando los items.
- Instrucciones al modelo (en español): separar el plato en componentes; estimar raciones con referencias visuales (plato, cubiertos, manos); incluir aceite, salsas, pan y bebidas; usar la etiqueta nutricional si se ve; raciones típicas de España si hay dudas. Si `es_comida` es falso, muestra un mensaje amable.
- Errores (sin conexión, clave mala, sin saldo, límite de uso): mensaje claro en la tarjeta + botón "Reintentar"; la foto no se pierde.

## 6. Ejercicio
- Tipos rápidos: Correr, Caminar, Pesas, Bici, Otro. Pide intensidad (baja / media / alta) y minutos, y calcula las kcal con una tabla MET local × peso × horas.
- "Otro" o "Describir": texto libre estimado con la IA.
- Las kcal quemadas se muestran aparte; **no** suman al objetivo diario por defecto (hay un interruptor en Ajustes para sumarlas).

## 7. Progreso
- Tarjeta de peso: actual, objetivo, barra de progreso hacia el objetivo y botón "Registrar peso".
- Gráfica de peso con filtros: 90 días / 6 meses / 1 año / Todo.
- Tarjeta de IMC con escala de colores y una marca en tu valor.
- Gráfica de barras de calorías por día de la semana, con la línea del objetivo, y la media semanal de calorías y proteína.
- La racha y el mejor récord de racha.

## 8. Ajustes
- Datos personales (editables, con opción de recalcular el plan).
- Objetivos de nutrición: automático (calculado) o manual (kcal y gramos de cada macro).
- IA: clave de API (campo oculto con botón para mostrarla) y modelo.
- Agua: objetivo diario y tamaño del vaso.
- **Copia de seguridad**: exportar todo a un archivo JSON (fotos incluidas en base64, opcional) e importarlo. Explica que los datos viven solo en este iPhone.
- Borrar todos los datos (con confirmación propia, nada de `alert`).
- Aviso pequeño: "Las cifras son estimaciones orientativas, no consejo médico."

## Fases (compila y prueba al final de cada una)
1. Proyecto, PWA, diseño base (fondo, tarjetas, botones, barra inferior con "+") y modelo de datos en Dexie.
2. Onboarding completo + `calcularPlan()` con sus tests en verde.
3. Inicio con datos de ejemplo (tira semanal, carrusel, recientes, agua, racha).
4. Escanear / describir comida con la IA + detalle de comida + corrección.
5. Ejercicio, Progreso, Ajustes, copia de seguridad, código de barras.
6. Pulido: compara la pantalla de Inicio (390×844) con `referencia/home.png` y ajusta espaciados, tamaños y sombras hasta que se parezca. Si puedes, haz capturas con Playwright para comprobarlo.

## Probar y publicar
- **Prueba en el iPhone mientras desarrollas**: `npm run dev -- --host` y abre en Safari la IP de mi PC (los dos en la misma Wi-Fi). Dime la URL exacta y, si hace falta, cómo abrir el puerto en el Firewall de Windows. Ojo: la cámara en vivo necesita HTTPS; en local usa la opción de Galería o la cámara del `<input>`.
- **Publicación gratis con HTTPS**: súbela a un repositorio de GitHub y publícala con **GitHub Pages** mediante GitHub Actions (configura `base` en Vite), o con Netlify/Vercel si es más sencillo. Guíame paso a paso: dame los comandos y dime en qué botones hacer clic.
- Al terminar, escribe `LEEME.md` en español con:
  1. Cómo instalarla en el iPhone: abrir la URL en Safari → Compartir → "Añadir a pantalla de inicio". **Avisa** de que la app instalada no comparte datos con la pestaña de Safari, así que el onboarding hay que hacerlo ya desde el icono.
  2. Cómo conseguir y pegar la clave de API de Anthropic (la API se paga aparte de la suscripción de Claude, según el uso).
  3. Cómo hacer y restaurar copias de seguridad.
  4. Cómo actualizar la app cuando cambie algo (git push y reabrir la app).
