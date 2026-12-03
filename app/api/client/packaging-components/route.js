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

async function listComponentsWithUsage(profileId) {
  const rows = await prisma.packagingComponent.findMany({
    where: { clientProfileId: profileId },
    include: {
      _count: {
        select: { usages: true }
      }
    },
    orderBy: { name: "asc" }
  });
  return rows.map((c) => ({
    ...c,
    usageCount: c._count?.usages || 0
  }));
}

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const profileId = await resolveProfileId(session);
    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const components = await listComponentsWithUsage(profileId);
    return NextResponse.json({ success: true, data: components });
  } catch (error) {
    console.error("Error GET /api/client/packaging-components:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const profileId = await resolveProfileId(session);
    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const body = await req.json();
    const trimmedName = (body.name || "").trim();
    const requiresLot = Boolean(body.requiresLot);
    const requiresQuantity = Boolean(body.requiresQuantity);

    if (!trimmedName) {
      return NextResponse.json({ error: "El nombre del componente es obligatorio." }, { status: 400 });
    }

    const duplicate = await prisma.packagingComponent.findFirst({
      where: {
        clientProfileId: profileId,
        name: { equals: trimmedName, mode: "insensitive" }
      }
    });

    if (duplicate) {
      return NextResponse.json({ error: "Ya existe un componente con este nombre." }, { status: 400 });
    }

    const created = await prisma.packagingComponent.create({
      data: {
        clientProfileId: profileId,
        name: trimmedName,
        requiresLot,
        requiresQuantity
      }
    });

    const components = await listComponentsWithUsage(profileId);
    return NextResponse.json({
      success: true,
      created: { ...created, usageCount: 0 },
      data: components
    });
  } catch (error) {
    console.error("Error POST /api/client/packaging-components:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
