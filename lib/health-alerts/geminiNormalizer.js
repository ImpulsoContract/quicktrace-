import { fetchWithRetry } from "./httpUtils.js";

const VALID_SEVERITIES = new Set(["Alta", "Media", "Baja"]);
const GEMINI_MODEL = process.env.GEMINI_HEALTH_ALERTS_MODEL || "gemini-2.5-flash";

function normalizeSeverity(raw) {
  if (!raw || typeof raw !== "string") return null;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (cleaned === "alta" || cleaned === "high" || cleaned === "critica") return "Alta";
  if (cleaned === "media" || cleaned === "medium" || cleaned === "moderada") return "Media";
  if (cleaned === "baja" || cleaned === "low" || cleaned === "leve") return "Baja";
  return null;
}

function cleanOptionalText(val) {
  if (val === null || val === undefined) return null;
  const s = String(val).trim();
  if (!s || /^(null|n\/a|none|no consta|desconocido|-)$/i.test(s)) return null;
  return s;
}

/**
 * Deterministic fallback classifier used ONLY if Gemini is unreachable or returns invalid output,
 * ensuring the ingestion pipeline remains resilient and never loses an alert.
 */
function fallbackNormalizeAlert(rawAlert) {
  const text = `${rawAlert.rawTitle || ""} ${rawAlert.rawText || ""}`.toLowerCase();

  const highRegex =
    /(salmonella|listeria|e\.?\s*coli|escherichia|botulin|campylobacter|hepatitis|norovirus|vidrio|cristal|metal|pl[aá]stico|cuerpo[s]? extra[ñn]o|objeto[s]? extra[ñn]o|aflatoxin|ocratoxin|histamina|cianuro|mercurio|plomo|cadmio|retirada|serious)/i;
  const mediaRegex =
    /(al[eé]rgeno|alergia|intolerancia|gluten|leche|lactosa|huevo|soja|cacahuete|frutos de c[aá]scara|mostaza|s[eé]samo|sulfitos|crust[aá]ceos|moluscos|apio|altramuz|no declarado|plaguicida|pesticida|residuo|aditivo|exceso|l[ií]mite m[aá]ximo|potential)/i;

  let severity = "Baja";
  let severityReason =
    "Clasificación preventiva de respaldo: incidencia reglamentaria o informativa sin riesgo agudo identificado automáticamente.";

  if (highRegex.test(text)) {
    severity = "Alta";
    severityReason =
      "Clasificación preventiva de respaldo: se detectan indicios de peligro microbiológico grave, contaminante relevante, objeto extraño o riesgo sanitario serio.";
  } else if (mediaRegex.test(text)) {
    severity = "Media";
    severityReason =
      "Clasificación preventiva de respaldo: aviso relacionado con alérgenos no declarados, residuos o límites reglamentarios que requiere revisión preventiva.";
  }

  const originCountries = Array.isArray(rawAlert.rawPayload?.originCountries)
    ? rawAlert.rawPayload.originCountries.join(", ")
    : null;
  const findings = Array.isArray(rawAlert.rawPayload?.findings)
    ? rawAlert.rawPayload.findings.join("; ")
    : null;

  return {
    title: (rawAlert.rawTitle || `Alerta ${rawAlert.source} ${rawAlert.reference}`).slice(0, 300),
    product: cleanOptionalText(rawAlert.rawPayload?.productDescription) || null,
    productCategory: cleanOptionalText(rawAlert.sectionCategory) || null,
    hazard: cleanOptionalText(findings) || null,
    originCountry: cleanOptionalText(originCountries) || null,
    lotInfo: null,
    summary: (rawAlert.rawTitle || rawAlert.rawText || "").slice(0, 500),
    severity,
    severityReason,
    usedFallback: true,
  };
}

function buildGeminiPrompt(rawAlert) {
  return `Eres un experto en seguridad alimentaria europea (APPCC / HACCP, AESAN y RASFF).
Tu tarea es normalizar, resumir y clasificar por gravedad en ESPAÑOL la siguiente alerta sanitaria oficial.

CRITERIOS ESTRICTOS DE GRAVEDAD (debes elegir EXACTAMENTE uno de estos valores: "Alta", "Media" o "Baja"):
- "Alta": peligros microbiológicos graves o patógenos (p. ej., Salmonella, Listeria monocytogenes, E. coli, Clostridium botulinum, etc.), contaminantes peligrosos (p. ej., micotoxinas/aflatoxinas, metales pesados, toxinas relevantes, sustancias prohibidas peligrosas), objetos extraños con riesgo físico (vidrio, metal, plástico duro, etc.) o alertas con retirada/riesgo sanitario relevante.
- "Media": alérgenos o intolerancias no declarados (gluten, leche, huevo, soja, frutos secos, cacahuete, mostaza, sulfitos, sésamo, etc.), excedentes de residuos/contaminantes (p. ej., plaguicidas, aditivos no autorizados o por encima de límite) u otros avisos que exigen revisión preventiva de ingredientes, proveedores o etiquetado sin riesgo agudo directo generalizado.
- "Baja": incumplimientos normativos o documentales menores sin riesgo sanitario ni alérgeno no declarado, complementos alimenticios con incidencias reglamentarias leves o avisos informativos de bajo impacto (incluida la retirada/cierre informativo de una alerta anterior sin nuevo riesgo).

INSTRUCCIONES DE SALIDA:
Devuelve ÚNICA Y EXCLUSIVAMENTE un objeto JSON válido con estas claves exactas (todo redactado en español claro y profesional):
{
  "title": "Título claro, descriptivo y conciso de la alerta en español (máx. 180 caracteres)",
  "product": "Nombre del producto(s) y marcas comerciales afectadas si constan (o null si no consta)",
  "product_category": "Categoría normalizada del producto en español (p. ej. 'Huevos y ovoproductos', 'Frutos secos y semillas', 'Lácteos', 'Pescados y mariscos', 'Carnes y aves', 'Frutas y verduras', 'Salsas y condimentos', 'Confitería y bollería', 'Complementos alimenticios', 'Material en contacto con alimentos', etc.)",
  "hazard": "Peligro sanitario o motivo principal conciso en español (p. ej. 'Presencia de Salmonella Enteritidis', 'Mostaza no declarada en etiquetado', 'Fragmentos de vidrio')",
  "origin_country": "País o países de origen en español separados por coma (o null si no consta)",
  "lot_info": "Lotes, fechas de caducidad/consumo preferente, formatos o códigos afectados si constan en el texto (o null si no consta)",
  "summary": "Resumen claro y accionable de 2 a 4 frases en español para un negocio de alimentación (qué producto está afectado, cuál es el riesgo y qué conviene revisar/hacer).",
  "severity": "Alta" | "Media" | "Baja",
  "severity_reason": "Explicación breve y precisa (1-2 frases en español) del motivo por el que se asigna esa gravedad según los criterios anteriores."
}

DATOS DE LA ALERTA ORIGINAL:
Fuente: ${rawAlert.source}
Referencia: ${rawAlert.reference}
URL oficial: ${rawAlert.sourceUrl}
Fecha de publicación: ${rawAlert.publishedAt ? rawAlert.publishedAt.toISOString().slice(0, 10) : "Desconocida"}
Categoría preliminar: ${rawAlert.sectionCategory || "No especificada"}
Título original: ${rawAlert.rawTitle || ""}

Contenido / detalles:
${(rawAlert.rawText || "").slice(0, 5000)}`;
}

/**
 * Normalize, summarize, and classify a raw alert using Gemini.
 * Returns { normalized, error } where error is null on clean Gemini success
 * or populated if fallback had to be used.
 */
export async function normalizeAlertWithGemini(rawAlert) {
  const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"]/g, "").trim();
  if (!apiKey) {
    return {
      normalized: fallbackNormalizeAlert(rawAlert),
      error: "GEMINI_API_KEY is not configured; used fallback classifier.",
    };
  }

  const promptText = buildGeminiPrompt(rawAlert);
  const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  try {
    const res = await fetchWithRetry(
      geminiUrl,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: promptText }] }],
          generationConfig: {
            responseMimeType: "application/json",
            temperature: 0.1,
          },
        }),
      },
      { retries: 2, timeoutMs: 25000, retryDelayMs: 1200 }
    );

    const geminiJson = await res.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      throw new Error("Gemini returned an empty response payload.");
    }

    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");

    const parsed = JSON.parse(cleaned);
    const severity = normalizeSeverity(parsed.severity);
    const severityReason = cleanOptionalText(parsed.severity_reason || parsed.severityReason);
    const summary = cleanOptionalText(parsed.summary);
    const title = cleanOptionalText(parsed.title);

    if (!severity || !VALID_SEVERITIES.has(severity) || !severityReason || !summary) {
      throw new Error(
        `Gemini JSON missing required fields (severity=${parsed.severity}, hasReason=${Boolean(
          severityReason
        )}, hasSummary=${Boolean(summary)})`
      );
    }

    return {
      normalized: {
        title: (title || rawAlert.rawTitle || `Alerta ${rawAlert.source} ${rawAlert.reference}`).slice(0, 300),
        product: cleanOptionalText(parsed.product),
        productCategory:
          cleanOptionalText(parsed.product_category || parsed.productCategory) ||
          cleanOptionalText(rawAlert.sectionCategory),
        hazard: cleanOptionalText(parsed.hazard),
        originCountry: cleanOptionalText(parsed.origin_country || parsed.originCountry),
        lotInfo: cleanOptionalText(parsed.lot_info || parsed.lotInfo),
        summary,
        severity,
        severityReason,
        usedFallback: false,
      },
      error: null,
    };
  } catch (err) {
    return {
      normalized: fallbackNormalizeAlert(rawAlert),
      error: `Gemini normalization failed (${err.message}); used fallback classifier.`,
    };
  }
}
