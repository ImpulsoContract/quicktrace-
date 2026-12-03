import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

function roundQty(val) {
  return Math.round(val * 10000) / 10000;
}

function computeSummary(elaboration, packagings) {
  const rawProduced = elaboration.quantityProduced?.toString().trim().replace(',', '.');
  const parsedProduced = rawProduced ? parseFloat(rawProduced) : NaN;
  const totalProduced = !isNaN(parsedProduced) && parsedProduced > 0 ? parsedProduced : null;
  const totalPackaged = roundQty(
    (packagings || []).reduce((sum, p) => sum + (Number(p.totalQuantity) || 0), 0)
  );
  const totalUnits = (packagings || []).reduce((sum, p) => sum + (Number(p.units) || 0), 0);
  const remainingToPackage = totalProduced !== null
    ? roundQty(totalProduced - totalPackaged)
    : null;

  return {
    totalProduced,
    quantityUnit: elaboration.quantityUnit || "",
    totalPackaged,
    totalUnits,
    remainingToPackage
  };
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
    const elaborationId = parseInt(params.id, 10);
    const packagingId = parseInt(params.packagingId, 10);
    if (isNaN(elaborationId) || isNaN(packagingId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
      profileId = firstProfile?.id;
    }

    const existing = await prisma.elaborationPackaging.findUnique({
      where: { id: packagingId },
      include: {
        components: true,
        elaboration: {
          include: {
            recipe: { select: { clientProfileId: true } }
          }
        }
      }
    });

    if (!existing || existing.elaborationId !== elaborationId) {
      return NextResponse.json({ error: "Registro de envasado no encontrado" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && existing.elaboration.recipe.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const body = await req.json();
    const weightPerUnit = parseFloat(body.weightPerUnit?.toString().replace(',', '.'));
    const units = parseInt(body.units?.toString(), 10);

    if (isNaN(weightPerUnit) || weightPerUnit <= 0) {
      return NextResponse.json({ error: "El peso por unidad debe ser un número mayor que 0." }, { status: 400 });
    }

    if (isNaN(units) || units <= 0) {
      return NextResponse.json({ error: "Las unidades envasadas deben ser un número entero mayor que 0." }, { status: 400 });
    }

    const rawComponents = Array.isArray(body.components) ? body.components : [];
    const componentsToCreate = [];

    if (rawComponents.length > 0) {
      const compIds = [...new Set(rawComponents.map(c => parseInt(c.componentId, 10)).filter(id => !isNaN(id)))];
      const existingMasterComponents = await prisma.packagingComponent.findMany({
        where: {
          clientProfileId: existing.elaboration.recipe.clientProfileId,
          id: { in: compIds }
        }
      });
      const compMap = new Map(existingMasterComponents.map(c => [c.id, c]));
      const prevUsageMap = new Map((existing.components || []).map(u => [u.id, u]));

      for (const item of rawComponents) {
        const compId = item.componentId !== null && item.componentId !== undefined ? parseInt(item.componentId, 10) : NaN;
        if (!isNaN(compId)) {
          const masterComp = compMap.get(compId);
          if (!masterComp) {
            return NextResponse.json(
              { error: "Uno de los componentes seleccionados no existe. Debes crearlo antes de poder usarlo." },
              { status: 400 }
            );
          }
          componentsToCreate.push({
            componentId: masterComp.id,
            name: masterComp.name,
            lot: masterComp.requiresLot ? (item.lot?.toString().trim() || null) : null,
            quantity: masterComp.requiresQuantity ? (item.quantity?.toString().trim() || null) : null
          });
        } else if (item.existingUsageId && prevUsageMap.has(parseInt(item.existingUsageId, 10))) {
          // Preserve a previously linked component whose master definition was deleted later
          const prevUsage = prevUsageMap.get(parseInt(item.existingUsageId, 10));
          componentsToCreate.push({
            componentId: null,
            name: prevUsage.name,
            lot: item.lot !== undefined ? (item.lot?.toString().trim() || null) : prevUsage.lot,
            quantity: item.quantity !== undefined ? (item.quantity?.toString().trim() || null) : prevUsage.quantity
          });
        } else {
          return NextResponse.json(
            { error: "Uno de los componentes seleccionados no existe. Debes crearlo antes de poder usarlo." },
            { status: 400 }
          );
        }
      }
    }

    const totalQuantity = roundQty(weightPerUnit * units);

    const updated = await prisma.elaborationPackaging.update({
      where: { id: packagingId },
      data: {
        weightPerUnit: roundQty(weightPerUnit),
        units,
        totalQuantity,
        components: {
          deleteMany: {},
          ...(componentsToCreate.length > 0 ? { create: componentsToCreate } : {})
        }
      },
      include: {
        components: {
          include: { component: true },
          orderBy: { id: "asc" }
        }
      }
    });

    const packagings = await prisma.elaborationPackaging.findMany({
      where: { elaborationId },
      orderBy: { createdAt: "desc" },
      include: {
        components: {
          include: { component: true },
          orderBy: { id: "asc" }
        }
      }
    });

    const summary = computeSummary(existing.elaboration, packagings);

    return NextResponse.json({
      success: true,
      updated,
      data: packagings,
      ...summary
    });
  } catch (error) {
    console.error("Error PUT /api/client/elaborations/[id]/packaging/[packagingId]:", error);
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
    const elaborationId = parseInt(params.id, 10);
    const packagingId = parseInt(params.packagingId, 10);
    if (isNaN(elaborationId) || isNaN(packagingId)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
      profileId = firstProfile?.id;
    }

    const existing = await prisma.elaborationPackaging.findUnique({
      where: { id: packagingId },
      include: {
        elaboration: {
          include: {
            recipe: { select: { clientProfileId: true } }
          }
        }
      }
    });

    if (!existing || existing.elaborationId !== elaborationId) {
      return NextResponse.json({ error: "Registro de envasado no encontrado" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && existing.elaboration.recipe.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    await prisma.elaborationPackaging.delete({
      where: { id: packagingId }
    });

    const packagings = await prisma.elaborationPackaging.findMany({
      where: { elaborationId },
      orderBy: { createdAt: "desc" },
      include: {
        components: {
          include: { component: true },
          orderBy: { id: "asc" }
        }
      }
    });

    const summary = computeSummary(existing.elaboration, packagings);

    return NextResponse.json({
      success: true,
      data: packagings,
      ...summary
    });
  } catch (error) {
    console.error("Error DELETE /api/client/elaborations/[id]/packaging/[packagingId]:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
