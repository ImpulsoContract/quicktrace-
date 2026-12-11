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
