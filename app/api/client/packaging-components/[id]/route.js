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

async function handleUpdate(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const id = parseInt(params.id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const profileId = await resolveProfileId(session);
    const existing = await prisma.packagingComponent.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json({ error: "Componente no encontrado" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && existing.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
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
        id: { not: id },
        clientProfileId: existing.clientProfileId,
        name: { equals: trimmedName, mode: "insensitive" }
      }
    });

    if (duplicate) {
      return NextResponse.json({ error: "Ya existe otro componente con este nombre." }, { status: 400 });
    }

    const updated = await prisma.packagingComponent.update({
      where: { id },
      data: {
        name: trimmedName,
        requiresLot,
        requiresQuantity
      }
    });

    // Propagate component name update to previous packaging records that reference this component
    if (existing.name !== trimmedName) {
      await prisma.elaborationPackagingComponent.updateMany({
        where: { componentId: id },
        data: { name: trimmedName }
      });
    }

    const components = await listComponentsWithUsage(existing.clientProfileId);
    const updatedWithUsage = components.find((c) => c.id === id) || updated;

    return NextResponse.json({ success: true, updated: updatedWithUsage, data: components });
  } catch (error) {
    console.error("Error updating packaging component:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}

export async function PUT(req, context) {
  return handleUpdate(req, context);
}

export async function PATCH(req, context) {
  return handleUpdate(req, context);
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const id = parseInt(params.id, 10);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    const profileId = await resolveProfileId(session);
    const existing = await prisma.packagingComponent.findUnique({ where: { id } });

    if (!existing) {
      return NextResponse.json({ error: "Componente no encontrado" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && existing.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const usageCount = await prisma.elaborationPackagingComponent.count({
      where: { componentId: id }
    });

    if (usageCount > 0) {
      return NextResponse.json(
        {
          error: "No se puede eliminar este componente porque ya se ha utilizado en uno o más envasados.",
          code: "COMPONENT_IN_USE",
          usageCount
        },
        { status: 400 }
      );
    }

    await prisma.packagingComponent.delete({ where: { id } });

    const components = await listComponentsWithUsage(existing.clientProfileId);
    return NextResponse.json({ success: true, data: components });
  } catch (error) {
    console.error("Error deleting packaging component:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
