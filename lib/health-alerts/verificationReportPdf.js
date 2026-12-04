import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function cleanPdfText(val) {
  if (val === null || val === undefined) return "—";
  return String(val)
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, "")
    .trim();
}

function fmtDate(iso, withTime = false) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("es-ES", withTime
    ? { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }
    : { day: "2-digit", month: "2-digit", year: "numeric" });
}

const OUTCOME_LABELS = {
  NOT_AFFECTED: "No afectado tras comprobacion fisica",
  PREVENTIVE_CHECK: "Revision preventiva completada",
  QUARANTINED: "Producto inmovilizado en almacen",
  WITHDRAWAL_INITIATED: "Retirada y aviso a clientes iniciados",
};

/**
 * Generates and downloads an inspection-ready A4 PDF verification report
 * for food safety audits (APPCC / Reg. CE 178/2002).
 */
export function generateHealthAlertVerificationPDF({
  impactData,
  verificationOutcome = null,
  correctiveActions = "",
  t = (k) => k,
}) {
  if (!impactData?.alert) return;

  const { alert, profile, review, matchSummary, traceability, actionPlan } = impactData;
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const corpGreen = [66, 98, 22];
  const darkText = [15, 23, 42];
  const mutedText = [100, 116, 139];

  // Header Banner
  doc.setFillColor(...corpGreen);
  doc.rect(0, 0, pageWidth, 26, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text(
    cleanPdfText(
      t("health_alerts.pdf_title") || "INFORME DE VERIFICACION DE ALERTA SANITARIA (APPCC)"
    ),
    margin,
    11.5
  );

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.text(
    cleanPdfText(
      `${profile?.razonSocial || "Operador Alimentario"} | NIF: ${profile?.nif || "—"} | Emitido: ${fmtDate(new Date().toISOString(), true)}`
    ),
    margin,
    19
  );

  let y = 33;

  const ensureSpace = (neededMM = 25) => {
    if (y + neededMM > pageHeight - 24) {
      doc.addPage();
      y = 18;
    }
  };

  // 1. Official Alert Details
  doc.setTextColor(...darkText);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.text(cleanPdfText("1. Datos de la alerta oficial"), margin, y);
  y += 3;

  const alertRows = [
    ["Fuente / Referencia", `${alert.source} - ${alert.reference}`],
    ["Titulo", alert.title],
    ["Fecha publicacion / captura", `${fmtDate(alert.publishedAt)} / ${fmtDate(alert.capturedAt)}`],
    ["Gravedad asignada", `${alert.severity} - ${alert.severityReason}`],
    ["Producto", alert.product || "—"],
    ["Categoria / Origen", `${alert.productCategory || "—"} | Origen: ${alert.originCountry || "—"}`],
    ["Peligro / Motivo", alert.hazard || "—"],
    ["Lotes / fechas oficiales", alert.lotInfo || "No especificados en ficha"],
    ["URL oficial", alert.sourceUrl],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 8, cellPadding: 2.2, textColor: darkText, overflow: "linebreak" },
    columnStyles: {
      0: { cellWidth: 44, fontStyle: "bold", fillColor: [248, 250, 252] },
      1: { cellWidth: contentWidth - 44 },
    },
    body: alertRows.map(([k, v]) => [cleanPdfText(k), cleanPdfText(v)]),
  });

  y = doc.lastAutoTable.finalY + 6;

  // Summary box
  ensureSpace(22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...darkText);
  doc.text("Resumen orientativo:", margin, y);
  y += 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  const splitSummary = doc.splitTextToSize(cleanPdfText(alert.summary), contentWidth);
  doc.text(splitSummary, margin, y);
  y += splitSummary.length * 3.8 + 5;

  // 2. Internal Traceability Check
  ensureSpace(24);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  const scopeLabel = matchSummary?.customLotQuery
    ? ` (ultimos ${matchSummary.lookbackDays} dias + lote buscado: ${matchSummary.customLotQuery})`
    : ` (ultimos ${matchSummary?.lookbackDays || 120} dias)`;
  doc.text(cleanPdfText(`2. Rastreo de trazabilidad interna${scopeLabel}`), margin, y);
  y += 4;

  // 2A. Goods Receipts
  const grs = traceability?.goodsReceipts || [];
  if (grs.length > 0) {
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      headStyles: { fillColor: [180, 83, 9], fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 2 },
      head: [["Entradas de mercancia coincidentes", "Lote", "Proveedor", "Almacen", "Fecha"]],
      body: grs.map((g) => [
        cleanPdfText(g.productName),
        cleanPdfText(g.lote || "—"),
        cleanPdfText(g.providerName || "—"),
        cleanPdfText(g.warehouseName || "—"),
        fmtDate(g.date),
      ]),
    });
    y = doc.lastAutoTable.finalY + 5;
  } else {
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...mutedText);
    doc.text("Sin coincidencias automaticas en entradas de mercancia recientes.", margin, y);
    y += 5;
  }

  // 2B. Direct & Child Elaborations
  const allElabs = [
    ...(traceability?.directElaborations || []).map((e) => ({
      ...e,
      originType: "Directa",
      detail: e.matchedLots?.length
        ? `Lote: ${e.matchedLots.join(", ")}`
        : e.matchedIngredients?.length
        ? `Ing.: ${e.matchedIngredients.join(", ")}`
        : "Receta coincidente",
    })),
    ...(traceability?.childElaborations || []).map((e) => ({
      ...e,
      originType: `Hija (Nivel ${e.depth})`,
      detail: `De ${e.parentRecipeName || e.parentElaborationName} (${e.parentElaborationName})`,
    })),
  ];

  if (allElabs.length > 0) {
    ensureSpace(24);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      headStyles: { fillColor: [154, 52, 18], fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 2 },
      head: [["Tipo", "Elaboracion / Receta", "Lote elab.", "Almacen", "Fecha", "Vinculo"]],
      body: allElabs.map((e) => [
        cleanPdfText(e.originType),
        cleanPdfText(e.recipeName || e.name),
        cleanPdfText(e.name),
        cleanPdfText(e.warehouseName || "—"),
        fmtDate(e.date),
        cleanPdfText(e.detail),
      ]),
    });
    y = doc.lastAutoTable.finalY + 5;
  } else {
    ensureSpace(10);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...mutedText);
    doc.text("Sin coincidencias automaticas en elaboraciones directas ni subelaboraciones.", margin, y);
    y += 5;
  }

  // 2C. Customers & Sales
  const sales = traceability?.salesRecords || [];
  if (sales.length > 0) {
    ensureSpace(24);
    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      headStyles: { fillColor: [185, 28, 28], fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 2 },
      head: [["Cliente", "Contacto", "Producto / Lote", "Cantidad", "Albaran", "Fecha"]],
      body: sales.map((s) => [
        cleanPdfText(s.customerName || "Venta mostrador / Sin cliente"),
        cleanPdfText([s.customerPhone, s.customerEmail].filter(Boolean).join(" / ") || "—"),
        cleanPdfText(`${s.itemName}${s.itemLot ? ` (${s.itemLot})` : ""}`),
        cleanPdfText(s.quantityLabel || "—"),
        cleanPdfText(s.deliveryNoteNumber || "—"),
        fmtDate(s.date),
      ]),
    });
    y = doc.lastAutoTable.finalY + 5;
  } else {
    ensureSpace(10);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(8);
    doc.setTextColor(...mutedText);
    doc.text("Sin ventas registradas asociadas a elaboraciones o productos coincidentes.", margin, y);
    y += 5;
  }

  // 3. APPCC Action Plan
  if (Array.isArray(actionPlan) && actionPlan.length > 0) {
    ensureSpace(26);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10.5);
    doc.setTextColor(...darkText);
    doc.text("3. Plan de actuacion APPCC recomendado", margin, y);
    y += 3;

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      headStyles: { fillColor: corpGreen, fontSize: 8 },
      styles: { fontSize: 7.8, cellPadding: 2.2 },
      columnStyles: {
        0: { cellWidth: 22, fontStyle: "bold" },
        1: { cellWidth: 48, fontStyle: "bold" },
        2: { cellWidth: contentWidth - 70 },
      },
      head: [["Prioridad", "Accion", "Detalle"]],
      body: actionPlan.map((step) => [
        step.priority === "HIGH" ? "ALTA" : step.priority === "MEDIUM" ? "MEDIA" : "CONTROL",
        cleanPdfText(step.title),
        cleanPdfText(step.description),
      ]),
    });
    y = doc.lastAutoTable.finalY + 6;
  }

  // 4. Verification Resolution & Audit Sign-off
  ensureSpace(46);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(...darkText);
  doc.text("4. Resolucion y registro de verificacion para auditoria sanitaria", margin, y);
  y += 3;

  const finalOutcome = verificationOutcome || review?.verificationOutcome || null;
  const finalActions =
    (correctiveActions && correctiveActions.trim()) ||
    review?.correctiveActions ||
    "Sin observaciones adicionales registradas.";

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    theme: "grid",
    styles: { fontSize: 8.2, cellPadding: 2.5, textColor: darkText },
    columnStyles: {
      0: { cellWidth: 48, fontStyle: "bold", fillColor: [248, 250, 252] },
      1: { cellWidth: contentWidth - 48 },
    },
    body: [
      ["Estado de verificacion", cleanPdfText(finalOutcome ? OUTCOME_LABELS[finalOutcome] || finalOutcome : "Pendiente de cierre")],
      ["Responsable / Fecha", cleanPdfText(`${review?.reviewedByName || "—"} | ${fmtDate(review?.reviewedAt || new Date().toISOString(), true)}`)],
      ["Medidas correctoras / Notas", cleanPdfText(finalActions)],
      ["Firma y sello de la empresa", "\n\n____________________________________________"],
    ],
  });

  // Footer legal disclaimer on every page
  const totalPages = doc.internal.getNumberOfPages();
  const disclaimerText = cleanPdfText(
    "AVISO LEGAL: Los resumenes, clasificaciones mediante IA y cruces automaticos de QuickTrace son exclusivamente orientativos y de apoyo preventivo. Pueden existir falsos negativos o falsos positivos; la ausencia de coincidencias no garantiza ausencia de afectacion. La verificacion fisica de lotes, etiquetado y cumplimiento APPCC (Reg. CE 178/2002) corresponde exclusivamente al operador alimentario."
  );

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(203, 213, 225);
    doc.line(margin, pageHeight - 19, pageWidth - margin, pageHeight - 19);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(6.8);
    doc.setTextColor(...mutedText);
    const lines = doc.splitTextToSize(disclaimerText, contentWidth - 18);
    doc.text(lines, margin, pageHeight - 15.5);
    doc.setFont("helvetica", "bold");
    doc.text(`${p}/${totalPages}`, pageWidth - margin, pageHeight - 11, { align: "right" });
  }

  const safeRef = String(alert.reference || alert.id).replace(/[^a-zA-Z0-9_-]/g, "_");
  doc.save(`Informe_Verificacion_Alerta_${safeRef}.pdf`);
}
