/**
 * Renders a crisp, print-ready graphical chart (donut chart + legend + proportional bar)
 * of the liquid vs solid percentage onto an offscreen canvas and returns a PNG data URL
 * for embedding in recipe technical sheet PDFs.
 */
export function renderLiquidSolidChartDataUrl(
  liquidPct,
  solidPct,
  {
    liquidLabel = "Líquidos",
    solidLabel = "Sólidos",
    title = "Proporción de líquidos y sólidos",
  } = {}
) {
  if (typeof document === "undefined") return null;

  const safeLiquid = Math.max(0, Math.min(100, Number(liquidPct) || 0));
  const safeSolid = Math.max(0, Math.min(100, Number(solidPct) || 0));

  // High resolution canvas (2x for crisp PDF rendering)
  const width = 960;
  const height = 320;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Background card
  ctx.fillStyle = "#f8fafc";
  ctx.fillRect(0, 0, width, height);

  // Subtle card border
  ctx.strokeStyle = "#e2e8f0";
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, width - 2, height - 2);

  // Colors
  const liquidColor = "#0284c7"; // Sky-600 blue
  const solidColor = "#426216"; // QuickTrace corporate green
  const darkText = "#0f172a";
  const mutedText = "#64748b";

  // Left: Donut chart
  const cx = 170;
  const cy = 160;
  const outerR = 112;
  const innerR = 64;
  const startAngle = -Math.PI / 2;
  const liquidAngle = (safeLiquid / 100) * Math.PI * 2;

  // Solid arc (full circle background first so rounding never leaves a gap)
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fillStyle = solidColor;
  ctx.fill();

  // Liquid slice
  if (safeLiquid > 0) {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, startAngle, startAngle + liquidAngle);
    ctx.closePath();
    ctx.fillStyle = liquidColor;
    ctx.fill();
  }

  // White inner cutout for donut style
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = "#f8fafc";
  ctx.fill();

  // Center text inside donut
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = darkText;
  ctx.font = "bold 26px Helvetica, Arial, sans-serif";
  const dominantVal = safeLiquid >= safeSolid ? safeLiquid : safeSolid;
  const dominantLbl = safeLiquid >= safeSolid ? liquidLabel : solidLabel;
  ctx.fillText(`${dominantVal.toFixed(1)}%`, cx, cy - 10);
  ctx.fillStyle = mutedText;
  ctx.font = "bold 15px Helvetica, Arial, sans-serif";
  ctx.fillText(dominantLbl, cx, cy + 16);

  // Right side: Title, Legend cards, and Proportional Stacked Bar
  const rightX = 335;
  const rightWidth = width - rightX - 40;

  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillStyle = darkText;
  ctx.font = "bold 22px Helvetica, Arial, sans-serif";
  ctx.fillText(title, rightX, 34);

  // Stacked horizontal progress bar
  const barY = 82;
  const barH = 38;
  const liquidBarW = Math.round((safeLiquid / 100) * rightWidth);
  const solidBarW = rightWidth - liquidBarW;

  // Bar background
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(rightX, barY, rightWidth, barH);

  if (liquidBarW > 0) {
    ctx.fillStyle = liquidColor;
    ctx.fillRect(rightX, barY, liquidBarW, barH);
  }
  if (solidBarW > 0) {
    ctx.fillStyle = solidColor;
    ctx.fillRect(rightX + liquidBarW, barY, solidBarW, barH);
  }

  // Inline white percentages inside bar if segment is wide enough
  ctx.font = "bold 18px Helvetica, Arial, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffffff";
  if (liquidBarW >= 85) {
    ctx.textAlign = "center";
    ctx.fillText(`${safeLiquid.toFixed(1)}%`, rightX + liquidBarW / 2, barY + barH / 2);
  }
  if (solidBarW >= 85) {
    ctx.textAlign = "center";
    ctx.fillText(`${safeSolid.toFixed(1)}%`, rightX + liquidBarW + solidBarW / 2, barY + barH / 2);
  }

  // Two legend boxes below bar
  const boxY = 148;
  const boxGap = 24;
  const boxW = (rightWidth - boxGap) / 2;
  const boxH = 128;

  const drawStatBox = (x, color, bgTint, borderTint, label, pct) => {
    ctx.fillStyle = bgTint;
    ctx.fillRect(x, boxY, boxW, boxH);
    ctx.strokeStyle = borderTint;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, boxY, boxW, boxH);

    // Color dot
    ctx.beginPath();
    ctx.arc(x + 26, boxY + 34, 10, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();

    // Label
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = darkText;
    ctx.font = "bold 20px Helvetica, Arial, sans-serif";
    ctx.fillText(label, x + 46, boxY + 34);

    // Big percentage
    ctx.fillStyle = color;
    ctx.font = "bold 40px Helvetica, Arial, sans-serif";
    ctx.fillText(`${pct.toFixed(1)} %`, x + 20, boxY + 88);
  };

  drawStatBox(rightX, liquidColor, "#f0f9ff", "#bae6fd", liquidLabel, safeLiquid);
  drawStatBox(rightX + boxW + boxGap, solidColor, "#f7fee7", "#bef264", solidLabel, safeSolid);

  return canvas.toDataURL("image/png");
}
