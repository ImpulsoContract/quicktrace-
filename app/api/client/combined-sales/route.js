import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkAndNotifyGoodsLowStock } from "@/lib/goodsLowStockAlert";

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

    const { searchParams } = new URL(req.url);
    const isDraftParam = searchParams.get("isDraft");
    const sellerIdParam = searchParams.get("sellerId");
    const sellerNameParam = searchParams.get("sellerName");

    let draftFilter = {};
    if (isDraftParam === "true") draftFilter.isDraft = true;
    else if (isDraftParam === "false") draftFilter.isDraft = false;

    let sellerFilter = {};
    if (sellerIdParam !== null && sellerIdParam !== undefined) {
      if (sellerIdParam === "null" || sellerIdParam === "anonymous") {
        sellerFilter.sellerId = null;
      } else {
        const parsedSId = parseInt(sellerIdParam);
        if (!isNaN(parsedSId)) sellerFilter.sellerId = parsedSId;
      }
    }
    if (sellerNameParam) {
      sellerFilter.sellerName = sellerNameParam;
    }

    const where = {
      ...((session.user.role === "ADMIN" && !profileId) ? {} : { clientProfileId: profileId }),
      ...draftFilter,
      ...sellerFilter
    };

    const combinedSales = await prisma.combinedSale.findMany({
      where,
      include: {
        customer: true,
        seller: true,
        sales: {
          include: {
            elaboration: {
              include: {
                recipe: true
              }
            }
          },
          orderBy: { id: 'asc' }
        },
        goodsSales: {
          include: {
            goodsForSale: true
          },
          orderBy: { id: 'asc' }
        }
      },
      orderBy: { date: 'desc' }
    });

    return NextResponse.json({ success: true, data: combinedSales });
  } catch (error) {
    console.error("Error fetching combined sales:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function POST(req) {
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

    if (!profileId) {
      return NextResponse.json({ error: "Perfil de cliente no encontrado" }, { status: 404 });
    }

    const body = await req.json();
    const { customerId, date, notes, items, isDraft, sellerId, sellerName } = body;
    const isDraftSale = Boolean(isDraft);

    if (!Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "Debes añadir al menos un lote o mercancía para la venta combinada." }, { status: 400 });
    }

    // Validate customer
    let validCustomerId = null;
    if (customerId) {
      const parsedCustId = parseInt(customerId);
      if (!isNaN(parsedCustId)) {
        const customer = await prisma.customer.findUnique({
          where: { id: parsedCustId }
        });
        if (customer && (session.user.role === "ADMIN" || customer.clientProfileId === profileId)) {
          validCustomerId = customer.id;
        }
      }
    }

    // Separate elaboration items vs goods_for_sale items
    const elabRawItems = items.filter(it => it.type === 'elaboration' || (!it.type && it.elaborationId));
    const goodsRawItems = items.filter(it => it.type === 'goods_for_sale' || (!it.type && it.goodsForSaleId));

    if (elabRawItems.length + goodsRawItems.length === 0) {
      return NextResponse.json({ error: "Debes seleccionar al menos un producto para la venta combinada." }, { status: 400 });
    }

    let totalSubtotal = 0;
    let totalVatAmount = 0;
    let totalPrice = 0;
    const validatedElabItems = [];
    const validatedGoodsItems = [];

    // Validate elaborations
    if (elabRawItems.length > 0) {
      const elaborationIds = elabRawItems.map(it => parseInt(it.elaborationId)).filter(id => !isNaN(id));
      if (elaborationIds.length !== elabRawItems.length) {
        return NextResponse.json({ error: "IDs de elaboración inválidos." }, { status: 400 });
      }

      const uniqueElabIds = [...new Set(elaborationIds)];

      const elaborations = await prisma.elaboration.findMany({
        where: {
          id: { in: uniqueElabIds },
          recipe: session.user.role === "ADMIN" ? {} : { clientProfileId: profileId }
        },
        include: {
          recipe: true,
          sales: true,
          stockAdjustments: true
        }
      });

      if (elaborations.length !== uniqueElabIds.length) {
        return NextResponse.json({ error: "Una o más elaboraciones no fueron encontradas o no pertenecen a tu cuenta." }, { status: 400 });
      }

      const elabMap = new Map();
      elaborations.forEach(e => elabMap.set(e.id, e));

      const totalRequestedElab = new Map();
      for (const item of elabRawItems) {
        const elabId = parseInt(item.elaborationId);
        const qty = parseFloat(item.quantity?.toString().replace(',', '.')) || 0;
        totalRequestedElab.set(elabId, (totalRequestedElab.get(elabId) || 0) + qty);
      }

      for (const item of elabRawItems) {
        const elabId = parseInt(item.elaborationId);
        const elab = elabMap.get(elabId);
        const elabName = `${elab.recipe?.name || 'Receta'} (Lote: ${elab.name})`;

        const qty = parseFloat(item.quantity?.toString().replace(',', '.'));
        if (isNaN(qty) || qty <= 0) {
          return NextResponse.json({ error: `La cantidad para "${elabName}" debe ser un número mayor a 0.` }, { status: 400 });
        }

        const price = parseFloat(item.price?.toString().replace(',', '.'));
        if (isNaN(price) || price < 0) {
          return NextResponse.json({ error: `El precio para "${elabName}" debe ser un número válido.` }, { status: 400 });
        }

        const totalProduced = parseFloat(elab.quantityProduced?.toString().replace(',', '.')) || 0;
        const unit = elab.quantityUnit || "unidades";

        const totalSold = (elab.sales || []).filter(s => !s.isDraft).reduce((sum, s) => {
          if (s.quantity != null) return sum + s.quantity;
          if (totalProduced > 0 && s.percentage != null) return sum + (totalProduced * s.percentage / 100);
          return sum;
        }, 0);

        const totalAdjustments = (elab.stockAdjustments || []).reduce((sum, a) => sum + (a.difference || 0), 0);
        const availableStock = Math.max(0, Math.round((totalProduced - totalSold + totalAdjustments) * 1000) / 1000);
        const totalQtyForElab = totalRequestedElab.get(elabId) || 0;

        if (!isDraftSale && totalProduced > 0 && totalQtyForElab > availableStock + 0.0001) {
          return NextResponse.json({
            error: `Stock insuficiente para "${elabName}". Intentas vender ${totalQtyForElab} ${unit}, pero solo hay ${availableStock} ${unit} disponibles.`
          }, { status: 400 });
        }

        const percentage = totalProduced > 0 ? (qty / totalProduced) * 100 : 0;
        const itemVatRate = item.vatRate !== undefined && item.vatRate !== null && !isNaN(parseFloat(item.vatRate))
          ? parseFloat(item.vatRate)
          : 10;
        const itemVatAmount = Math.round(price * (itemVatRate / 100) * 100) / 100;
        const itemTotalPrice = Math.round((price + itemVatAmount) * 100) / 100;

        totalSubtotal += price;
        totalVatAmount += itemVatAmount;
        totalPrice += itemTotalPrice;

        validatedElabItems.push({
          elaborationId: elabId,
          quantity: Math.round(qty * 1000) / 1000,
          percentage: Math.round(percentage * 100) / 100,
          price: Math.round(price * 100) / 100,
          vatRate: itemVatRate,
          vatAmount: itemVatAmount,
          totalPrice: itemTotalPrice
        });
      }
    }

    // Validate goods for sale
    if (goodsRawItems.length > 0) {
      const gfsIds = goodsRawItems.map(it => parseInt(it.goodsForSaleId)).filter(id => !isNaN(id));
      if (gfsIds.length !== goodsRawItems.length) {
        return NextResponse.json({ error: "IDs de mercancía en venta inválidos." }, { status: 400 });
      }

      const uniqueGfsIds = [...new Set(gfsIds)];

      const goodsList = await prisma.goodsForSale.findMany({
        where: {
          id: { in: uniqueGfsIds },
          ...(session.user.role === "ADMIN" && !profileId ? {} : { clientProfileId: profileId })
        }
      });

      if (goodsList.length !== uniqueGfsIds.length) {
        return NextResponse.json({ error: "Una o más mercancías en venta no fueron encontradas." }, { status: 400 });
      }

      const clientProfile = await prisma.clientProfile.findUnique({
        where: { id: profileId },
        select: { blockOutOfStockGoodsSales: true }
      });

      const gfsMap = new Map();
      goodsList.forEach(g => gfsMap.set(g.id, g));

      const totalRequestedGoods = new Map();
      for (const item of goodsRawItems) {
        const gfsId = parseInt(item.goodsForSaleId);
        const qty = parseFloat(item.quantity?.toString().replace(',', '.')) || 0;
        totalRequestedGoods.set(gfsId, (totalRequestedGoods.get(gfsId) || 0) + qty);
      }

      for (const item of goodsRawItems) {
        const gfsId = parseInt(item.goodsForSaleId);
        const gfs = gfsMap.get(gfsId);

        const qty = parseFloat(item.quantity?.toString().replace(',', '.'));
        if (isNaN(qty) || qty <= 0) {
          return NextResponse.json({ error: `La cantidad para "${gfs.name}" debe ser un número mayor a 0.` }, { status: 400 });
        }

        const price = parseFloat(item.price?.toString().replace(',', '.'));
        if (isNaN(price) || price < 0) {
          return NextResponse.json({ error: `El precio para "${gfs.name}" debe ser un número válido.` }, { status: 400 });
        }

        const availableStock = gfs.stock || 0;
        const totalQtyForGoods = totalRequestedGoods.get(gfsId) || 0;

        if (!isDraftSale && clientProfile?.blockOutOfStockGoodsSales && totalQtyForGoods > availableStock + 0.0001) {
          return NextResponse.json({
            error: `Stock insuficiente para "${gfs.name}". No está permitido vender mercancías sin stock disponible.`
          }, { status: 400 });
        }

        const itemVatRate = item.vatRate !== undefined && item.vatRate !== null && !isNaN(parseFloat(item.vatRate))
          ? parseFloat(item.vatRate)
          : 10;
        const itemVatAmount = Math.round(price * (itemVatRate / 100) * 100) / 100;
        const itemTotalPrice = Math.round((price + itemVatAmount) * 100) / 100;

        totalSubtotal += price;
        totalVatAmount += itemVatAmount;
        totalPrice += itemTotalPrice;

        validatedGoodsItems.push({
          goodsForSaleId: gfsId,
          quantity: Math.round(qty * 1000) / 1000,
          price: Math.round(price * 100) / 100,
          vatRate: itemVatRate,
          vatAmount: itemVatAmount,
          totalPrice: itemTotalPrice,
          lotAllocations: Array.isArray(item.lotAllocations) ? item.lotAllocations : null
        });
      }
    }

    let finalSellerId = null;
    let finalSellerName = sellerName || "Gestión";

    if (sellerId) {
      const parsedSId = parseInt(sellerId);
      if (!isNaN(parsedSId)) {
        const seller = await prisma.seller.findUnique({ where: { id: parsedSId } });
        if (seller && (session.user.role === "ADMIN" || seller.clientProfileId === profileId)) {
          finalSellerId = seller.id;
          finalSellerName = seller.name;
        }
      }
    } else if (sellerName === "Anónimo" || sellerName === "Anonimo") {
      finalSellerId = null;
      finalSellerName = "Anónimo";
    }

    const saleDate = date ? new Date(date) : new Date();

    // Execute in transaction
    const result = await prisma.$transaction(async (tx) => {
      let assignedDeliveryNoteNumber = null;
      if (!isDraftSale && profileId) {
        const profileForNumbering = await tx.clientProfile.findUnique({
          where: { id: profileId },
          select: { deliveryNotePrefix: true, nextDeliveryNoteNumber: true }
        });
        const prefix = profileForNumbering?.deliveryNotePrefix ?? "ALB-";
        const nextNum = profileForNumbering?.nextDeliveryNoteNumber ?? 1;
        assignedDeliveryNoteNumber = `${prefix}${nextNum}`;
        await tx.clientProfile.update({
          where: { id: profileId },
          data: { nextDeliveryNoteNumber: nextNum + 1 }
        });
      }

      const combinedSale = await tx.combinedSale.create({
        data: {
          clientProfileId: profileId,
          customerId: validCustomerId,
          sellerId: finalSellerId,
          sellerName: finalSellerName,
          date: saleDate,
          subtotal: Math.round(totalSubtotal * 100) / 100,
          totalVat: Math.round(totalVatAmount * 100) / 100,
          totalPrice: Math.round(totalPrice * 100) / 100,
          notes: notes ? notes.trim() : null,
          isDraft: isDraftSale,
          deliveryNoteNumber: assignedDeliveryNoteNumber
        }
      });

      // 1. Create ElaborationSales
      for (const item of validatedElabItems) {
        await tx.elaborationSale.create({
          data: {
            elaborationId: item.elaborationId,
            combinedSaleId: combinedSale.id,
            customerId: validCustomerId,
            quantity: item.quantity,
            percentage: item.percentage,
            price: item.price,
            vatRate: item.vatRate,
            vatAmount: item.vatAmount,
            totalPrice: item.totalPrice,
            date: saleDate,
            isDraft: isDraftSale,
            deliveryNoteNumber: assignedDeliveryNoteNumber,
            clientProfileId: profileId
          }
        });
      }

      // 2. Create GoodsSales (deduct stock only if NOT draft)
      for (const item of validatedGoodsItems) {
        let finalLotAllocations = [];

        if (!isDraftSale) {
          if (Array.isArray(item.lotAllocations) && item.lotAllocations.length > 0) {
            // User explicitly allocated specific lots
            for (const alloc of item.lotAllocations) {
              const allocQty = parseFloat(alloc.quantity) || 0;
              if (allocQty <= 0) continue;
              const rId = parseInt(alloc.receiptId);
              if (rId && !isNaN(rId)) {
                const r = await tx.goodsReceipt.findUnique({ where: { id: rId } });
                if (r) {
                  const avail = r.goodsForSaleQuantity || 0;
                  const newLotQty = Math.max(0, Math.round((avail - allocQty) * 10000) / 10000);
                  await tx.goodsReceipt.update({
                    where: { id: r.id },
                    data: { goodsForSaleQuantity: newLotQty }
                  });
                  finalLotAllocations.push({
                    receiptId: r.id,
                    lote: alloc.lote || r.lote || null,
                    quantity: allocQty
                  });
                } else {
                  finalLotAllocations.push({
                    receiptId: rId,
                    lote: alloc.lote || null,
                    quantity: allocQty
                  });
                }
              } else {
                finalLotAllocations.push({
                  receiptId: null,
                  lote: alloc.lote || null,
                  quantity: allocQty
                });
              }
            }
          } else if (item.lotAllocations && item.lotAllocations.length === 0) {
            // User explicitly chose "No registrar lote"
            finalLotAllocations = [];
          } else {
            // Fallback: automatic FIFO deduction
            const receipts = await tx.goodsReceipt.findMany({
              where: {
                goodsForSaleId: item.goodsForSaleId,
                goodsForSaleQuantity: { gt: 0 }
              },
              orderBy: { date: 'asc' }
            });

            let remainingToDeduct = item.quantity;
            for (const r of receipts) {
              if (remainingToDeduct <= 0) break;
              const avail = r.goodsForSaleQuantity || 0;
              const deduct = Math.min(avail, remainingToDeduct);
              const newLotQty = Math.max(0, Math.round((avail - deduct) * 10000) / 10000);
              await tx.goodsReceipt.update({
                where: { id: r.id },
                data: { goodsForSaleQuantity: newLotQty }
              });
              finalLotAllocations.push({ receiptId: r.id, lote: r.lote || null, quantity: deduct });
              remainingToDeduct = Math.round((remainingToDeduct - deduct) * 10000) / 10000;
            }
          }

          // Decrement GoodsForSale total stock (always clamped to >= 0)
          const currentGfs = await tx.goodsForSale.findUnique({
            where: { id: item.goodsForSaleId }
          });
          const currentStock = currentGfs?.stock || 0;
          const newStock = Math.max(0, Math.round((currentStock - item.quantity) * 10000) / 10000);
          const updatedGfs = await tx.goodsForSale.update({
            where: { id: item.goodsForSaleId },
            data: { stock: newStock }
          });
          if (updatedGfs && updatedGfs.linkedIngredientName) {
            await tx.ingredientStock.upsert({
              where: {
                clientProfileId_name_unit: {
                  clientProfileId: updatedGfs.clientProfileId,
                  name: updatedGfs.linkedIngredientName.trim(),
                  unit: (updatedGfs.unit || 'kg').trim()
                }
              },
              update: { stock: newStock },
              create: {
                clientProfileId: updatedGfs.clientProfileId,
                name: updatedGfs.linkedIngredientName.trim(),
                unit: (updatedGfs.unit || 'kg').trim(),
                stock: newStock
              }
            });
          }
        } else {
          finalLotAllocations = Array.isArray(item.lotAllocations) ? [...item.lotAllocations] : [];
        }

        await tx.combinedSaleGoodsItem.create({
          data: {
            combinedSaleId: combinedSale.id,
            goodsForSaleId: item.goodsForSaleId,
            quantity: item.quantity,
            price: item.price,
            vatRate: item.vatRate,
            vatAmount: item.vatAmount,
            totalPrice: item.totalPrice,
            lotAllocations: finalLotAllocations
          }
        });
      }

      return tx.combinedSale.findUnique({
        where: { id: combinedSale.id },
        include: {
          customer: true,
          seller: true,
          sales: {
            include: {
              elaboration: {
                include: {
                  recipe: true
                }
              }
            }
          },
          goodsSales: {
            include: {
              goodsForSale: true
            }
          }
        }
      });
    }, { maxWait: 10000, timeout: 30000 });

    if (!isDraftSale && validatedGoodsItems.length > 0) {
      const gfsIds = [...new Set(validatedGoodsItems.map(it => it.goodsForSaleId))];
      for (const gId of gfsIds) {
        try {
          await checkAndNotifyGoodsLowStock(profileId, gId);
        } catch (e) {
          console.error("Error in checkAndNotifyGoodsLowStock:", e);
        }
      }
    }

    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    console.error("Error creating combined sale:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
