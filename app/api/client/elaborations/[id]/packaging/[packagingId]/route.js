import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

function roundQty(val) {
  return Math.round(val * 10000) / 10000;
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
      orderBy: { createdAt: "desc" }
    });

    const rawProduced = existing.elaboration.quantityProduced?.toString().trim().replace(',', '.');
    const parsedProduced = rawProduced ? parseFloat(rawProduced) : NaN;
    const totalProduced = !isNaN(parsedProduced) && parsedProduced > 0 ? parsedProduced : null;
    const totalPackaged = roundQty(
      packagings.reduce((sum, p) => sum + (Number(p.totalQuantity) || 0), 0)
    );
    const totalUnits = packagings.reduce((sum, p) => sum + (Number(p.units) || 0), 0);
    const remainingToPackage = totalProduced !== null
      ? roundQty(totalProduced - totalPackaged)
      : null;

    return NextResponse.json({
      success: true,
      data: packagings,
      totalProduced,
      quantityUnit: existing.elaboration.quantityUnit || "",
      totalPackaged,
      totalUnits,
      remainingToPackage
    });
  } catch (error) {
    console.error("Error DELETE /api/client/elaborations/[id]/packaging/[packagingId]:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
