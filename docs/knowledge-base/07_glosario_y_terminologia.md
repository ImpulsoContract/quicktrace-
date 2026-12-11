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
