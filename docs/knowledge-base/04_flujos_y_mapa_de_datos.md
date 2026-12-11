# 4. Flujos de Extremo a Extremo y Mapa de Datos (Guía para Mejoras de Producto)

Este documento describe **cómo se conectan entre sí las entidades de QuickTrace** sin entrar en sintaxis de código, para que cualquier IA pueda entender el impacto real de nuevas ideas y proponer mejoras coherentes con la arquitectura existente.

---

## 4.1 Cadena de Trazabilidad Completa

```text
[Proveedor (RGS, NIF)]
        │
        ▼
[Albarán Escaneado IA] ──► [Entrada de Mercancía (lote, caducidad, almacén, coste)]
                                    │
                   ┌────────────────┴────────────────┐
                   ▼                                 ▼
       [Stock de Ingredientes]             [Mercancía para Venta Directa]
        + [Precio de Coste]                         │
                   │                                │
                   ▼                                │
            [Receta (alérgenos, IVA,                │
             tabla nutricional, PVP)]               │
                   │  ▲                             │
                   │  └── (opcional: Ingrediente    │
                   │       de Elaboración Propia)   │
                   ▼                                │
       [Elaboración (lote propio,                   │
        coste + mano obra, almacén)]                │
           │              │                         │
           ▼              ▼                         │
      [Envasado +    [Etiqueta Producto /           │
      Componentes    Vitrina + Traducción IA]       │
      con lote]           │                         │
                          ▼                         ▼
                  [Venta / Venta Combinada / TPV (IVA, albarán PDF)]
                          │                         │
                          ▼                         ▼
                     [Cliente]             [Factura ERP: Holded /
                                            Isbue / STEL Order]
                          ▲
                          │  (Rastreo hacia delante hasta 5 niveles)
         [Alerta Sanitaria AESAN/RASFF] ──► [Informe PDF Auditoría APPCC]
```

---

## 4.2 Flujos Operativos Principales

### Flujo 1: De la compra de materia prima al coste real de producción
1. El proveedor entrega la mercancía. El usuario sube foto/PDF del albarán (IA extrae líneas) o registra la **Entrada de mercancía** manualmente (lote, fecha fin, temperatura, almacén, coste).
2. La entrada se vincula a uno o varios **Ingredientes** (`relatedIngredients`) o a una **Mercancía para venta directa** (`GoodsForSale`), incrementando el stock disponible y actualizando el **Precio de coste**.
3. Al registrar una **Elaboración** de una **Receta**:
   - QuickTrace sugiere los lotes más recientes de cada ingrediente (con opción de bloquear lotes agotados).
   - Si algún ingrediente corresponde a **otra elaboración propia** (`isOwnElaboration` + `linkedRecipeId`), toma automáticamente los lotes más recientes de esa subelaboración y su coste unitario real.
   - Calcula el coste total y unitario sumando materias primas + tiempo de elaboración × coste/hora de mano de obra.
   - Genera el número de lote propio y la fecha de caducidad/consumo preferente.
4. Opcionalmente, el operario registra uno o varios **Envasados** (peso por unidad × unidades) indicando los **Componentes** usados (bandejas, film, bolsas) con su lote/cantidad, controlando en todo momento la cantidad que queda por envasar.
5. Imprime la **Etiqueta de producto** o la **Etiqueta de vitrina** (con opción de traducción IA en el momento de imprimir).

### Flujo 2: De la producción a la venta y facturación oficial
1. Desde **Ventas**, **Modo TPV** o el **Historial de elaboraciones**, el usuario crea una venta individual o una **Venta combinada** mezclando elaboraciones propias y mercancías de reventa directa (con selección exacta de lotes y preselección automática del IVA de cada producto).
2. Puede guardarla como borrador o confirmarla, asignando cliente y vendedor.
3. Genera un **Albarán de entrega en PDF** con numeración correlativa configurable (`ALB-1`, `ALB-2`...) con o sin precios.
4. Si tiene conectado **Holded**, **Isbue** o **STEL Order**, emite la factura oficial directamente desde QuickTrace y descarga su PDF.

### Flujo 3: Autocontrol diario APPCC
1. El propietario configura zonas de limpieza, cámaras frigoríficas (con rangos de temperatura), trabajadores con permisos y un **calendario de tareas** (`TaskAlert`).
2. Cada día, la campana de notificaciones muestra las tareas pendientes.
3. Los trabajadores registran limpiezas, temperaturas (o entran automáticamente desde sensores IoT), agua, residuos, aceites, desinfección vegetal o despiece según sus permisos.
4. Cualquier desviación térmica en cámara envía alerta por correo automáticamente.

### Flujo 4: Respuesta ante una Alerta Sanitaria oficial (AESAN / RASFF)
1. A las 06:00 (`Europe/Madrid`), la tarea programada obtiene alertas recientes de AESAN y RASFF, descarta duplicados y las normaliza/clasifica con Gemini (`Alta`/`Media`/`Baja` + `severity_reason` + metadatos de producto/marca/lotes/alérgenos).
2. Al abrir **Alertas sanitarias**, el motor determinista cruza las alertas con las entradas, recetas, elaboraciones, productos en venta y proveedores de esa empresa sin gastar créditos de IA.
3. En cualquier alerta, el operador pulsa **«Comprobar lotes y clientes»** (y puede buscar también un lote físico concreto), visualiza la cadena completa (incluidas subelaboraciones hijas hasta 5 niveles y los clientes con teléfono/email/albarán), revisa el plan de actuación APPCC sugerido, guarda el resultado de verificación con sus medidas correctoras y descarga el **Informe de Verificación en PDF** para Sanidad.

---

## 4.3 Mapa Sintético de Entidades del Sistema (45 modelos de datos)

- **Identidad y multiempresa**: `User`, `ClientProfile`, `Worker`, `Seller`.
- **Catálogo comercial y suscripciones**: `PricingPlan`, `DiscountCoupon`, `Payment`, `AffiliateSettlement`.
- **Recetas, producción y envasado**: `ProductFamily`, `Recipe`, `Ingredient`, `Elaboration`, `ElaborationIngredient`, `ElaborationStockAdjustment`, `ElaborationPackaging`, `PackagingComponent`, `ElaborationPackagingComponent`.
- **Compras, stock y almacenes**: `Provider`, `Warehouse`, `GoodsReceipt`, `ScannedDeliveryNote`, `IngredientPrice`, `IngredientStock`, `GoodsForSale`.
- **Ventas y clientes**: `Customer`, `CombinedSale`, `ElaborationSale`, `CombinedSaleGoodsItem`.
- **Registros APPCC y tareas**: `CleaningZone`, `CleaningLog`, `CleaningLogZone`, `CleaningProductSheet`, `Chamber`, `TemperatureRecord`, `TemperatureValue`, `WaterMeasurement`, `WasteCollection`, `CuttingRecord`, `OilCollection`, `VegetableDisinfection`, `TaskAlert`.
- **Vigilancia sanitaria oficial**: `HealthAlert`, `HealthAlertReview`, `HealthAlertSyncLog`.
- **Integración MCP Admin (OAuth 2.1)**: `McpOAuthClient`, `McpOAuthCode`, `McpOAuthToken`.

---

## 4.4 Puntos de Extensión Naturales para Futuras Mejoras (Contexto para Ideación con IA)

Cuando pidas a una IA ideas de evolución del producto, estas son las palancas más coherentes con la arquitectura actual:
- **Notificaciones proactivas de alertas sanitarias**: aviso en campana o email solo cuando aparece una alerta de gravedad `Alta` con impacto directo en los lotes/entradas de una empresa.
- **Trazabilidad de componentes de envasado en alertas sanitarias**: cruzar alertas de *materiales en contacto con alimentos* (que ya llegan de RASFF) contra `PackagingComponent` y `ElaborationPackagingComponent`.
- **App móvil / modo offline o PWA para obrador y cámaras**: agilizar el escaneo de códigos de barras/lotes con la cámara del móvil.
- **Impresión directa térmica (Bluetooth / PrintNode / QZ Tray)** sin pasar por el diálogo PDF del navegador.
- **Panel de analítica de rentabilidad y mermas**: cruzar `Elaboration.costPrice`, `Elaboration.unitPrice`, `ElaborationStockAdjustment` (mermas/caducados) y `CombinedSale` para mostrar margen real por receta y familia.
- **Portal de auditoría / exportador único «Pack Inspección Sanidad»**: un solo ZIP/PDF que agrupe en un rango de fechas todos los registros APPCC (temperaturas, limpieza, agua, entradas, elaboraciones, fichas de productos y verificaciones de alertas sanitarias).
- **Gestión multitienda / multicentro** bajo una misma cuenta corporativa (consolidación de sedes).
