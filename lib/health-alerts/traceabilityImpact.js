import prisma from "../prisma.js";
import {
  loadClientMatchingContext,
  evaluateAlertAgainstClient,
  normalizeCode,
} from "./matchingEngine.js";

function buildDeterministicAppccPlan({
  alert,
  matchInfo,
  goodsReceipts,
  directElaborations,
  childElaborations,
  affectedCustomers,
  anonymousSalesCount,
  allergenRiskRecipes,
}) {
  const steps = [];

  const warehouses = new Set();
  for (const gr of goodsReceipts) if (gr.warehouseName) warehouses.add(gr.warehouseName);
  for (const el of [...directElaborations, ...childElaborations]) {
    if (el.warehouseName) warehouses.add(el.warehouseName);
  }
  const warehouseList = [...warehouses];

  const isUrgent =
    alert.severity === "Alta" ||
    matchInfo.hasDirectLotMatch ||
    matchInfo.relevance === "high";

  // Step 1: Physical lot & warehouse verification
  if (goodsReceipts.length > 0 || matchInfo.hasDirectLotMatch) {
    steps.push({
      priority: isUrgent ? "HIGH" : "MEDIUM",
      code: "VERIFY_STOCK",
      title: "Comprobación física de lotes e inmovilización preventiva",
      description:
        `Se han localizado ${goodsReceipts.length} entrada(s) reciente(s) potencialmente relacionada(s)` +
        (warehouseList.length > 0 ? ` en almacén(es): ${warehouseList.join(", ")}.` : ".") +
        (alert.lotInfo
          ? ` Contrasta físicamente las etiquetas frente a los lotes/fechas oficiales (${alert.lotInfo.slice(0, 180)}).`
          : " Contrasta físicamente marcas, fechas de caducidad y lotes frente a la ficha oficial.") +
        " Si alguno coincide, inmoviliza y señaliza el producto como 'NO CONFORME / RETENIDO' inmediatamente.",
    });
  } else {
    steps.push({
      priority: alert.severity === "Alta" ? "MEDIUM" : "LOW",
      code: "VERIFY_OFFICIAL",
      title: "Verificación en ficha oficial y almacén",
      description:
        "No se han detectado entradas recientes con coincidencia exacta en los últimos 120 días. Revisa igualmente la ficha oficial y comprueba físicamente tus existencias por si el producto se registró con otra denominación o sin lote.",
    });
  }

  // Step 2: Direct & child elaborations
  if (directElaborations.length > 0 || childElaborations.length > 0) {
    const childNote =
      childElaborations.length > 0
        ? ` Además, se han rastreado ${childElaborations.length} elaboración(es) hija(s) que reutilizan elaboraciones propias potencialmente implicadas.`
        : "";
    steps.push({
      priority: isUrgent ? "HIGH" : "MEDIUM",
      code: "CHECK_ELABORATIONS",
      title: "Revisión de elaboraciones propias y cadena de subelaboraciones",
      description:
        `Revisa ${directElaborations.length} elaboración(es) directa(s) reciente(s) para confirmar si incorporaron un lote afectado.${childNote} En caso afirmativo, bloquea las unidades pendientes de venta y envasados asociados.`,
    });
  }

  // Step 3: Customer traceability & withdrawal
  if (affectedCustomers.length > 0 || anonymousSalesCount > 0) {
    const parts = [];
    if (affectedCustomers.length > 0) {
      parts.push(
        `${affectedCustomers.length} cliente(s) identificado(s) con ventas registradas de lotes potencialmente relacionados`
      );
    }
    if (anonymousSalesCount > 0) {
      parts.push(
        `${anonymousSalesCount} venta(s) de mostrador/sin cliente asignado`
      );
    }
    steps.push({
      priority: isUrgent ? "HIGH" : "MEDIUM",
      code: "NOTIFY_CUSTOMERS",
      title: "Trazabilidad hacia delante y comunicación a clientes (Reg. CE 178/2002)",
      description:
        `Se han identificado ${parts.join(" y ")}. Si confirmas que un lote afectado llegó a venderse, contacta de inmediato con los clientes listados indicando referencia de lote y albarán para su retirada, y notifica a la autoridad sanitaria competente si procede.`,
    });
  }

  // Step 4: Allergen & labeling review
  if (allergenRiskRecipes.length > 0) {
    steps.push({
      priority: "HIGH",
      code: "REVIEW_ALLERGENS",
      title: "Revisión urgente de alérgenos y etiquetado",
      description:
        `${allergenRiskRecipes.length} receta(s) coincidente(s) no tienen declarado en QuickTrace el alérgeno implicado en esta alerta. Revisa las fichas técnicas de los proveedores, actualiza los alérgenos en tus recetas y reimprime etiquetas de producto y vitrina si aplica.`,
    });
  }

  // Step 5: Audit trail documentation
  steps.push({
    priority: "LOW",
    code: "DOCUMENT_AUDIT",
    title: "Registro documental para auditoría APPCC / Sanidad",
    description:
      "Registra abajo el resultado de tu verificación física y las medidas correctoras adoptadas (o deja constancia de 'No afectado tras comprobación física') y guarda el informe PDF como evidencia de autocontrol ante inspecciones sanitarias.",
  });

  return steps;
}

/**
 * Full Phase 2 forward-traceability impact analysis for a given HealthAlert and ClientProfile.
 * Completely deterministic (0 AI credits).
 */
export async function analyzeAlertTraceabilityImpact(
  alertId,
  clientProfileId,
  { lookbackDays = 120, customLotQuery = "" } = {}
) {
  const sinceDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);

  const [alert, profile, review, matchingCtx] = await Promise.all([
    prisma.healthAlert.findUnique({ where: { id: alertId } }),
    prisma.clientProfile.findUnique({
      where: { id: clientProfileId },
      select: {
        id: true,
        razonSocial: true,
        nif: true,
        address: true,
        postalCode: true,
        city: true,
        province: true,
        phone: true,
      },
    }),
    prisma.healthAlertReview.findUnique({
      where: {
        alertId_clientProfileId: {
          alertId,
          clientProfileId,
        },
      },
    }),
    loadClientMatchingContext(clientProfileId, { lookbackDays }),
  ]);

  if (!alert) return null;

  const matchInfo = evaluateAlertAgainstClient(alert, matchingCtx);
  const normCustomLot = normalizeCode(customLotQuery);
  const hasCustomLot = normCustomLot.length >= 3;

  // 1. Goods Receipts (matched by engine + any matching customLotQuery)
  const matchedReceiptMap = new Map();
  for (const gr of matchInfo.matches.goodsReceipts || []) {
    matchedReceiptMap.set(gr.id, gr);
  }
  if (hasCustomLot) {
    for (const gr of matchingCtx.goodsReceipts) {
      if (
        (gr.normLote && gr.normLote.includes(normCustomLot)) ||
        (gr.normBarcode && gr.normBarcode.includes(normCustomLot))
      ) {
        if (!matchedReceiptMap.has(gr.id)) {
          matchedReceiptMap.set(gr.id, {
            id: gr.id,
            productName: gr.productName,
            lote: gr.lote || null,
            providerName: gr.providerName || null,
            date: gr.date,
            warehouseName: gr.warehouse?.name || null,
            matchType: "custom_lot",
            matchedTerm: customLotQuery.trim(),
          });
        }
      }
    }
  }
  const goodsReceipts = [...matchedReceiptMap.values()];

  // Collect concrete lot codes from matched receipts & alert for forward lookup into elaborations
  const tracedLotCodes = new Set();
  for (const gr of goodsReceipts) {
    const code = normalizeCode(gr.lote);
    if (code.length >= 4) tracedLotCodes.add(code);
  }
  for (const l of alert.affectedLots || []) {
    const code = normalizeCode(l);
    if (code.length >= 4) tracedLotCodes.add(code);
  }
  if (hasCustomLot) {
    tracedLotCodes.add(normCustomLot);
  }

  // 2. Load full elaborations (with sales, customers, packagings, ingredients) & recipe own-elaboration links
  const [allRecentElaborations, linkedOwnIngredients] = await Promise.all([
    prisma.elaboration.findMany({
      where: {
        recipe: { clientProfileId },
        date: { gte: sinceDate },
      },
      include: {
        recipe: { select: { id: true, name: true } },
        warehouse: { select: { id: true, name: true } },
        ingredients: { select: { id: true, name: true, lote: true, realAmount: true, unit: true } },
        packagings: { select: { id: true, weightPerUnit: true, units: true, totalQuantity: true } },
        sales: {
          where: { isDraft: false },
          include: {
            customer: {
              select: {
                id: true,
                commercialName: true,
                fiscalName: true,
                nif: true,
                phone: true,
                phone2: true,
                email: true,
                email2: true,
                city: true,
              },
            },
            combinedSale: {
              select: {
                id: true,
                deliveryNoteNumber: true,
                date: true,
              },
            },
          },
        },
      },
      orderBy: { date: "desc" },
      take: 400,
    }),
    prisma.ingredient.findMany({
      where: {
        recipe: { clientProfileId },
        isOwnElaboration: true,
        linkedRecipeId: { not: null },
      },
      select: {
        recipeId: true,
        linkedRecipeId: true,
        name: true,
      },
    }),
  ]);

  // Map linkedRecipeId -> Set of child recipeIds that use it as an own-elaboration ingredient
  const childRecipeMap = new Map();
  for (const link of linkedOwnIngredients) {
    if (!childRecipeMap.has(link.linkedRecipeId)) {
      childRecipeMap.set(link.linkedRecipeId, new Set());
    }
    childRecipeMap.get(link.linkedRecipeId).add(link.recipeId);
  }

  const engineElabMap = new Map();
  for (const el of matchInfo.matches.elaborations || []) {
    engineElabMap.set(el.id, el);
  }

  // Identify direct elaborations
  const directElaborations = [];
  const affectedElabIds = new Set();
  const queue = [];

  for (const el of allRecentElaborations) {
    const fromEngine = engineElabMap.get(el.id);
    const matchedTracedLots = [];

    for (const ing of el.ingredients || []) {
      const ingCode = normalizeCode(ing.lote);
      if (ingCode.length >= 4) {
        for (const tCode of tracedLotCodes) {
          if (
            ingCode === tCode ||
            (tCode.length >= 5 && ingCode.includes(tCode)) ||
            (ingCode.length >= 6 && tCode.includes(ingCode))
          ) {
            matchedTracedLots.push(`${ing.name} (${ing.lote})`);
            break;
          }
        }
      }
    }

    const ownNameMatchesCustom =
      hasCustomLot && normalizeCode(el.name).includes(normCustomLot);

    if (fromEngine || matchedTracedLots.length > 0 || ownNameMatchesCustom) {
      affectedElabIds.add(el.id);
      const formatted = {
        id: el.id,
        name: el.name,
        recipeId: el.recipeId,
        recipeName: el.recipe?.name || "",
        date: el.date,
        expirationDate: el.expirationDate || null,
        quantityProduced: el.quantityProduced || null,
        quantityUnit: el.quantityUnit || null,
        warehouseName: el.warehouse?.name || null,
        packagingsCount: el.packagings?.length || 0,
        matchedIngredients: fromEngine?.matchedIngredients || [],
        matchedLots: [...new Set([...(fromEngine?.matchedLots || []), ...matchedTracedLots])],
        salesCount: el.sales?.length || 0,
        _raw: el,
      };
      directElaborations.push(formatted);
      queue.push({ elab: el, depth: 0 });
    }
  }

  // 3. BFS forward expansion to child elaborations (own elaborations reused as ingredients)
  const childElaborations = [];
  const MAX_DEPTH = 5;

  while (queue.length > 0) {
    const { elab: parentElab, depth } = queue.shift();
    if (depth >= MAX_DEPTH) continue;

    const parentCode = normalizeCode(parentElab.name);
    const parentTime = new Date(parentElab.date).getTime();
    const linkedChildRecipes = childRecipeMap.get(parentElab.recipeId) || new Set();

    for (const candidate of allRecentElaborations) {
      if (affectedElabIds.has(candidate.id)) continue;

      let linkReason = null;
      let matchedChildLot = null;

      // Signal A: Candidate elaboration explicitly recorded parentElab.name as an ingredient lot
      if (parentCode.length >= 4) {
        for (const ing of candidate.ingredients || []) {
          const ingCode = normalizeCode(ing.lote);
          if (ingCode && (ingCode === parentCode || (parentCode.length >= 6 && ingCode.includes(parentCode)))) {
            linkReason = "lot_reference";
            matchedChildLot = `${ing.name} (${ing.lote})`;
            break;
          }
        }
      }

      // Signal B: Candidate recipe links parentElab.recipeId as own elaboration & was made after parent (within 45 days)
      if (!linkReason && linkedChildRecipes.has(candidate.recipeId)) {
        const candTime = new Date(candidate.date).getTime();
        const diffDays = (candTime - parentTime) / (1000 * 60 * 60 * 24);
        if (diffDays >= 0 && diffDays <= 45) {
          linkReason = "linked_recipe_window";
        }
      }

      if (linkReason) {
        affectedElabIds.add(candidate.id);
        childElaborations.push({
          id: candidate.id,
          name: candidate.name,
          recipeId: candidate.recipeId,
          recipeName: candidate.recipe?.name || "",
          date: candidate.date,
          expirationDate: candidate.expirationDate || null,
          quantityProduced: candidate.quantityProduced || null,
          quantityUnit: candidate.quantityUnit || null,
          warehouseName: candidate.warehouse?.name || null,
          packagingsCount: candidate.packagings?.length || 0,
          parentElaborationId: parentElab.id,
          parentElaborationName: parentElab.name,
          parentRecipeName: parentElab.recipe?.name || "",
          linkReason,
          matchedLot: matchedChildLot,
          depth: depth + 1,
          salesCount: candidate.sales?.length || 0,
          _raw: candidate,
        });
        queue.push({ elab: candidate, depth: depth + 1 });
      }
    }
  }

  // 4. Forward sales & customers from ALL affected elaborations + matched GoodsForSale
  const salesRecords = [];
  const customersMap = new Map();
  let anonymousSalesCount = 0;

  const registerSale = ({
    saleId,
    saleType,
    date,
    deliveryNoteNumber,
    itemName,
    itemLot,
    quantityLabel,
    isChildElaboration,
    customer,
  }) => {
    const rec = {
      saleId,
      saleType,
      date,
      deliveryNoteNumber: deliveryNoteNumber || null,
      itemName,
      itemLot: itemLot || null,
      quantityLabel: quantityLabel || null,
      isChildElaboration: Boolean(isChildElaboration),
      customerId: customer?.id || null,
      customerName: customer?.commercialName || customer?.fiscalName || null,
      customerPhone: customer?.phone || customer?.phone2 || null,
      customerEmail: customer?.email || customer?.email2 || null,
    };
    salesRecords.push(rec);

    if (customer?.id) {
      if (!customersMap.has(customer.id)) {
        customersMap.set(customer.id, {
          id: customer.id,
          commercialName: customer.commercialName,
          fiscalName: customer.fiscalName || null,
          nif: customer.nif || null,
          phone: customer.phone || customer.phone2 || null,
          email: customer.email || customer.email2 || null,
          city: customer.city || null,
          salesCount: 0,
          lastSaleDate: date,
          items: [],
        });
      }
      const cEntry = customersMap.get(customer.id);
      cEntry.salesCount++;
      if (new Date(date).getTime() > new Date(cEntry.lastSaleDate).getTime()) {
        cEntry.lastSaleDate = date;
      }
      cEntry.items.push({
        itemName,
        itemLot,
        date,
        deliveryNoteNumber: deliveryNoteNumber || null,
        quantityLabel,
        isChildElaboration: Boolean(isChildElaboration),
      });
    } else {
      anonymousSalesCount++;
    }
  };

  for (const elEntry of directElaborations) {
    for (const s of elEntry._raw.sales || []) {
      const qtyLabel = s.quantity
        ? `${s.quantity} ${elEntry.quantityUnit || "uds"}`
        : s.percentage
        ? `${s.percentage}%`
        : null;
      registerSale({
        saleId: `elab-${s.id}`,
        saleType: "elaboration",
        date: s.date,
        deliveryNoteNumber: s.deliveryNoteNumber || s.combinedSale?.deliveryNoteNumber,
        itemName: elEntry.recipeName || elEntry.name,
        itemLot: elEntry.name,
        quantityLabel: qtyLabel,
        isChildElaboration: false,
        customer: s.customer,
      });
    }
  }

  for (const childEntry of childElaborations) {
    for (const s of childEntry._raw.sales || []) {
      const qtyLabel = s.quantity
        ? `${s.quantity} ${childEntry.quantityUnit || "uds"}`
        : s.percentage
        ? `${s.percentage}%`
        : null;
      registerSale({
        saleId: `elab-${s.id}`,
        saleType: "child_elaboration",
        date: s.date,
        deliveryNoteNumber: s.deliveryNoteNumber || s.combinedSale?.deliveryNoteNumber,
        itemName: childEntry.recipeName || childEntry.name,
        itemLot: childEntry.name,
        quantityLabel: qtyLabel,
        isChildElaboration: true,
        customer: s.customer,
      });
    }
  }

  // Also check CombinedSaleGoodsItem for matched GoodsForSale
  const matchedGfsIds = (matchInfo.matches.goodsForSale || []).map((g) => g.id);
  if (matchedGfsIds.length > 0) {
    const gfsSales = await prisma.combinedSaleGoodsItem.findMany({
      where: {
        goodsForSaleId: { in: matchedGfsIds },
        combinedSale: {
          clientProfileId,
          isDraft: false,
          date: { gte: sinceDate },
        },
      },
      include: {
        goodsForSale: { select: { name: true, unit: true } },
        combinedSale: {
          select: {
            id: true,
            date: true,
            deliveryNoteNumber: true,
            customer: {
              select: {
                id: true,
                commercialName: true,
                fiscalName: true,
                nif: true,
                phone: true,
                phone2: true,
                email: true,
                email2: true,
                city: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });

    for (const item of gfsSales) {
      let lotSummary = null;
      if (Array.isArray(item.lotAllocations) && item.lotAllocations.length > 0) {
        lotSummary = item.lotAllocations
          .map((la) => la?.lote || la?.lot)
          .filter(Boolean)
          .join(", ");
      }
      registerSale({
        saleId: `goods-${item.id}`,
        saleType: "goods_for_sale",
        date: item.combinedSale.date,
        deliveryNoteNumber: item.combinedSale.deliveryNoteNumber,
        itemName: item.goodsForSale?.name || "Producto",
        itemLot: lotSummary,
        quantityLabel: `${item.quantity} ${item.goodsForSale?.unit || "uds"}`,
        isChildElaboration: false,
        customer: item.combinedSale.customer,
      });
    }
  }

  salesRecords.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const affectedCustomers = [...customersMap.values()].sort(
    (a, b) => new Date(b.lastSaleDate).getTime() - new Date(a.lastSaleDate).getTime()
  );

  // Strip _raw before returning
  const cleanDirectElabs = directElaborations.map(({ _raw, ...rest }) => rest);
  const cleanChildElabs = childElaborations.map(({ _raw, ...rest }) => rest);
  const affectedRecipes = matchInfo.matches.recipes || [];
  const allergenRiskRecipes = affectedRecipes.filter((r) => (r.missingAllergens || []).length > 0);

  const actionPlan = buildDeterministicAppccPlan({
    alert,
    matchInfo,
    goodsReceipts,
    directElaborations: cleanDirectElabs,
    childElaborations: cleanChildElabs,
    affectedCustomers,
    anonymousSalesCount,
    allergenRiskRecipes,
  });

  return {
    alert: {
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
      brands: alert.brands || [],
      affectedLots: alert.affectedLots || [],
      affectedAllergens: alert.affectedAllergens || [],
      distributionCountries: alert.distributionCountries || [],
      isBorderRejection: Boolean(alert.isBorderRejection),
    },
    profile,
    review: review
      ? {
          isReviewed: Boolean(review.reviewed),
          reviewedAt: review.reviewed ? review.reviewedAt : null,
          reviewedByName: review.reviewed ? review.reviewedByName : null,
          verificationOutcome: review.verificationOutcome || null,
          correctiveActions: review.correctiveActions || "",
          notes: review.notes || "",
        }
      : {
          isReviewed: false,
          reviewedAt: null,
          reviewedByName: null,
          verificationOutcome: null,
          correctiveActions: "",
          notes: "",
        },
    matchSummary: {
      relevance: matchInfo.relevance,
      affectsSpain: matchInfo.affectsSpain,
      isBorderRejection: matchInfo.isBorderRejection,
      hasDirectLotMatch: matchInfo.hasDirectLotMatch,
      hasBrandMatch: matchInfo.hasBrandMatch,
      lookbackDays,
      customLotQuery: customLotQuery.trim() || null,
    },
    traceability: {
      goodsReceipts,
      directElaborations: cleanDirectElabs,
      childElaborations: cleanChildElabs,
      affectedCustomers,
      salesRecords: salesRecords.slice(0, 100),
      anonymousSalesCount,
      affectedRecipes,
      allergenRiskRecipes,
      goodsForSale: matchInfo.matches.goodsForSale || [],
      providers: matchInfo.matches.providers || [],
    },
    actionPlan,
  };
}
