# 3. Inteligencia Artificial, Integraciones y Automatizaciones de QuickTrace

Este bloque resume los **diferenciadores tecnológicos** de QuickTrace. Es especialmente útil para campañas de marketing, demostraciones comerciales y evaluación de nuevas mejoras.

---

## 3.1 Mapa de Funcionalidades con Inteligencia Artificial (Google Gemini)

QuickTrace integra **Google Gemini** (`gemini-2.5-flash` / modelos de visión y generación) en **6 flujos de alto impacto práctico**, siempre enfocados en ahorrar tiempo real y evitar errores humanos:

| # | Funcionalidad IA | Qué recibe | Qué devuelve al usuario | Valor principal |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Escaneo de albaranes de proveedores** (`/api/client/goods-receipts/analyze-invoice`) | Foto o PDF de un albarán de entrega. | Proveedor, productos, cantidades, precios y lotes listos para guardar como entradas de mercancía. | Elimina la picada manual de entradas y reduce errores en lotes. |
| 2 | **Análisis de fichas técnicas de recetas** (`/api/client/recipes/analyze-sheet`) | Imagen/documento de ficha de receta. | Ingredientes, cantidades, unidades, pasos e información estructurada para crear la receta. | Digitaliza recetarios en papel o Word en segundos. |
| 3 | **Cálculo nutricional por 100 g** (`/api/client/recipes/calculate-nutrition`) | Lista de ingredientes y cantidades de la receta. | Valores medios estimados por 100 g (energía, grasas, saturadas, hidratos, azúcares, proteínas, sal). | Acelera la preparación de la tabla nutricional de etiquetas y fichas técnicas. |
| 4 | **Generación de imágenes de recetas** (`/api/client/recipes/[id]/generate-image`) | Datos/nombre de la receta. | Fotografía apetitosa del plato para catálogo, TPV y carta PDF. | Permite tener cartas visuales profesionales sin fotógrafo. |
| 5 | **Traducción de etiquetas alimentarias** (`/api/client/labels/translate`) | Contenido completo de la etiqueta de producto o vitrina + idioma destino (`ca`, `en`, `fr`, `it`, `pt`). | JSON traducido conforme al Reglamento UE 1169/2011 conservando lotes, cifras y unidades, renderizado directamente en PDF. | Ideal para zonas turísticas, exportación y comercios bilingües. |
| 6 | **Triaje y normalización diaria de alertas sanitarias** (`lib/health-alerts/geminiNormalizer.js`) | Alertas oficiales brutas de AESAN y RASFF (a menudo en inglés/alemán/polaco). | Resumen accionable en español, gravedad (`Alta`/`Media`/`Baja`), motivo (`severity_reason`) y metadatos estructurados para cruce. | Convierte boletines densos europeos en alertas claras y priorizadas cada mañana a las 06:00. |

### Diseño eficiente en costes de IA
- En **Alertas sanitarias**, Gemini se ejecuta **una sola vez por alerta nueva** en la tarea programada diaria (no por cada cliente).
- Tanto el **cruce por empresa (Fase 1)** como la **trazabilidad hacia delante y el plan APPCC (Fase 2)** son **100 % deterministas (coste IA = 0 €)**, y el botón manual de sincronización está oculto a los clientes para evitar consumos innecesarios.

---

## 3.2 Integraciones Externas

### Facturación oficial y ERP
- **Holded** (`/api/client/holded/test-connection`, emisión y descarga de facturas PDF).
- **Isbue** (`lib/isbue.js`, conexión por API key y URL, emisión de facturas y descarga PDF).
- **STEL Order** (`lib/stelorder.js`, conexión por API key, emisión de facturas y descarga PDF).
- Además incluye formulario de solicitud de nuevas integraciones ERP (`invoicing-integration-request` / `request-erp-info`).

### Pagos y suscripciones
- **Stripe** (`/api/stripe/checkout`, `/api/stripe/webhook`, `/api/stripe/cancel`, `/api/client/sync-checkout`): suscripciones mensuales y anuales, gestión de cupones, renovaciones, cancelaciones y sincronización de estado del plan.

### Sensores IoT y API Pública
- **API de Sensores de Temperatura** (`/api/sensors/temperatures`): permite que sondas o sistemas IoT envíen lecturas automáticas de cámaras frigoríficas autenticadas mediante la **API Key** de cada cliente, disparando alertas por email si alguna lectura sale del rango permitido.
- **API Key por cliente** (`/api/client/api-key`): generable y revocable por el cliente o desde `/admin`.

### Marketing, CRM y Analítica
- **Clientify** (`lib/clientify.js`): sincronización automática de clientes y etiquetado en hitos (ej. `quicktrace login`, sincronización desde `/admin`).
- **Meta Conversions API / Pixel** (`lib/meta.js` + `UTMTracker.js`): seguimiento de origen y parámetros UTM (`utmSource`, `utmMedium`, `utmCampaign`, `utmContent`, `utmTerm`, `gclid`, `fbclid`) desde registro hasta conversión.

### Fuentes Oficiales de Seguridad Alimentaria
- **AESAN** (`aesan.gob.es/alertas/alertas-alimentarias`): extracción directa de alertas de población general, alérgenos y complementos alimenticios.
- **RASFF Window** (`webgate.ec.europa.eu/rasff-window`): consulta al endpoint público consolidado y fichas de detalle de la Comisión Europea (filtrando alimentación y materiales en contacto con alimentos, excluyendo piensos).

### Correo Transaccional y Almacenamiento
- **SMTP / Nodemailer** (`lib/mail.js`): verificación de email, recuperación de contraseña, alertas de temperatura fuera de rango, avisos de stock escaso y notificaciones operativas.
- **Vercel Blob**: almacenamiento de archivos e imágenes subidas (albaranes escaneados, fichas de limpieza, fotos de despiece, imágenes de recetas).

### Conexión de Agentes IA para Administración (MCP)
- **Servidor MCP Admin** (`/api/qt-nucleo-admin/<slug>`, configurable vía `MCP_ADMIN_SECRET_PATH`): protocolo Streamable HTTP + **OAuth 2.1 (PKCE S256)** con descubrimiento RFC 9728/8414/7591, vinculado estrictamente a la sesión activa de administrador en `/admin` (se revoca al cerrar sesión) y con 12 herramientas de consulta administrativa y sincronización de alertas sanitarias.

---

## 3.3 Automatizaciones Programadas y Alertas Activas

1. **Ingesta diaria de alertas sanitarias (`vercel.json` → Vercel Schedules)**:
   - Programada todos los días a las **06:00 hora de Europa/Madrid** (`0 6 * * *`, timezone `Europe/Madrid`, adaptada automáticamente a cambios de horario CET/CEST).
   - Función privada idempotente (`executionId`), con reintentos HTTP, aislamiento de fallos por fuente y log auditable en `HealthAlertSyncLog`.
2. **Alertas automáticas de temperatura fuera de rango** (`lib/temperatureAlert.js`): al registrarse una lectura manual o por sensor fuera de `[minTemp, maxTemp]` en una cámara con notificaciones activas.
3. **Alertas automáticas de stock escaso** (`lib/goodsLowStockAlert.js`): aviso en campana in-app y/o por correo electrónico cuando un ingrediente o mercancía en venta desciende del umbral configurado.
4. **Calendario de tareas APPCC pendientes** (`/api/client/notifications/today-tasks`): calcula dinámicamente qué controles (limpieza, temperaturas, agua, etc.) corresponden al día actual según días de la semana y semanas del mes.
5. **Control de verificación de email y términos legales**: recordatorios de verificación de correo (con bloqueo de acceso tras 5 días sin verificar) y aceptación obligatoria de términos actualizados (`TermsCheckModal`).
