import {
  fetchWithRetry,
  parseRasffDate,
  buildDedupeKey,
} from "./httpUtils.js";

const RASFF_SEARCH_URL =
  "https://webgate.ec.europa.eu/rasff-window/backend/public/notification/search/consolidated/";
const RASFF_DETAIL_BASE =
  "https://webgate.ec.europa.eu/rasff-window/backend/public/notification/view/id";
const RASFF_PUBLIC_WEB_BASE =
  "https://webgate.ec.europa.eu/rasff-window/screen/notification";

// RASFF productType IDs: 283 = food, 281 = food contact material, 282 = feed
const EXCLUDED_PRODUCT_TYPE_IDS = new Set([282]); // Exclude animal feed

function formatRasffSearchDate(date) {
  const dd = String(date.getUTCDate()).padStart(2, "0");
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  const yyyy = date.getUTCFullYear();
  return `${dd}-${mm}-${yyyy} 00:00:00`;
}

function extractCountriesByFlag(orgFlags, flagName) {
  if (!Array.isArray(orgFlags)) return [];
  const names = new Set();
  for (const entry of orgFlags) {
    const flags = Array.isArray(entry?.notificationFlags)
      ? entry.notificationFlags.map((f) => f?.flagType)
      : [];
    if (flags.includes(flagName)) {
      const name = entry?.organization?.description || entry?.organization?.organizationName;
      if (name) names.add(name);
    }
  }
  return [...names];
}

function extractFindings(detailJson) {
  const findings = detailJson?.product?.findings;
  if (!Array.isArray(findings)) return [];
  return findings
    .map((f) => f?.name || f?.findingCatalogue?.fullDescription || f?.findingCatalogue?.description)
    .filter(Boolean);
}

/**
 * Fetch recent RASFF food safety notifications from the official EC RASFF Window public backend.
 *
 * @param {object} options
 * @param {Set<string>} options.existingUrls
 * @param {Set<string>} options.existingDedupeKeys
 * @param {number} options.maxNewItems
 * @param {number} options.lookbackDays
 */
export async function fetchRasffAlerts({
  existingUrls = new Set(),
  existingDedupeKeys = new Set(),
  maxNewItems = 15,
  lookbackDays = 14,
} = {}) {
  const errors = [];
  const items = [];
  let skippedDuplicates = 0;

  const fromDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);
  const searchPayloads = [
    {
      parameters: { pageNumber: 1, itemsPerPage: 35 },
      ecValidDateFrom: formatRasffSearchDate(fromDate),
    },
    {
      parameters: { pageNumber: 1, itemsPerPage: 35 },
    },
  ];

  let notifications = [];
  let searchSucceeded = false;

  for (let i = 0; i < searchPayloads.length; i++) {
    try {
      const res = await fetchWithRetry(
        RASFF_SEARCH_URL,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(searchPayloads[i]),
        },
        { retries: 2, timeoutMs: 15000 }
      );
      const data = await res.json();
      if (Array.isArray(data?.notifications) && data.notifications.length > 0) {
        notifications = data.notifications;
        searchSucceeded = true;
        break;
      }
      if (i === searchPayloads.length - 1) {
        searchSucceeded = true;
      }
    } catch (err) {
      if (i === searchPayloads.length - 1) {
        errors.push({
          stage: "fetch_listing",
          source: "RASFF",
          url: RASFF_SEARCH_URL,
          message: err.message,
          timestamp: new Date().toISOString(),
        });
      }
    }
  }

  if (!searchSucceeded) {
    return { items, errors, totalDiscovered: 0, skippedDuplicates };
  }

  // Keep food and food contact materials; exclude animal feed
  const relevantNotifications = notifications.filter((n) => {
    if (!n || !n.notifId) return false;
    const typeId = n.productType?.id;
    const typeDesc = String(n.productType?.description || "").toLowerCase();
    if (EXCLUDED_PRODUCT_TYPE_IDS.has(typeId) || typeDesc === "feed") {
      return false;
    }
    return true;
  });

  const totalDiscovered = relevantNotifications.length;

  for (const notif of relevantNotifications) {
    if (items.length >= maxNewItems) break;

    const notifId = notif.notifId;
    const reference = String(notif.reference || `RASFF-${notifId}`).trim();
    const sourceUrl = `${RASFF_PUBLIC_WEB_BASE}/${notifId}`;
    const normalizedUrl = sourceUrl.toLowerCase().replace(/\/+$/, "");
    const dedupeKey = buildDedupeKey("RASFF", reference, sourceUrl);

    if (existingUrls.has(normalizedUrl) || existingDedupeKeys.has(dedupeKey)) {
      skippedDuplicates++;
      continue;
    }

    let detailJson = null;
    try {
      const detailRes = await fetchWithRetry(
        `${RASFF_DETAIL_BASE}/${notifId}/`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
        },
        { retries: 1, timeoutMs: 12000 }
      );
      detailJson = await detailRes.json();
    } catch (err) {
      // Non-fatal: log detail error and still normalize from search payload
      errors.push({
        stage: "fetch_detail",
        source: "RASFF",
        reference,
        url: `${RASFF_DETAIL_BASE}/${notifId}/`,
        message: `Detail fetch fallback to summary: ${err.message}`,
        timestamp: new Date().toISOString(),
      });
    }

    const publishedAt =
      parseRasffDate(detailJson?.ecValidationDate || notif.ecValidationDate) || null;

    const originCountries = detailJson?.organizationFlags
      ? extractCountriesByFlag(detailJson.organizationFlags, "ORIGIN")
      : (notif.originCountries || []).map((c) => c?.organizationName).filter(Boolean);

    const distributionCountries = detailJson?.organizationFlags
      ? extractCountriesByFlag(detailJson.organizationFlags, "DISTRIBUTION")
      : [];

    const notifyingCountry =
      notif.notifyingCountry?.organizationName ||
      extractCountriesByFlag(detailJson?.organizationFlags, "NOTIFYING")[0] ||
      null;

    const findings = extractFindings(detailJson);
    const productDescription = detailJson?.product?.description || null;
    const productCategory =
      detailJson?.product?.productCategory?.description ||
      notif.productCategory?.description ||
      null;
    const classification =
      detailJson?.notificationClassification?.description ||
      notif.notificationClassification?.description ||
      null;
    const riskDecision =
      detailJson?.risk?.riskDecision || notif.riskDecision?.description || null;
    const distributionStatus =
      detailJson?.product?.distributionStatus?.description || null;
    const notificationBasis = detailJson?.notificationBasis?.description || null;
    const subject = detailJson?.subject || notif.subject || `RASFF ${reference}`;

    const rawTextParts = [
      `Reference: ${reference}`,
      `Subject: ${subject}`,
      productDescription ? `Product: ${productDescription}` : null,
      productCategory ? `Product category: ${productCategory}` : null,
      notif.productType?.description ? `Product type: ${notif.productType.description}` : null,
      classification ? `Classification: ${classification}` : null,
      riskDecision ? `Risk decision: ${riskDecision}` : null,
      notificationBasis ? `Notification basis: ${notificationBasis}` : null,
      findings.length > 0 ? `Hazards / Findings: ${findings.join("; ")}` : null,
      originCountries.length > 0 ? `Origin country: ${originCountries.join(", ")}` : null,
      notifyingCountry ? `Notifying country: ${notifyingCountry}` : null,
      distributionCountries.length > 0
        ? `Distribution countries: ${distributionCountries.join(", ")}`
        : null,
      distributionStatus ? `Distribution status: ${distributionStatus}` : null,
    ].filter(Boolean);

    items.push({
      source: "RASFF",
      reference,
      dedupeKey,
      sourceUrl,
      publishedAt,
      rawTitle: subject,
      sectionCategory: productCategory || notif.productType?.description || "Food",
      rawText: rawTextParts.join("\n"),
      rawPayload: {
        notifId,
        reference,
        ecValidationDate: notif.ecValidationDate,
        subject,
        productDescription,
        productCategory,
        productType: notif.productType?.description || null,
        classification,
        riskDecision,
        findings,
        originCountries,
        notifyingCountry,
        distributionCountries,
        distributionStatus,
      },
    });
  }

  return { items, errors, totalDiscovered, skippedDuplicates };
}
