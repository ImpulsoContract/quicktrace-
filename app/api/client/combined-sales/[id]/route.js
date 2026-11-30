import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { checkAndNotifyGoodsLowStock } from "@/lib/goodsLowStockAlert";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const id = parseInt(params.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({
        orderBy: { id: "asc" }
      });
      profileId = firstProfile?.id;
    }

    const combinedSale = await prisma.combinedSale.findUnique({
      where: { id },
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
          orderBy: { id: "asc" }
        },
        goodsSales: {
          include: {
            goodsForSale: true
          },
          orderBy: { id: "asc" }
        }
      }
    });

    if (!combinedSale) {
      return NextResponse.json({ error: "Venta combinada no encontrada" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && combinedSale.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: combinedSale });
  } catch (error) {
    console.error("Error fetching combined sale:", error);
    return NextResponse.json({ error: "Error interno del servidor" }, { status: 500 });
  }
}

export async function PUT(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const id = parseInt(params.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({
        orderBy: { id: "asc" }
      });
      profileId = firstProfile?.id;
    }

    const existingCombinedSale = await prisma.combinedSale.findUnique({
      where: { id },
      include: {
        sales: true,
        goodsSales: true
      }
    });

    if (!existingCombinedSale) {
      return NextResponse.json({ error: "Venta combinada no encontrada" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && existingCombinedSale.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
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
        if (customer && (session.user.role === "ADMIN" || customer.clientProfileId === existingCombinedSale.clientProfileId)) {
          validCustomerId = customer.id;
        }
      }
    }

    // Separate elaboration vs goods items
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
          recipe: session.user.role === "ADMIN" ? {} : { clientProfileId: existingCombinedSale.clientProfileId }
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

        // Check stock: exclude sales belonging to THIS combinedSale!
        const totalProduced = parseFloat(elab.quantityProduced?.toString().replace(',', '.')) || 0;
        const unit = elab.quantityUnit || "unidades";

        const totalSoldOthers = (elab.sales || []).filter(s => !s.isDraft).reduce((sum, s) => {
          if (s.combinedSaleId === id) return sum;
          if (s.quantity != null) return sum + s.quantity;
          if (totalProduced > 0 && s.percentage != null) return sum + (totalProduced * s.percentage / 100);
          return sum;
        }, 0);

        const totalAdjustments = (elab.stockAdjustments || []).reduce((sum, a) => sum + (a.difference || 0), 0);
        const availableStock = Math.max(0, Math.round((totalProduced - totalSoldOthers + totalAdjustments) * 1000) / 1000);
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
          clientProfileId: existingCombinedSale.clientProfileId
        }
      });

      if (goodsList.length !== uniqueGfsIds.length) {
        return NextResponse.json({ error: "Una o más mercancías en venta no fueron encontradas." }, { status: 400 });
      }

      const clientProfile = await prisma.clientProfile.findUnique({
        where: { id: existingCombinedSale.clientProfileId },
        select: { blockOutOfStockGoodsSales: true }
      });

      const gfsMap = new Map();
      goodsList.forEach(g => gfsMap.set(g.id, g));

      // Calculate existing allocations in this combined sale
      const existingAllocByGfs = new Map();
      for (const gs of existingCombinedSale.goodsSales) {
        existingAllocByGfs.set(gs.goodsForSaleId, (existingAllocByGfs.get(gs.goodsForSaleId) || 0) + gs.quantity);
      }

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

        const currentlyAllocatedInThisSale = !existingCombinedSale.isDraft ? (existingAllocByGfs.get(gfsId) || 0) : 0;
        const availableStock = Math.round(((gfs.stock || 0) + currentlyAllocatedInThisSale) * 1000) / 1000;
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

    let finalSellerId = undefined;
    let finalSellerName = undefined;

    if (sellerId !== undefined) {
      if (!sellerId || sellerId === 'anonymous') {
        finalSellerId = null;
        finalSellerName = sellerName || "Anónimo";
      } else {
        const parsedSId = parseInt(sellerId);
        if (!isNaN(parsedSId)) {
          const seller = await prisma.seller.findUnique({ where: { id: parsedSId } });
          if (seller) {
            finalSellerId = seller.id;
            finalSellerName = seller.name;
          }
        }
      }
    } else if (sellerName !== undefined) {
      finalSellerName = sellerName;
    }

    const saleDate = date ? new Date(date) : new Date();

    // Execute in transaction
    const updated = await prisma.$transaction(async (tx) => {
      // 1. Restore previous goodsSales allocations (only if previous was not draft)
      if (!existingCombinedSale.isDraft) {
        for (const gItem of existingCombinedSale.goodsSales) {
          if (Array.isArray(gItem.lotAllocations)) {
            for (const alloc of gItem.lotAllocations) {
              if (alloc.receiptId && alloc.quantity) {
                await tx.goodsReceipt.update({
                  where: { id: alloc.receiptId },
                  data: { goodsForSaleQuantity: { increment: alloc.quantity } }
                }).catch(() => {});
              }
            }
          }
          const restockedGfs = await tx.goodsForSale.update({
            where: { id: gItem.goodsForSaleId },
            data: { stock: { increment: gItem.quantity } }
          }).catch(() => null);
          if (restockedGfs && restockedGfs.linkedIngredientName) {
            await tx.ingredientStock.upsert({
              where: {
                clientProfileId_name_unit: {
                  clientProfileId: restockedGfs.clientProfileId,
                  name: restockedGfs.linkedIngredientName.trim(),
                  unit: restockedGfs.unit.trim()
                }
              },
              update: { stock: restockedGfs.stock },
              create: {
                clientProfileId: restockedGfs.clientProfileId,
                name: restockedGfs.linkedIngredientName.trim(),
                unit: restockedGfs.unit.trim(),
                stock: restockedGfs.stock
              }
            });
          }
        }
      }

      // 2. Remove old records
      await tx.elaborationSale.deleteMany({
        where: { combinedSaleId: id }
      });
      await tx.combinedSaleGoodsItem.deleteMany({
        where: { combinedSaleId: id }
      });

      // 3. Assign deliveryNoteNumber if confirming a draft that didn't have one yet
      let finalDeliveryNoteNumber = existingCombinedSale.deliveryNoteNumber || null;
      if (!isDraftSale && !finalDeliveryNoteNumber && existingCombinedSale.clientProfileId) {
        const profileForNumbering = await tx.clientProfile.findUnique({
          where: { id: existingCombinedSale.clientProfileId },
          select: { deliveryNotePrefix: true, nextDeliveryNoteNumber: true }
        });
        const prefix = profileForNumbering?.deliveryNotePrefix ?? "ALB-";
        const nextNum = profileForNumbering?.nextDeliveryNoteNumber ?? 1;
        finalDeliveryNoteNumber = `${prefix}${nextNum}`;
        await tx.clientProfile.update({
          where: { id: existingCombinedSale.clientProfileId },
          data: { nextDeliveryNoteNumber: nextNum + 1 }
        });
      }

      // 4. Update CombinedSale header
      await tx.combinedSale.update({
        where: { id },
        data: {
          customerId: validCustomerId,
          ...(finalSellerId !== undefined ? { sellerId: finalSellerId } : {}),
          ...(finalSellerName !== undefined ? { sellerName: finalSellerName } : {}),
          date: saleDate,
          subtotal: Math.round(totalSubtotal * 100) / 100,
          totalVat: Math.round(totalVatAmount * 100) / 100,
          totalPrice: Math.round(totalPrice * 100) / 100,
          notes: notes ? notes.trim() : null,
          isDraft: isDraftSale,
          deliveryNoteNumber: finalDeliveryNoteNumber
        }
      });

      // 5. Re-create elaboration sales
      for (const item of validatedElabItems) {
        await tx.elaborationSale.create({
          data: {
            elaborationId: item.elaborationId,
            combinedSaleId: id,
            customerId: validCustomerId,
            quantity: item.quantity,
            percentage: item.percentage,
            price: item.price,
            vatRate: item.vatRate,
            vatAmount: item.vatAmount,
            totalPrice: item.totalPrice,
            date: saleDate,
            isDraft: isDraftSale,
            deliveryNoteNumber: finalDeliveryNoteNumber,
            clientProfileId: existingCombinedSale.clientProfileId,
            holdedInvoiceId: existingCombinedSale.holdedInvoiceId || null,
            holdedInvoiceNum: existingCombinedSale.holdedInvoiceNum || null,
            invoicedAt: existingCombinedSale.invoicedAt || null
          }
        });
      }

      // 5. Create new goodsSales (deduct stock only if NOT draft)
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
            combinedSaleId: id,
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
        where: { id },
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

    const affectedGfsIds = new Set();
    if (existingCombinedSale?.goodsSales) {
      existingCombinedSale.goodsSales.forEach(gs => affectedGfsIds.add(gs.goodsForSaleId));
    }
    if (validatedGoodsItems) {
      validatedGoodsItems.forEach(it => affectedGfsIds.add(it.goodsForSaleId));
    }
    for (const gId of affectedGfsIds) {
      try {
        await checkAndNotifyGoodsLowStock(profileId, gId);
      } catch (e) {
        console.error("Error in checkAndNotifyGoodsLowStock:", e);
      }
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (error) {
    console.error("Error updating combined sale:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || (session.user.role !== "CLIENT" && session.user.role !== "WORKER" && session.user.role !== "ADMIN")) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const id = parseInt(params.id);
    if (isNaN(id)) {
      return NextResponse.json({ error: "ID inválido" }, { status: 400 });
    }

    let profileId = session.user.profileId;
    if (!profileId && session.user.role === "ADMIN") {
      const firstProfile = await prisma.clientProfile.findFirst({
        orderBy: { id: "asc" }
      });
      profileId = firstProfile?.id;
    }

    const combinedSale = await prisma.combinedSale.findUnique({
      where: { id },
      include: {
        goodsSales: true
      }
    });

    if (!combinedSale) {
      return NextResponse.json({ error: "Venta combinada no encontrada" }, { status: 404 });
    }

    if (session.user.role !== "ADMIN" && combinedSale.clientProfileId !== profileId) {
      return NextResponse.json({ error: "No autorizado" }, { status: 403 });
    }

    // Restore goods for sale stock before deleting (only if not draft)
    await prisma.$transaction(async (tx) => {
      if (!combinedSale.isDraft) {
        for (const gItem of combinedSale.goodsSales) {
          if (Array.isArray(gItem.lotAllocations)) {
            for (const alloc of gItem.lotAllocations) {
              if (alloc.receiptId && alloc.quantity) {
                await tx.goodsReceipt.update({
                  where: { id: alloc.receiptId },
                  data: { goodsForSaleQuantity: { increment: alloc.quantity } }
                }).catch(() => {});
              }
            }
          }
          const restockedGfs = await tx.goodsForSale.update({
            where: { id: gItem.goodsForSaleId },
            data: { stock: { increment: gItem.quantity } }
          }).catch(() => null);
          if (restockedGfs && restockedGfs.linkedIngredientName) {
            await tx.ingredientStock.upsert({
              where: {
                clientProfileId_name_unit: {
                  clientProfileId: restockedGfs.clientProfileId,
                  name: restockedGfs.linkedIngredientName.trim(),
                  unit: restockedGfs.unit.trim()
                }
              },
              update: { stock: restockedGfs.stock },
              create: {
                clientProfileId: restockedGfs.clientProfileId,
                name: restockedGfs.linkedIngredientName.trim(),
                unit: restockedGfs.unit.trim(),
                stock: restockedGfs.stock
              }
            });
          }
        }
      }

      await tx.combinedSale.delete({
        where: { id }
      });
    });

    if (!combinedSale.isDraft && combinedSale.goodsSales) {
      for (const gs of combinedSale.goodsSales) {
        try {
          await checkAndNotifyGoodsLowStock(combinedSale.clientProfileId, gs.goodsForSaleId);
        } catch (e) {
          console.error("Error in checkAndNotifyGoodsLowStock:", e);
        }
      }
    }

    return NextResponse.json({ success: true, message: "Venta combinada eliminada correctamente." });
  } catch (error) {
    console.error("Error deleting combined sale:", error);
    return NextResponse.json({ error: "Error interno del servidor", details: error.message }, { status: 500 });
  }
}
