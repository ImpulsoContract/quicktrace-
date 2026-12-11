# QuickTrace — Documentación Completa del Producto (Base de Conocimiento para IA)

> **Generado automáticamente:** 2026-12-11  
> **Uso recomendado:** Sube este archivo (o los 7 módulos individuales de `docs/knowledge-base/`) a ChatGPT Projects, Claude Projects, Gemini Gems o NotebookLM para generar manuales, textos de marketing, respuestas de soporte y propuestas de mejora 100 % fieles al producto real.

---

# 1. Visión General, Propuesta de Valor y Posicionamiento de QuickTrace

## 1.1 Qué es QuickTrace

**QuickTrace** es una plataforma web SaaS especializada en **trazabilidad alimentaria, autocontrol APPCC (HACCP), etiquetado reglamentario, cálculo de costes/escandallos, control de stock y gestión comercial/TPV** para negocios y obradores de alimentación.

Combina el rigor exigido por las inspecciones sanitarias (Reglamento CE 178/2002 de trazabilidad y Reglamento UE 1169/2011 de información alimentaria y alérgenos) con una experiencia rápida pensada para el día a día real de cocina, obrador y tienda, apoyada por **Inteligencia Artificial (Google Gemini)** para eliminar tareas administrativas repetitivas.

---

## 1.2 Qué problemas reales resuelve

1. **Fin del papeleo APPCC y riesgo de sanciones en inspecciones**: sustituye carpetas de papel para temperaturas, limpieza, agua, residuos, aceites, desinfección vegetal, entradas de mercancía y elaboraciones por registros digitales firmados, buscables y exportables a PDF en segundos.
2. **Trazabilidad completa (hacia atrás y hacia delante)**: ante una alerta sanitaria o incidencia de proveedor, permite rastrear en segundos qué lotes de materia prima entraron, en qué elaboraciones (e incluso subelaboraciones en cadena) se usaron, en qué almacén están y a qué clientes se vendieron.
3. **Etiquetado profesional sin errores legales**: genera etiquetas de producto y etiquetas de vitrina listas para impresora térmica o A4 con ingredientes, alérgenos (texto o pictogramas), tabla nutricional, código de barras EAN-13, registro sanitario, fechas de caducidad/consumo preferente y traducción automática con IA a 5 idiomas adicionales.
4. **Control real de escandallos, costes y márgenes**: calcula automáticamente el coste de cada elaboración sumando materias primas (a partir de entradas/precios o coste unitario de elaboraciones propias enlazadas) más mano de obra (precio/hora × tiempo de preparación) e IVA aplicable.
5. **Menos trabajo manual gracias a la IA**: escanea albaranes de proveedores con foto/PDF, analiza fichas técnicas de recetas, calcula valores nutricionales, genera imágenes de platos, traduce etiquetas y filtra diariamente las alertas sanitarias de AESAN y RASFF cruzándolas con los ingredientes del negocio.
6. **Gestión comercial integrada opcional**: cubre desde el simple registro APPCC (Versión Simple) hasta ventas B2B/B2C, modo TPV, albaranes PDF y facturación oficial conectada con **Holded**, **Isbue** o **STEL Order**.

---

## 1.3 Perfiles de negocio objetivo (ICP)

QuickTrace se adapta mediante **secciones activables**, **tipos de mercancía personalizables** y **dos modos de complejidad** a múltiples subsectores de la industria alimentaria:

- **Carnicerías, charcuterías y salas de despiece**: gestión de elaborados cárnicos (hamburguesas, salchichas, adobados), trazabilidad de despiece con foto de etiqueta, fechas de entrada/salida en secadero, envasado con componentes/bandejas, etiquetas de producto y vitrina con precio/kg.
- **Obradores de panadería, pastelería y repostería**: gestión de recetas complejas y subelaboraciones (masas madre, cremas, rellenos usados como ingrediente de otras recetas), control estricto de los 14 alérgenos UE, tabla nutricional por 100 g, caducidades y etiquetas de vitrina.
- **Tiendas de comidas preparadas, catering y cocinas centrales**: alto volumen diario de elaboraciones, cálculo de coste + mano de obra, albaranes y facturación B2B, control de temperaturas de cámaras y abatimiento (`coolingTimeUnder10`), catálogo/carta en PDF y traducción de etiquetas para zonas turísticas.
- **Pescaderías y cocederos**: entradas de mercancía con origen/lote, control de sulfitos/crustáceos/moluscos, etiquetas resistentes compactas (desde 20 × 20 mm) y alertas sanitarias de pescado/marisco.
- **Restaurantes, bares y hostelería con autocontrol APPCC**: registro diario ágil por trabajadores (temperaturas, limpieza por zonas, agua, cambio de aceites de fritura, desinfección de vegetales, residuos) y calendario de alertas de tareas pendientes.
- **Pequeños productores agroalimentarios y tiendas gourmet**: venta combinada de elaboraciones propias + productos de reventa directa (`Mercancías para venta`), gestión de almacenes, stock y facturación oficial.

---

## 1.4 Modos de funcionamiento (Simple vs. Completo)

Al iniciar su cuenta (y modificable posteriormente), cada negocio puede elegir cómo trabajar:

- **Versión Simple (`isSimpleVersion = true`)**: enfocada en negocios que solo necesitan trazabilidad, recetas, etiquetas y controles APPCC esenciales, ocultando la complejidad de trabajadores, ventas, clientes y costes avanzados.
- **Versión Completa / ERP (`isSimpleVersion = false`)**: desbloquea la gestión integral de trabajadores con permisos, ventas, ventas combinadas, modo TPV (`hasPosMode`), familias de productos, vendedores, clientes, costes de ingredientes/elaboraciones, albaranes y facturación conectada a ERP.

Además, desde **Configuración del negocio → Secciones adicionales**, cada empresa activa o desactiva módulos específicos según su actividad:
- Agua (`hasWaterSection`)
- Residuos (`hasWasteSection`)
- Trazabilidad de despiece (`hasCuttingTraceability`)
- Retirada de aceites de fritura (`hasOilCollection`)
- Desinfección de vegetales (`hasVegetableDisinfection`)
- Envasado de elaboraciones (`hasElaborationPackaging`)

---

## 1.5 Roles de usuario y seguridad

1. **Cliente / Propietario (`CLIENT`)**: acceso total a la configuración del negocio, recetas, costes, ventas, facturación, trabajadores, suscripción y todos los registros de su empresa (`ClientProfile`).
2. **Trabajador (`WORKER`)**: cuenta propia creada por el cliente con **permisos granulares por módulo** (9 interruptores independientes):
   - `hasTraceability` (trazabilidad, elaboraciones y envasado)
   - `hasCleaning` (limpieza)
   - `hasTemperatures` (temperaturas)
   - `hasWater` (agua)
   - `hasGoods` (entradas de mercancía y proveedores)
   - `hasCutting` (despiece)
   - `hasWaste` (residuos)
   - `hasOil` (aceites de fritura)
   - `hasVegetables` (desinfección de vegetales)
   - Los trabajadores no acceden a facturación, configuración fiscal, gestión de usuarios ni datos financieros restringidos.
3. **Administrador de plataforma (`ADMIN`)**: panel independiente (`/admin`) para gestión de clientes, planes, cupones, afiliados, términos legales, suplantación controlada (`impersonate`) para soporte y acceso mediante servidor MCP autenticado con OAuth 2.1.

---

## 1.6 Internacionalización y multimoneda

- **Idiomas de la interfaz (5 idiomas completos)**: Español (`es`), Inglés (`en`), Francés (`fr`), Italiano (`it`) y Portugués (`pt`), con selector inmediato en la interfaz.
- **Traducción de etiquetas con IA**: además del idioma de la interfaz, permite traducir cualquier etiqueta de producto o vitrina antes de imprimir al **Catalán, Inglés, Francés, Italiano o Portugués**.
- **Divisa configurable**: seleccionable en la configuración del negocio (por defecto `EUR`, adaptable a otras monedas).

---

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

---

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

---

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

---

# 5. Planes, Licencias, Suscripciones y Programa de Afiliados

Este documento recoge la estructura comercial real configurada en QuickTrace para que la IA pueda redactar páginas de precios, comparativas de planes, mensajes de upgrade y materiales para afiliados.

---

## 5.1 Estructura Actual de Planes (`PricingPlan`)

Los planes se agrupan en **4 familias** (`planGroup`): `COMMON` (Demo), `SIMPLE` (planes actuales de trazabilidad y APPCC), `ERP` (gestión completa) y `LEGACY` (planes históricos mantenidos para clientes antiguos con `useLegacyPricing = true`).

### Planes vigentes principales

| Plan | Grupo | Precio Mensual | Precio Anual | Límite de Recetas | Entradas / Elaboraciones / APPCC |
| :--- | :--- | :---: | :---: | :---: | :--- |
| **Demo** | `COMMON` | 0 € | 0 € | 3 recetas | Hasta 10 entradas de mercancía; resto de módulos APPCC disponibles para probar. |
| **Starter** | `SIMPLE` | 25 €/mes | 280 €/año | 30 recetas | Elaboraciones, limpieza, mercancías, temperaturas, agua y proveedores ilimitados. |
| **Básico** | `SIMPLE` | 39 €/mes | 390 €/año | 50 recetas | Elaboraciones, limpieza, mercancías, temperaturas, agua y proveedores ilimitados. |
| **Premium** | `SIMPLE` | 59 €/mes | 590 €/año | 80 recetas | Elaboraciones, limpieza, mercancías, temperaturas, agua y proveedores ilimitados. |
| **Gold** | `SIMPLE` | 79 €/mes | 790 €/año | **Ilimitadas** | Todo ilimitado en el bloque de trazabilidad y APPCC. |
| **ERP Completo** | `ERP` | 159 €/mes | 1.590 €/año | **Ilimitadas** | Todo ilimitado + funcionalidades completas de gestión comercial/ERP. |

### Planes históricos (`LEGACY`, solo clientes con tarifa anterior)
- **Básico Legacy**: 19 €/mes · 149 €/año (20 recetas)
- **Premium Legacy**: 39 €/mes · 390 €/año (80 recetas)
- **Gold Legacy**: 69 €/mes · 690 €/año (150 recetas)

> **Nota para copywriting y ventas:** Verifica siempre si se ha actualizado alguna tarifa antes de publicar anuncios de pago; el ahorro típico del pago anual frente al pago mensual oscila entre **1 y 2 meses gratis** (~16 % en la mayoría de planes).

---

## 5.2 Funcionamiento de la Cuenta Demo y Conversión

- Al registrarse (`/register`), el cliente entra en modalidad **Demo** (3 recetas, hasta 10 entradas de mercancía) para probar la plataforma con sus propios datos.
- El sistema registra fecha de activación de demo (`demoActivatedAt`) y contador de reactivaciones (`demoReactivationCount`, con flujo `/api/client/reactivate-demo`).
- Verificación de correo obligatoria: tras el registro se dispone de un periodo de gracia de 5 días; si el email no se verifica en ese plazo, el acceso al panel queda bloqueado hasta confirmarlo (con botón de reenvío y solicitud de ayuda).
- Control de límites: `isRecipeLimitExceeded` controla que un cliente no supere el límite de recetas contratado por su plan, guiándole hacia la pantalla de mejora de plan (`/dashboard/plans`).

---

## 5.3 Pagos con Stripe y Cupones de Descuento

- **Pasarela Stripe**: soporta facturación mensual y anual, renovación automática, cancelación al final del periodo (`stripeCancelAtPeriodEnd`), sincronización tras checkout (`/dashboard/checkout-success` y `/api/client/sync-checkout`) y webhooks automáticos.
- **Cupones (`DiscountCoupon`)**: configurables por administrador con porcentaje de descuento, duración (`ONCE`, `REPEATING` con N meses, o `FOREVER`), estado activo/inactivo y aplicabilidad a planes específicos.

---

## 5.4 Programa de Afiliados y Referidos

- Cualquier cliente puede unirse al programa de afiliados desde su cuenta (`/api/client/affiliate/join`) obteniendo un **código de referido único** (`referralCode`).
- Cada nuevo cliente registrado mediante ese enlace queda vinculado (`referredById`) y contabilizado en el panel de estadísticas del afiliado (`/api/client/affiliate/stats`).
- Desde `/admin`, el equipo de QuickTrace controla los referidos, pagos acumulados y registra liquidaciones (`AffiliateSettlement`) a cada afiliado.
- **Ángulo comercial clave**: ideal para **consultoras de seguridad alimentaria, técnicos APPCC, asociaciones de carniceros/panaderos, distribuidores de etiquetas/impresoras térmicas y asesorías**, que pueden recomendar QuickTrace a sus clientes y generar ingresos recurrentes.

---

# 6. Guía de Marketing, Argumentario Comercial, Soporte y Límites Legales

Esta guía ayuda a la IA a redactar **páginas de venta, anuncios, correos, comparativas, guiones comerciales y respuestas de atención al cliente** alineados con el producto real y el marco legal alimentario.

---

## 6.1 Mensajes Clave y Diferenciadores Reales

1. **«Tu APPCC, trazabilidad, etiquetas y escandallos en un solo lugar — sin carpetas de papel»**
   - Unifica lo que normalmente obliga a pagar 3 herramientas distintas (consultora/papel para APPCC + programa de etiquetas + Excel de costes/facturación).
2. **«IA práctica que te ahorra horas cada semana (no humo)»**
   - Foto a un albarán → entradas de mercancía creadas automáticamente.
   - Foto a una ficha de receta → receta y tabla nutricional creadas en segundos.
   - Un clic al imprimir → etiqueta traducida al catalán, inglés, francés, italiano o portugués lista para la impresora.
   - Cada mañana a las 06:00 → alertas oficiales de AESAN y RASFF leídas, resumidas, clasificadas por gravedad y cruzadas con tus ingredientes y entradas.
3. **«Tranquilidad real ante una inspección de Sanidad o una alerta alimentaria»**
   - En menos de 1 minuto puedes demostrar trazabilidad hacia atrás y hacia delante (incluidas subelaboraciones propias y clientes a los que se vendió) y descargar un informe PDF firmado para auditoría.
4. **«Escala a tu ritmo: empieza simple, crece hasta ERP»**
   - Un obrador pequeño puede empezar en Versión Simple en 15 minutos y activar más adelante envasado, despiece, trabajadores con permisos, TPV, almacenes y facturación con Holded, Isbue o STEL Order.

---

## 6.2 Argumentario por Subsector

| Sector | Dolores principales | Funcionalidades estrella de QuickTrace para destacar |
| :--- | :--- | :--- |
| **Carnicerías y charcuterías** | Muchos elaborados propios, control de secadero, etiquetas pequeñas de bandeja/vitrina, despiece. | Trazabilidad de despiece con foto, secadero, etiquetas de vitrina con precio/kg, envasado con bandejas/film, elaboraciones propias enlazadas (ej. *longaniza → longaniza con tomate*). |
| **Panaderías, pastelerías y obradores** | Alérgenos en decenas de referencias, subelaboraciones (cremas, masas), tabla nutricional. | 14 alérgenos UE con iconos configurables en mm, tabla nutricional IA por 100 g, subelaboraciones con coste automático, carta/catálogo PDF con fotos IA. |
| **Comidas preparadas y catering** | Ritmo frenético diario, múltiples clientes B2B, albaranes, control térmico. | Escaneo IA de albaranes, abatimiento/temperaturas + sensores IoT, ventas combinadas + albaranes PDF + Holded/Isbue/STEL Order, traducción de etiquetas para turistas. |
| **Restaurantes y hostelería** | Equipo rotativo que olvida registros APPCC en papel (limpieza, aceites, agua, vegetales). | Cuentas de trabajador con permisos por módulo, calendario de alertas de tareas del día, registros de aceites de fritura, desinfección vegetal, agua y residuos. |
| **Consultoras APPCC y distribuidores** | Clientes desordenados y necesidad de fidelizar. | Programa de afiliados, informes PDF listos para auditoría, comprobación documental de alertas AESAN/RASFF. |

---

## 6.3 Objeciones Frecuentes y Cómo Responderlas

- **«Mi equipo en obrador no tiene tiempo ni es técnico»**
  - *Respuesta*: Existe la **Versión Simple** con solo las pantallas imprescindibles, cuentas de **Trabajador** que solo ven los módulos que les tocan, sugerencia automática de los últimos lotes, generación automática del número de lote y escaneo de albaranes con una foto.
- **«Ya tengo Holded / STEL Order / Isbue para facturar»**
  - *Respuesta*: QuickTrace no te obliga a cambiar de programa contable; se conecta directamente con Holded, Isbue y STEL Order para emitir tus facturas oficiales sin duplicar trabajo, añadiendo toda la trazabilidad alimentaria que un ERP genérico no cubre.
- **«Mis etiquetas son muy pequeñas (ej. 30 × 20 mm) o muy específicas»**
  - *Respuesta*: QuickTrace permite configurar ancho y alto desde **20 × 20 mm hasta 300 × 300 mm**, regular márgenes superior y lateral en píxeles, ajustar el espacio entre elementos hasta `0 px`, elegir tamaño independiente del título y del texto, ocultar la palabra «INGREDIENTES» si hace falta espacio y elegir alérgenos en texto o en iconos desde `3 mm`.
- **«¿Y si mi negocio está en una zona turística o bilingüe?»**
  - *Respuesta*: La interfaz está en 5 idiomas (ES, EN, FR, IT, PT) y además puedes traducir cualquier etiqueta al vuelo con IA a **catalán, inglés, francés, italiano o portugués** antes de imprimir.
- **«¿Tengo que pagar si solo quiero probarlo?»**
  - *Respuesta*: Puedes crear una cuenta **Demo gratuita** (hasta 3 recetas y 10 entradas de mercancía) para probar todo el flujo con tus propios productos antes de elegir plan.

---

## 6.4 Preguntas Frecuentes (FAQ) de Soporte

1. **¿Qué impresoras de etiquetas son compatibles?**
   - Cualquier impresora (térmica de etiquetas o impresora normal) porque QuickTrace genera un **PDF exacto a las medidas en milímetros** configuradas por el usuario (desde 20 × 20 mm hasta 300 × 300 mm).
2. **¿Cómo se calcula el coste de una elaboración?**
   - Suma automáticamente el coste de cada ingrediente utilizado (según la entrada vinculada, la tabla de precios de coste o el coste unitario si es una elaboración propia enlazada) más el coste de mano de obra (`coste/hora × tiempo de elaboración`).
3. **¿Puedo eliminar un componente de envasado que ya usé?**
   - Por seguridad de trazabilidad histórica, un componente utilizado en algún envasado no puede borrarse. Si necesitas cambiarlo, el sistema te avisa de que editarlo afectaría a registros pasados y te recomienda crear uno nuevo.
4. **¿Cuándo se actualizan las alertas sanitarias de AESAN y RASFF?**
   - Automáticamente cada día a las **06:00 (hora de Europa/Madrid)**.
5. **¿Cómo conecto sensores automáticos de temperatura?**
   - Generando tu **API Key** en el perfil y enviando las lecturas al endpoint `/api/sensors/temperatures`. Si una cámara supera su rango configurado, recibirás una alerta por correo electrónico.

---

## 6.5 Límites Legales y Disclaimers Obligatorios (Muy importante para IA)

Al generar textos comerciales, manuales o respuestas de soporte, la IA **DEBE respetar siempre estas reglas**:

1. **Alertas sanitarias e IA (no prometer cobertura infalible)**:
   - Nunca afirmar que QuickTrace *"garantiza que tu negocio nunca se verá afectado"* ni que *"no tener coincidencias significa estar libre de riesgo"*.
   - Aclarar siempre que los resúmenes IA, clasificaciones de gravedad y cruces automáticos son una **herramienta orientativa y de apoyo preventivo**; pueden existir falsos negativos (por nombres distintos o falta de lotes/marcas registradas) y falsos positivos. La verificación física y legal recae exclusivamente en el operador alimentario.
2. **Valores nutricionales calculados con IA**:
   - Presentarlos como **estimaciones orientativas** basadas en los ingredientes declarados que el operador debe validar (o contrastar con fichas técnicas de proveedores/análisis de laboratorio cuando sea legalmente exigible).
3. **Cumplimiento APPCC y Reglamento UE 1169/2011**:
   - QuickTrace *facilita y digitaliza* el cumplimiento normativo y la generación de registros/etiquetas, pero **no sustituye** el plan APPCC legal del establecimiento ni el criterio de un técnico de seguridad alimentaria cuando proceda.
4. **No inventar funciones**:
   - No prometer app nativa iOS/Android en tiendas (es aplicación web responsive), ni sincronización contable con ERPs distintos de **Holded, Isbue y STEL Order** (otros pueden solicitarse a medida).

---

# 7. Glosario Oficial, Terminología de la Interfaz y Tono de Marca

Utiliza exactamente estos términos cuando redactes manuales, correos, landing pages o documentación de soporte para mantener coherencia total con la aplicación.

---

## 7.1 Secciones del Menú Principal (Clientes)

| Nombre en Español | Clave interna (`activeTab`) | Visibilidad |
| :--- | :--- | :--- |
| **Resumen** | `resumen` | Siempre visible |
| **Gestionar Recetas** | `gestionar-recetas` | Solo Cliente (`CLIENT`) |
| **Trabajadores** | `trabajadores` | Solo Cliente en Versión Completa |
| **Trazabilidad** | `trazabilidad` | Cliente / Admin / Trabajador con permiso |
| **Trazabilidad de despiece** | `despiece` | Si está activa en Configuración + permiso |
| **Historial de Elaboraciones** | `historial` | Cliente / Admin / Trabajador con permiso |
| **Envasado** | `envasado` | Si «Envasado de elaboraciones» está activo + permiso |
| **Ventas** | `ventas` | Cliente en Versión Completa |
| **Familias de productos** | `familias-productos` | Cliente con Modo TPV activo |
| **Limpieza** | `limpieza` | Plan con limpieza + permiso |
| **Temperaturas** | `temperaturas` | Plan con temperaturas + permiso |
| **Agua** | `agua` | Plan con agua + sección activa + permiso |
| **Entradas de mercancía** | `entradas` | Plan con mercancías + permiso |
| **Proveedores** | `proveedores` | Cliente o Trabajador con permiso de mercancías |
| **Clientes** | `clientes` | Cliente en Versión Completa |
| **Residuos** | `residuos` | Sección activa + permiso |
| **Retirada de aceites de fritura** | `aceites` | Si está activa en Configuración + permiso |
| **Desinfección de vegetales** | `vegetales` | Si está activa en Configuración + permiso |
| **Alertas sanitarias** | `alertas-sanitarias` | Siempre visible |
| **Configuración del negocio** | `configuracion` | Solo Cliente / Admin |

---

## 7.2 Glosario de Conceptos Clave de QuickTrace

- **APPCC (HACCP)**: Análisis de Peligros y Puntos de Control Crítico; sistema obligatorio de autocontrol sanitario en empresas alimentarias.
- **AESAN**: Agencia Española de Seguridad Alimentaria y Nutrición (fuente nacional de alertas sanitarias).
- **RASFF / RASFF Window**: Rapid Alert System for Food and Feed de la Comisión Europea (fuente europea de alertas sanitarias).
- **Elaboración**: lote concreto fabricado a partir de una Receta en una fecha determinada, con trazabilidad exacta de los lotes de ingredientes usados.
- **Ingrediente de elaboración propia (Subelaboración)**: ingrediente de una receta que apunta a otra receta fabricada internamente, permitiendo arrastrar automáticamente sus lotes más recientes, su coste unitario y rastrear en cadena ante alertas sanitarias.
- **Envasado de elaboración**: registro de fraccionamiento/empaquetado de una elaboración (`Peso por unidad × Unidades envasadas`) que descuenta de la cantidad pendiente por envasar.
- **Componente de envasado**: material auxiliar gestionado globalmente (bandeja, film, bolsa, etiqueta) que puede exigir lote y/o cantidad en cada envasado.
- **Etiqueta de producto**: etiqueta reglamentaria de envase/lote (1 o 2 columnas, ingredientes, alérgenos en texto o iconos, tabla nutricional, código de barras EAN-13, RGSEAA, márgenes y espaciado configurables).
- **Etiqueta de vitrina**: etiqueta orientada a exposición en mostrador con nombre destacado, precio por unidad/kg, ingredientes y alérgenos.
- **Entrada de mercancía (`GoodsReceipt`)**: registro de recepción de materia prima o producto de proveedor con lote, fecha de caducidad, temperatura, almacén y albarán.
- **Mercancía para venta (`GoodsForSale`)**: producto adquirido a proveedor para reventa directa (sin elaboración propia), gestionable en stock, ventas combinadas y TPV.
- **Venta combinada (`CombinedSale`)**: operación de venta que agrupa en un solo albarán/factura múltiples elaboraciones propias y/o mercancías para venta directa.
- **RGSEAA / RGS**: Registro General Sanitario de Empresas Alimentarias y Alimentos.
- **Versión Simple vs. Versión Completa**: modos configurables para adaptar la interfaz a negocios que solo hacen trazabilidad/APPCC frente a negocios que gestionan también ventas, TPV, costes y facturación.
- **Informe de Verificación de Alerta Sanitaria (PDF)**: documento de auditoría APPCC generado desde *Alertas sanitarias → Comprobar lotes y clientes* para acreditar ante Sanidad el rastreo y la comprobación realizada.

---

## 7.3 Guía de Tono y Estilo para Comunicación

- **Tono**: profesional, cercano, práctico y orientado a ahorrar tiempo al hostelero, carnicero, panadero u obrador (evitar tecnologismos innecesarios cuando hablamos con clientes finales).
- **Enfoque**: hablar siempre primero del **beneficio operativo o de tranquilidad ante inspecciones** y después de la funcionalidad concreta.
- **Rigor sanitario**: mantener un lenguaje serio y preciso en todo lo relativo a trazabilidad, alérgenos, APPCC y alertas sanitarias, sin exageraciones ni promesas legales indebidas.
- **Idiomas disponibles en el producto**: Español, Inglés, Francés, Italiano y Portugués (más Catalán en traducción de etiquetas).
