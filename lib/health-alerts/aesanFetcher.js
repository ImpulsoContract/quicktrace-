import {
  fetchWithRetry,
  stripHtmlToText,
  parseSpanishDate,
  buildDedupeKey,
} from "./httpUtils.js";

const AESAN_BASE_URL = "https://www.aesan.gob.es";
const AESAN_LISTING_URL = `${AESAN_BASE_URL}/alertas/alertas-alimentarias`;

/**
 * Extract official reference from AESAN title/text, ensuring distinct references
 * when AESAN publishes an "ampliación" (update) under the same ES202X/XXX code
 * but with a distinct URL slug (e.g. /alertas/2026_87_ampliacion).
 */
function extractAesanReference(slug, title, bodyText) {
  const combined = `${title || ""} ${bodyText || ""}`;
  const refMatch = combined.match(/Ref\.?\s*:?\s*([A-Z]{2}\d{4}\/\d+[A-Z0-9_-]*)/i);
  const officialRef = refMatch ? refMatch[1].toUpperCase() : null;
  const cleanSlug = String(slug || "").replace(/^\/alertas\//i, "").replace(/\/+$/, "");

  if (officialRef) {
    // Preserve uniqueness when an ampliación shares the base ES202X/NNN code
    if (/ampliacion/i.test(cleanSlug)) {
      return `${officialRef} (${cleanSlug})`;
    }
    return officialRef;
  }

  return cleanSlug ? `AESAN-${cleanSlug}` : `AESAN-${Date.now()}`;
}

/**
 * Infer AESAN section category from anchor icon/text or detail page text.
 */
function inferAesanCategory(rawSnippet, detailText) {
  const haystack = `${rawSnippet || ""} ${detailText || ""}`.toLowerCase();
  if (
    haystack.includes("alérgenos") ||
    haystack.includes("alergenos") ||
    haystack.includes("alergia") ||
    haystack.includes("intolerancia") ||
    haystack.includes("cookie")
  ) {
    return "Alérgenos e intolerancias";
  }
  if (
    haystack.includes("complementos alimenticios") ||
    haystack.includes("complemento alimenticio")
  ) {
    return "Complementos alimenticios";
  }
  return "Alertas alimentarias de interés general";
}

/**
 * Fetch recent AESAN food safety alerts from https://www.aesan.gob.es/alertas/alertas-alimentarias
 * and enrich each new alert with its detail page content.
 *
 * @param {object} options
 * @param {Set<string>} options.existingUrls - Already stored canonical source URLs
 * @param {Set<string>} options.existingDedupeKeys - Already stored dedupe keys
 * @param {number} options.maxNewItems - Max number of new detail pages to fetch per run
 */
export async function fetchAesanAlerts({
  existingUrls = new Set(),
  existingDedupeKeys = new Set(),
  maxNewItems = 15,
} = {}) {
  const errors = [];
  const items = [];
  let skippedDuplicates = 0;

  let listingHtml;
  try {
    const res = await fetchWithRetry(
      AESAN_LISTING_URL,
      {
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
          "Accept-Language": "es-ES,es;q=0.9",
        },
      },
      { retries: 2, timeoutMs: 15000 }
    );
    listingHtml = await res.text();
  } catch (err) {
    errors.push({
      stage: "fetch_listing",
      source: "AESAN",
      url: AESAN_LISTING_URL,
      message: err.message,
      timestamp: new Date().toISOString(),
    });
    return { items, errors, totalDiscovered: 0, skippedDuplicates };
  }

  // Extract unique /alertas/<slug> links pointing to individual alert pages (e.g. /alertas/2026_88)
  const linkRegex = /<a[^>]+href=["'](\/alertas\/[^"'#?]+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  const discovered = new Map();

  let match;
  while ((match = linkRegex.exec(listingHtml)) !== null) {
    const relPath = match[1].replace(/\/+$/, "");
    // Filter out navigation/index links, keeping concrete alert slugs like /alertas/2026_88
    if (
      relPath === "/alertas" ||
      relPath === "/alertas/alertas-alimentarias" ||
      relPath === "/alertas/buscador-alertas" ||
      !/^\/alertas\/\d{4}_/i.test(relPath)
    ) {
      continue;
    }

    const snippetText = stripHtmlToText(match[2]).replace(/\s+/g, " ").trim();
    if (!discovered.has(relPath) || snippetText.length > discovered.get(relPath).length) {
      discovered.set(relPath, snippetText);
    }
  }

  const candidatePaths = [...discovered.keys()];
  const totalDiscovered = candidatePaths.length;

  if (totalDiscovered === 0) {
    errors.push({
      stage: "parse_listing",
      source: "AESAN",
      url: AESAN_LISTING_URL,
      message: "No alert links matched expected pattern on AESAN listing page.",
      timestamp: new Date().toISOString(),
    });
    return { items, errors, totalDiscovered: 0, skippedDuplicates };
  }

  for (const relPath of candidatePaths) {
    if (items.length >= maxNewItems) break;

    const sourceUrl = `${AESAN_BASE_URL}${relPath}`;
    const normalizedUrl = sourceUrl.toLowerCase().replace(/\/+$/, "");

    if (existingUrls.has(normalizedUrl)) {
      skippedDuplicates++;
      continue;
    }

    const snippet = discovered.get(relPath) || "";
    const preliminaryRef = extractAesanReference(relPath, snippet, "");
    const preliminaryDedupe = buildDedupeKey("AESAN", preliminaryRef, sourceUrl);
    if (existingDedupeKeys.has(preliminaryDedupe)) {
      skippedDuplicates++;
      continue;
    }

    try {
      const detailRes = await fetchWithRetry(
        sourceUrl,
        {
          method: "GET",
          headers: {
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "es-ES,es;q=0.9",
          },
        },
        { retries: 2, timeoutMs: 15000 }
      );
      const detailHtml = await detailRes.text();

      const mainMatch =
        detailHtml.match(/<main[\s\S]*?<\/main>/i) ||
        detailHtml.match(/<article[\s\S]*?<\/article>/i);
      const mainHtml = mainMatch ? mainMatch[0] : detailHtml;

      const h1Match = mainHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const titleTagMatch = detailHtml.match(/<title[^>]*>([\s\S]*?)<\/title>/i);

      let rawTitle = h1Match
        ? stripHtmlToText(h1Match[1]).replace(/\s+/g, " ").trim()
        : "";
      if (!rawTitle && titleTagMatch) {
        rawTitle = stripHtmlToText(titleTagMatch[1]).replace(/\s+/g, " ").trim();
      }
      if (!rawTitle) {
        rawTitle = snippet
          .replace(/^(error_outline|cookie|medication|warning)\s*/i, "")
          .replace(/^\d{1,2}\s+[a-záéíóú]+\s+\d{4}\s*/i, "")
          .trim();
      }

      const fullText = stripHtmlToText(mainHtml)
        .replace(/Volver atrás/gi, "")
        .replace(/arrow_back|calendar_today|error_outline|share/gi, "")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      const reference = extractAesanReference(relPath, rawTitle, fullText);
      const dedupeKey = buildDedupeKey("AESAN", reference, sourceUrl);

      if (existingDedupeKeys.has(dedupeKey)) {
        skippedDuplicates++;
        continue;
      }

      const dateFromDetail = parseSpanishDate(fullText.slice(0, 600));
      const dateFromSnippet = parseSpanishDate(snippet);
      const publishedAt = dateFromDetail || dateFromSnippet || null;

      const sectionCategory = inferAesanCategory(snippet, fullText.slice(0, 800));

      items.push({
        source: "AESAN",
        reference,
        dedupeKey,
        sourceUrl,
        publishedAt,
        rawTitle: rawTitle || `Alerta AESAN ${reference}`,
        sectionCategory,
        rawText: fullText.slice(0, 6000),
        rawPayload: {
          slug: relPath,
          snippet: snippet.slice(0, 500),
          sectionCategory,
          rawTitle,
        },
      });
    } catch (err) {
      errors.push({
        stage: "fetch_detail",
        source: "AESAN",
        reference: preliminaryRef,
        url: sourceUrl,
        message: err.message,
        timestamp: new Date().toISOString(),
      });
    }
  }

  return { items, errors, totalDiscovered, skippedDuplicates };
}
