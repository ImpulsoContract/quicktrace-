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
