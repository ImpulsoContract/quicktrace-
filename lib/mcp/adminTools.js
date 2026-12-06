import prisma from "../prisma.js";
import { runHealthAlertsIngestion } from "../health-alerts/ingestionService.js";
import { analyzeAlertTraceabilityImpact } from "../health-alerts/traceabilityImpact.js";

function clampInt(val, min, max, fallback) {
  const n = parseInt(val, 10);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function parseOptionalDate(val) {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const ADMIN_MCP_TOOLS = [
  {
    name: "get_platform_summary",
    description:
      "Obtiene un resumen ejecutivo global de QuickTrace: número de clientes por plan y tipo de cuenta, recetas, elaboraciones, entradas de mercancía, ventas recientes (30 días), alertas sanitarias y estado de la última sincronización.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    async execute() {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      const [
        totalClients,
        clientsByAccountType,
        plans,
        totalRecipes,
        totalElaborations,
        recentElaborations30d,
        totalGoodsReceipts,
        recentGoodsReceipts30d,
        recentCombinedSales30d,
        totalHealthAlerts,
        alertsBySeverity,
        lastAlertSync,
      ] = await Promise.all([
        prisma.clientProfile.count(),
        prisma.clientProfile.groupBy({
          by: ["accountType"],
          _count: { _all: true },
        }),
        prisma.pricingPlan.findMany({
          select: {
            id: true,
            name: true,
            priceMonthly: true,
            _count: { select: { clients: true } },
          },
          orderBy: { priceMonthly: "asc" },
        }),
        prisma.recipe.count(),
        prisma.elaboration.count(),
        prisma.elaboration.count({ where: { date: { gte: thirtyDaysAgo } } }),
        prisma.goodsReceipt.count(),
        prisma.goodsReceipt.count({ where: { date: { gte: thirtyDaysAgo } } }),
        prisma.combinedSale.count({
          where: { isDraft: false, date: { gte: thirtyDaysAgo } },
        }),
        prisma.healthAlert.count(),
        prisma.healthAlert.groupBy({
          by: ["severity"],
          _count: { _all: true },
        }),
        prisma.healthAlertSyncLog.findFirst({ orderBy: { startedAt: "desc" } }),
      ]);

      return {
        generatedAt: new Date().toISOString(),
        clients: {
          total: totalClients,
          byAccountType: Object.fromEntries(
            clientsByAccountType.map((g) => [g.accountType, g._count._all])
          ),
          byPlan: plans.map((p) => ({
            id: p.id,
            name: p.name,
            priceMonthly: p.priceMonthly,
            clientsCount: p._count.clients,
          })),
        },
        operations: {
          totalRecipes,
          totalElaborations,
          elaborationsLast30d: recentElaborations30d,
          totalGoodsReceipts,
          goodsReceiptsLast30d: recentGoodsReceipts30d,
          combinedSalesLast30d: recentCombinedSales30d,
        },
        healthAlerts: {
          total: totalHealthAlerts,
          bySeverity: Object.fromEntries(
            alertsBySeverity.map((g) => [g.severity, g._count._all])
          ),
          lastSync: lastAlertSync
            ? {
                id: lastAlertSync.id,
                status: lastAlertSync.status,
                triggerSource: lastAlertSync.triggerSource,
                startedAt: lastAlertSync.startedAt,
                finishedAt: lastAlertSync.finishedAt,
                createdCount: lastAlertSync.createdCount,
                errorsCount: Array.isArray(lastAlertSync.errors)
                  ? lastAlertSync.errors.length
                  : 0,
              }
            : null,
        },
      };
    },
  },

  {
    name: "list_clients",
    description:
      "Lista y busca empresas clientes de QuickTrace con filtros opcionales por texto (razón social, NIF, email, ciudad), tipo de cuenta, plan o estado de afiliado.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        search: { type: "string", description: "Texto a buscar en razón social, NIF, email o ciudad" },
        accountType: { type: "string", description: "Filtrar por tipo de cuenta (ej. DEMO, PREMIUM, BASIC)" },
        planId: { type: "string", description: "Filtrar por ID de PricingPlan" },
        onlyAffiliates: { type: "boolean", description: "Si es true, solo devuelve clientes afiliados" },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 25 },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      const page = clampInt(args.page, 1, 1000, 1);
      const limit = clampInt(args.limit, 1, 100, 25);
      const where = {};

      if (args.accountType) where.accountType = String(args.accountType).trim();
      if (args.planId) where.planId = String(args.planId).trim();
      if (args.onlyAffiliates) where.isAffiliate = true;
      if (args.search && String(args.search).trim()) {
        const q = String(args.search).trim();
        where.OR = [
          { razonSocial: { contains: q, mode: "insensitive" } },
          { nif: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { user: { email: { contains: q, mode: "insensitive" } } },
        ];
      }

      const [total, rows] = await Promise.all([
        prisma.clientProfile.count({ where }),
        prisma.clientProfile.findMany({
          where,
          select: {
            id: true,
            razonSocial: true,
            nif: true,
            phone: true,
            city: true,
            province: true,
            country: true,
            accountType: true,
            planId: true,
            plan: { select: { name: true, priceMonthly: true } },
            isAffiliate: true,
            hasPosMode: true,
            hasElaborationPackaging: true,
            createdAt: true,
            user: {
              select: {
                id: true,
                email: true,
                emailVerified: true,
                lastLogin: true,
                lastLoginLanguage: true,
              },
            },
            _count: {
              select: {
                recipes: true,
                goodsReceipts: true,
                workers: true,
                customers: true,
              },
            },
          },
          orderBy: { createdAt: "desc" },
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return {
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        clients: rows.map((c) => ({
          id: c.id,
          razonSocial: c.razonSocial,
          nif: c.nif,
          email: c.user?.email,
          emailVerified: c.user?.emailVerified,
          lastLogin: c.user?.lastLogin,
          language: c.user?.lastLoginLanguage,
          phone: c.phone,
          city: c.city,
          province: c.province,
          accountType: c.accountType,
          planName: c.plan?.name || null,
          isAffiliate: c.isAffiliate,
          hasPosMode: c.hasPosMode,
          hasElaborationPackaging: c.hasElaborationPackaging,
          createdAt: c.createdAt,
          counts: c._count,
        })),
      };
    },
  },

  {
    name: "get_client_details",
    description:
      "Obtiene la ficha administrativa completa (solo lectura, sin claves secretas ni contraseñas) de un cliente concreto por clientId o email.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "integer", description: "ID de ClientProfile" },
        email: { type: "string", description: "Email del usuario cliente (alternativo a clientId)" },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      let profile = null;
      const select = {
        id: true,
        razonSocial: true,
        nif: true,
        phone: true,
        personName: true,
        address: true,
        postalCode: true,
        city: true,
        province: true,
        country: true,
        accountType: true,
        recetasContratadas: true,
        canManageRecipes: true,
        currency: true,
        lotFormat: true,
        merchantTypes: true,
        isSimpleVersion: true,
        hasPosMode: true,
        hasCuttingTraceability: true,
        hasOilCollection: true,
        hasVegetableDisinfection: true,
        hasElaborationPackaging: true,
        hasWaterSection: true,
        hasWasteSection: true,
        invoicingProvider: true,
        isAffiliate: true,
        referralCode: true,
        origin: true,
        utmSource: true,
        utmCampaign: true,
        stripeSubscriptionId: true,
        stripeCurrentPeriodEnd: true,
        stripeCancelAtPeriodEnd: true,
        contractedAt: true,
        createdAt: true,
        plan: {
          select: {
            id: true,
            name: true,
            priceMonthly: true,
            priceYearly: true,
            recipesLimit: true,
            elaborationsLimit: true,
            hasCleaning: true,
            hasGoods: true,
            hasTemperatures: true,
            hasWater: true,
          },
        },
        user: {
          select: {
            id: true,
            email: true,
            name: true,
            emailVerified: true,
            lastLogin: true,
            lastLoginLanguage: true,
            termsAcceptedAt: true,
          },
        },
        _count: {
          select: {
            recipes: true,
            goodsReceipts: true,
            workers: true,
            providers: true,
            customers: true,
            warehouses: true,
            goodsForSale: true,
            combinedSales: true,
            cleaningLogs: true,
            temperatureRecords: true,
            packagingComponents: true,
          },
        },
      };

      if (args.clientId) {
        profile = await prisma.clientProfile.findUnique({
          where: { id: parseInt(args.clientId, 10) },
          select,
        });
      } else if (args.email) {
        profile = await prisma.clientProfile.findFirst({
          where: { user: { email: { equals: String(args.email).trim(), mode: "insensitive" } } },
          select,
        });
      } else {
        throw new Error("Debes proporcionar clientId o email.");
      }

      if (!profile) {
        throw new Error("Cliente no encontrado.");
      }

      const elaborationsCount = await prisma.elaboration.count({
        where: { recipe: { clientProfileId: profile.id } },
      });

      return {
        ...profile,
        counts: {
          ...profile._count,
          elaborations: elaborationsCount,
        },
      };
    },
  },

  {
    name: "list_plans_and_coupons",
    description:
      "Lista todos los planes de suscripción (PricingPlan) con número de clientes asignados y todos los cupones de descuento (DiscountCoupon).",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    async execute() {
      const [plans, coupons] = await Promise.all([
        prisma.pricingPlan.findMany({
          include: { _count: { select: { clients: true } } },
          orderBy: { priceMonthly: "asc" },
        }),
        prisma.discountCoupon.findMany({
          include: { plans: { select: { id: true, name: true } } },
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return {
        plans: plans.map((p) => ({
          id: p.id,
          name: p.name,
          planGroup: p.planGroup,
          priceMonthly: p.priceMonthly,
          priceYearly: p.priceYearly,
          recipesLimit: p.recipesLimit,
          elaborationsLimit: p.elaborationsLimit,
          modules: {
            cleaning: p.hasCleaning,
            goods: p.hasGoods,
            temperatures: p.hasTemperatures,
            water: p.hasWater,
            providers: p.hasProviders,
          },
          clientsCount: p._count.clients,
        })),
        coupons: coupons.map((c) => ({
          id: c.id,
          code: c.code,
          percentage: c.percentage,
          duration: c.duration,
          durationInMonths: c.durationInMonths,
          active: c.active,
          plans: c.plans,
          createdAt: c.createdAt,
        })),
      };
    },
  },

  {
    name: "list_client_recipes",
    description:
      "Lista las recetas de un cliente con sus ingredientes, alérgenos, enlaces a elaboraciones propias, precio, IVA y número de elaboraciones.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "integer", description: "ID de ClientProfile" },
        search: { type: "string", description: "Buscar por nombre de receta o ingrediente" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 40 },
      },
      required: ["clientId"],
      additionalProperties: false,
    },
    async execute(args = {}) {
      const clientProfileId = parseInt(args.clientId, 10);
      if (!Number.isFinite(clientProfileId)) throw new Error("clientId válido requerido.");
      const limit = clampInt(args.limit, 1, 100, 40);

      const where = { clientProfileId };
      if (args.search && String(args.search).trim()) {
        const q = String(args.search).trim();
        where.OR = [
          { name: { contains: q, mode: "insensitive" } },
          { ingredients: { some: { name: { contains: q, mode: "insensitive" } } } },
        ];
      }

      const recipes = await prisma.recipe.findMany({
        where,
        select: {
          id: true,
          name: true,
          price: true,
          vatRate: true,
          expiryDays: true,
          expiryType: true,
          allergens: true,
          productFamily: { select: { name: true } },
          ingredients: {
            select: {
              id: true,
              name: true,
              amount: true,
              unit: true,
              isOwnElaboration: true,
              linkedRecipeId: true,
            },
            orderBy: { order: "asc" },
          },
          _count: { select: { elaborations: true } },
        },
        orderBy: { name: "asc" },
        take: limit,
      });

      return { clientId: clientProfileId, count: recipes.length, recipes };
    },
  },

  {
    name: "list_client_elaborations",
    description:
      "Lista las elaboraciones recientes de un cliente (filtrables por receta, fecha o búsqueda por lote) incluyendo ingredientes con sus lotes, almacén, envasados y coste.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "integer", description: "ID de ClientProfile" },
        recipeId: { type: "integer", description: "Filtrar por ID de receta" },
        search: { type: "string", description: "Buscar por lote de elaboración o nombre de receta" },
        dateFrom: { type: "string", description: "Fecha inicio ISO (YYYY-MM-DD)" },
        dateTo: { type: "string", description: "Fecha fin ISO (YYYY-MM-DD)" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 30 },
      },
      required: ["clientId"],
      additionalProperties: false,
    },
    async execute(args = {}) {
      const clientProfileId = parseInt(args.clientId, 10);
      if (!Number.isFinite(clientProfileId)) throw new Error("clientId válido requerido.");
      const limit = clampInt(args.limit, 1, 100, 30);

      const where = { recipe: { clientProfileId } };
      if (args.recipeId) where.recipeId = parseInt(args.recipeId, 10);

      const from = parseOptionalDate(args.dateFrom);
      const to = parseOptionalDate(args.dateTo);
      if (from || to) {
        where.date = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
      }

      if (args.search && String(args.search).trim()) {
        const q = String(args.search).trim();
        where.OR = [
          { name: { contains: q, mode: "insensitive" } },
          { recipe: { name: { contains: q, mode: "insensitive" } } },
          { ingredients: { some: { lote: { contains: q, mode: "insensitive" } } } },
        ];
      }

      const elaborations = await prisma.elaboration.findMany({
        where,
        select: {
          id: true,
          name: true,
          date: true,
          expirationDate: true,
          personName: true,
          quantityProduced: true,
          quantityUnit: true,
          unitPrice: true,
          costPrice: true,
          recipe: { select: { id: true, name: true } },
          warehouse: { select: { name: true } },
          ingredients: { select: { name: true, lote: true, realAmount: true, unit: true } },
          _count: { select: { packagings: true, sales: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
      });

      return { clientId: clientProfileId, count: elaborations.length, elaborations };
    },
  },

  {
    name: "list_client_goods_receipts",
    description:
      "Lista las entradas de mercancía de un cliente (filtrables por producto, lote, proveedor o rango de fechas).",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        clientId: { type: "integer", description: "ID de ClientProfile" },
        search: { type: "string", description: "Buscar en producto, lote o proveedor" },
        dateFrom: { type: "string", description: "Fecha inicio ISO (YYYY-MM-DD)" },
        dateTo: { type: "string", description: "Fecha fin ISO (YYYY-MM-DD)" },
        limit: { type: "integer", minimum: 1, maximum: 100, default: 30 },
      },
      required: ["clientId"],
      additionalProperties: false,
    },
    async execute(args = {}) {
      const clientProfileId = parseInt(args.clientId, 10);
      if (!Number.isFinite(clientProfileId)) throw new Error("clientId válido requerido.");
      const limit = clampInt(args.limit, 1, 100, 30);

      const where = { clientProfileId };
      const from = parseOptionalDate(args.dateFrom);
      const to = parseOptionalDate(args.dateTo);
      if (from || to) {
        where.date = { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) };
      }
      if (args.search && String(args.search).trim()) {
        const q = String(args.search).trim();
        where.OR = [
          { productName: { contains: q, mode: "insensitive" } },
          { lote: { contains: q, mode: "insensitive" } },
          { providerName: { contains: q, mode: "insensitive" } },
        ];
      }

      const receipts = await prisma.goodsReceipt.findMany({
        where,
        select: {
          id: true,
          date: true,
          productName: true,
          lote: true,
          barcode: true,
          providerName: true,
          quantity: true,
          endDate: true,
          typeAndOrigin: true,
          relatedIngredients: true,
          warehouse: { select: { name: true } },
        },
        orderBy: { date: "desc" },
        take: limit,
      });

      return { clientId: clientProfileId, count: receipts.length, receipts };
    },
  },

  {
    name: "list_affiliates",
    description:
      "Lista los clientes afiliados, su código de referido, número de clientes referidos y liquidaciones registradas.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 100, default: 30 },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      const limit = clampInt(args.limit, 1, 100, 30);
      const affiliates = await prisma.clientProfile.findMany({
        where: { isAffiliate: true },
        select: {
          id: true,
          razonSocial: true,
          referralCode: true,
          affiliateAcceptedAt: true,
          user: { select: { email: true } },
          _count: { select: { referrals: true, affiliateSettlements: true } },
          affiliateSettlements: {
            select: { amount: true, date: true, notes: true },
            orderBy: { date: "desc" },
            take: 5,
          },
        },
        orderBy: { affiliateAcceptedAt: "desc" },
        take: limit,
      });

      return {
        count: affiliates.length,
        affiliates: affiliates.map((a) => ({
          id: a.id,
          razonSocial: a.razonSocial,
          email: a.user?.email,
          referralCode: a.referralCode,
          affiliateAcceptedAt: a.affiliateAcceptedAt,
          referralsCount: a._count.referrals,
          settlementsCount: a._count.affiliateSettlements,
          recentSettlements: a.affiliateSettlements,
        })),
      };
    },
  },

  {
    name: "list_health_alerts",
    description:
      "Consulta las alertas sanitarias (AESAN y RASFF) normalizadas por Gemini con filtros por gravedad ('Alta'|'Media'|'Baja'), fuente ('AESAN'|'RASFF') o texto libre.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        severity: { type: "string", enum: ["Alta", "Media", "Baja"] },
        source: { type: "string", enum: ["AESAN", "RASFF"] },
        search: { type: "string" },
        page: { type: "integer", minimum: 1, default: 1 },
        limit: { type: "integer", minimum: 1, maximum: 50, default: 20 },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      const page = clampInt(args.page, 1, 500, 1);
      const limit = clampInt(args.limit, 1, 50, 20);
      const where = {};

      if (["Alta", "Media", "Baja"].includes(args.severity)) where.severity = args.severity;
      if (["AESAN", "RASFF"].includes(args.source)) where.source = args.source;
      if (args.search && String(args.search).trim()) {
        const q = String(args.search).trim();
        where.OR = [
          { title: { contains: q, mode: "insensitive" } },
          { product: { contains: q, mode: "insensitive" } },
          { hazard: { contains: q, mode: "insensitive" } },
          { reference: { contains: q, mode: "insensitive" } },
          { lotInfo: { contains: q, mode: "insensitive" } },
          { summary: { contains: q, mode: "insensitive" } },
        ];
      }

      const [total, alerts] = await Promise.all([
        prisma.healthAlert.count({ where }),
        prisma.healthAlert.findMany({
          where,
          select: {
            id: true,
            source: true,
            reference: true,
            publishedAt: true,
            capturedAt: true,
            title: true,
            product: true,
            productCategory: true,
            hazard: true,
            originCountry: true,
            lotInfo: true,
            summary: true,
            severity: true,
            severityReason: true,
            matchKeywords: true,
            brands: true,
            affectedLots: true,
            affectedAllergens: true,
            distributionCountries: true,
            isBorderRejection: true,
            sourceUrl: true,
            _count: { select: { reviews: true } },
          },
          orderBy: [
            { publishedAt: { sort: "desc", nulls: "last" } },
            { capturedAt: "desc" },
          ],
          skip: (page - 1) * limit,
          take: limit,
        }),
      ]);

      return {
        pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
        alerts: alerts.map((a) => ({
          ...a,
          severity_reason: a.severityReason,
          reviewsCount: a._count.reviews,
        })),
      };
    },
  },

  {
    name: "get_health_alert_client_impact",
    description:
      "Ejecuta el análisis determinista de trazabilidad hacia delante (entradas -> elaboraciones directas -> subelaboraciones hijas -> clientes/ventas y plan APPCC) de una alerta sanitaria para un cliente concreto.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        alertId: { type: "integer", description: "ID de HealthAlert" },
        clientId: { type: "integer", description: "ID de ClientProfile" },
        lot: { type: "string", description: "Opcional: código de lote físico concreto a rastrear" },
        lookbackDays: { type: "integer", minimum: 30, maximum: 365, default: 120 },
      },
      required: ["alertId", "clientId"],
      additionalProperties: false,
    },
    async execute(args = {}) {
      const alertId = parseInt(args.alertId, 10);
      const clientId = parseInt(args.clientId, 10);
      if (!Number.isFinite(alertId) || !Number.isFinite(clientId)) {
        throw new Error("alertId y clientId son obligatorios.");
      }

      const impact = await analyzeAlertTraceabilityImpact(alertId, clientId, {
        lookbackDays: clampInt(args.lookbackDays, 30, 365, 120),
        customLotQuery: args.lot ? String(args.lot) : "",
      });

      if (!impact) throw new Error("Alerta sanitaria no encontrada.");
      return impact;
    },
  },

  {
    name: "get_health_alerts_sync_logs",
    description:
      "Devuelve el historial reciente de ejecuciones (HealthAlertSyncLog) de la ingesta diaria programada de alertas sanitarias AESAN/RASFF, incluyendo contadores y registro de errores.",
    annotations: { readOnlyHint: true, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 50, default: 15 },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      const limit = clampInt(args.limit, 1, 50, 15);
      const logs = await prisma.healthAlertSyncLog.findMany({
        orderBy: { startedAt: "desc" },
        take: limit,
      });
      return { count: logs.length, logs };
    },
  },

  {
    name: "sync_health_alerts",
    description:
      "Lanza manualmente como administrador una sincronización de alertas sanitarias recientes desde AESAN y RASFF, evitando duplicados y normalizando las nuevas con Gemini.",
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
    inputSchema: {
      type: "object",
      properties: {
        maxPerSource: {
          type: "integer",
          minimum: 1,
          maximum: 20,
          default: 10,
          description: "Máximo de alertas nuevas a procesar por fuente (AESAN / RASFF)",
        },
        lookbackDays: {
          type: "integer",
          minimum: 1,
          maximum: 30,
          default: 14,
          description: "Ventana de días hacia atrás para RASFF",
        },
      },
      additionalProperties: false,
    },
    async execute(args = {}) {
      const result = await runHealthAlertsIngestion({
        triggerSource: "ADMIN_MCP",
        maxPerSource: clampInt(args.maxPerSource, 1, 20, 10),
        lookbackDays: clampInt(args.lookbackDays, 1, 30, 14),
        concurrency: 3,
      });
      return result;
    },
  },
];

export const ADMIN_MCP_TOOLS_BY_NAME = new Map(
  ADMIN_MCP_TOOLS.map((tool) => [tool.name, tool])
);
