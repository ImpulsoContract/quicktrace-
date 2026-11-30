import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({
        orderBy: { id: "asc" }
      });
      profileId = firstProfile?.id;
    }

    if (!profileId && session.user.role !== "ADMIN") {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const where = (session.user.role === "ADMIN" && !profileId)
      ? {}
      : {
          recipe: { clientProfileId: profileId }
        };

    const elaborations = await prisma.elaboration.findMany({
      where,
      include: {
        recipe: {
          select: {
            id: true,
            name: true,
            productFamilyId: true,
            barcode: true,
            hasBarcode: true
          }
        },
        sales: {
          select: {
            quantity: true,
            percentage: true,
            isDraft: true
          }
        },
        stockAdjustments: {
          select: {
            difference: true
          }
        }
      },
      orderBy: { date: 'desc' }
    });

    const availableElaborations = elaborations.map(el => {
      const totalProduced = parseFloat(el.quantityProduced?.toString().replace(',', '.')) || 0;
      const unit = el.quantityUnit || "unidades";

      const totalSold = (el.sales || []).filter(s => !s.isDraft).reduce((sum, s) => {
        if (s.quantity != null) return sum + s.quantity;
        if (totalProduced > 0 && s.percentage != null) return sum + (totalProduced * s.percentage / 100);
        return sum;
      }, 0);

      const totalAdjustments = (el.stockAdjustments || []).reduce((sum, a) => sum + (a.difference || 0), 0);
      const availableStock = Math.max(0, Math.round((totalProduced - totalSold + totalAdjustments) * 1000) / 1000);

      return {
        id: el.id,
        name: el.name, // Lote
        date: el.date,
        expirationDate: el.expirationDate,
        recipeName: el.recipe?.name || "Sin receta",
        recipeId: el.recipeId,
        productFamilyId: el.recipe?.productFamilyId || null,
        barcode: el.recipe?.barcode || null,
        hasBarcode: el.recipe?.hasBarcode || false,
        quantityProduced: totalProduced,
        quantityUnit: unit,
        unitPrice: el.unitPrice || 0,
        vatRate: el.vatRate !== null && el.vatRate !== undefined ? el.vatRate : 10,
        availableStock,
        totalSold: Math.round(totalSold * 1000) / 1000
      };
    }).filter(el => el.availableStock > 0.0001);

    return NextResponse.json({ success: true, data: availableElaborations });
  } catch (error) {
    console.error("Error fetching available elaborations:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
