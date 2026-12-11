# Base de Conocimiento Oficial de QuickTrace (para IA, Marketing, Documentación y Producto)

> **Última actualización:** Diciembre 2026  
> **Propósito:** Este repositorio documental describe de forma exhaustiva y fiel al código real todas las capacidades, flujos, integraciones, planes y terminología de **QuickTrace**. Está diseñado específicamente para alimentar asistentes de IA (ChatGPT Projects, Claude Projects, Gemini Gems, NotebookLM, etc.) con el fin de:
> 1. Redactar **documentación, manuales de usuario, guías de onboarding y respuestas de soporte**.
> 2. Crear **campañas de marketing, páginas de venta, correos, anuncios y comparativas** sin inventar funciones inexistentes.
> 3. Analizar huecos, diseñar **mejoras de producto** y priorizar el roadmap respetando la arquitectura actual.

---

## Estructura de la documentación

| Archivo | Contenido principal | Cuándo usarlo con IA |
| :--- | :--- | :--- |
| [01_vision_y_posicionamiento.md](./01_vision_y_posicionamiento.md) | Propuesta de valor, problemas que resuelve, perfiles de negocio objetivo, modos de uso (Simple vs. Completo), roles e idiomas. | Estrategia, pitch, landings, onboarding. |
| [02_catalogo_funcionalidades.md](./02_catalogo_funcionalidades.md) | Inventario detallado módulo por módulo de todas las pantallas, formularios, configuraciones, etiquetas, PDFs y controles APPCC. | Manuales, soporte, demos, fichas de producto, comparativas. |
| [03_ia_integraciones_y_automatizaciones.md](./03_ia_integraciones_y_automatizaciones.md) | Todas las funciones impulsadas por IA (Gemini), integraciones con ERPs, Stripe, sensores IoT, API pública, cron diario y MCP Admin. | Diferenciación comercial, campañas de innovación, partnerships. |
| [04_flujos_y_mapa_de_datos.md](./04_flujos_y_mapa_de_datos.md) | Mapa funcional de entidades y flujos de extremo a extremo (trazabilidad hacia atrás y hacia delante, costes, stock y auditoría). | Ideación de mejoras, diseño de nuevas funcionalidades, análisis técnico-funcional. |
| [05_planes_licencias_y_afiliados.md](./05_planes_licencias_y_afiliados.md) | Estructura de planes (Demo, Simple, Legacy, ERP Completo), límites, suscripciones Stripe, cupones y programa de afiliados. | Pricing, argumentos de upgrade, soporte comercial, captación de partners. |
| [06_guia_marketing_y_soporte.md](./06_guia_marketing_y_soporte.md) | Argumentario por sector, objeciones y respuestas, FAQs, casos de uso y límites/disclaimers legales obligatorios. | Copywriting, anuncios, emails, guiones de venta y formación comercial. |
| [07_glosario_y_terminologia.md](./07_glosario_y_terminologia.md) | Vocabulario oficial de la interfaz, nombres de secciones, acrónimos sanitarios y guía de tono. | Mantener coherencia exacta entre la app y cualquier texto generado. |
| [QUICKTRACE_DOCUMENTACION_COMPLETA.md](./QUICKTRACE_DOCUMENTACION_COMPLETA.md) | **Archivo maestro unificado** con los 7 documentos concatenados en un único fichero. | Herramientas de IA que solo admiten subir un único archivo. |

---

## Instrucciones recomendadas al subir esta documentación a una IA

Si creas un **Project** (ChatGPT / Claude), **Gem** (Gemini) o cuaderno en **NotebookLM**, puedes incluir esta instrucción de sistema breve:

> *"Utiliza los documentos de la base de conocimiento de QuickTrace como única fuente de verdad sobre el producto. No inventes funcionalidades que no figuren en el catálogo. Usa siempre los nombres exactos del glosario oficial y respeta los avisos legales de seguridad alimentaria cuando redactes textos sobre alertas sanitarias, IA o cumplimiento APPCC."*

---

## Cómo regenerar el archivo maestro tras una actualización

Cuando se actualice cualquiera de los ficheros `01_` a `07_`, basta con ejecutar:

```bash
node scripts/build-knowledge-base.mjs
```

Esto reconstruye automáticamente `docs/knowledge-base/QUICKTRACE_DOCUMENTACION_COMPLETA.md`.
