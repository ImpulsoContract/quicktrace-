import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { analyzeAlertTraceabilityImpact } from "@/lib/health-alerts/traceabilityImpact";

export const dynamic = "force-dynamic";

async function resolveProfileId(session) {
  let profileId = session.user.profileId;
  if (!profileId && session.user.role === "ADMIN") {
    const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
    profileId = firstProfile?.id;
  }
  return profileId;
}

export async function GET(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const profileId = await resolveProfileId(session);
    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const alertId = parseInt(params?.id, 10);
    if (!Number.isFinite(alertId)) {
      return NextResponse.json({ error: "ID de alerta no válido" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const customLotQuery = (searchParams.get("lot") || "").trim();
    const lookbackDays = Math.min(
      365,
      Math.max(30, parseInt(searchParams.get("days") || "120", 10) || 120)
    );

    const impact = await analyzeAlertTraceabilityImpact(alertId, profileId, {
      lookbackDays,
      customLotQuery,
    });

    if (!impact) {
      return NextResponse.json({ error: "Alerta sanitaria no encontrada" }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: impact,
    });
  } catch (error) {
    console.error("Error GET /api/client/health-alerts/[id]/impact:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
