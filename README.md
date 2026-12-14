# CupVE — Monitor de Tasas de Cambio, Conversor y Comparador (Venezuela)

**CupVE** es una aplicación web (PWA) orientada a Venezuela para consultar en tiempo real las tasas del **Banco Central de Venezuela (BCV)**, el mercado **Binance P2P (USDT)** y la referencia fronteriza del **Peso Colombiano (Cúcuta / Táchira)**, con conversor bidireccional y calculadoras prácticas para compras en tienda y supermercado.

> Documentación técnica detallada de arquitectura, fórmulas y flujo de datos: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Características Principales

1. **Panel de Tasas en Vivo (Card 1):**
   - **Dólar BCV (`USD/VES`)** y **Euro BCV (`EUR/VES`)** con fecha de vigencia oficial.
   - **Binance USDT (`USDT/VES`)** con promedio, compra y venta de las mejores órdenes P2P.
   - **Peso Cúcuta (`COP`)** calculado desde Binance P2P `USDT/COP` (con respaldo de TRM oficial de Colombia) y redondeado a centenas, mostrando pesos por bolívar y tasa por dólar.
   - **Tasas manuales de pesos:** modal para fijar tus propias tasas locales de `COP/USD` y `COP/Bs.` guardadas en el navegador.
   - **Brecha cambiaria:** porcentaje y diferencia en bolívares entre el USDT P2P y el dólar BCV.
2. **Herramientas Unificadas en un Solo Panel (Card 2):**
   - **Conversor bidireccional:** soporta `USD`, `EUR`, `USDT` y `COP` (`COP ⇄ Bs.` y `COP ⇄ USD`), botones de montos rápidos, intercambio de dirección, copiado formateado y comparativa instantánea del monto en las demás tasas.
   - **Descuento real:** evalúa si un descuento ofrecido por pagar en divisas (con opción de incluir 3 % de IGTF) realmente supera pagar en bolívares desde USDT, mostrando el porcentaje mínimo de equilibrio.
   - **Supermercado con IGTF (3 %):** compara pagar en divisas (+3 % IGTF) frente a pagar en bolívares desde USDT, incluyendo desglose del subtotal BCV, recargo IGTF y tasa límite de equilibrio del USDT.
3. **Diseño, Rendimiento y PWA:**
   - Interfaz *neo-brutalista / cómic* centrada en escritorio, modo oscuro por defecto y alternador a modo claro con transición circular (`View Transitions API`), además de respeto a `prefers-reduced-motion`.
   - Soporte offline mediante **Service Worker** (`sw.js`) y caché local de las últimas tasas en `localStorage`.
4. **Bot de Telegram Integrado:**
   - Webhook con comandos `/bcv`, `/euro`, `/usdt`, `/tasas`, `/convertir <monto>` y envío diario automático a las 9:00 a. m. (hora de Venezuela) vía Vercel Cron.

---

## Stack Tecnológico

- **Backend:** Python 3.12+, FastAPI, Uvicorn, HTTPX, Pydantic v2.
- **Frontend:** Vue 3 (`<script setup>`), TypeScript, Vite, Tailwind CSS, Lucide Icons, Fontsource (Inter, Space Grotesk, JetBrains Mono).
- **Tests:** `unittest` + `FastAPI TestClient` (backend) y `node --test` con TypeScript nativo (frontend).

---

## Estructura del Proyecto

```text
CupVE/
├── api/
│   ├── index.py                         # Entrypoint serverless para Vercel
│   └── requirements.txt
├── backend/
│   ├── app/
│   │   ├── main.py                      # App FastAPI, CORS y precalentamiento de caché
│   │   ├── models/
│   │   │   └── rates.py                 # Esquemas Pydantic (serialización camelCase)
│   │   ├── routers/
│   │   │   ├── rates.py                 # /api/rates, /api/rates/refresh, /api/convert, /api/health
│   │   │   └── telegram.py              # /api/telegram/webhook y /api/telegram/daily
│   │   └── services/
│   │       ├── rate_service.py          # Obtención de tasas, fallbacks, caché TTL 5 min y conversión
│   │       └── telegram_service.py      # Comandos del bot y notificaciones diarias
│   ├── tests/                           # Tests unitarios Python (unittest + TestClient)
│   └── requirements.txt
├── docs/
│   └── ARCHITECTURE.md                  # Documentación técnica y fórmulas financieras
├── frontend/
│   ├── public/                          # Favicon, iconos PWA, manifest.webmanifest y sw.js
│   ├── src/
│   │   ├── components/
│   │   │   ├── BrandLogo.vue            # Isotipo enmarcado + wordmark SVG vectorial CupVE
│   │   │   ├── HeaderNavbar.vue         # Barra superior con estado en vivo, chip de tiempo y tema
│   │   │   ├── RateCard.vue             # Tarjeta de tasa con flash de variación y selección
│   │   │   ├── ToolsPanel.vue           # Panel unificado de Card 2 con píldora deslizante y KeepAlive
│   │   │   ├── CurrencyConverter.vue    # Conversor bidireccional y comparativa multi-tasa
│   │   │   ├── PaymentComparator.vue    # Calculadoras Descuento real y Supermercado con IGTF
│   │   │   ├── CopSettingsModal.vue     # Modal accesible para tasas manuales de COP
│   │   │   ├── AmountInput.vue          # Input numérico con formato venezolano y tweening
│   │   │   ├── AnimatedNumber.vue       # Animación numérica suave
│   │   │   └── CopyButton.vue           # Botón de copiado con feedback visual
│   │   ├── composables/
│   │   │   ├── useRates.ts              # Fetch, caché offline y temporizador según visibilidad
│   │   │   ├── useConverter.ts          # Estado reactivo del conversor
│   │   │   ├── useCopRates.ts           # Override manual de pesos en localStorage
│   │   │   ├── useTheme.ts              # Tema claro/oscuro con View Transition
│   │   │   └── useTween.ts              # Interpolación animada de cifras
│   │   ├── utils/
│   │   │   ├── comparator.ts            # Fórmulas puras de comparación (IGTF y punto de equilibrio)
│   │   │   └── format.ts                # Formato/parseo venezolano, tiempo relativo y clipboard
│   │   ├── types/rates.ts               # Interfaces TypeScript
│   │   ├── App.vue                      # Layout principal centrado y skeleton loader
│   │   ├── main.ts                      # Registro de fuentes, CSS y Service Worker
│   │   └── style.css                    # Estilos cómic, animaciones y accesibilidad
│   ├── tests/                           # Tests unitarios TypeScript (node --test)
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.ts                   # Proxy /api -> http://127.0.0.1:8000
├── vercel.json                          # Build, rewrites y cron diario
├── start-backend.ps1                    # Script de inicio rápido (Windows)
├── start-frontend.ps1                   # Script de inicio rápido (Windows)
└── README.md
```

---

## Ejecución en Local

### 1. Backend (FastAPI)

**Linux / macOS:**
```bash
cd backend
python3 -m venv .venv-linux
./.venv-linux/bin/pip install -r requirements.txt
./.venv-linux/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

**Windows (PowerShell):**
```powershell
cd backend
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
# o desde la raíz: .\start-backend.ps1
```

Documentación interactiva OpenAPI/Swagger en `http://127.0.0.1:8000/docs`.

### 2. Frontend (Vue 3 + Vite)

```bash
cd frontend
npm install
npm run dev
```

Abre en el navegador: `http://localhost:5173`.

---

## Tests Unitarios y Compilación

### Backend
```bash
./backend/.venv-linux/bin/python -m unittest discover -s backend/tests -v
```
*(En Windows: `.\backend\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v`).*

### Frontend
```bash
cd frontend
npm test
npm run build
```

---

## App Móvil (Capacitor Android)

CupVE incluye soporte nativo reutilizable con **Capacitor** ([capacitor.config.ts](frontend/capacitor.config.ts), proyecto en `frontend/android/` y workflow CI en [.github/workflows/android-apk.yml](.github/workflows/android-apk.yml)).

1. Define la URL de tu backend en producción (p. ej. Vercel) en `frontend/.env.mobile.local` (basado en [frontend/.env.mobile.example](frontend/.env.mobile.example)) o como variable de repositorio `VITE_API_BASE_URL` en GitHub:
   ```bash
   VITE_API_BASE_URL=https://tu-proyecto.vercel.app
   ```
2. Para generar el `.apk` sin instalar Android Studio localmente:
   - Ve a **GitHub -> Actions -> Build Android APK -> Run workflow** e introduce tu `api_base_url` (o usa la variable `VITE_API_BASE_URL`), y descarga el artefacto `cupve-android-debug`.
3. Si tienes Android Studio / SDK instalado localmente:
   ```bash
   cd frontend
   VITE_API_BASE_URL=https://tu-proyecto.vercel.app npm run cap:sync
   npx cap open android
   ```

---

## Endpoints de la API

| Método | Endpoint | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/rates` | Devuelve las tasas actuales (`bcvUsd`, `bcvEur`, `binanceUsdt`, `cucutaCop`) con caché de 5 min y cabeceras CDN (`s-maxage=60`). |
| `POST` | `/api/rates/refresh` | Invalida la caché en memoria y obtiene tasas nuevas desde los proveedores. |
| `POST` | `/api/convert` | Convierte montos entre `USD`, `EUR`, `USDT`, `COP` y `VES`. |
| `GET` | `/api/health` | Comprobación de estado del servicio. |
| `POST` | `/api/telegram/webhook` | Webhook del bot de Telegram (requiere `X-Telegram-Bot-Api-Secret-Token`). |
| `GET` | `/api/telegram/daily` | Envía la tasa BCV del día al chat configurado (requiere `Authorization: Bearer <CRON_SECRET>`). |

---

## Bot de Telegram (tasa BCV diaria)

El bot responde únicamente en el chat configurado (`TELEGRAM_CHAT_ID`) a `/bcv`, `/euro`, `/usdt`, `/tasas` y `/convertir <monto>`, y envía la tasa BCV todos los días a las 9:00 a. m. (VET) mediante Vercel Cron.

1. Crea el bot con [@BotFather](https://t.me/BotFather) y copia el token.
2. Configura las variables de entorno en Vercel y vuelve a desplegar:

| Variable | Descripción |
| :--- | :--- |
| `TELEGRAM_BOT_TOKEN` | Token entregado por BotFather. |
| `TELEGRAM_WEBHOOK_SECRET` | Secreto aleatorio (letras, números, `_` y `-`) que valida las llamadas de Telegram. |
| `CRON_SECRET` | Secreto aleatorio; Vercel Cron lo envía en `Authorization: Bearer`. |
| `TELEGRAM_CHAT_ID` | ID del chat autorizado (ver paso 4). |

3. Registra el webhook:

```bash
curl "https://api.telegram.org/bot<TOKEN>/setWebhook" \
  -d "url=https://<tu-dominio>/api/telegram/webhook" \
  -d "secret_token=<TELEGRAM_WEBHOOK_SECRET>"
```

4. Escribe `/start` al bot: mientras `TELEGRAM_CHAT_ID` no esté definido, responderá con tu chat ID. Guárdalo en Vercel y vuelve a desplegar.
