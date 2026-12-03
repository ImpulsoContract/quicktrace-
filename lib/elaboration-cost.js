import prisma from "@/lib/prisma";

/**
 * Computes the total cost (raw materials + labor) and unit cost of a single elaboration.
 */
export function computeElaborationUnitCost(elab) {
  if (!elab) return { totalCost: 0, costPerUnit: 0, quantityProduced: 0 };
  const rawCost = Number(elab.costPrice) || 0;
  const prepTimeNum = elab.preparationTime
    ? parseFloat(String(elab.preparationTime).replace(",", ".")) || 0
    : 0;
  const hourlyRate = Number(elab.laborCostHourlyRate) || 0;
  const laborCost = prepTimeNum > 0 && hourlyRate > 0 ? (prepTimeNum / 60) * hourlyRate : 0;
  const totalCost = rawCost + laborCost;

  const qtyProduced = parseFloat(String(elab.quantityProduced || "").replace(",", "."));
  const validQty = !isNaN(qtyProduced) && qtyProduced > 0 ? qtyProduced : 0;
  const costPerUnit = validQty > 0 ? totalCost / validQty : 0;

  return {
    totalCost: Math.round(totalCost * 10000) / 10000,
    costPerUnit: Math.round(costPerUnit * 10000) / 10000,
    quantityProduced: validQty
  };
}

/**
 * Calculates total raw-material cost of an elaboration's ingredients,
 * taking unit cost from linked own elaborations when an ingredient has
 * isOwnElaboration && linkedRecipeId, and falling back to IngredientPrice otherwise.
 */
export async function calculateElaborationIngredientsCost(profileId, recipeId, ingredients = []) {
  if (!Array.isArray(ingredients) || ingredients.length === 0) return 0;

  const [existingPrices, recipeIngredients] = await Promise.all([
    prisma.ingredientPrice.findMany({
      where: { clientProfileId: profileId }
    }),
    recipeId
      ? prisma.ingredient.findMany({
          where: { recipeId: parseInt(recipeId, 10) },
          select: {
            id: true,
            name: true,
            unit: true,
            isOwnElaboration: true,
            linkedRecipeId: true
          }
        })
      : Promise.resolve([])
  ]);

  // Build standard ingredient price map
  const priceMap = {};
  existingPrices.forEach((p) => {
    const nameKey = (p.name || "").trim().toLowerCase();
    const unitKey = (p.unit || "").trim().toLowerCase();
    priceMap[`${nameKey}_${unitKey}`] = p.price;
    if (priceMap[nameKey] === undefined) {
      priceMap[nameKey] = p.price;
    }
  });

  // Build map of linked own-elaboration recipe ingredients
  const linkedByNameUnit = new Map();
  const linkedByName = new Map();
  const linkedRecipeIds = new Set();

  recipeIngredients.forEach((ri) => {
    if (ri.isOwnElaboration && ri.linkedRecipeId) {
      const nameKey = (ri.name || "").trim().toLowerCase();
      const unitKey = (ri.unit || "").trim().toLowerCase();
      linkedByNameUnit.set(`${nameKey}_${unitKey}`, ri.linkedRecipeId);
      if (!linkedByName.has(nameKey)) {
        linkedByName.set(nameKey, ri.linkedRecipeId);
      }
      linkedRecipeIds.add(ri.linkedRecipeId);
    }
  });

  // Fetch recent elaborations for all linked recipes
  const elabsByRecipeId = new Map();
  if (linkedRecipeIds.size > 0) {
    const linkedElabs = await prisma.elaboration.findMany({
      where: {
        recipeId: { in: [...linkedRecipeIds] },
        recipe: { clientProfileId: profileId }
      },
      select: {
        id: true,
        recipeId: true,
        name: true,
        date: true,
        costPrice: true,
        preparationTime: true,
        laborCostHourlyRate: true,
        quantityProduced: true,
        quantityUnit: true
      },
      orderBy: { date: "desc" },
      take: 300
    });

    linkedElabs.forEach((el) => {
      if (!elabsByRecipeId.has(el.recipeId)) {
        elabsByRecipeId.set(el.recipeId, []);
      }
      const { costPerUnit } = computeElaborationUnitCost(el);
      elabsByRecipeId.get(el.recipeId).push({
        ...el,
        costPerUnit
      });
    });
  }

  let totalCost = 0;

  ingredients.forEach((ing) => {
    const nameKey = (ing.name || "").trim().toLowerCase();
    const unitKey = (ing.unit || "").trim().toLowerCase();
    const lookupKey = `${nameKey}_${unitKey}`;
    const amount = parseFloat((ing.realAmount || 0).toString().replace(",", ".")) || 0;

    const linkedRecipeId =
      linkedByNameUnit.get(lookupKey) ?? linkedByName.get(nameKey) ?? null;

    if (linkedRecipeId) {
      const candidateElabs = elabsByRecipeId.get(linkedRecipeId) || [];
      const enteredLot = (ing.lote || "").trim().toLowerCase();
      let matched = null;

      if (enteredLot) {
        matched = candidateElabs.find(
          (e) => (e.name || "").trim().toLowerCase() === enteredLot
        );
      }
      if (!matched) {
        // Fall back to the most recent elaboration with a computed unit cost (> 0), or the latest one
        matched =
          candidateElabs.find((e) => e.costPerUnit > 0) ||
          candidateElabs[0] ||
          null;
      }

      const unitCost = matched ? matched.costPerUnit : 0;
      totalCost += amount * unitCost;
    } else {
      const price =
        priceMap[lookupKey] !== undefined
          ? priceMap[lookupKey]
          : priceMap[nameKey] || 0;
      totalCost += amount * price;
    }
  });

  return Math.round(totalCost * 10000) / 10000;
}
