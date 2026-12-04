import crypto from "crypto";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (compatible; QuickTraceHealthAlerts/1.0; +https://quicktrace.es)";

const SPANISH_MONTHS = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

/**
 * Fetch wrapper with AbortController timeout and exponential backoff retries
 * for transient network failures, 429s, and 5xx errors.
 */
export async function fetchWithRetry(
  url,
  options = {},
  { retries = 2, timeoutMs = 15000, retryDelayMs = 800 } = {}
) {
  let lastError = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const headers = {
        "User-Agent": DEFAULT_USER_AGENT,
        ...(options.headers || {}),
      };

      const res = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
        cache: "no-store",
      });

      clearTimeout(timer);

      if (res.ok) {
        return res;
      }

      const retryable = res.status === 429 || res.status >= 500;
      const bodyPreview = await res.text().catch(() => "");
      lastError = new Error(
        `HTTP ${res.status} (${res.statusText || "error"}) from ${url}${
          bodyPreview ? `: ${bodyPreview.slice(0, 200)}` : ""
        }`
      );

      if (!retryable || attempt === retries) {
        throw lastError;
      }
    } catch (err) {
      clearTimeout(timer);
      lastError = err?.name === "AbortError"
        ? new Error(`Timeout after ${timeoutMs}ms fetching ${url}`)
        : err;

      if (attempt === retries) {
        throw lastError;
      }
    }

    const waitMs = retryDelayMs * Math.pow(2, attempt);
    await new Promise((resolve) => setTimeout(resolve, waitMs));
  }

  throw lastError || new Error(`Failed to fetch ${url}`);
}

/**
 * Decode common HTML entities (named + numeric decimal/hex).
 */
export function decodeHtmlEntities(input) {
  if (!input || typeof input !== "string") return "";

  const named = {
    "&nbsp;": " ",
    "&amp;": "&",
    "&lt;": "<",
    "&gt;": ">",
    "&quot;": '"',
    "&#39;": "'",
    "&apos;": "'",
    "&aacute;": "á",
    "&eacute;": "é",
    "&iacute;": "í",
    "&oacute;": "ó",
    "&uacute;": "ú",
    "&ntilde;": "ñ",
    "&uuml;": "ü",
    "&Aacute;": "Á",
    "&Eacute;": "É",
    "&Iacute;": "Í",
    "&Oacute;": "Ó",
    "&Uacute;": "Ú",
    "&Ntilde;": "Ñ",
    "&Uuml;": "Ü",
    "&ordm;": "º",
    "&ordf;": "ª",
    "&iquest;": "¿",
    "&iexcl;": "¡",
    "&laquo;": "«",
    "&raquo;": "»",
    "&ndash;": "-",
    "&mdash;": "-",
    "&hellip;": "...",
  };

  return input
    .replace(/&[a-zA-Z]+;/g, (m) => named[m] ?? m)
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : _;
    });
}

/**
 * Convert HTML markup into clean readable plain text preserving line breaks.
 */
export function stripHtmlToText(html) {
  if (!html || typeof html !== "string") return "";
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
      .replace(/<\/(p|div|li|tr|h[1-6]|br|section|article)>/gi, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Parse Spanish dates like "27/11/2026" or "27 Noviembre 2026".
 */
export function parseSpanishDate(raw) {
  if (!raw || typeof raw !== "string") return null;
  const text = raw.trim();

  // DD/MM/YYYY
  const slashMatch = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slashMatch) {
    const day = parseInt(slashMatch[1], 10);
    const month = parseInt(slashMatch[2], 10) - 1;
    const year = parseInt(slashMatch[3], 10);
    const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
    if (!Number.isNaN(d.getTime())) return d;
  }

  // DD Month YYYY (Spanish)
  const wordMatch = text
    .toLowerCase()
    .match(/(\d{1,2})\s+(?:de\s+)?([a-záéíóú]+)\s+(?:de\s+)?(\d{4})/i);
  if (wordMatch) {
    const day = parseInt(wordMatch[1], 10);
    const monthName = wordMatch[2].normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const month = SPANISH_MONTHS[monthName];
    const year = parseInt(wordMatch[3], 10);
    if (month !== undefined) {
      const d = new Date(Date.UTC(year, month, day, 12, 0, 0));
      if (!Number.isNaN(d.getTime())) return d;
    }
  }

  const iso = new Date(text);
  return Number.isNaN(iso.getTime()) ? null : iso;
}

/**
 * Parse RASFF date format "DD-MM-YYYY HH:mm:ss" (or "DD-MM-YYYY").
 */
export function parseRasffDate(raw) {
  if (!raw || typeof raw !== "string") return null;
  const match = raw
    .trim()
    .match(/(\d{2})-(\d{2})-(\d{4})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/);
  if (!match) {
    const fallback = new Date(raw);
    return Number.isNaN(fallback.getTime()) ? null : fallback;
  }
  const day = parseInt(match[1], 10);
  const month = parseInt(match[2], 10) - 1;
  const year = parseInt(match[3], 10);
  const hour = match[4] ? parseInt(match[4], 10) : 12;
  const min = match[5] ? parseInt(match[5], 10) : 0;
  const sec = match[6] ? parseInt(match[6], 10) : 0;
  const d = new Date(Date.UTC(year, month, day, hour, min, sec));
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Normalize a canonical deduplication key from source + reference + sourceUrl.
 */
export function buildDedupeKey(source, reference, sourceUrl) {
  const cleanSource = String(source || "UNKNOWN").trim().toUpperCase();
  const cleanRef = String(reference || "").trim().toLowerCase();
  const cleanUrl = String(sourceUrl || "")
    .trim()
    .toLowerCase()
    .replace(/\/+$/, "");

  if (cleanRef) {
    return `${cleanSource}::REF::${cleanRef}`;
  }
  const urlHash = crypto.createHash("sha256").update(cleanUrl).digest("hex").slice(0, 24);
  return `${cleanSource}::URL::${urlHash}`;
}
