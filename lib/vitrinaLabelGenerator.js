import jsPDF from "jspdf";
import { getAllergenIconDataUrl } from "@/lib/allergenIcons";
import { mergeVitrinaLabelConfig } from "@/components/VitrinaLabelConfigModal";

const formatDateTimeDDMMYYYY = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    return `${day}/${month}/${year} ${hours}:${minutes}`;
  } catch (e) {
    return dateStr;
  }
};

const formatDateDDMMYYYY = (dateStr) => {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
  } catch (e) {
    return dateStr;
  }
};

const formatPrice = (val, currency = "EUR") => {
  if (val === undefined || val === null || val === "") return "";
  const num = parseFloat(String(val).replace(',', '.'));
  if (isNaN(num)) return String(val);
  const symbol = currency === "USD" ? "$" : currency === "GBP" ? "£" : "€";
  return `${num.toFixed(2)} ${symbol}`;
};

export function generateVitrinaLabelPDF({
  elaboration,
  overrideConfig = null,
  profile = null,
  recipes = [],
  t = (key) => key,
  locale = "es",
  isPreview = false,
  translatedData = null,
  targetLanguage = null
}) {
  const trLabels = translatedData?.labels || {};
  const config = overrideConfig ? mergeVitrinaLabelConfig(overrideConfig, profile) : mergeVitrinaLabelConfig(profile?.vitrinaLabelConfig, profile);

  const foundRecipe = (recipes || []).find(r => r.id === (elaboration?.recipeId || elaboration?.recipe?.id));
  const targetRecipe = {
    ...(foundRecipe || {}),
    ...(elaboration?.recipe || {}),
    useCustomLabelIngredients: (elaboration?.recipe?.useCustomLabelIngredients !== undefined 
      ? elaboration.recipe.useCustomLabelIngredients 
      : foundRecipe?.useCustomLabelIngredients) ?? false,
    customLabelIngredients: (elaboration?.recipe?.customLabelIngredients !== undefined
      ? elaboration.recipe.customLabelIngredients
      : foundRecipe?.customLabelIngredients) ?? "",
    name: elaboration?.recipe?.name || foundRecipe?.name || elaboration?.name || "Elaboración",
    allergens: elaboration?.recipe?.allergens || foundRecipe?.allergens || elaboration?.allergens || []
  };

  let storedWidth = parseInt(config.dimensions?.width, 10);
  let storedHeight = parseInt(config.dimensions?.height, 10);

  if (storedWidth && storedWidth < 20) storedWidth *= 10;
  if (storedHeight && storedHeight < 20) storedHeight *= 10;

  const docWidthMM = storedWidth || 100;
  const docHeightMM = storedHeight || 70;

  const doc = new jsPDF({
    orientation: docWidthMM > docHeightMM ? "l" : "p",
    unit: "mm",
    format: [docWidthMM, docHeightMM]
  });

  const mmFactor = 0.3528;
  const pxToMM = 25.4 / 96; // 1 CSS px ≈ 0.264583 mm
  const generalFontSize = config.generalFontSize || 10;
  const isCompactLabel = docHeightMM <= 30 || docWidthMM <= 45;

  const marginTopPx = config.marginTop !== undefined && config.marginTop !== null && !isNaN(Number(config.marginTop))
    ? Math.max(0, Number(config.marginTop))
    : 6;
  const marginSidePx = config.marginHorizontal !== undefined && config.marginHorizontal !== null && !isNaN(Number(config.marginHorizontal))
    ? Math.max(0, Number(config.marginHorizontal))
    : 6;
  const elementSpacingPx = config.elementSpacing !== undefined && config.elementSpacing !== null && !isNaN(Number(config.elementSpacing))
    ? Math.max(0, Number(config.elementSpacing))
    : 6;

  const lineLeadingPt = elementSpacingPx <= 2 ? 0.8 : (isCompactLabel ? 1 : 1.5);
  const generalLineHeightMM = (generalFontSize + lineLeadingPt) * mmFactor;
  const generalBaselineOffset = generalFontSize * mmFactor * 0.75;

  const marginTopMM = marginTopPx * pxToMM;
  const margin = marginSidePx * pxToMM;
  const availableWidth = Math.max(4, docWidthMM - (margin * 2));
  const elementSpacingMM = elementSpacingPx * pxToMM;
  const gapSmall = elementSpacingMM;
  const gapMedium = elementSpacingMM;
  const gapLarge = elementSpacingMM;

  doc.setFont("helvetica", "normal");
  doc.setTextColor(30, 41, 59);

  let currentY = marginTopMM;

  // 1. Header Image (Logo) Centered within available width
  if (config.headerImage) {
    try {
      const imgProps = doc.getImageProperties(config.headerImage);
      // Logo takes up to 60% of doc width (clamped to availableWidth respecting side margins)
      const logoWidthMM = Math.min(docWidthMM * 0.60, availableWidth);
      const logoX = (docWidthMM - logoWidthMM) / 2;
      const logoHeightMM = (imgProps.height * logoWidthMM) / imgProps.width;

      let fileType = "PNG";
      if (config.headerImage.startsWith("data:image/jpeg") || config.headerImage.startsWith("data:image/jpg")) {
        fileType = "JPEG";
      }

      // Constrain height if too tall for label
      const maxLogoHeight = docHeightMM * 0.28;
      let finalLogoW = logoWidthMM;
      let finalLogoH = logoHeightMM;
      let finalLogoX = logoX;

      if (logoHeightMM > maxLogoHeight) {
        finalLogoH = maxLogoHeight;
        finalLogoW = (imgProps.width * finalLogoH) / imgProps.height;
        finalLogoX = (docWidthMM - finalLogoW) / 2;
      }

      doc.addImage(config.headerImage, fileType, finalLogoX, currentY, finalLogoW, finalLogoH);
      currentY += finalLogoH + gapLarge;
    } catch (e) {
      console.error("Error drawing vitrina label logo", e);
    }
  }

  // 2. Free text area (if provided)
  const resolvedFreeText = translatedData?.freeText !== undefined ? translatedData.freeText : config.freeText;
  if (resolvedFreeText && resolvedFreeText.trim()) {
    const freeTextFontSize = Math.max(4, generalFontSize - 1);
    doc.setFont("helvetica", "italic");
    doc.setFontSize(freeTextFontSize);
    doc.setTextColor(71, 85, 105);

    const splitFreeText = doc.splitTextToSize(resolvedFreeText.trim(), availableWidth);
    doc.text(splitFreeText, docWidthMM / 2, currentY + (freeTextFontSize * mmFactor * 0.75), { align: "center", maxWidth: availableWidth });
    currentY += (splitFreeText.length * (freeTextFontSize + lineLeadingPt) * mmFactor) + gapMedium;

    doc.setTextColor(30, 41, 59);
    doc.setFont("helvetica", "normal");
  }

  // 3. Render ordered elements
  const elements = config.elements || ["recipeName", "unitPrice", "ingredientsList", "allergens"];

  elements.forEach((elKey) => {
    // Avoid rendering beyond bottom edge
    if (currentY > docHeightMM - 0.5) return;

    switch (elKey) {
      case "recipeName": {
        const recipeFontSize = config.recipeNameFontSize || 18;
        const recipeLineHeight = (recipeFontSize + lineLeadingPt) * mmFactor;
        doc.setFont("helvetica", "bold");
        doc.setFontSize(recipeFontSize);
        doc.setTextColor(15, 23, 42);

        const displayName = translatedData?.recipeName || targetRecipe.name || elaboration?.name || "Elaboración";
        const splitName = doc.splitTextToSize(displayName, availableWidth);
        doc.text(splitName, docWidthMM / 2, currentY + (recipeFontSize * mmFactor * 0.75), { align: "center", maxWidth: availableWidth });
        currentY += (splitName.length * recipeLineHeight) + gapMedium;
        break;
      }

      case "unitPrice": {
        const priceVal = elaboration?.unitPrice;
        if (priceVal !== undefined && priceVal !== null && String(priceVal).trim() !== "") {
          const priceFontSize = config.priceFontSize || 24;
          const priceLineHeight = (priceFontSize + lineLeadingPt) * mmFactor;
          doc.setFont("helvetica", "bold");
          doc.setFontSize(priceFontSize);
          doc.setTextColor(66, 98, 22); // Corp green

          const formatted = formatPrice(priceVal, profile?.currency || "EUR");
          const unitSuffix = elaboration?.quantityUnit ? ` / ${elaboration.quantityUnit}` : "";
          const priceText = `${formatted}${unitSuffix}`;

          doc.text(priceText, docWidthMM / 2, currentY + (priceFontSize * mmFactor * 0.75), { align: "center" });
          currentY += priceLineHeight + gapMedium;
          doc.setTextColor(30, 41, 59);
        }
        break;
      }

      case "allergens": {
        const rawAllergens = targetRecipe.allergens || [];
        if (rawAllergens.length > 0) {
          if (config.showAllergenIcons) {
            // Render allergen circular pictogram badges
            const parsedIconSize = parseFloat(config.allergenIconSize);
            const rawIconSizeMM =
              !isNaN(parsedIconSize) && parsedIconSize >= 2
                ? parsedIconSize
                : (isCompactLabel ? 4.5 : 7.5);
            const iconSizeMM = Math.min(rawIconSizeMM, availableWidth);
            const iconGapMM = Math.max(0.6, Math.min(2, iconSizeMM * 0.22));
            const iconPixelRes = Math.max(120, Math.round(iconSizeMM * 22));
            const totalWidth = (rawAllergens.length * iconSizeMM) + ((rawAllergens.length - 1) * iconGapMM);

            let rowStartX = totalWidth <= availableWidth
              ? (docWidthMM - totalWidth) / 2
              : margin;

            let iconX = rowStartX;
            let iconY = currentY;

            rawAllergens.forEach((aKey) => {
              if (iconX + iconSizeMM > docWidthMM - margin + 0.01 && iconX > margin) {
                // Wrap to next line if row overflows
                iconX = margin;
                iconY += iconSizeMM + iconGapMM;
              }
              try {
                const iconDataUrl = getAllergenIconDataUrl(aKey, iconPixelRes);
                if (iconDataUrl) {
                  doc.addImage(iconDataUrl, "PNG", iconX, iconY, iconSizeMM, iconSizeMM);
                }
              } catch (err) {
                console.error("Error drawing allergen icon in jsPDF:", err);
              }
              iconX += iconSizeMM + iconGapMM;
            });

            currentY = iconY + iconSizeMM + gapLarge;
          } else {
            // Render textual allergen list
            doc.setFont("helvetica", "bold");
            doc.setFontSize(generalFontSize);
            doc.setTextColor(185, 28, 28); // Alert red tone for allergens

            const allergenNames = Array.isArray(translatedData?.allergens) && translatedData.allergens.length > 0
              ? translatedData.allergens.join(", ")
              : rawAllergens.map(a => t(`allergens.list.${a}`) || a).join(", ");
            const allergenPrefix = trLabels.allergensPrefix || t("allergens.prefix_label") || "Alérgenos: ";
            const allergenText = `${allergenPrefix}${allergenNames}`;
            const splitAllergens = doc.splitTextToSize(allergenText, availableWidth);

            doc.text(splitAllergens, docWidthMM / 2, currentY + generalBaselineOffset, { align: "center", maxWidth: availableWidth });
            currentY += (splitAllergens.length * generalLineHeightMM) + gapMedium;
            doc.setTextColor(30, 41, 59);
          }
        }
        break;
      }

      case "ingredientsList": {
        doc.setFontSize(generalFontSize);
        const isParagraph = config.ingredientOptions?.format === "paragraph";
        const ingredientsHeading = trLabels.ingredients || t("modals.ingredients") || "Ingredientes";

        if (targetRecipe.useCustomLabelIngredients && targetRecipe.customLabelIngredients && targetRecipe.customLabelIngredients.trim()) {
          if (config.ingredientOptions?.showLabel !== false) {
            doc.setFont("helvetica", "bold");
            doc.text(`${ingredientsHeading}:`, margin, currentY + generalBaselineOffset);
            currentY += generalLineHeightMM;
          }
          doc.setFont("helvetica", "normal");

          const customText = (translatedData?.customLabelIngredients || targetRecipe.customLabelIngredients).trim();
          const splitText = doc.splitTextToSize(customText, availableWidth);
          doc.text(splitText, margin, currentY + generalBaselineOffset, { maxWidth: availableWidth, align: "left" });
          currentY += (splitText.length * generalLineHeightMM) + gapMedium;
        } else if (elaboration?.ingredients && elaboration.ingredients.length > 0) {
          if (config.ingredientOptions?.showLabel !== false) {
            doc.setFont("helvetica", "bold");
            doc.text(`${ingredientsHeading}:`, margin, currentY + generalBaselineOffset);
            currentY += generalLineHeightMM;
          }
          doc.setFont("helvetica", "normal");

          let paragraphParts = [];
          const seen = new Set();

          elaboration.ingredients.forEach((ing, ingIdx) => {
            let displayName = ing.name;
            if (targetRecipe?.ingredients) {
              const recipeIng = targetRecipe.ingredients.find(ri => 
                ri.name?.trim().toLowerCase() === ing.name?.trim().toLowerCase()
              );
              if (recipeIng?.expandItem && recipeIng?.expandedText) {
                displayName = recipeIng.expandedText;
              }
            }
            if (Array.isArray(translatedData?.ingredients) && translatedData.ingredients[ingIdx]) {
              displayName = translatedData.ingredients[ingIdx];
            }

            if (!config.ingredientOptions?.showLote && !config.ingredientOptions?.showAmount) {
              const cleanKey = displayName.trim().toLowerCase();
              if (seen.has(cleanKey)) return;
              seen.add(cleanKey);
            }

            let ingText = isParagraph ? displayName : `- ${displayName}`;
            if (config.ingredientOptions?.showLote && ing.lote) ingText += ` (${ing.lote})`;
            if (config.ingredientOptions?.showAmount) {
              ingText += isParagraph ? ` (${ing.realAmount}${ing.unit})` : `: ${ing.realAmount} ${ing.unit}`;
            }

            if (isParagraph) {
              paragraphParts.push(ingText);
            } else {
              const split = doc.splitTextToSize(ingText, availableWidth);
              doc.text(split, margin, currentY + generalBaselineOffset, { align: "left" });
              currentY += (split.length * generalLineHeightMM);
            }
          });

          if (isParagraph && paragraphParts.length > 0) {
            const fullParagraph = paragraphParts.join(", ") + ".";
            const splitP = doc.splitTextToSize(fullParagraph, availableWidth);
            doc.text(splitP, margin, currentY + generalBaselineOffset, { maxWidth: availableWidth, align: "justify" });
            currentY += (splitP.length * generalLineHeightMM) + gapMedium;
          } else {
            currentY += gapMedium;
          }
        }
        break;
      }

      case "elaborationDate": {
        if (elaboration?.date) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          const dateStr = formatDateTimeDDMMYYYY(elaboration.date);
          const line = `${trLabels.date || t("traceability_form.label_date") || "Fecha"}: ${dateStr}`;
          doc.text(line, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM + gapSmall;
        }
        break;
      }

      case "expirationDate": {
        const expDate = elaboration?.expirationDate || (isPreview ? new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() : null);
        if (expDate) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          const dateStr = formatDateDDMMYYYY(expDate);
          const line = `${trLabels.expiration || t("traceability_form.label_expiration") || t("vitrina_labels.element_expiration_date") || "Caducidad"}: ${dateStr}`;
          doc.text(line, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM + gapSmall;
        }
        break;
      }

      case "lote": {
        if (elaboration?.name) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          const line = `${trLabels.lote || t("dashboard.lote") || "Lote"}: ${elaboration.name}`;
          doc.text(line, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM + gapSmall;
        }
        break;
      }

      case "elaborationInstructions": {
        const elabText = translatedData?.elaborationInstructions !== undefined ? translatedData.elaborationInstructions : targetRecipe?.elaborationInstructions;
        if (elabText && elabText.trim()) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          doc.text(`${trLabels.elaboration || t("recipes.elaboration_tab") || "Elaboración"}:`, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM;
          doc.setFont("helvetica", "normal");
          const split = doc.splitTextToSize(elabText.trim(), availableWidth);
          doc.text(split, margin, currentY + generalBaselineOffset, { maxWidth: availableWidth });
          currentY += (split.length * generalLineHeightMM) + gapMedium;
        }
        break;
      }

      case "conservationInstructions": {
        const consText = translatedData?.conservationInstructions !== undefined ? translatedData.conservationInstructions : targetRecipe?.conservationInstructions;
        if (consText && consText.trim()) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          doc.text(`${trLabels.conservation || t("recipes.conservation_label") || "Conservación"}:`, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM;
          doc.setFont("helvetica", "normal");
          const split = doc.splitTextToSize(consText.trim(), availableWidth);
          doc.text(split, margin, currentY + generalBaselineOffset, { maxWidth: availableWidth });
          currentY += (split.length * generalLineHeightMM) + gapMedium;
        }
        break;
      }

      case "elaborationNotes": {
        const notesText = translatedData?.elaborationNotes !== undefined ? translatedData.elaborationNotes : elaboration?.extraInfo;
        if (notesText && notesText.trim()) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          doc.text(`${trLabels.notes || t("traceability_form.elaboration_notes") || "Notas"}:`, margin, currentY + generalBaselineOffset);
          currentY += generalLineHeightMM;
          doc.setFont("helvetica", "normal");
          const split = doc.splitTextToSize(notesText.trim(), availableWidth);
          doc.text(split, margin, currentY + generalBaselineOffset, { maxWidth: availableWidth });
          currentY += (split.length * generalLineHeightMM) + gapMedium;
        }
        break;
      }

      case "healthRegistry": {
        const hrVal = config.healthRegistry || config.sanitaryRegister || profile?.healthRegistry || profile?.rgs || (isPreview ? "R.S. 26.01234/B" : "");
        if (hrVal && String(hrVal).trim()) {
          doc.setFont("helvetica", "bold");
          doc.setFontSize(generalFontSize);
          doc.setTextColor(30, 41, 59);

          const hrLabel = trLabels.healthRegistry || t("vitrina_labels.element_health_registry") || t("modals.labels_health_registry") || "Registro sanitario";
          const lineText = `${hrLabel}: ${String(hrVal).trim()}`;
          const splitHR = doc.splitTextToSize(lineText, availableWidth);
          doc.text(splitHR, margin, currentY + generalBaselineOffset);
          currentY += (splitHR.length * generalLineHeightMM) + gapSmall;
        }
        break;
      }

      default:
        break;
    }
  });

  if (isPreview) {
    return doc.output("blob");
  }

  const langSuffix = targetLanguage && targetLanguage !== "none" ? `_${targetLanguage.toUpperCase()}` : "";
  doc.save(`Etiqueta_Vitrina_${elaboration?.name || "elaboracion"}${langSuffix}.pdf`);
  return doc;
}
