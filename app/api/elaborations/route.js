import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { toTitleCase } from "@/lib/utils";
import {
  processNewElaborationStock,
  processUpdatedElaborationStock,
  processDeletedElaborationsStock
} from "@/lib/stock-utils";
import { isRecipeLimitExceeded } from "@/lib/planLimits";

export async function GET(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
      return NextResponse.json({ error: "No tienes permiso para acceder a trazabilidad" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const lote = searchParams.get("lote");
    const loteElab = searchParams.get("loteElab");
    const recipeId = searchParams.get("recipeId");
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const warehouseId = searchParams.get("warehouseId");
    const onlyWithStock = searchParams.get("onlyWithStock") === "true";

    const skip = (page - 1) * limit;

    const profileId = session.user.profileId;
    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const where = {
      recipe: {
        clientProfileId: profileId
      }
    };

    if (lote) {
      where.ingredients = {
        some: {
          lote: {
            contains: lote,
            mode: 'insensitive'
          }
        }
      };
    }

    if (loteElab) {
      where.name = {
        contains: loteElab,
        mode: 'insensitive'
      };
    }

    if (recipeId && recipeId !== "all") {
      where.recipeId = parseInt(recipeId);
    }

    if (warehouseId && warehouseId !== "all") {
      if (warehouseId === "none") {
        where.warehouseId = null;
      } else {
        const parsedWId = parseInt(warehouseId);
        if (!isNaN(parsedWId)) {
          where.warehouseId = parsedWId;
        }
      }
    }

    if (startDate || endDate) {
      where.date = {};
      if (startDate) {
        where.date.gte = new Date(startDate);
      }
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        where.date.lte = end;
      }
    }

    if (onlyWithStock) {
      const allMatching = await prisma.elaboration.findMany({
        where,
        include: {
          recipe: {
            include: {
              ingredients: {
                orderBy: [
                  { order: 'asc' },
                  { id: 'asc' }
                ]
              }
            }
          },
          ingredients: true,
          sales: {
            include: { customer: true, combinedSale: true },
            orderBy: { date: 'desc' }
          },
          stockAdjustments: {
            orderBy: { createdAt: 'desc' }
          },
          packagings: {
            orderBy: { createdAt: 'desc' },
            include: {
              components: {
                include: { component: true },
                orderBy: { id: 'asc' }
              }
            }
          },
          warehouse: true
        },
        orderBy: {
          date: 'desc'
        }
      });

      const withStock = allMatching.filter(el => {
        const totalProduced = parseFloat(el.quantityProduced?.toString().replace(',', '.'));
        if (isNaN(totalProduced) || totalProduced <= 0) return false;
        const totalSold = (el.sales || []).filter(s => !s.isDraft).reduce((sum, s) => {
          if (s.quantity != null) return sum + s.quantity;
          if (s.percentage != null) return sum + (totalProduced * s.percentage / 100);
          return sum;
        }, 0);
        const totalAdjustments = (el.stockAdjustments || []).reduce((sum, a) => sum + (a.difference || 0), 0);
        return (totalProduced - totalSold + totalAdjustments) > 0.0001;
      });

      const paginatedData = withStock.slice(skip, skip + limit);
      return NextResponse.json({
        data: paginatedData,
        total: withStock.length,
        page,
        limit,
        totalPages: Math.ceil(withStock.length / limit)
      });
    }

    const [total, elaborations] = await Promise.all([
      prisma.elaboration.count({ where }),
      prisma.elaboration.findMany({
        where,
        include: {
          recipe: {
            include: {
              ingredients: {
                orderBy: [
                  { order: 'asc' },
                  { id: 'asc' }
                ]
              }
            }
          },
          ingredients: true,
          sales: {
            include: { customer: true, combinedSale: true },
            orderBy: { date: 'desc' }
          },
          stockAdjustments: {
            orderBy: { createdAt: 'desc' }
          },
          packagings: {
            orderBy: { createdAt: 'desc' },
            include: {
              components: {
                include: { component: true },
                orderBy: { id: 'asc' }
              }
            }
          },
          warehouse: true
        },
        orderBy: {
          date: 'desc'
        },
        skip,
        take: limit
      })
    ]);

    return NextResponse.json({
      data: elaborations,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error("Error GET /api/elaborations:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
      return NextResponse.json({ error: "No tienes permiso para registrar elaboraciones" }, { status: 403 });
    }

    const data = await req.json();
    const { name, recipeId, ingredients, personName, date, expirationDate, dryingRoomIn, dryingRoomOut, preparationTime, unitPrice, quantityProduced, quantityUnit, netWeight, workshopTemp, finalElaborationTemp, coolingTimeUnder10, extraInfo } = data;

    const profileId = session.user.profileId;
    if (await isRecipeLimitExceeded(profileId)) {
      return NextResponse.json({ error: "RECIPES_LIMIT_EXCEEDED" }, { status: 403 });
    }

    const profile = await prisma.clientProfile.findUnique({
      where: { id: profileId },
      include: { plan: true }
    });

    if (!profile) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    if (!profile.plan) {
      return NextResponse.json({ error: "No tienes un plan asignado." }, { status: 403 });
    }

    // Check limits - Removed as per request (always unlimited)
    /*
    const currentCount = await prisma.elaboration.count({
      where: {
        recipe: {
          clientProfileId: profile.id
        }
      }
    });
    
    const limit = profile.plan.elaborationsLimit;

    if (limit !== null && currentCount >= limit) {
      return NextResponse.json({ 
        error: `Límite alcanzado.` 
      }, { status: 403 });
    }
    */

    // Verificar que la receta pertenece al cliente
    const recipe = await prisma.recipe.findUnique({
      where: { id: parseInt(recipeId) }
    });

    if (!recipe || recipe.clientProfileId !== profile.id) {
      return NextResponse.json({ error: "Receta no encontrada o no pertenece al cliente" }, { status: 403 });
    }

    // Calculate Cost Price
    const existingPrices = await prisma.ingredientPrice.findMany({
      where: { clientProfileId: profile.id }
    });

    const priceMap = {};
    existingPrices.forEach(p => {
      const nameKey = (p.name || '').trim().toLowerCase();
      const unitKey = (p.unit || '').trim().toLowerCase();
      priceMap[`${nameKey}_${unitKey}`] = p.price;
      if (!priceMap[nameKey]) {
        priceMap[nameKey] = p.price;
      }
    });

    let totalCost = 0;
    ingredients.forEach(ing => {
      const nameKey = (ing.name || '').trim().toLowerCase();
      const unitKey = (ing.unit || '').trim().toLowerCase();
      const lookupKey = `${nameKey}_${unitKey}`;
      const price = priceMap[lookupKey] !== undefined ? priceMap[lookupKey] : (priceMap[nameKey] || 0);
      const amount = parseFloat((ing.realAmount || 0).toString().replace(',', '.')) || 0;
      totalCost += amount * price;
    });

    if (profile.blockOutOfStockLots && Array.isArray(ingredients)) {
      for (const ing of ingredients) {
        const lot = ing.lote ? ing.lote.trim() : "";
        const ingName = ing.name ? ing.name.trim().toLowerCase() : "";
        if (!lot || !ingName) continue;

        const matchingReceipts = await prisma.goodsReceipt.findMany({
          where: {
            clientProfileId: profile.id,
            lote: { equals: lot, mode: 'insensitive' }
          },
          select: {
            relatedIngredients: true,
            relatedQuantities: true,
            quantity: true
          }
        });

        if (matchingReceipts.length > 0) {
          let received = 0;
          matchingReceipts.forEach(gr => {
            const relQs = (gr.relatedQuantities && typeof gr.relatedQuantities === 'object') ? gr.relatedQuantities : {};
            let foundInRel = false;
            for (const [k, val] of Object.entries(relQs)) {
              const lastColon = k.lastIndexOf(":");
              const kName = lastColon !== -1 ? k.slice(0, lastColon).trim().toLowerCase() : k.trim().toLowerCase();
              if (kName === ingName) {
                received += parseFloat(val?.toString().replace(',', '.')) || 0;
                foundInRel = true;
              }
            }
            if (!foundInRel && gr.relatedIngredients && Array.isArray(gr.relatedIngredients)) {
              if (gr.relatedIngredients.some(ri => ri.trim().toLowerCase() === ingName)) {
                received += parseFloat(gr.quantity?.toString().replace(',', '.')) || 0;
              }
            }
          });

          const matchingConsumptions = await prisma.elaborationIngredient.findMany({
            where: {
              lote: { equals: lot, mode: 'insensitive' },
              name: { equals: ing.name.trim(), mode: 'insensitive' },
              elaboration: {
                recipe: { clientProfileId: profile.id }
              }
            },
            select: { realAmount: true }
          });

          let consumed = 0;
          matchingConsumptions.forEach(ci => {
            consumed += parseFloat(ci.realAmount?.toString().replace(',', '.')) || 0;
          });

          if (received > 0 && (received - consumed) <= 0) {
            return NextResponse.json({
              error: `El lote "${lot}" del ingrediente "${ing.name}" está agotado y tu configuración no permite utilizar lotes sin stock.`
            }, { status: 400 });
          }
        }
      }
    }

    const elaboration = await prisma.elaboration.create({
      data: {
        name,
        recipeId: parseInt(recipeId),
        personName: data.personName,
        date: data.date ? new Date(data.date) : new Date(),
        expirationDate: data.expirationDate ? new Date(data.expirationDate) : null,
        dryingRoomIn: data.dryingRoomIn,
        dryingRoomOut: data.dryingRoomOut,
        workshopTemp: data.workshopTemp,
        finalElaborationTemp: data.finalElaborationTemp || null,
        coolingTimeUnder10: data.coolingTimeUnder10 || null,
        quantityProduced: data.quantityProduced,
        quantityUnit: data.quantityUnit || null,
        netWeight: data.netWeight,
        preparationTime: data.preparationTime,
        unitPrice: parseFloat(data.unitPrice?.toString().replace(',', '.')) || 0,
        vatRate: data.vatRate !== undefined && data.vatRate !== null && data.vatRate !== "" ? (parseFloat(data.vatRate.toString().replace(',', '.')) || 0) : 10,
        laborCostHourlyRate: profile.laborCostHourlyRate || 0,
        costPrice: totalCost,
        extraInfo: data.extraInfo,
        ingredients: {
          create: ingredients.map(ing => ({
            name: toTitleCase(ing.name),
            lote: ing.lote,
            realAmount: ing.realAmount.toString(),
            unit: ing.unit
          }))
        }
      },
      include: {
        recipe: {
          include: {
            ingredients: {
              orderBy: [
                { order: 'asc' },
                { id: 'asc' }
              ]
            }
          }
        },
        ingredients: true
      }
    });

    // Update stock levels (subtract quantities)
    await processNewElaborationStock(profile.id, ingredients);

    return NextResponse.json(elaboration);
  } catch (error) {
    console.error("Error POST /api/elaborations:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
      return NextResponse.json({ error: "No tienes permiso para modificar elaboraciones" }, { status: 403 });
    }

    const data = await req.json();
    const { id, name, personName, date, expirationDate, dryingRoomIn, dryingRoomOut, workshopTemp, quantityProduced, quantityUnit, netWeight, preparationTime, unitPrice, extraInfo, ingredients } = data;

    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    const profileId = session.user.profileId;

    // Verify ownership
    const existing = await prisma.elaboration.findUnique({
      where: { id: parseInt(id) },
      include: { recipe: true, ingredients: true }
    });

    if (!existing || existing.recipe.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado o no encontrado" }, { status: 403 });
    }

    // Calculate Cost Price
    const existingPrices = await prisma.ingredientPrice.findMany({
      where: { clientProfileId: profileId }
    });

    const priceMap = {};
    existingPrices.forEach(p => {
      const nameKey = (p.name || '').trim().toLowerCase();
      const unitKey = (p.unit || '').trim().toLowerCase();
      priceMap[`${nameKey}_${unitKey}`] = p.price;
      if (!priceMap[nameKey]) {
        priceMap[nameKey] = p.price;
      }
    });

    const updateData = {
      name,
      personName,
      date: date ? new Date(date) : undefined,
      expirationDate: expirationDate ? new Date(expirationDate) : null,
      dryingRoomIn,
      dryingRoomOut,
      workshopTemp,
      quantityProduced,
      quantityUnit: quantityUnit !== undefined ? quantityUnit : undefined,
      netWeight,
      preparationTime,
      unitPrice: unitPrice !== undefined ? (parseFloat(unitPrice?.toString().replace(',', '.')) || 0) : undefined,
      vatRate: data.vatRate !== undefined && data.vatRate !== null && data.vatRate !== "" ? (parseFloat(data.vatRate.toString().replace(',', '.')) || 0) : undefined,
      extraInfo: extraInfo !== undefined ? extraInfo : undefined,
    };

    if (ingredients) {
      let totalCost = 0;
      ingredients.forEach(ing => {
        const nameKey = (ing.name || '').trim().toLowerCase();
        const unitKey = (ing.unit || '').trim().toLowerCase();
        const lookupKey = `${nameKey}_${unitKey}`;
        const price = priceMap[lookupKey] !== undefined ? priceMap[lookupKey] : (priceMap[nameKey] || 0);
        const amount = parseFloat((ing.realAmount || 0).toString().replace(',', '.')) || 0;
        totalCost += amount * price;
      });
      updateData.costPrice = totalCost;

      updateData.ingredients = {
        deleteMany: {},
        create: ingredients.map(ing => ({
          name: toTitleCase(ing.name),
          lote: ing.lote,
          realAmount: ing.realAmount.toString(),
          unit: ing.unit
        }))
      };
    }

    const elaboration = await prisma.elaboration.update({
      where: { id: parseInt(id) },
      data: updateData,
      include: {
        recipe: {
          include: {
            ingredients: {
              orderBy: [
                { order: 'asc' },
                { id: 'asc' }
              ]
            }
          }
        },
        ingredients: true
      }
    });

    // Update stock levels
    if (ingredients) {
      await processUpdatedElaborationStock(profileId, existing.ingredients, ingredients);
    }

    return NextResponse.json(elaboration);
  } catch (error) {
    console.error("Error PATCH /api/elaborations:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    if (session.user.role === "WORKER") {
      return NextResponse.json({ error: "No tienes permisos para eliminar registros" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    
    // Support both single ID and multiple IDs in body
    let idsToDelete = [];
    if (id) {
      idsToDelete = [parseInt(id)];
    } else {
      const body = await req.json();
      if (body.ids && Array.isArray(body.ids)) {
        idsToDelete = body.ids.map(id => parseInt(id));
      }
    }

    if (idsToDelete.length === 0) {
      return NextResponse.json({ error: "IDs requeridos" }, { status: 400 });
    }

    const profileId = session.user.profileId;

    // Fetch records to delete with their ingredients
    const elaborationsToDelete = await prisma.elaboration.findMany({
      where: {
        id: { in: idsToDelete },
        recipe: {
          clientProfileId: profileId
        }
      },
      include: { ingredients: true }
    });

    // Delete records that belong to the client
    const deleteResult = await prisma.elaboration.deleteMany({
      where: {
        id: { in: idsToDelete },
        recipe: {
          clientProfileId: profileId
        }
      }
    });

    // Add back quantities to stock
    await processDeletedElaborationsStock(profileId, elaborationsToDelete);

    return NextResponse.json({ success: true, count: deleteResult.count });
  } catch (error) {
    console.error("Error DELETE /api/elaborations:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
