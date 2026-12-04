import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { runHealthAlertsIngestion } from "@/lib/health-alerts/ingestionService";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session || session.user.role !== "ADMIN") {
    return NextResponse.json(
      { error: "Sincronización manual reservada exclusivamente a administradores." },
      { status: 403 }
    );
  }

  try {
    // Prevent concurrent or overly frequent manual sync runs (2-minute cooldown for non-admins)
    const latestSync = await prisma.healthAlertSyncLog.findFirst({
      orderBy: { startedAt: "desc" },
    });

    if (latestSync) {
      const elapsedMs = Date.now() - new Date(latestSync.startedAt).getTime();
      if (latestSync.status === "RUNNING" && elapsedMs < 5 * 60 * 1000) {
        return NextResponse.json(
          {
            error: "Ya hay una sincronización de alertas sanitarias en curso. Espera unos segundos.",
            inProgress: true,
          },
          { status: 409 }
        );
      }

      if (session.user.role !== "ADMIN" && elapsedMs < 2 * 60 * 1000) {
        return NextResponse.json(
          {
            error: "Las alertas se acaban de sincronizar hace menos de 2 minutos.",
            cooldown: true,
          },
          { status: 429 }
        );
      }
    }

    const result = await runHealthAlertsIngestion({
      triggerSource: session.user.role === "ADMIN" ? "ADMIN" : "MANUAL",
      maxPerSource: 10,
      lookbackDays: 14,
      concurrency: 3,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error POST /api/client/health-alerts/sync:", error);
    return NextResponse.json(
      { error: "Error al sincronizar alertas sanitarias", details: error.message },
      { status: 500 }
    );
  }
}
