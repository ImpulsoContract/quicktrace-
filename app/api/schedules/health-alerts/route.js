import { handleSchedule } from "@vercel/schedules";
import { runHealthAlertsIngestion } from "@/lib/health-alerts/ingestionService";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Private Vercel Scheduled Function executed daily at 06:00 Europe/Madrid.
 * Declared in vercel.json under `schedules.daily-health-alerts` with
 * `experimentalTriggers: [{ type: "schedule/v1beta" }]`.
 */
export const POST = handleSchedule(async (metadata) => {
  console.log(
    `[HealthAlerts][Schedule] Invoked name=${metadata.name} executionId=${metadata.executionId} scheduledAt=${metadata.scheduledAt?.toISOString?.()}`
  );

  const result = await runHealthAlertsIngestion({
    executionId: metadata.executionId,
    triggerSource: "SCHEDULE",
    maxPerSource: 15,
    lookbackDays: 14,
    concurrency: 3,
  });

  console.log("[HealthAlerts][Schedule] Result:", JSON.stringify({
    skipped: result.skipped,
    status: result.status,
    fetchedAesan: result.fetchedAesan,
    fetchedRasff: result.fetchedRasff,
    createdCount: result.createdCount,
    skippedDuplicates: result.skippedDuplicates,
    failedCount: result.failedCount,
    errorsCount: result.errorsCount,
  }));
});
