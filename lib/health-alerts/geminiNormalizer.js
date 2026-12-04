import { fetchWithRetry } from "./httpUtils.js";

const VALID_SEVERITIES = new Set(["Alta", "Media", "Baja"]);
const VALID_ALLERGENS = new Set([
  "gluten",
  "crustaceans",
  "eggs",
  "fish",
  "peanuts",
  "soy",
  "milk",
  "nuts",
  "celery",
  "mustard",
  "sesame",
  "sulphites",
  "lupins",
  "molluscs",
]);

const ALLERGEN_ALIASES = {
  gluten: "gluten",
  trigo: "gluten",
  cereales: "gluten",
  crustaceans: "crustaceans",
  crustaceos: "crustaceans",
  gamba: "crustaceans",
  eggs: "eggs",
  egg: "eggs",
  huevo: "eggs",
  huevos: "eggs",
  fish: "fish",
  pescado: "fish",
  peanuts: "peanuts",
  peanut: "peanuts",
  cacahuete: "peanuts",
  cacahuetes: "peanuts",
  soy: "soy",
  soybeans: "soy",
  soya: "soy",
  soja: "soy",
  milk: "milk",
  leche: "milk",
  lactosa: "milk",
  lacteos: "milk",
  nuts: "nuts",
  frutos_secos: "nuts",
  "frutos de cascara": "nuts",
  "frutos secos": "nuts",
  almendra: "nuts",
  avellana: "nuts",
  nuez: "nuts",
  pistacho: "nuts",
  celery: "celery",
  apio: "celery",
  mustard: "mustard",
  mostaza: "mustard",
  sesame: "sesame",
  sesamo: "sesame",
  sulphites: "sulphites",
  sulfites: "sulphites",
  sulfitos: "sulphites",
  "dioxido de azufre": "sulphites",
  lupins: "lupins",
  lupin: "lupins",
  altramuz: "lupins",
  altramuces: "lupins",
  molluscs: "molluscs",
  mollusks: "molluscs",
  moluscos: "molluscs",
};

const GENERIC_KEYWORD_BLACKLIST = new Set([
  "alimento",
  "alimentos",
  "producto",
  "productos",
  "comida",
  "ingrediente",
  "ingredientes",
  "alerta",
  "retirada",
  "presencia",
  "espana",
  "españa",
  "envase",
  "marca",
  "lote",
  "lotes",
  "fresco",
  "frescos",
  "seco",
  "secos",
  "sal",
  "agua",
  "azucar",
  "azúcar",
]);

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

function cleanStringArray(val, { maxItems = 12, minLen = 2, filterBlacklist = false } = {}) {
  if (!Array.isArray(val)) return [];
  const seen = new Set();
  const out = [];
  for (const item of val) {
    const cleaned = cleanOptionalText(item);
    if (!cleaned || cleaned.length < minLen) continue;
    const norm = cleaned
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    if (filterBlacklist && GENERIC_KEYWORD_BLACKLIST.has(norm)) continue;
    if (seen.has(norm)) continue;
    seen.add(norm);
    out.push(cleaned);
    if (out.length >= maxItems) break;
  }
  return out;
}

function normalizeAllergenList(val) {
  if (!Array.isArray(val)) return [];
  const out = new Set();
  for (const item of val) {
    if (!item) continue;
    const norm = String(item)
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const mapped = ALLERGEN_ALIASES[norm] || (VALID_ALLERGENS.has(norm) ? norm : null);
    if (mapped) out.add(mapped);
  }
  return [...out];
}

function detectBorderRejectionFromRaw(rawAlert) {
  const classification = String(rawAlert?.rawPayload?.classification || "").toLowerCase();
  const distStatus = String(rawAlert?.rawPayload?.distributionStatus || "").toLowerCase();
  if (classification.includes("border rejection")) return true;
  if (distStatus.includes("product not (yet) placed on the market") && classification.includes("border")) {
    return true;
  }
  return false;
}

function extractFallbackDistributionCountries(rawAlert) {
  if (rawAlert?.source === "AESAN") {
    return ["España"];
  }
  const dist = Array.isArray(rawAlert?.rawPayload?.distributionCountries)
    ? rawAlert.rawPayload.distributionCountries
    : [];
  return cleanStringArray(dist, { maxItems: 20, minLen: 2 });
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

  const fallbackAllergens = [];
  for (const [alias, key] of Object.entries(ALLERGEN_ALIASES)) {
    if (alias.length >= 4 && text.includes(alias)) {
      fallbackAllergens.push(key);
    }
  }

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
    matchKeywords: cleanStringArray(
      [rawAlert.rawPayload?.productDescription].filter(Boolean),
      { maxItems: 6, minLen: 3, filterBlacklist: true }
    ),
    brands: [],
    affectedLots: [],
    affectedAllergens: normalizeAllergenList(fallbackAllergens),
    distributionCountries: extractFallbackDistributionCountries(rawAlert),
    isBorderRejection: detectBorderRejectionFromRaw(rawAlert),
    usedFallback: true,
  };
}

function buildGeminiPrompt(rawAlert) {
  return `Eres un experto en seguridad alimentaria europea (APPCC / HACCP, AESAN y RASFF).
Tu tarea es normalizar, resumir, clasificar por gravedad y extraer metadatos estructurados de cruce en ESPAÑOL para la siguiente alerta sanitaria oficial.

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
  "severity_reason": "Explicación breve y precisa (1-2 frases en español) del motivo por el que se asigna esa gravedad según los criterios anteriores.",
  "match_keywords": ["Array de 1 a 5 términos específicos del ALIMENTO O PRODUCTO afectado en español y en singular (ej. 'huevo', 'cacahuete', 'kefir de cabra', 'albaricoque seco', 'orejón', 'helado', 'gamba blanca', 'arenque', 'noodles'). NUNCA incluyas términos genéricos ('alimento', 'producto', 'sal', 'agua', 'salsa'), NUNCA incluyas el peligro/contaminante/aditivo ('salmonella', 'listeria', 'sulfito', 'dióxido de azufre', 'aflatoxina') y NUNCA incluyas el alérgeno no declarado si no es el alimento principal (los alérgenos van SOLO en affected_allergens)."],
  "brands": ["Array de marcas comerciales específicas mencionadas en la alerta (ej. 'Larrabe', 'Eroski', 'Hakubaku'). Array vacío [] si no consta ninguna marca."],
  "affected_lots": ["Array de códigos concretos de lote, códigos impresos en cáscara o registros sanitarios RGS/RGSEAA citados (ej. '0233F', '3ES4803810'). Array vacío [] si no constan códigos concretos."],
  "affected_allergens": ["Array SOLO con códigos de esta lista cerrada si la alerta implica un alérgeno no declarado o mal etiquetado: 'gluten', 'crustaceans', 'eggs', 'fish', 'peanuts', 'soy', 'milk', 'nuts', 'celery', 'mustard', 'sesame', 'sulphites', 'lupins', 'molluscs'. Array vacío [] si la alerta NO es de alérgenos."],
  "distribution_countries": ["Array de países en español donde se distribuyó el producto. Para AESAN incluye siempre 'España'. Si es un rechazo en frontera no distribuido, puede ir vacío [] o indicar el país notificador solo si hubo distribución."],
  "is_border_rejection": true o false (true únicamente si se trata de un rechazo en frontera / 'border rejection' retenido antes de comercializarse en el mercado)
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
 * Normalize, summarize, classify, and extract structured matching metadata using Gemini.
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

    const matchKeywords = cleanStringArray(parsed.match_keywords || parsed.matchKeywords, {
      maxItems: 8,
      minLen: 3,
      filterBlacklist: true,
    });
    const brands = cleanStringArray(parsed.brands, { maxItems: 10, minLen: 2 });
    const affectedLots = cleanStringArray(parsed.affected_lots || parsed.affectedLots, {
      maxItems: 20,
      minLen: 3,
    });
    const affectedAllergens = normalizeAllergenList(
      parsed.affected_allergens || parsed.affectedAllergens
    );

    let distributionCountries = cleanStringArray(
      parsed.distribution_countries || parsed.distributionCountries,
      { maxItems: 25, minLen: 2 }
    );
    if (rawAlert.source === "AESAN" && !distributionCountries.some((c) => /espa[ñn]a/i.test(c))) {
      distributionCountries = ["España", ...distributionCountries];
    } else if (distributionCountries.length === 0) {
      distributionCountries = extractFallbackDistributionCountries(rawAlert);
    }

    const isBorderRejection =
      Boolean(parsed.is_border_rejection ?? parsed.isBorderRejection) ||
      detectBorderRejectionFromRaw(rawAlert);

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
        matchKeywords,
        brands,
        affectedLots,
        affectedAllergens,
        distributionCountries,
        isBorderRejection,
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
