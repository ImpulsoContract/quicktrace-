import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

async function resolveProfileId(session) {
  let profileId = session.user.profileId;
  if (!profileId && session.user.role === "ADMIN") {
    const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
    profileId = firstProfile?.id;
  }
  return profileId;
}

export async function GET(req) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const profileId = await resolveProfileId(session);
    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const severity = (searchParams.get("severity") || "").trim();
    const source = (searchParams.get("source") || "").trim().toUpperCase();
    const reviewedFilter = (searchParams.get("reviewed") || "all").trim().toLowerCase();
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "25", 10) || 25));

    const where = {};

    if (["Alta", "Media", "Baja"].includes(severity)) {
      where.severity = severity;
    }

    if (["AESAN", "RASFF"].includes(source)) {
      where.source = source;
    }

    if (reviewedFilter === "reviewed") {
      where.reviews = {
        some: {
          clientProfileId: profileId,
          reviewed: true,
        },
      };
    } else if (reviewedFilter === "unreviewed") {
      where.NOT = {
        reviews: {
          some: {
            clientProfileId: profileId,
            reviewed: true,
          },
        },
      };
    }

    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { product: { contains: search, mode: "insensitive" } },
        { productCategory: { contains: search, mode: "insensitive" } },
        { hazard: { contains: search, mode: "insensitive" } },
        { originCountry: { contains: search, mode: "insensitive" } },
        { lotInfo: { contains: search, mode: "insensitive" } },
        { summary: { contains: search, mode: "insensitive" } },
        { severityReason: { contains: search, mode: "insensitive" } },
        { reference: { contains: search, mode: "insensitive" } },
      ];
    }

    const [
      filteredTotal,
      alerts,
      totalAll,
      reviewedCount,
      highUnreviewedCount,
      severityGroups,
      sourceGroups,
      lastSyncLog,
    ] = await Promise.all([
      prisma.healthAlert.count({ where }),
      prisma.healthAlert.findMany({
        where,
        include: {
          reviews: {
            where: { clientProfileId: profileId },
            take: 1,
          },
        },
        orderBy: [
          { publishedAt: { sort: "desc", nulls: "last" } },
          { capturedAt: "desc" },
          { id: "desc" },
        ],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.healthAlert.count(),
      prisma.healthAlertReview.count({
        where: { clientProfileId: profileId, reviewed: true },
      }),
      prisma.healthAlert.count({
        where: {
          severity: "Alta",
          NOT: {
            reviews: {
              some: {
                clientProfileId: profileId,
                reviewed: true,
              },
            },
          },
        },
      }),
      prisma.healthAlert.groupBy({
        by: ["severity"],
        _count: { _all: true },
      }),
      prisma.healthAlert.groupBy({
        by: ["source"],
        _count: { _all: true },
      }),
      prisma.healthAlertSyncLog.findFirst({
        orderBy: { startedAt: "desc" },
      }),
    ]);

    const bySeverity = { Alta: 0, Media: 0, Baja: 0 };
    for (const g of severityGroups) {
      if (g.severity in bySeverity) bySeverity[g.severity] = g._count._all;
    }

    const bySource = { AESAN: 0, RASFF: 0 };
    for (const g of sourceGroups) {
      if (g.source in bySource) bySource[g.source] = g._count._all;
    }

    const formatted = alerts.map((alert) => {
      const review = alert.reviews?.[0] || null;
      return {
        id: alert.id,
        source: alert.source,
        reference: alert.reference,
        sourceUrl: alert.sourceUrl,
        publishedAt: alert.publishedAt,
        capturedAt: alert.capturedAt,
        title: alert.title,
        product: alert.product,
        productCategory: alert.productCategory,
        hazard: alert.hazard,
        originCountry: alert.originCountry,
        lotInfo: alert.lotInfo,
        summary: alert.summary,
        severity: alert.severity,
        severityReason: alert.severityReason,
        severity_reason: alert.severityReason,
        isReviewed: Boolean(review?.reviewed),
        reviewedAt: review?.reviewed ? review.reviewedAt : null,
        reviewedByName: review?.reviewed ? review.reviewedByName : null,
        reviewNotes: review?.notes || null,
      };
    });

    return NextResponse.json({
      success: true,
      data: formatted,
      pagination: {
        page,
        limit,
        total: filteredTotal,
        totalPages: Math.max(1, Math.ceil(filteredTotal / limit)),
      },
      stats: {
        total: totalAll,
        reviewed: reviewedCount,
        unreviewed: Math.max(0, totalAll - reviewedCount),
        highUnreviewed: highUnreviewedCount,
        bySeverity,
        bySource,
      },
      lastSync: lastSyncLog
        ? {
            id: lastSyncLog.id,
            status: lastSyncLog.status,
            triggerSource: lastSyncLog.triggerSource,
            startedAt: lastSyncLog.startedAt,
            finishedAt: lastSyncLog.finishedAt,
            fetchedAesan: lastSyncLog.fetchedAesan,
            fetchedRasff: lastSyncLog.fetchedRasff,
            createdCount: lastSyncLog.createdCount,
            skippedDuplicates: lastSyncLog.skippedDuplicates,
            failedCount: lastSyncLog.failedCount,
            errorsCount: Array.isArray(lastSyncLog.errors) ? lastSyncLog.errors.length : 0,
          }
        : null,
    });
  } catch (error) {
    console.error("Error GET /api/client/health-alerts:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
