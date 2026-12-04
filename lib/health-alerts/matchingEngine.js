import prisma from "../prisma.js";

const STOPWORDS = new Set([
  "de",
  "del",
  "la",
  "el",
  "los",
  "las",
  "en",
  "con",
  "sin",
  "por",
  "para",
  "un",
  "una",
  "unos",
  "unas",
  "y",
  "o",
  "e",
  "a",
  "al",
  "tipo",
  "estilo",
  "marca",
  "fresco",
  "fresca",
  "frescos",
  "frescas",
  "seco",
  "seca",
  "secos",
  "secas",
  "natural",
  "entero",
  "entera",
  "extra",
  "ecologico",
  "ecologica",
  "bio",
  "organic",
]);

const STANDALONE_GENERIC_WORDS = new Set([
  "alimento",
  "producto",
  "comida",
  "ingrediente",
  "sal",
  "agua",
  "azucar",
  "salsa",
  "aceite",
  "carne",
  "pescado",
  "fruta",
  "verdura",
  "fruto",
  "semilla",
  "complemento",
  "suplemento",
  "vitamina",
  "preparado",
  "mezcla",
  "sulfito",
  "sulfitos",
  "dioxido",
  "azufre",
  "aditivo",
  "conservante",
  "colorante",
  "pesticida",
  "plaguicida",
  "salmonella",
  "listeria",
  "aflatoxina",
  "histamina",
]);

export function normalizeText(input) {
  if (!input || typeof input !== "string") return "";
  return input
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeCode(input) {
  if (!input || typeof input !== "string") return "";
  return input
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

function stemSpanishWord(word) {
  if (!word || word.length <= 3) return word;
  if (word.endsWith("ces") && word.length > 4) return word.slice(0, -3) + "z";
  if (word.endsWith("es") && word.length > 4 && !/[aeiou]es$/.test(word)) {
    return word.slice(0, -2);
  }
  if (word.endsWith("s") && word.length > 3 && !word.endsWith("ss")) {
    return word.slice(0, -1);
  }
  return word;
}

function tokenizeToStems(text) {
  const norm = normalizeText(text);
  if (!norm) return new Set();
  const words = norm.split(" ");
  const stems = new Set();
  for (const w of words) {
    if (!w || w.length < 2) continue;
    stems.add(w);
    stems.add(stemSpanishWord(w));
  }
  return stems;
}

function preparePhraseTokens(phrase) {
  const norm = normalizeText(phrase);
  if (!norm) return null;
  const rawWords = norm.split(" ").filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  if (rawWords.length === 0) return null;

  // Reject single overly-generic standalone terms (e.g. "salsa", "agua", "sal")
  if (rawWords.length === 1) {
    const stem = stemSpanishWord(rawWords[0]);
    if (stem.length < 3 || STANDALONE_GENERIC_WORDS.has(stem) || STANDALONE_GENERIC_WORDS.has(rawWords[0])) {
      return null;
    }
  }

  return {
    original: phrase,
    norm,
    stems: rawWords.map(stemSpanishWord),
  };
}

function textMatchesPreparedPhrase(targetNorm, targetStems, prepared) {
  if (!targetNorm || !prepared) return false;
  // Exact phrase with word boundaries
  if (` ${targetNorm} `.includes(` ${prepared.norm} `)) {
    return true;
  }
  // All significant stemmed words present in target
  return prepared.stems.every((s) => targetStems.has(s));
}

function findMatchingKeyword(targetNorm, targetStems, preparedKeywords) {
  for (const kw of preparedKeywords) {
    if (textMatchesPreparedPhrase(targetNorm, targetStems, kw)) {
      return kw.original;
    }
  }
  return null;
}

function findMatchingCode(targetCode, preparedCodes) {
  if (!targetCode || targetCode.length < 4 || preparedCodes.length === 0) return null;
  for (const c of preparedCodes) {
    if (targetCode === c.norm) return c.original;
    if (c.norm.length >= 5 && targetCode.includes(c.norm)) return c.original;
    if (targetCode.length >= 6 && c.norm.includes(targetCode)) return c.original;
  }
  return null;
}

/**
 * Load the active business catalog & recent traceability records for a ClientProfile once,
 * so we can evaluate all alerts in memory with 0 additional DB queries and 0 AI cost.
 */
export async function loadClientMatchingContext(clientProfileId, { lookbackDays = 90 } = {}) {
  const sinceDate = new Date(Date.now() - lookbackDays * 24 * 60 * 60 * 1000);

  const [goodsReceipts, recipes, elaborations, goodsForSale, providers] = await Promise.all([
    prisma.goodsReceipt.findMany({
      where: {
        clientProfileId,
        date: { gte: sinceDate },
      },
      select: {
        id: true,
        productName: true,
        lote: true,
        barcode: true,
        providerName: true,
        typeAndOrigin: true,
        relatedIngredients: true,
        date: true,
        endDate: true,
        warehouse: { select: { name: true } },
      },
      orderBy: { date: "desc" },
      take: 500,
    }),
    prisma.recipe.findMany({
      where: { clientProfileId },
      select: {
        id: true,
        name: true,
        allergens: true,
        ingredients: {
          select: {
            id: true,
            name: true,
            expandedText: true,
          },
        },
      },
      take: 400,
    }),
    prisma.elaboration.findMany({
      where: {
        recipe: { clientProfileId },
        date: { gte: sinceDate },
      },
      select: {
        id: true,
        name: true,
        date: true,
        expirationDate: true,
        recipe: { select: { id: true, name: true } },
        warehouse: { select: { name: true } },
        ingredients: {
          select: {
            name: true,
            lote: true,
          },
        },
      },
      orderBy: { date: "desc" },
      take: 300,
    }),
    prisma.goodsForSale.findMany({
      where: {
        clientProfileId,
        isArchived: false,
      },
      select: {
        id: true,
        name: true,
        barcode: true,
        linkedIngredientName: true,
      },
      take: 400,
    }),
    prisma.provider.findMany({
      where: { clientProfileId },
      select: {
        id: true,
        name: true,
        rgs: true,
      },
      take: 300,
    }),
  ]);

  // Pre-tokenize once for O(1) stem checks across all alerts
  const indexedGoodsReceipts = goodsReceipts.map((gr) => {
    const combined = [
      gr.productName,
      gr.providerName,
      gr.typeAndOrigin,
      ...(Array.isArray(gr.relatedIngredients) ? gr.relatedIngredients : []),
    ]
      .filter(Boolean)
      .join(" ");
    return {
      ...gr,
      normText: normalizeText(combined),
      stems: tokenizeToStems(combined),
      normLote: normalizeCode(gr.lote),
      normBarcode: normalizeCode(gr.barcode),
    };
  });

  const indexedRecipes = recipes.map((r) => ({
    ...r,
    normName: normalizeText(r.name),
    nameStems: tokenizeToStems(r.name),
    allergenSet: new Set((r.allergens || []).map((a) => String(a).toLowerCase())),
    indexedIngredients: (r.ingredients || []).map((ing) => {
      const full = `${ing.name || ""} ${ing.expandedText || ""}`;
      return {
        name: ing.name,
        normText: normalizeText(full),
        stems: tokenizeToStems(full),
      };
    }),
  }));

  const indexedElaborations = elaborations.map((el) => ({
    ...el,
    indexedIngredients: (el.ingredients || []).map((ing) => ({
      name: ing.name,
      lote: ing.lote,
      normText: normalizeText(ing.name),
      stems: tokenizeToStems(ing.name),
      normLote: normalizeCode(ing.lote),
    })),
  }));

  const indexedGoodsForSale = goodsForSale.map((g) => {
    const combined = `${g.name || ""} ${g.linkedIngredientName || ""}`;
    return {
      ...g,
      normText: normalizeText(combined),
      stems: tokenizeToStems(combined),
      normBarcode: normalizeCode(g.barcode),
    };
  });

  const indexedProviders = providers.map((p) => ({
    ...p,
    normName: normalizeText(p.name),
    stems: tokenizeToStems(p.name),
    normRgs: normalizeCode(p.rgs),
  }));

  return {
    goodsReceipts: indexedGoodsReceipts,
    recipes: indexedRecipes,
    elaborations: indexedElaborations,
    goodsForSale: indexedGoodsForSale,
    providers: indexedProviders,
  };
}

/**
 * Evaluate a single HealthAlert against the pre-indexed client catalog context.
 */
export function evaluateAlertAgainstClient(alert, ctx) {
  const preparedKeywords = (alert.matchKeywords || [])
    .map(preparePhraseTokens)
    .filter(Boolean);

  // Fallback keyword extraction from alert.product if matchKeywords is empty
  if (preparedKeywords.length === 0 && alert.product) {
    const fallbackKw = preparePhraseTokens(alert.product);
    if (fallbackKw) preparedKeywords.push(fallbackKw);
  }

  const preparedBrands = (alert.brands || [])
    .map((b) => {
      const norm = normalizeText(b);
      if (!norm || norm.length < 3) return null;
      return { original: b, norm, stems: norm.split(" ").map(stemSpanishWord) };
    })
    .filter(Boolean);

  const preparedCodes = (alert.affectedLots || [])
    .map((c) => {
      const norm = normalizeCode(c);
      if (!norm || norm.length < 4) return null;
      return { original: c, norm };
    })
    .filter(Boolean);

  const alertAllergens = Array.isArray(alert.affectedAllergens) ? alert.affectedAllergens : [];

  const affectsSpain =
    alert.source === "AESAN" ||
    (Array.isArray(alert.distributionCountries) &&
      alert.distributionCountries.some((c) => /^(espa[ñn]a|spain|es)$/i.test(String(c).trim())));

  const isBorderRejection = Boolean(alert.isBorderRejection);

  const matchedGoodsReceipts = [];
  const matchedRecipes = [];
  const matchedElaborations = [];
  const matchedGoodsForSale = [];
  const matchedProviders = [];

  let directLotMatchCount = 0;
  let brandMatchCount = 0;
  let allergenWarningCount = 0;

  // 1. Providers (RGS / Brand)
  for (const prov of ctx.providers) {
    const rgsMatch = findMatchingCode(prov.normRgs, preparedCodes);
    const brandMatch = findMatchingKeyword(prov.normName, prov.stems, preparedBrands);
    if (rgsMatch || brandMatch) {
      if (rgsMatch) directLotMatchCount++;
      if (brandMatch) brandMatchCount++;
      matchedProviders.push({
        id: prov.id,
        name: prov.name,
        rgs: prov.rgs,
        matchedBy: rgsMatch ? `RGS: ${rgsMatch}` : `Marca: ${brandMatch}`,
      });
    }
  }

  // 2. Recent Goods Receipts (last 90 days)
  for (const gr of ctx.goodsReceipts) {
    const lotMatch =
      findMatchingCode(gr.normLote, preparedCodes) ||
      findMatchingCode(gr.normBarcode, preparedCodes);
    const brandMatch = findMatchingKeyword(gr.normText, gr.stems, preparedBrands);
    const kwMatch = findMatchingKeyword(gr.normText, gr.stems, preparedKeywords);

    if (lotMatch || brandMatch || kwMatch) {
      if (lotMatch) directLotMatchCount++;
      if (brandMatch) brandMatchCount++;

      matchedGoodsReceipts.push({
        id: gr.id,
        productName: gr.productName,
        lote: gr.lote || null,
        providerName: gr.providerName || null,
        date: gr.date,
        warehouseName: gr.warehouse?.name || null,
        matchType: lotMatch ? "lot" : brandMatch ? "brand" : "product",
        matchedTerm: lotMatch || brandMatch || kwMatch,
      });
    }
  }

  // 3. Recipes & Ingredients (+ undeclared allergen cross-check)
  const matchedRecipeIdSet = new Set();
  for (const recipe of ctx.recipes) {
    const matchedIngNames = [];
    for (const ing of recipe.indexedIngredients) {
      const kw = findMatchingKeyword(ing.normText, ing.stems, preparedKeywords);
      if (kw) {
        matchedIngNames.push(ing.name);
      }
    }
    const recipeNameKw = findMatchingKeyword(recipe.normName, recipe.nameStems, preparedKeywords);

    if (matchedIngNames.length > 0 || recipeNameKw) {
      matchedRecipeIdSet.add(recipe.id);
      const missingAllergens = alertAllergens.filter((a) => !recipe.allergenSet.has(a));
      if (missingAllergens.length > 0) {
        allergenWarningCount++;
      }

      matchedRecipes.push({
        id: recipe.id,
        name: recipe.name,
        matchedIngredients: [...new Set(matchedIngNames)].slice(0, 5),
        matchedByRecipeName: Boolean(recipeNameKw && matchedIngNames.length === 0),
        missingAllergens,
      });
    }
  }

  // 4. Recent Elaborations (last 90 days)
  for (const el of ctx.elaborations) {
    const matchedIngs = [];
    const matchedLots = [];

    for (const ing of el.indexedIngredients) {
      const lotMatch = findMatchingCode(ing.normLote, preparedCodes);
      if (lotMatch) {
        matchedLots.push(`${ing.name} (${ing.lote})`);
        directLotMatchCount++;
      }
      const kwMatch = findMatchingKeyword(ing.normText, ing.stems, preparedKeywords);
      if (kwMatch) {
        matchedIngs.push(ing.name);
      }
    }

    const recipeMatched = el.recipe?.id && matchedRecipeIdSet.has(el.recipe.id);

    if (matchedLots.length > 0 || matchedIngs.length > 0 || recipeMatched) {
      matchedElaborations.push({
        id: el.id,
        name: el.name,
        recipeName: el.recipe?.name || "",
        date: el.date,
        expirationDate: el.expirationDate || null,
        warehouseName: el.warehouse?.name || null,
        matchedIngredients: [...new Set(matchedIngs)].slice(0, 5),
        matchedLots: [...new Set(matchedLots)].slice(0, 5),
      });
    }
  }

  // 5. Goods For Sale (direct retail products)
  for (const gfs of ctx.goodsForSale) {
    const codeMatch = findMatchingCode(gfs.normBarcode, preparedCodes);
    const brandMatch = findMatchingKeyword(gfs.normText, gfs.stems, preparedBrands);
    const kwMatch = findMatchingKeyword(gfs.normText, gfs.stems, preparedKeywords);

    if (codeMatch || brandMatch || kwMatch) {
      if (codeMatch) directLotMatchCount++;
      if (brandMatch) brandMatchCount++;

      matchedGoodsForSale.push({
        id: gfs.id,
        name: gfs.name,
        matchType: codeMatch ? "lot" : brandMatch ? "brand" : "product",
        matchedTerm: codeMatch || brandMatch || kwMatch,
      });
    }
  }

  const totalMatches =
    matchedGoodsReceipts.length +
    matchedRecipes.length +
    matchedElaborations.length +
    matchedGoodsForSale.length +
    matchedProviders.length;

  // Compute relevance tier
  let relevance = "none";
  let score = 0;

  if (totalMatches > 0) {
    if (directLotMatchCount > 0) {
      relevance = "high";
      score = 100;
    } else if (brandMatchCount > 0 && !isBorderRejection) {
      relevance = "high";
      score = 85;
    } else if (
      affectsSpain &&
      !isBorderRejection &&
      (matchedGoodsReceipts.length > 0 ||
        matchedGoodsForSale.length > 0 ||
        matchedElaborations.length > 0)
    ) {
      relevance = "high";
      score = 70;
    } else {
      relevance = "medium";
      score = isBorderRejection ? 25 : affectsSpain ? 50 : 35;
    }

    if (alert.severity === "Alta") score += 15;
    else if (alert.severity === "Media") score += 5;
  }

  return {
    relevance, // "high" | "medium" | "none"
    score,
    affectsSpain,
    isBorderRejection,
    hasDirectLotMatch: directLotMatchCount > 0,
    hasBrandMatch: brandMatchCount > 0,
    counts: {
      lots: directLotMatchCount,
      goodsReceipts: matchedGoodsReceipts.length,
      recipes: matchedRecipes.length,
      elaborations: matchedElaborations.length,
      goodsForSale: matchedGoodsForSale.length,
      providers: matchedProviders.length,
      allergenWarnings: allergenWarningCount,
      total: totalMatches,
    },
    matches: {
      goodsReceipts: matchedGoodsReceipts.slice(0, 8),
      recipes: matchedRecipes.slice(0, 8),
      elaborations: matchedElaborations.slice(0, 8),
      goodsForSale: matchedGoodsForSale.slice(0, 8),
      providers: matchedProviders.slice(0, 5),
    },
  };
}
