import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  loadClientMatchingContext,
  evaluateAlertAgainstClient,
} from "@/lib/health-alerts/matchingEngine";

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
    const relevanceFilter = (searchParams.get("relevance") || "all").trim().toLowerCase();
    const search = (searchParams.get("search") || "").trim();
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit") || "20", 10) || 20));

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
      matchingCtx,
      allRecentAlertsForStats,
      filteredAlertsRaw,
      lastSyncLog,
    ] = await Promise.all([
      loadClientMatchingContext(profileId, { lookbackDays: 90 }),
      prisma.healthAlert.findMany({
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
        take: 400,
      }),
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
        take: 400,
      }),
      prisma.healthAlertSyncLog.findFirst({
        orderBy: { startedAt: "desc" },
      }),
    ]);

    // Evaluate all recent alerts once (cached by alert.id) for consistent stats + filtering
    const matchByAlertId = new Map();
    const bySeverity = { Alta: 0, Media: 0, Baja: 0 };
    const bySource = { AESAN: 0, RASFF: 0 };
    let reviewedCount = 0;
    let highUnreviewedCount = 0;
    let relevantTotal = 0;
    let highRelevance = 0;
    let mediumRelevance = 0;
    let relevantUnreviewed = 0;

    for (const a of allRecentAlertsForStats) {
      const matchInfo = evaluateAlertAgainstClient(a, matchingCtx);
      matchByAlertId.set(a.id, matchInfo);

      const isRev = Boolean(a.reviews?.[0]?.reviewed);
      if (isRev) reviewedCount++;
      if (a.severity in bySeverity) bySeverity[a.severity]++;
      if (a.source in bySource) bySource[a.source]++;
      if (a.severity === "Alta" && !isRev) highUnreviewedCount++;

      if (matchInfo.relevance === "high") {
        highRelevance++;
        relevantTotal++;
        if (!isRev) relevantUnreviewed++;
      } else if (matchInfo.relevance === "medium") {
        mediumRelevance++;
        relevantTotal++;
        if (!isRev) relevantUnreviewed++;
      }
    }

    const totalAll = allRecentAlertsForStats.length;

    // Attach matchInfo to filtered alerts & apply relevance filter
    let enriched = filteredAlertsRaw.map((alert) => {
      const matchInfo =
        matchByAlertId.get(alert.id) || evaluateAlertAgainstClient(alert, matchingCtx);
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
        matchKeywords: alert.matchKeywords || [],
        brands: alert.brands || [],
        affectedLots: alert.affectedLots || [],
        affectedAllergens: alert.affectedAllergens || [],
        distributionCountries: alert.distributionCountries || [],
        isBorderRejection: Boolean(alert.isBorderRejection),
        isReviewed: Boolean(review?.reviewed),
        reviewedAt: review?.reviewed ? review.reviewedAt : null,
        reviewedByName: review?.reviewed ? review.reviewedByName : null,
        verificationOutcome: review?.verificationOutcome || null,
        correctiveActions: review?.correctiveActions || null,
        reviewNotes: review?.notes || null,
        matchInfo,
      };
    });

    if (relevanceFilter === "relevant") {
      enriched = enriched.filter((a) => a.matchInfo.relevance !== "none");
      enriched.sort((a, b) => {
        if (b.matchInfo.score !== a.matchInfo.score) return b.matchInfo.score - a.matchInfo.score;
        const da = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const db = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return db - da;
      });
    } else if (relevanceFilter === "high") {
      enriched = enriched.filter((a) => a.matchInfo.relevance === "high");
      enriched.sort((a, b) => {
        if (b.matchInfo.score !== a.matchInfo.score) return b.matchInfo.score - a.matchInfo.score;
        const da = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
        const db = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
        return db - da;
      });
    }

    const filteredTotal = enriched.length;
    const totalPages = Math.max(1, Math.ceil(filteredTotal / limit));
    const safePage = Math.min(page, totalPages);
    const paged = enriched.slice((safePage - 1) * limit, safePage * limit);

    return NextResponse.json({
      success: true,
      data: paged,
      pagination: {
        page: safePage,
        limit,
        total: filteredTotal,
        totalPages,
      },
      stats: {
        total: totalAll,
        reviewed: reviewedCount,
        unreviewed: Math.max(0, totalAll - reviewedCount),
        highUnreviewed: highUnreviewedCount,
        relevantTotal,
        highRelevance,
        mediumRelevance,
        relevantUnreviewed,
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
