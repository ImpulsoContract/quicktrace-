# 2. Catálogo Exhaustivo de Funcionalidades de QuickTrace

Este documento detalla **todas las secciones y herramientas reales** disponibles en QuickTrace, organizadas según el menú y los módulos de la aplicación.

---

## 2.1 Resumen y Panel Principal (`Resumen`)
- **Qué hace**: ofrece una vista ejecutiva rápida del estado diario del negocio (elaboraciones recientes, ventas, registros sanitarios y evolución de actividad).
- **Campana de notificaciones (`NotificationsBell`)**: centraliza avisos operativos en tiempo real:
  - **Tareas APPCC pendientes hoy** según el calendario configurado (`TaskAlert`).
  - **Avisos de stock escaso** en ingredientes y mercancías para venta cuando bajan del umbral configurado.

---

## 2.2 Gestión de Recetas y Escandallos (`Gestionar Recetas`)
- **Creación y edición completa de recetas (`Recipe`)**:
  - Nombre de la receta, familia de producto (en modo TPV), precio de venta (PVP), tipo de IVA aplicable (por defecto 10 %, configurable por receta) e imagen del plato.
  - **Caducidad inteligente**: número de días de vida útil (`expiryDays`) y tipo de fecha (`EXPIRATION` = Fecha de caducidad / `BEST_BEFORE` = Consumir preferentemente antes de) para autocalcular la fecha en cada elaboración.
  - **Reglas de trazabilidad por receta**: marcar si los lotes y/o cantidades son obligatorios globalmente o ingrediente por ingrediente.
  - **Parámetros técnicos**: instrucciones de elaboración, instrucciones de conservación, control de entrada/salida en secadero (`hasDryingRoom`), código de barras EAN-13 (`hasBarcode` + `barcode`).
  - **Declaración de los 14 alérgenos UE** (Reglamento 1169/2011): gluten, crustáceos, huevos, pescado, cacahuetes, soja, leche, frutos de cáscara, apio, mostaza, sésamo, sulfitos, altramuces y moluscos.
  - **Tabla nutricional por 100 g**: valor energético, grasas, grasas saturadas, hidratos de carbono, azúcares, proteínas y sal (introducible manualmente o calculada automáticamente con IA).
  - **Listado personalizado de ingredientes para etiqueta** (`useCustomLabelIngredients` + `customLabelIngredients`) e **ingredientes expandidos** (`expandItem` + `expandedText`, útil para desglosar ingredientes compuestos como «chorizo (carne de cerdo, pimentón, sal...)»).
- **Ingredientes vinculados a elaboraciones propias (`isOwnElaboration` + `linkedRecipeId`)**:
  - Permite indicar que un ingrediente de una receta (ej. *longanizas* dentro de *longanizas con tomate*) no se compra a un proveedor sino que es **otra receta propia**.
  - Incluye buscador filtrable de recetas (`SearchableRecipeSelect`).
  - Al elaborar la receta padre, QuickTrace toma automáticamente los **lotes más recientes** de las elaboraciones de esa receta enlazada y calcula su **precio de coste unitario** en tiempo real.
- **Utilidades avanzadas de recetas**:
  - **Duplicar receta** en un clic.
  - **Fusionar ingredientes** (`MergeIngredientsModal`) para unificar duplicados por nombre/mayúsculas en todo el recetario.
  - **Importar receta desde ficha técnica con IA** (`analyze-sheet`).
  - **Cálculo nutricional con IA** (`calculate-nutrition`) y **generación/subida de imagen con IA** (`RecipeImageModal`).
  - **Exportación a Excel** (`recipeExcelExporter.js`) y generación de **Ficha Técnica en PDF** (incluyendo tabla nutricional y declaración de alérgenos UE 1169/2011).
  - **Catálogo / Carta PDF** (`MenuConfigModal` + `menuCatalogPdfGenerator.js`): genera una carta o catálogo comercial profesional en PDF con las recetas y productos seleccionados, fotos, precios y alérgenos.

---

## 2.3 Trazabilidad y Elaboraciones (`Trazabilidad` e `Historial de Elaboraciones`)
- **Registro de nuevas elaboraciones (`Elaboration`)**:
  - Selección de receta, asignación automática de **número de lote** según el formato configurable del negocio (por defecto `YYYYMMDDHHmmINICIALES`, personalizable con año, mes, día, semana ISO, hora, iniciales o textos fijos).
  - Registro de responsable (`personName`), fecha/hora de elaboración, fecha de caducidad/consumo preferente autocalculada, cantidad producida y unidad (`kg`, `uds`, `l`, etc.), peso neto, PVP, IVA y notas adicionales.
  - **Controles de proceso opcionales**: temperatura final de elaboración, tiempo de abatimiento/enfriamiento por debajo de 10 °C, temperatura del obrador y fechas de entrada/salida de secadero.
  - **Sugerencia inteligente de lotes y stock**: para cada ingrediente sugiere los lotes más recientes de entradas de mercancía (o de elaboraciones propias si está enlazado) y permite bloquear el uso de lotes sin stock disponible (`blockOutOfStockLots`).
  - **Cálculo automático de coste (`elaboration-cost.js`)**: suma el coste real de ingredientes (según precio de entrada, tabla de costes o coste unitario de elaboración enlazada) más el coste de mano de obra (`laborCostHourlyRate × preparationTime`).
- **Gestión en Historial de Elaboraciones**:
  - Buscador y filtros por receta, fecha, lote, almacén, etc., más borrado múltiple y exportación.
  - **Asignación de almacén** (`AssignWarehouseModal`).
  - **Ajustes de stock de elaboraciones** (`ElaborationStockModal` + `ElaborationStockAdjustment`): registrar mermas, caducados, deterioros o devoluciones con motivo, usuario y trazabilidad del cambio.
  - **Registro rápido de ventas** directamente desde una elaboración.

---

## 2.4 Envasado de Elaboraciones y Componentes (`Envasado`)
*(Activado opcionalmente en Configuración del negocio → Secciones adicionales → «Envasado de elaboraciones»)*
- **Botón «Envasar» en cada elaboración**: abre el gestor de envasados de esa elaboración (`ElaborationPackagingModal`), mostrando el historial de envasados creados y calculando en tiempo real la **cantidad pendiente por envasar** (`cantidad total elaborada − suma de envasados`).
- **Creación, edición y eliminación de envasados (`ElaborationPackaging`)**:
  - Campos: **Peso por unidad** (acompañado de la unidad de medida de la elaboración) y **Unidades envasadas**, con texto explicativo práctico (ej. 30 unidades de 1 kg) y cálculo automático del total envasado.
  - Permite múltiples registros de envasado con formatos diferentes sobre una misma elaboración.
- **Componentes de envasado (`PackagingComponent` y `ElaborationPackagingComponent`)**:
  - Gestión global desde la sección **Envasado** del menú principal (`PackagingComponentsManager`) o mediante popup desde el propio formulario de envasado (`ManagePackagingComponentsModal`).
  - Cada componente define: **Nombre**, booleano **Requiere lote** y booleano **Requiere cantidad** (ej. *Bandeja PET*, *Film termosellado*, *Etiqueta*, *Bolsa vacío*).
  - Al añadir componentes a un envasado concreto, solo pueden elegirse componentes ya existentes y se solicitan lote y/o cantidad según su configuración.
  - **Protección de integridad histórica**: un componente utilizado en algún envasado **no puede eliminarse**; si se modifica, el sistema muestra una advertencia multilingüe indicando que el cambio afecta a envasados anteriores y sugiere crear un nuevo componente en su lugar.

---

## 2.5 Etiquetado Profesional: Etiquetas de Producto y de Vitrina
Accesible desde la configuración de etiquetas (`LabelTypeChoiceModal`) y desde cada elaboración mediante el selector de impresión y traducción (`PrintLabelModal`).

### A) Etiqueta de Producto (`LabelConfigModal` + `generateLabelPDF`)
- **Dimensiones flexibles**: ancho y alto configurables desde **20 mm hasta 300 mm** (admite etiquetas muy compactas como 30 × 20 mm).
- **Márgenes y espaciado en píxeles**:
  - **Margen superior (px)** (`0` a `150` px).
  - **Margen lateral (px)** (`0` a `150` px).
  - **Espacio entre elementos (px)** (`0` a `100` px, con ajuste automático de interlineado en valores `≤ 2 px`).
- **Diseño en 1 o 2 columnas con arrastrar y soltar (drag & drop)** y ordenación personalizada de hasta 17 elementos: nombre de receta, lote, fecha de elaboración, fecha de caducidad/consumo preferente, peso neto, instrucciones de elaboración, instrucciones de conservación, alérgenos, tabla nutricional por 100 g, listado de ingredientes, elaborado por, código de barras EAN-13, registro sanitario (RGSEAA), texto libre adicional, PVP, fechas de secadero y notas de elaboración.
- **Tipografía independiente**: tamaño de letra del **nombre de la receta** (`4 px` a `32 px`) y **tamaño de letra general** (`2 px` a `20 px`).
- **Opciones de ingredientes**: mostrar/ocultar lote, cantidad real, etiqueta/título `"INGREDIENTES"` y formato en **lista** o **párrafo**.
- **Visualización de alérgenos**: elegir entre **Con texto** o **Con iconos** (pictogramas circulares vectoriales con tamaño configurable de `3 mm` a `20 mm`).
- **Imagen de encabezado** (logotipo) y **Vista previa instantánea en PDF** usando la última elaboración real o datos de ejemplo.

### B) Etiqueta de Vitrina (`VitrinaLabelConfigModal` + `vitrinaLabelGenerator.js`)
- Orientada a mostradores, vitrinas y punto de venta, con diseño centrado y precio destacado en color corporativo.
- **Dimensiones, márgenes y espaciado**: ancho/alto desde `20 mm` a `300 mm`, **Margen superior (px)**, **Margen lateral (px)** y **Espacio entre elementos (px)** (`0` a `100` px).
- **Tipografías independientes desde 4 px de 2 en 2**:
  - Nombre de la receta (`4 px` a `32 px`)
  - Precio (`4 px` a `40 px`)
  - Tamaño de letra general (`4 px` a `20 px`)
- **Alérgenos**: conmutador para mostrar **iconos circulares gráficos** (con tamaño configurable de `3 mm` a `20 mm`) o listado textual en rojo de alerta.
- **Ingredientes**: formato lista o párrafo, lote/cantidad opcionales y opción de mostrar u ocultar la etiqueta `"INGREDIENTES"`.
- **Elementos ordenables**: nombre de receta, precio/unidad, ingredientes, alérgenos, fecha de elaboración, fecha de caducidad, lote, instrucciones de elaboración, conservación, notas y registro sanitario, además de logotipo y texto libre superior.

### C) Traducción automática de etiquetas con IA (`PrintLabelModal` + `/api/client/labels/translate`)
- Al imprimir cualquier etiqueta (de producto o de vitrina), el usuario elige el idioma de impresión: **No traducir** (por defecto), **Catalán, Inglés, Francés, Italiano o Portugués**.
- Si elige traducir, Gemini traduce fielmente conforme al Reglamento UE 1169/2011 todos los textos (título, ingredientes, alérgenos, etiquetas de campos, tabla nutricional, instrucciones y notas) conservando intactos lotes, cifras y unidades, y genera el PDF traducido al instante.

---

## 2.6 Entradas de Mercancía, Escaneo IA de Albaranes, Stock y Almacenes (`Entradas`)
- **Registro de entradas (`GoodsReceipt`)**: proveedor, producto, lote, código de barras, nº de factura/albarán, cantidad, fecha, fecha de caducidad/fin, temperatura en recepción, tipo y origen, tipos de mercancía, almacén de destino y foto del albarán.
- **Escaneo de albaranes con IA (`analyze-invoice` + `ScannedDeliveryNote`)**: sube una foto o PDF de un albarán de proveedor y Gemini extrae automáticamente proveedor, líneas de producto, cantidades, precios y lotes, guardando el documento escaneado vinculado a las entradas creadas.
- **Vinculación con ingredientes y mercancías de venta (`RelateGoodsReceiptModal`)**: enlaza cada entrada con uno o varios ingredientes de recetas (actualizando su **stock** en `IngredientStock` y su **precio de coste** en `IngredientPrice`) o con productos de reventa directa (`GoodsForSale`).
- **Gestión de almacenes (`ManageWarehousesModal`)**: creación de almacenes (ej. Cámara 1, Congelador, Seco), asignación por lote (`AssignLotWarehouseModal`), informe de inventario en PDF filtrado por almacenes (`SelectWarehousesPdfModal`).
- **Precios de coste de ingredientes** y **alertas automáticas de stock bajo** (en app y por email) + opción de bloquear ventas de mercancías sin stock (`blockOutOfStockGoodsSales`).

---

## 2.7 Ventas, TPV, Familias, Clientes, Albaranes y Facturación ERP (`Ventas`, `Familias`, `Clientes`)
*(Disponible en Versión Completa)*
- **Ventas de elaboraciones y ventas combinadas (`CombinedSale`, `ElaborationSale`, `CombinedSaleGoodsItem`)**:
  - Permite vender en una misma operación elaboraciones propias (por cantidad o porcentaje) y mercancías para venta directa (`GoodsForSale`) con asignación exacta de lotes (`SelectGoodsLotsModal`).
  - Preselección automática del IVA configurado en cada receta o mercancía, cálculo de base imponible, IVA y total.
  - Soporte de **borradores** (`isDraft`), gestión de **vendedores** (`ManageSellersModal`) e informes de ventas (`/api/client/sales/report`).
- **Modo TPV (`PosDisplay` + `ProductFamiliesView`)**: interfaz táctil ágil para mostrador organizada por familias de productos.
- **Albaranes de entrega en PDF (`DeliveryNoteModal` + `deliveryNoteGenerator.js`)**: con numeración correlativa y prefijo personalizable (ej. `ALB-1`), con o sin precios.
- **Facturación oficial integrada**: emisión directa de facturas y descarga de PDF oficial conectando la cuenta con **Holded**, **Isbue** o **STEL Order**, con test de conexión integrado.
- **Gestión de clientes (`Customer`) y proveedores (`Provider`)**: fichas fiscales completas (razón social, nombre comercial, NIF, RGS en proveedores, direcciones, teléfonos y emails), historial de compras/recepciones e **importación masiva de clientes desde Excel** (`CustomerImportModal`).

---

## 2.8 Controles Sanitarios APPCC y Calendario de Tareas
- **Limpieza (`CleaningZone`, `CleaningLog`, `CleaningProductSheet`)**: definición de zonas y subsecciones de limpieza, registros fechados con operario y observaciones, más repositorio de **fichas técnicas de productos de limpieza**.
- **Temperaturas y Sensores (`Chamber`, `TemperatureRecord`, `TemperatureValue`)**:
  - Alta de cámaras frigoríficas/congeladores con rangos mínimos y máximos (`minTemp`, `maxTemp`).
  - Registro manual de lecturas o **ingesta automática desde sensores IoT** (`/api/sensors/temperatures`) mediante API Key.
  - **Alertas automáticas por email** cuando una cámara se sale de rango (`temperatureAlert.js`).
- **Control del Agua (`WaterMeasurement`)**: punto de muestreo, cloro libre, cloro combinado, pH, turbidez, olor, sabor, color, responsable y foto de comprobante. *(Opcional)*
- **Gestión de Residuos (`WasteCollection`)**: fecha, operario, kilos, tipo de residuo (ej. RSU, SANDACH), nº de documento comercial y observaciones. *(Opcional)*
- **Trazabilidad de Despiece (`CuttingRecord`)**: lote, nombre de pieza, fecha de apertura y cierre, notas y foto de etiqueta original. *(Opcional)*
- **Retirada de Aceites de Fritura (`OilCollection`)**: fecha de carga, ciclos de fritura, fecha de cambio, responsable e incidencias. *(Opcional)*
- **Desinfección de Vegetales (`VegetableDisinfection`)**: fecha, vegetal, tiempo de desinfección, responsable, observaciones y medidas correctoras. *(Opcional)*
- **Calendario y Alertas de Tareas (`TaskAlertsConfigModal` + `TaskAlert`)**: programación por días de la semana, semanas del mes y objetivo de registros para recordar qué controles sanitarios tocan cada día.

---

## 2.9 Alertas Sanitarias Oficiales — AESAN y RASFF (`Alertas sanitarias`)
- **Ingesta diaria automatizada a las 06:00 (`Europe/Madrid`)** mediante Vercel Schedules (con gestión automática de horario de verano/invierno CET/CEST) y deduplicación estricta por referencia oficial y URL.
- **Fuentes oficiales**:
  - **AESAN** (Agencia Española de Seguridad Alimentaria y Nutrición): alertas de interés general, alérgenos y complementos alimenticios.
  - **RASFF Window** (Comisión Europea): notificaciones rápidas de alimentos y materiales en contacto con alimentos.
- **Normalización y triaje por IA (Gemini)**: traduce y resume al español cada alerta, asigna gravedad (**Alta**, **Media** o **Baja**) según criterios sanitarios explícitos e incluye siempre el **motivo de la gravedad** (`severity_reason`), además de extraer palabras clave de producto, marcas, lotes, alérgenos implicados, países de distribución y rechazos en frontera.
- **Cruce determinista por empresa (coste IA = 0 €)**:
  - Compara automáticamente cada alerta con las entradas de mercancía (últimos 90 días), recetas, ingredientes, alérgenos declarados, elaboraciones recientes, mercancías en venta y proveedores de cada negocio.
  - Pestañas rápidas: *Todas las alertas*, *Relevantes para mi negocio* y *Posible impacto directo*.
  - Avisa en rojo si una alerta de alérgeno afecta a un ingrediente de una receta que no declara ese alérgeno.
- **Trazabilidad hacia delante e Informe PDF para Sanidad (`HealthAlertImpactModal` + `verificationReportPdf.js`)**:
  - Botón **«Comprobar lotes y clientes»** que rastrea en cadena: *Entradas (120 días) → Elaboraciones propias directas → Subelaboraciones hijas (hasta 5 niveles) → Clientes y ventas afectadas (con teléfono, email y albarán)*, permitiendo además buscar un lote físico concreto.
  - Genera un **plan de actuación APPCC determinista paso a paso**.
  - Permite registrar el resultado de verificación (`No afectado tras comprobación física`, `Revisión preventiva completada`, `Producto inmovilizado`, `Retirada iniciada`) y medidas correctoras, y descargar un **Informe de Verificación de Alerta Sanitaria en PDF** listo para auditorías de Sanidad.
  - Incluye **avisos legales (disclaimers)** visibles y en el PDF aclarando el carácter orientativo del cruce y la responsabilidad exclusiva del operador alimentario.

---

## 2.10 Trabajadores, Rendimiento y Configuración del Negocio
- **Trabajadores (`Worker`)**: creación de cuentas con permisos granulares por módulo y modal de **rendimiento de trabajadores** (`WorkerPerformanceModal`) para analizar actividad y elaboraciones realizadas.
- **Configuración del negocio**: divisa, coste hora de personal y obligatoriedad de tiempo de elaboración, tipos de mercancía personalizados, formato de lote, secciones adicionales, reglas de stock, avisos de stock bajo, programas de facturación (Holded/Isbue/STEL Order), numeración de albaranes, alertas de tareas y gestión de **API Key** propia.

---

## 2.11 Panel de Administración de Plataforma (`/admin`) y MCP Admin
- Gestión global de clientes, planes, cupones, afiliados y liquidaciones, informe detallado de clientes, actualización forzada de condiciones legales, sincronización con Clientify y suplantación de cuenta para soporte.
- **Servidor MCP de Administración** autenticado mediante **OAuth 2.1 (PKCE S256)** vinculado estrictamente a la sesión activa de administrador (con revocación automática al cerrar sesión en `/admin`) y 12 herramientas de lectura administrativa + sincronización de alertas sanitarias.
