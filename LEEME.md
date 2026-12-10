# Bocado

App de calorías con IA para iPhone (PWA). Haces una foto a tu plato y la IA estima las calorías y los macros.

> Las cifras son estimaciones orientativas, no consejo médico.

---

## 1. Instalarla en el iPhone

1. Abre la dirección de la app en **Safari** (tiene que ser Safari): `https://TU-USUARIO.github.io/bocado/`
2. Pulsa el botón **Compartir** (el cuadrado con la flecha hacia arriba).
3. Baja y elige **«Añadir a pantalla de inicio»** → **Añadir**.
4. Abre Bocado **desde el icono** de la pantalla de inicio.

> ⚠️ **Importante:** la app instalada y la pestaña de Safari **no comparten datos**. Haz el onboarding (las preguntas iniciales) **desde el icono**, no desde Safari. Lo que hagas en Safari no aparecerá en la app.

Funciona sin conexión para consultar tus datos. Para analizar fotos con la IA y para buscar códigos de barras necesitas internet.

## 2. Conectar la IA (gratis con Gemini, o Claude de pago)

Para analizar fotos y descripciones, Bocado usa una IA. Puedes elegir en **Ajustes → IA**:

### Opción gratuita: Gemini (Google) — la que viene por defecto
1. Entra en **https://aistudio.google.com** con tu cuenta de Google.
2. Pulsa **Get API key** → **Create API key**. Es gratis y **no pide tarjeta**.
3. Copia la clave (empieza por `AIza`).
4. En Bocado: **Ajustes → IA → Gemini · gratis**, pega la clave y toca fuera del campo. Verás «Clave guardada en este iPhone».

A tener en cuenta:
- El plan gratuito tiene **un límite de usos por minuto y por día**. Si lo alcanzas, la app te lo dice; el límite diario se renueva hacia las 9:00 (hora de España).
- En el plan gratuito, **Google puede usar lo que envías (las fotos) para mejorar sus productos**.
- Modelo por defecto: `gemini-3.5-flash-lite` (rápido). En Ajustes puedes elegir `gemini-4-hydrogen` (más preciso, más lento).

### Opción de pago: Claude (Anthropic)
1. Entra en **https://console.anthropic.com** y crea una cuenta. Es **distinta de la suscripción de Claude** (Pro/Max): **la API se paga aparte, según lo que uses**.
2. Ve a **Billing** y añade saldo (cada foto cuesta del orden de céntimos o menos).
3. Ve a **API Keys** → **Create Key** y copia la clave (empieza por `sk-ant-`). Solo se muestra una vez.
4. En Bocado: **Ajustes → IA → Claude · de pago**, pega la clave y toca fuera del campo.

Modelo por defecto: `claude-sonnet-5-5`. También puedes elegir Opus 5.5 (más preciso, más caro) o Haiku 5.5 (más barato).

Las claves se guardan **solo en tu iPhone** (dentro de la app). No están en el código ni se envían a ningún sitio salvo a Google o Anthropic cuando analizas una comida.

## 3. Copias de seguridad

Tus datos viven **solo en este iPhone**. Si borras la app o borras los datos de Safari, se pierden. Haz una copia de vez en cuando:

**Hacer una copia**
1. Ajustes → **Copia de seguridad**.
2. Elige si quieres **incluir las fotos** (el archivo pesa más) y si quieres **incluir la clave de API**.
3. Pulsa **Exportar** → en la hoja de compartir elige **«Guardar en Archivos»** (por ejemplo, en iCloud Drive).

**Restaurar una copia**
1. Ajustes → Copia de seguridad → **Importar**.
2. Elige el archivo `bocado-AAAA-MM-DD.json`.
3. Confirma. **Se sustituyen todos los datos actuales** por los de la copia.

## 4. Actualizar la app cuando cambie algo

1. En el PC, guarda los cambios y súbelos:
   ```powershell
   git add -A
   git commit -m "Describe el cambio"
   git push
   ```
2. GitHub publica la nueva versión sola en 1–2 minutos (pestaña **Actions** del repositorio).
3. En el iPhone, **cierra Bocado del todo** (desliza hacia arriba en el selector de apps) y vuelve a abrirla. Si no ves el cambio, ciérrala y ábrela una vez más: la primera apertura descarga la versión nueva y la segunda la usa.

Tus datos no se pierden al actualizar.

---

## Para desarrollar

Requisitos: Node.js LTS y Git.

```powershell
npm install
npm run dev -- --host
npm test
npm run build
```

### Probar en el iPhone mientras desarrollas

1. Ejecuta `npm run dev -- --host` en el PC.
2. Con el iPhone **en la misma Wi-Fi**, abre en Safari: **http://192.168.1.19:5173** (la IP Wi-Fi de este PC; si cambia, `npm run dev -- --host` la muestra como «Network»).
3. Si no carga, abre el puerto en el Firewall de Windows (PowerShell **como administrador**):
   ```powershell
   New-NetFirewallRule -DisplayName "Bocado dev 5173" -Direction Inbound -Protocol TCP -LocalPort 5173 -Action Allow -Profile Private
   ```
   y asegúrate de que tu Wi-Fi está marcada como red **Privada** (Configuración → Red e Internet → Wi-Fi → Propiedades).

> La cámara en vivo necesita HTTPS, así que en local el botón de disparo abre la cámara del iPhone (o usa **Galería**). En la versión publicada (HTTPS) la cámara en vivo funciona.

Datos de ejemplo (solo en desarrollo, con un perfil ya creado): abre `http://localhost:5173/?demo=1`.

### Publicar gratis en GitHub Pages (primera vez)

1. Crea una cuenta en **https://github.com** si no tienes.
2. Arriba a la derecha: **+ → New repository**. Nombre: `bocado`. Déjalo **Public** (GitHub Pages gratis requiere repositorio público; tus datos no se suben, solo el código). **No** marques «Add a README». Pulsa **Create repository**.
3. En PowerShell, dentro de la carpeta del proyecto (cambia `TU-USUARIO`, tu nombre y tu correo):
   ```powershell
   git config --global user.name "Tu Nombre"
   git config --global user.email "tu@correo.com"
   git init -b main
   git add -A
   git commit -m "Primera versión de Bocado"
   git remote add origin https://github.com/TU-USUARIO/bocado.git
   git push -u origin main
   ```
   La primera vez se abrirá una ventana para iniciar sesión en GitHub.
4. En GitHub, en tu repositorio: **Settings → Pages** → en **Source** elige **GitHub Actions**.
5. Ve a la pestaña **Actions**: verás «Publicar en GitHub Pages» ejecutándose. Si falló porque Pages aún no estaba activado, pulsa **Re-run all jobs**.
6. Cuando termine (marca verde), tu app estará en **https://TU-USUARIO.github.io/bocado/**.

Si llamas al repositorio de otra forma, la dirección cambia en consecuencia (el workflow ajusta la ruta solo).

## Recetas

En la pestaña **Recetas** → **Crear una receta**:
1. Escribe lo que tienes, haz una foto de los ingredientes, o las dos cosas.
2. Revisa los ingredientes que ha reconocido (puedes quitar o añadir) y elige los condimentos o extras que te sugiere para que quede más rico y saludable. Indica las raciones y alguna preferencia si quieres («al horno», «sin gluten»…).
3. Te prepara la receta con cantidades, pasos, tiempos y calorías por ración. Pulsa **Cocinar paso a paso** para seguirla paso a paso con temporizador, **Otra idea** si quieres otra propuesta, o **Guardar receta**.

Las recetas guardadas aparecen en **Mis recetas**. Desde una receta puedes volver a cocinarla o pulsar **Me he comido una ración** para registrarla en Inicio. Usa la misma IA y la misma clave que el análisis de comidas.
