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

export async function GET(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const elaborationId = parseInt(params.id, 10);
    if (isNaN(elaborationId)) {
      return NextResponse.json({ error: "ID de elaboración inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
      profileId = firstProfile?.id;
    }

    const elaboration = await prisma.elaboration.findUnique({
      where: { id: elaborationId },
      include: {
        recipe: { select: { id: true, name: true, clientProfileId: true } },
        packagings: {
          orderBy: { createdAt: "desc" },
          include: {
            components: {
              include: { component: true },
              orderBy: { id: "asc" }
            }
          }
        }
      }
    });

    if (!elaboration) {
      return NextResponse.json({ error: "Elaboración no encontrada" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && elaboration.recipe.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    const summary = computeSummary(elaboration, elaboration.packagings);

    return NextResponse.json({
      success: true,
      data: elaboration.packagings,
      ...summary
    });
  } catch (error) {
    console.error("Error GET /api/client/elaborations/[id]/packaging:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN", "WORKER"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "Permiso de trazabilidad denegado" }, { status: 403 });
  }

  try {
    const elaborationId = parseInt(params.id, 10);
    if (isNaN(elaborationId)) {
      return NextResponse.json({ error: "ID de elaboración inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({ orderBy: { id: "asc" } });
      profileId = firstProfile?.id;
    }

    const elaboration = await prisma.elaboration.findUnique({
      where: { id: elaborationId },
      include: {
        recipe: { select: { id: true, name: true, clientProfileId: true } }
      }
    });

    if (!elaboration) {
      return NextResponse.json({ error: "Elaboración no encontrada" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && elaboration.recipe.clientProfileId !== profileId) {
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

    // Validate components against existing global PackagingComponents for this client
    const rawComponents = Array.isArray(body.components) ? body.components : [];
    let componentsToCreate = [];

    if (rawComponents.length > 0) {
      const compIds = [...new Set(rawComponents.map(c => parseInt(c.componentId, 10)).filter(id => !isNaN(id)))];
      const existingComponents = await prisma.packagingComponent.findMany({
        where: {
          clientProfileId: elaboration.recipe.clientProfileId,
          id: { in: compIds }
        }
      });
      const compMap = new Map(existingComponents.map(c => [c.id, c]));

      for (const item of rawComponents) {
        const compId = parseInt(item.componentId, 10);
        const masterComp = !isNaN(compId) ? compMap.get(compId) : null;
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
      }
    }

    const totalQuantity = roundQty(weightPerUnit * units);

    const created = await prisma.elaborationPackaging.create({
      data: {
        elaborationId,
        weightPerUnit: roundQty(weightPerUnit),
        units,
        totalQuantity,
        date: body.date ? new Date(body.date) : new Date(),
        ...(componentsToCreate.length > 0
          ? {
              components: {
                create: componentsToCreate
              }
            }
          : {})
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

    const summary = computeSummary(elaboration, packagings);

    return NextResponse.json({
      success: true,
      created,
      data: packagings,
      ...summary
    });
  } catch (error) {
    console.error("Error POST /api/client/elaborations/[id]/packaging:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
