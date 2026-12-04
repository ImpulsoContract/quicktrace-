import prisma from "../prisma.js";
import { fetchAesanAlerts } from "./aesanFetcher.js";
import { fetchRasffAlerts } from "./rasffFetcher.js";
import { normalizeAlertWithGemini } from "./geminiNormalizer.js";

/**
 * Simple bounded-concurrency mapper to avoid overwhelming Gemini or DB connections.
 */
async function mapWithConcurrency(items, concurrency, worker) {
  const results = new Array(items.length);
  let nextIndex = 0;

  async function runWorker() {
    while (nextIndex < items.length) {
      const idx = nextIndex++;
      results[idx] = await worker(items[idx], idx);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

/**
 * Modular, resilient, idempotent ingestion service for AESAN & RASFF food safety alerts.
 *
 * - Guards against duplicate deliveries using `executionId` (Vercel Schedules idempotency).
 * - Deduplicates alerts both in-memory before detail/Gemini calls and via DB unique constraints
 *   on `sourceUrl`, `dedupeKey`, and `(source, reference)`.
 * - Isolates AESAN and RASFF failures so an outage in one source never blocks the other.
 * - Persists a structured audit & error log in `HealthAlertSyncLog`.
 */
export async function runHealthAlertsIngestion({
  executionId = null,
  triggerSource = "SCHEDULE",
  maxPerSource = 12,
  lookbackDays = 14,
  concurrency = 3,
} = {}) {
  const startedAt = new Date();
  const allErrors = [];

  // 1. Idempotency check by executionId (for Vercel Schedules redelivery safety)
  if (executionId) {
    const existingExecution = await prisma.healthAlertSyncLog.findUnique({
      where: { executionId },
    });
    if (existingExecution && ["SUCCESS", "PARTIAL", "RUNNING"].includes(existingExecution.status)) {
      console.log(
        `[HealthAlerts] Skipping duplicate executionId=${executionId} (status=${existingExecution.status})`
      );
      return {
        skipped: true,
        reason: "duplicate_execution",
        syncLogId: existingExecution.id,
        status: existingExecution.status,
      };
    }
  }

  const syncLog = await prisma.healthAlertSyncLog.create({
    data: {
      executionId: executionId || null,
      triggerSource,
      status: "RUNNING",
      startedAt,
    },
  });

  let fetchedAesan = 0;
  let fetchedRasff = 0;
  let createdCount = 0;
  let skippedDuplicates = 0;
  let failedCount = 0;

  try {
    // 2. Load existing identifiers/URLs to avoid unnecessary detail fetches & Gemini calls
    const existingRecords = await prisma.healthAlert.findMany({
      select: {
        source: true,
        reference: true,
        sourceUrl: true,
        dedupeKey: true,
      },
    });

    const existingUrls = new Set(
      existingRecords.map((r) => String(r.sourceUrl || "").trim().toLowerCase().replace(/\/+$/, ""))
    );
    const existingDedupeKeys = new Set(existingRecords.map((r) => r.dedupeKey));
    const existingSourceRefs = new Set(
      existingRecords.map((r) => `${r.source}::${String(r.reference || "").trim().toLowerCase()}`)
    );

    // 3. Fetch both sources independently so one failing never prevents the other from running
    const [aesanResult, rasffResult] = await Promise.all([
      fetchAesanAlerts({
        existingUrls,
        existingDedupeKeys,
        maxNewItems: maxPerSource,
      }).catch((err) => {
        const entry = {
          stage: "source_runner",
          source: "AESAN",
          message: err.message,
          timestamp: new Date().toISOString(),
        };
        console.error("[HealthAlerts] Fatal AESAN fetcher error:", err);
        return { items: [], errors: [entry], totalDiscovered: 0, skippedDuplicates: 0 };
      }),
      fetchRasffAlerts({
        existingUrls,
        existingDedupeKeys,
        maxNewItems: maxPerSource,
        lookbackDays,
      }).catch((err) => {
        const entry = {
          stage: "source_runner",
          source: "RASFF",
          message: err.message,
          timestamp: new Date().toISOString(),
        };
        console.error("[HealthAlerts] Fatal RASFF fetcher error:", err);
        return { items: [], errors: [entry], totalDiscovered: 0, skippedDuplicates: 0 };
      }),
    ]);

    fetchedAesan = aesanResult.totalDiscovered;
    fetchedRasff = rasffResult.totalDiscovered;
    skippedDuplicates += (aesanResult.skippedDuplicates || 0) + (rasffResult.skippedDuplicates || 0);
    allErrors.push(...(aesanResult.errors || []), ...(rasffResult.errors || []));

    // Deduplicate combined candidate list against DB and within the same batch
    const batchSeenUrls = new Set();
    const batchSeenKeys = new Set();
    const candidates = [];

    for (const item of [...(aesanResult.items || []), ...(rasffResult.items || [])]) {
      const normUrl = String(item.sourceUrl || "").trim().toLowerCase().replace(/\/+$/, "");
      const refKey = `${item.source}::${String(item.reference || "").trim().toLowerCase()}`;

      if (
        existingUrls.has(normUrl) ||
        existingDedupeKeys.has(item.dedupeKey) ||
        existingSourceRefs.has(refKey) ||
        batchSeenUrls.has(normUrl) ||
        batchSeenKeys.has(item.dedupeKey)
      ) {
        skippedDuplicates++;
        continue;
      }

      batchSeenUrls.add(normUrl);
      batchSeenKeys.add(item.dedupeKey);
      candidates.push(item);
    }

    // 4. Normalize with Gemini and store in DB with bounded concurrency
    await mapWithConcurrency(candidates, concurrency, async (rawAlert) => {
      try {
        const { normalized, error: geminiError } = await normalizeAlertWithGemini(rawAlert);
        if (geminiError) {
          allErrors.push({
            stage: "gemini_normalize",
            source: rawAlert.source,
            reference: rawAlert.reference,
            url: rawAlert.sourceUrl,
            message: geminiError,
            timestamp: new Date().toISOString(),
          });
        }

        await prisma.healthAlert.create({
          data: {
            source: rawAlert.source,
            reference: rawAlert.reference,
            dedupeKey: rawAlert.dedupeKey,
            sourceUrl: rawAlert.sourceUrl,
            publishedAt: rawAlert.publishedAt || null,
            capturedAt: new Date(),
            title: normalized.title,
            product: normalized.product,
            productCategory: normalized.productCategory,
            hazard: normalized.hazard,
            originCountry: normalized.originCountry,
            lotInfo: normalized.lotInfo,
            summary: normalized.summary,
            severity: normalized.severity,
            severityReason: normalized.severityReason,
            matchKeywords: normalized.matchKeywords || [],
            brands: normalized.brands || [],
            affectedLots: normalized.affectedLots || [],
            affectedAllergens: normalized.affectedAllergens || [],
            distributionCountries: normalized.distributionCountries || [],
            isBorderRejection: Boolean(normalized.isBorderRejection),
            rawPayload: rawAlert.rawPayload || undefined,
          },
        });

        createdCount++;
      } catch (err) {
        // Prisma unique constraint violation -> concurrent duplicate, treat as skipped
        if (err?.code === "P2002") {
          skippedDuplicates++;
          return;
        }

        failedCount++;
        allErrors.push({
          stage: "persist_alert",
          source: rawAlert.source,
          reference: rawAlert.reference,
          url: rawAlert.sourceUrl,
          message: err.message,
          timestamp: new Date().toISOString(),
        });
        console.error(
          `[HealthAlerts] Failed to persist ${rawAlert.source} ${rawAlert.reference}:`,
          err
        );
      }
    });

    const hasSourceFailure = allErrors.some((e) => e.stage === "fetch_listing" || e.stage === "source_runner");
    let finalStatus = "SUCCESS";
    if (fetchedAesan === 0 && fetchedRasff === 0 && allErrors.length > 0) {
      finalStatus = "ERROR";
    } else if (allErrors.length > 0 || failedCount > 0 || hasSourceFailure) {
      finalStatus = "PARTIAL";
    }

    const finishedAt = new Date();
    await prisma.healthAlertSyncLog.update({
      where: { id: syncLog.id },
      data: {
        status: finalStatus,
        finishedAt,
        fetchedAesan,
        fetchedRasff,
        createdCount,
        skippedDuplicates,
        failedCount,
        errors: allErrors.length > 0 ? allErrors : null,
      },
    });

    console.log(
      `[HealthAlerts] Ingestion finished (${finalStatus}): AESAN=${fetchedAesan}, RASFF=${fetchedRasff}, created=${createdCount}, duplicates=${skippedDuplicates}, failed=${failedCount}, errors=${allErrors.length}`
    );

    return {
      skipped: false,
      syncLogId: syncLog.id,
      status: finalStatus,
      fetchedAesan,
      fetchedRasff,
      createdCount,
      skippedDuplicates,
      failedCount,
      errorsCount: allErrors.length,
      errors: allErrors,
      startedAt,
      finishedAt,
    };
  } catch (fatalErr) {
    allErrors.push({
      stage: "orchestrator",
      source: "SYSTEM",
      message: fatalErr.message,
      timestamp: new Date().toISOString(),
    });
    console.error("[HealthAlerts] Fatal ingestion error:", fatalErr);

    await prisma.healthAlertSyncLog
      .update({
        where: { id: syncLog.id },
        data: {
          status: "ERROR",
          finishedAt: new Date(),
          fetchedAesan,
          fetchedRasff,
          createdCount,
          skippedDuplicates,
          failedCount: failedCount + 1,
          errors: allErrors,
        },
      })
      .catch((logErr) => console.error("[HealthAlerts] Could not update sync log:", logErr));

    throw fatalErr;
  }
}
