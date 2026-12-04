import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

const VALID_OUTCOMES = new Set([
  "NOT_AFFECTED",
  "PREVENTIVE_CHECK",
  "QUARANTINED",
  "WITHDRAWAL_INITIATED",
]);

async function resolveProfileId(session) {
  let profileId = session.user.profileId;
  if (!profileId && session.user.role === "ADMIN") {
    const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
    profileId = firstProfile?.id;
  }
  return profileId;
}

export async function PATCH(req, { params }) {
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

    const alert = await prisma.healthAlert.findUnique({ where: { id: alertId } });
    if (!alert) {
      return NextResponse.json({ error: "Alerta sanitaria no encontrada" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const reviewed = body.reviewed !== undefined ? Boolean(body.reviewed) : true;
    const notes = typeof body.notes === "string" ? body.notes.trim() || null : undefined;
    const correctiveActions =
      typeof body.correctiveActions === "string"
        ? body.correctiveActions.trim() || null
        : undefined;

    let verificationOutcome = undefined;
    if (body.verificationOutcome !== undefined) {
      const rawOutcome = String(body.verificationOutcome || "").trim();
      verificationOutcome = VALID_OUTCOMES.has(rawOutcome) ? rawOutcome : null;
    }

    const reviewerName = session.user.name || session.user.email || "Usuario";
    const reviewerUserId =
      typeof session.user.id === "number"
        ? session.user.id
        : parseInt(session.user.id, 10) || null;

    const record = await prisma.healthAlertReview.upsert({
      where: {
        alertId_clientProfileId: {
          alertId,
          clientProfileId: profileId,
        },
      },
      create: {
        alertId,
        clientProfileId: profileId,
        reviewed,
        reviewedAt: new Date(),
        reviewedByUserId: reviewerUserId,
        reviewedByName: reviewerName,
        verificationOutcome: verificationOutcome ?? null,
        correctiveActions: correctiveActions ?? null,
        notes: notes ?? null,
      },
      update: {
        reviewed,
        reviewedAt: new Date(),
        reviewedByUserId: reviewerUserId,
        reviewedByName: reviewerName,
        ...(verificationOutcome !== undefined ? { verificationOutcome } : {}),
        ...(correctiveActions !== undefined ? { correctiveActions } : {}),
        ...(notes !== undefined ? { notes } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: {
        alertId: record.alertId,
        isReviewed: record.reviewed,
        reviewedAt: record.reviewed ? record.reviewedAt : null,
        reviewedByName: record.reviewed ? record.reviewedByName : null,
        verificationOutcome: record.verificationOutcome || null,
        correctiveActions: record.correctiveActions || "",
        reviewNotes: record.notes || null,
      },
    });
  } catch (error) {
    console.error("Error PATCH /api/client/health-alerts/[id]/review:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
