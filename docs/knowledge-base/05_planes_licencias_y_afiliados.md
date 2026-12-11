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
