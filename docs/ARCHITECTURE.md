# Documentación Técnica de CupVE

Este documento describe la arquitectura completa de **CupVE**, su flujo de datos, fórmulas financieras, estrategia de caché/offline y despliegue en Vercel.

---

## 1. Arquitectura General

CupVE sigue una arquitectura desacoplada cliente-servidor diseñada para funcionar tanto en local (Vite + Uvicorn) como en entorno *serverless* (Vercel):

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Frontend (Vue 3 + TypeScript + Tailwind CSS + PWA)                      │
│                                                                         │
│  App.vue                                                                │
│   ├── HeaderNavbar.vue (BrandLogo.vue, countdown, tema, refresco)       │
│   ├── Card 1: RateCard.vue x4 + Brecha USDT/BCV + CopSettingsModal.vue  │
│   └── Card 2: ToolsPanel.vue (Sliding Pill + KeepAlive)                 │
│        ├── CurrencyConverter.vue (useConverter.ts)                      │
│        ├── PaymentComparator.vue (mode="discount", comparator.ts)       │
│        └── PaymentComparator.vue (mode="igtf", comparator.ts)           │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │ GET /api/rates, POST /api/rates/refresh
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│ Backend (FastAPI + Pydantic v2 + httpx) · api/index.py -> app.main:app  │
│                                                                         │
│  routers/rates.py       -> RateService (caché TTL 300s + lock asyncio)  │
│  routers/telegram.py    -> TelegramService (webhook + cron diario)      │
└───────┬──────────────────────────┬────────────────────────┬─────────────┘
        │                          │                        │
        ▼                          ▼                        ▼
 ve.dolarapi.com          p2p.binance.com           datos.gov.co (TRM)
 (Dólar/Euro BCV)       (USDT/VES y USDT/COP)       (Fallback COP/USD)
```

---

## 2. Backend (`backend/app/`)

### 2.1 Modelos (`backend/app/models/rates.py`)
Todos los modelos Pydantic usan `ConfigDict(populate_by_name=True, serialize_by_alias=True)`, exponiendo campos en `camelCase` hacia el frontend (`lastUpdated`, `isFallback`, `bcvUsd`, `bcvEur`, `binanceUsdt`, `cucutaCop`, `cachedAt`, `cacheTtlSeconds`).

### 2.2 Obtención de tasas y fallbacks (`backend/app/services/rate_service.py`)
`RateService` mantiene una caché en memoria de `CACHE_TTL_SECONDS = 300` (5 minutos) protegida por `asyncio.Lock` para evitar llamadas duplicadas concurrentes.

1. **Dólar BCV (`bcv_usd`) y Euro BCV (`bcv_eur`):**
   - Fuente: `https://ve.dolarapi.com/v1/dolares/oficial` y `euros/oficial`.
   - Toma el campo `promedio` y `fechaActualizacion`.
2. **Binance USDT (`binance_usdt`):**
   - Fuente: `https://p2p.binance.com/bapi/c2c/v2/friendly/c2c/adv/search` (`asset="USDT"`, `fiat="VES"`).
   - Consulta en paralelo `BUY` y `SELL`, promedia los 3 primeros anuncios de cada lado (`buy` y `sell`) y calcula `rate = round((top_buy + top_sell) / 2, 2)`.
3. **Peso Cúcuta (`cucuta_cop`):**
   - Primero consulta Binance P2P (`asset="USDT"`, `fiat="COP"`, `tradeType="BUY"`, promedio de top 3).
   - Si Binance P2P falla o no devuelve precios válidos, consulta la TRM oficial en `https://www.datos.gov.co/resource/32sa-8pi3.json`.
   - Si ambas fuentes fallan, marca `is_fallback=True` usando la referencia `3200.0`.
   - **Redondeo de frontera:** `cop_per_usd = float(round(cop_per_usd / 100.0) * 100)` (múltiplo de 100, p. ej. `3200`, `3300`).
   - **Tasas cruzadas:** usando `ref_usd_ves` (USDT promedio o BCV si USDT no está disponible):
     - `rate` (Bs. por 1 COP) = `round(ref_usd_ves / cop_per_usd, 4)`
     - `buy` (COP por 1 Bs.) = `round(cop_per_usd / ref_usd_ves, 2)`
     - `sell` (COP por 1 USD) = `cop_per_usd`
4. **Resiliencia ante fallos parciales:**
   - Si una fuente falla al refrescar y existe una caché previa, conserva el valor anterior con `isFallback = true`.

### 2.3 Caché en CDN y Endpoints (`backend/app/routers/rates.py`)
- `GET /api/rates`: devuelve la caché; cuando `force_refresh=false`, añade `Cache-Control: public, max-age=0, s-maxage=60, stale-while-revalidate=300` para que el CDN de Vercel absorba tráfico entre instancias *serverless* frías.
- `POST /api/rates/refresh`: fuerza recarga (`force_refresh=True`) sin caché CDN.
- `POST /api/convert`: calcula conversiones en servidor (`ConversionRequest` con `amount > 0`).
- `GET /api/health`: verificación de estado.

### 2.4 Bot de Telegram (`backend/app/routers/telegram.py`, `backend/app/services/telegram_service.py`)
- `POST /api/telegram/webhook`: valida el header `X-Telegram-Bot-Api-Secret-Token` con `hmac.compare_digest` (fallo cerrado si el secreto no está definido) y solo responde al `TELEGRAM_CHAT_ID` configurado.
  - Comandos soportados: `/start`, `/help`, `/ayuda`, `/bcv`, `/dolar`, `/euro`, `/usdt`, `/tasas`, `/convertir <monto>`.
- `GET /api/telegram/daily`: protegido con `Authorization: Bearer <CRON_SECRET>`; lo ejecuta Vercel Cron todos los días a las `13:00 UTC` (`09:00 a. m.` VET según [vercel.json](file:///home/gemv-654/Documentos/UNET/PROYECTOS/CupVE/vercel.json)).

---

## 3. Frontend (`frontend/src/`)

### 3.1 Gestión de estado y persistencia
- **`useRates.ts`:**
  - Lee inmediatamente la última respuesta guardada en `localStorage` (`cupve:rates:v1`) para mostrar datos al instante sin esperar a la red.
  - Programa el refresco automático según el `ttl` restante, pausando el intervalo cuando la pestaña está oculta (`visibilitychange`) y reanudando al volver.
- **`useCopRates.ts`:**
  - Guarda tasas manuales de frontera (`copPerUsd` y `copPerVes`) en `localStorage` (`cupve:cop:v1`) y las aplica de forma reactiva mediante `applyManualCop`.
- **`useTheme.ts`:**
  - Persiste `'dark'` / `'light'` en `localStorage` (`theme`) y aplica una revelación circular usando `document.startViewTransition` cuando está disponible y el usuario no prefiere movimiento reducido.

### 3.2 Lógica de Conversión y Comparación
- **Conversor (`useConverter.ts` + `CurrencyConverter.vue`):**
  - Conversión bidireccional (`FOREIGN_TO_VES` / `VES_TO_FOREIGN`) para `USD`, `EUR`, `USDT` y `COP` (en modo `COP ⇄ Bs.` o `COP ⇄ USD`).
  - Parseo tolerante al formato venezolano (`1.234,56`), estadounidense (`1,234.56`) y montos pegados con símbolos (`$ 3.200`, `3.200 COP`) en `utils/format.ts`.
  - Comparativa en vivo (*"El mismo monto a otras tasas"*) adaptada a las 4 monedas.
- **Comparador de pagos (`utils/comparator.ts` + `PaymentComparator.vue`):**
  - **Modo `discount` (Descuento real):** compara pagar en divisas con descuento $d$ (y $3\%$ opcional de IGTF) frente a pagar el precio completo en bolívares vendiendo USDT:
    - $\text{Costo en divisas} = P \cdot (1 - d/100) \cdot (1 + \text{IGTF})$
    - $\text{Costo en USDT} = \frac{P \cdot \text{Tasa}_{\text{BCV}}}{\text{Tasa}_{\text{USDT}}}$
    - $\text{Descuento mínimo rentable} = \max\left(0,\; \left(1 - \frac{\text{Tasa}_{\text{BCV}}}{\text{Tasa}_{\text{USDT}} \cdot (1 + \text{IGTF})}\right) \cdot 100\right)$
  - **Modo `igtf` (Supermercado con IGTF):** fija $\text{IGTF} = 3\%$ sin descuento y calcula la tasa límite del USDT por debajo de la cual convendría pagar en efectivo:
    - $\text{USDT}_{\text{equilibrio}} = \frac{\text{Tasa}_{\text{BCV}}}{1.03}$

### 3.3 PWA y Modo Offline (`frontend/public/sw.js`, `manifest.webmanifest`)
- Al instalar, `sw.js` (`cupve-v2`) precachea `/` y todos los archivos `/assets/*` emitidos por Vite.
- Estrategias de red:
  - Navegación (`/`): *network-first* con respaldo en caché para arrancar sin conexión.
  - `/assets/*`: *cache-first* (archivos con hash inmutable).
  - `/api/*`: excluido del Service Worker (lo gestiona `useRates.ts` en `localStorage`).
  - Resto de estáticos (iconos, manifiesto): *stale-while-revalidate*.

---

## 4. App Móvil (Capacitor Android)

La capa móvil reutiliza el 100 % del frontend mediante Capacitor (`frontend/capacitor.config.ts` + `frontend/android/`):
- **Resolución de API (`utils/api.ts`):** en web/Vite `VITE_API_BASE_URL` permanece vacío (rutas `/api/...`); en compilaciones móviles se inyecta la URL HTTPS del backend.
- **Puente nativo (`utils/native.ts`):** sincroniza `@capacitor/status-bar` con el tema claro/oscuro, emite respuesta háptica (`@capacitor/haptics`) al seleccionar tasas/tabs/copiar y omite el registro de `sw.js` dentro de binarios nativos.
- **Compilación automatizada:** `.github/workflows/android-apk.yml` ejecuta tests, compila el bundle web con `VITE_API_BASE_URL`, sincroniza Capacitor y genera `app-debug.apk` con Gradle.

---

## 5. Despliegue (Vercel)

[vercel.json](file:///home/gemv-654/Documentos/UNET/PROYECTOS/CupVE/vercel.json) compila el frontend (`cd frontend && npm install && npm run build`, salida en `frontend/dist`), reescribe `/api/(.*)` hacia `/api/index.py` y programa el cron `/api/telegram/daily` (`0 13 * * *`).
