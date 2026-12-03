import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { computeElaborationUnitCost } from "@/lib/elaboration-cost";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const session = await getServerSession(authOptions);
    if (!session || !session.user.profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const profileId = session.user.profileId;
    const { searchParams } = new URL(req.url);
    const recipeIdStr = searchParams.get("recipeId");
    const isV2 = searchParams.get("v") === "2" || searchParams.get("detailed") === "true";

    let targetIngredientNames = [];
    let recipeIngredientsList = [];
    if (recipeIdStr) {
      const parsedId = parseInt(recipeIdStr);
      if (!isNaN(parsedId)) {
        const recipe = await prisma.recipe.findFirst({
          where: { id: parsedId, clientProfileId: profileId },
          include: {
            ingredients: {
              include: {
                linkedRecipe: { select: { id: true, name: true } }
              }
            }
          }
        });
        if (recipe && recipe.ingredients) {
          recipeIngredientsList = recipe.ingredients;
          targetIngredientNames = recipe.ingredients
            .map(i => i.name ? i.name.trim().toLowerCase() : "")
            .filter(Boolean);
        }
      }
    }

    // 1. Fetch goods receipts for this client with lotes
    const goodsReceipts = await prisma.goodsReceipt.findMany({
      where: {
        clientProfileId: profileId,
        NOT: [
          { lote: null },
          { lote: "" }
        ]
      },
      select: {
        id: true,
        productName: true,
        providerName: true,
        lote: true,
        invoiceNumber: true,
        quantity: true,
        date: true,
        manufacturingTemp: true,
        endDate: true,
        typeAndOrigin: true,
        merchantTypes: true,
        relatedIngredients: true,
        relatedQuantities: true
      },
      orderBy: {
        date: "desc"
      },
      take: 2000
    });

    // 2. Fetch elaboration ingredients for this client with lotes, including recipe name and date
    const elabIngredients = await prisma.elaborationIngredient.findMany({
      where: {
        elaboration: {
          recipe: {
            clientProfileId: profileId
          }
        },
        NOT: [
          { lote: null },
          { lote: "" }
        ]
      },
      select: {
        name: true,
        lote: true,
        realAmount: true,
        unit: true,
        createdAt: true,
        elaboration: {
          select: {
            date: true,
            recipe: {
              select: {
                name: true
              }
            }
          }
        }
      },
      orderBy: {
        createdAt: "desc"
      },
      take: 2000
    });

    // Precompute received and consumed by ingredient and lot
    const consumedByLotAndIng = new Map();
    elabIngredients.forEach(ei => {
      const lot = ei.lote ? ei.lote.trim() : "";
      const name = ei.name ? ei.name.trim().toLowerCase() : "";
      if (!lot || !name) return;
      const key = `${name}_${lot}`;
      const amount = parseFloat(ei.realAmount?.toString().replace(',', '.')) || 0;
      consumedByLotAndIng.set(key, (consumedByLotAndIng.get(key) || 0) + amount);
    });

    const receivedByLotAndIng = new Map();
    goodsReceipts.forEach(gr => {
      const lot = gr.lote ? gr.lote.trim() : "";
      if (!lot) return;
      const relatedQs = (gr.relatedQuantities && typeof gr.relatedQuantities === "object") ? gr.relatedQuantities : {};
      for (const [key, val] of Object.entries(relatedQs)) {
        const lastColon = key.lastIndexOf(":");
        if (lastColon === -1) continue;
        const kName = key.slice(0, lastColon).trim().toLowerCase();
        const mapKey = `${kName}_${lot}`;
        const added = parseFloat(val?.toString().replace(',', '.')) || 0;
        receivedByLotAndIng.set(mapKey, (receivedByLotAndIng.get(mapKey) || 0) + added);
      }
    });

    const result = {};

    // Process goods receipts
    goodsReceipts.forEach(gr => {
      const lot = gr.lote ? gr.lote.trim() : "";
      if (!lot) return;

      const matchedNames = new Set();
      if (Array.isArray(gr.relatedIngredients)) {
        gr.relatedIngredients.forEach(ri => {
          if (ri && ri.trim()) matchedNames.add(ri.trim().toLowerCase());
        });
      }
      if (gr.productName && gr.productName.trim()) {
        matchedNames.add(gr.productName.trim().toLowerCase());
      }

      matchedNames.forEach(name => {
        if (targetIngredientNames.length > 0 && !targetIngredientNames.includes(name)) {
          return;
        }
        if (!result[name]) {
          result[name] = { goods: [], elaborations: [] };
        }
        if (isV2) {
          const alreadyExists = result[name].goods.some(g => g.id === gr.id || (g.lote === lot && String(g.date) === String(gr.date)));
          if (!alreadyExists && result[name].goods.length < 50) {
            const mapKey = `${name}_${lot}`;
            const rec = receivedByLotAndIng.get(mapKey);
            const con = consumedByLotAndIng.get(mapKey) || 0;
            const remaining = rec !== undefined ? Math.max(0, Math.round((rec - con) * 10000) / 10000) : null;

            result[name].goods.push({
              id: gr.id,
              lote: lot,
              date: gr.date,
              productName: gr.productName,
              providerName: gr.providerName || "",
              invoiceNumber: gr.invoiceNumber || "",
              quantity: gr.quantity || "",
              remainingStock: remaining,
              manufacturingTemp: gr.manufacturingTemp || "",
              endDate: gr.endDate || "",
              typeAndOrigin: gr.typeAndOrigin || "",
              merchantTypes: gr.merchantTypes || []
            });
          }
        } else {
          if (result[name].goods.length < 3 && !result[name].goods.includes(lot)) {
            result[name].goods.push(lot);
          }
        }
      });
    });

    // Process elaboration ingredients
    elabIngredients.forEach(ei => {
      const lot = ei.lote ? ei.lote.trim() : "";
      if (!lot) return;

      const name = ei.name ? ei.name.trim().toLowerCase() : "";
      if (!name) return;

      if (targetIngredientNames.length > 0 && !targetIngredientNames.includes(name)) {
        return;
      }

      if (!result[name]) {
        result[name] = { goods: [], elaborations: [] };
      }

      if (isV2) {
        const alreadyIn = result[name].elaborations.some(e => (typeof e === 'object' ? e.lote : e) === lot);
        if (result[name].elaborations.length < 3 && !alreadyIn) {
          result[name].elaborations.push({
            lote: lot,
            recipeName: ei.elaboration?.recipe?.name || "",
            date: ei.elaboration?.date || ei.createdAt
          });
        }
      } else {
        if (result[name].elaborations.length < 3 && !result[name].elaborations.includes(lot)) {
          result[name].elaborations.push(lot);
        }
      }
    });

    // 3. Process ingredients linked to own elaborations (isOwnElaboration && linkedRecipeId)
    const linkedIngredients = recipeIngredientsList.filter(
      (i) => i.isOwnElaboration && i.linkedRecipeId
    );
    if (linkedIngredients.length > 0) {
      const linkedRecipeIds = [...new Set(linkedIngredients.map((i) => i.linkedRecipeId))];
      const linkedElabs = await prisma.elaboration.findMany({
        where: {
          recipeId: { in: linkedRecipeIds },
          recipe: { clientProfileId: profileId }
        },
        select: {
          id: true,
          recipeId: true,
          name: true,
          date: true,
          createdAt: true,
          costPrice: true,
          preparationTime: true,
          laborCostHourlyRate: true,
          quantityProduced: true,
          quantityUnit: true,
          recipe: {
            select: { id: true, name: true }
          }
        },
        orderBy: { date: "desc" },
        take: 300
      });

      const byRecipeId = new Map();
      linkedElabs.forEach((el) => {
        if (!byRecipeId.has(el.recipeId)) {
          byRecipeId.set(el.recipeId, []);
        }
        const list = byRecipeId.get(el.recipeId);
        if (list.length < 20) {
          const { totalCost, costPerUnit, quantityProduced } = computeElaborationUnitCost(el);
          list.push({
            id: el.id,
            lote: el.name,
            recipeName: el.recipe?.name || "",
            date: el.date || el.createdAt,
            quantityProduced: el.quantityProduced || "",
            quantityUnit: el.quantityUnit || "",
            parsedQuantityProduced: quantityProduced,
            totalCost,
            costPerUnit,
            isLinkedElaboration: true
          });
        }
      });

      linkedIngredients.forEach((ing) => {
        const elabsList = byRecipeId.get(ing.linkedRecipeId) || [];
        const latestWithCost = elabsList.find((e) => e.costPerUnit > 0) || elabsList[0] || null;
        const linkedPayload = {
          goods: [],
          elaborations: isV2 ? elabsList : elabsList.slice(0, 3).map((e) => e.lote),
          isOwnElaboration: true,
          linkedRecipeId: ing.linkedRecipeId,
          linkedRecipeName: ing.linkedRecipe?.name || (elabsList[0]?.recipeName || ""),
          linkedElaborations: elabsList,
          defaultCostPerUnit: latestWithCost ? latestWithCost.costPerUnit : 0
        };

        result[`__ing_${ing.id}`] = linkedPayload;
        const normName = ing.name ? ing.name.trim().toLowerCase() : "";
        if (normName) {
          result[normName] = linkedPayload;
        }
      });
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Error GET /api/client/ingredient-lotes:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}
