import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function POST(req, { params }) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const recipeId = parseInt(params?.id, 10);
    if (!Number.isFinite(recipeId)) {
      return NextResponse.json({ error: "ID de receta no válido." }, { status: 400 });
    }

    const userRecord = await prisma.user.findUnique({
      where: { id: parseInt(session.user.id, 10) },
      select: { emailVerified: true, email: true, clientProfile: { select: { id: true, canManageRecipes: true } } },
    });

    if (session.user.role === "CLIENT") {
      if (userRecord && !userRecord.emailVerified) {
        return NextResponse.json(
          {
            error: "Debes verificar tu correo electrónico para generar el porcentaje de líquidos y sólidos con IA.",
            emailNotVerified: true,
            email: userRecord.email,
          },
          { status: 403 }
        );
      }

      if (!userRecord?.clientProfile?.canManageRecipes) {
        return NextResponse.json({ error: "No autorizado para gestionar recetas." }, { status: 403 });
      }
    }

    const recipe = await prisma.recipe.findUnique({
      where: { id: recipeId },
      include: { ingredients: { orderBy: [{ order: "asc" }, { id: "asc" }] } },
    });

    if (!recipe) {
      return NextResponse.json({ error: "Receta no encontrada." }, { status: 404 });
    }

    if (
      session.user.role === "CLIENT" &&
      recipe.clientProfileId !== userRecord?.clientProfile?.id
    ) {
      return NextResponse.json({ error: "Receta no encontrada." }, { status: 404 });
    }

    const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"]/g, "").trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar la variable de entorno GEMINI_API_KEY en el servidor." },
        { status: 500 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const rawIngredients =
      Array.isArray(body?.ingredients) && body.ingredients.length > 0
        ? body.ingredients
        : recipe.ingredients;

    const validIngredients = (rawIngredients || []).filter(
      (ing) => ing && ing.name && String(ing.name).trim() !== ""
    );

    if (validIngredients.length === 0) {
      return NextResponse.json(
        { error: "La receta debe tener al menos un ingrediente para calcular líquidos y sólidos." },
        { status: 400 }
      );
    }

    const recipeName = (body?.recipeName || recipe.name || "Receta").trim();
    const ingredientsSummary = validIngredients
      .map(
        (ing, idx) =>
          `${idx + 1}. ${String(ing.name).trim()}: ${ing.amount || "cantidad no especificada"} ${
            ing.unit || ""
          }${ing.expandedText ? ` (${ing.expandedText})` : ""}`
      )
      .join("\n");

    const promptText = `Eres un experto en tecnología de los alimentos y formulación culinaria.
Tu tarea es analizar la siguiente receta y calcular el PORCENTAJE DE LÍQUIDOS y el PORCENTAJE DE SÓLIDOS sobre el total de la fórmula (en base masa / gramos estimados).

Nombre de la receta: ${recipeName}
Ingredientes:
${ingredientsSummary}

Reglas metodológicas:
1. Clasifica cada ingrediente como "liquid" (fase líquida: agua, leche, nata líquida, caldos, aceites, vinos, licores, vinagres, zumos, salsas fluidas, huevos líquidos/batidos cuando actúan como fase líquida, etc.) o "solid" (fase sólida: carnes, pescados, verduras, frutas enteras, harinas, pan, cereales, legumbres, frutos secos, quesos, mantequilla sólida, azúcar, sal, especias, chocolate sólido, etc.).
2. Convierte todas las cantidades a una base común en gramos (estimatedGrams) usando densidades alimentarias realistas (ej. 1 ml agua/leche ≈ 1 g, 1 ml aceite ≈ 0,92 g, 1 huevo M ≈ 55 g, 1 cucharada ≈ 15 g, 1 pizca ≈ 1 g). Si un ingrediente no tiene cantidad, estima una proporción culinaria habitual razonable.
3. Calcula:
   - liquidPercentage = (suma gramos líquidos / suma gramos totales) * 100
   - solidPercentage = 100 - liquidPercentage
   Ambos valores redondeados a 1 decimal y sumando exactamente 100.0.
4. Redacta un "summary" muy breve en español (1-2 frases) explicando el equilibrio líquido/sólido de la receta.

Devuelve ÚNICA Y EXCLUSIVAMENTE un objeto JSON válido con esta estructura exacta:
{
  "liquidPercentage": 35.5,
  "solidPercentage": 64.5,
  "summary": "Explicación breve en español del equilibrio de líquidos y sólidos.",
  "items": [
    {
      "name": "Nombre del ingrediente",
      "amount": "Cantidad original",
      "unit": "Unidad original",
      "type": "liquid" | "solid",
      "estimatedGrams": 250
    }
  ]
}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: promptText }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Gemini API error in liquid-solid:", geminiRes.status, errText);
      return NextResponse.json(
        { error: "Error al comunicarse con la IA para calcular líquidos y sólidos." },
        { status: 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      return NextResponse.json(
        { error: "La IA no devolvió una respuesta válida." },
        { status: 502 }
      );
    }

    let parsed;
    try {
      const cleaned = rawText
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/, "");
      parsed = JSON.parse(cleaned);
    } catch (parseErr) {
      console.error("Failed to parse Gemini liquid-solid JSON:", parseErr, rawText);
      return NextResponse.json(
        { error: "Error al interpretar el resultado de la IA." },
        { status: 502 }
      );
    }

    let liquidPct = Number(parsed?.liquidPercentage);
    let solidPct = Number(parsed?.solidPercentage);

    if (!Number.isFinite(liquidPct) && Number.isFinite(solidPct)) {
      liquidPct = 100 - solidPct;
    } else if (!Number.isFinite(liquidPct) && !Number.isFinite(solidPct)) {
      return NextResponse.json(
        { error: "La IA no devolvió porcentajes numéricos válidos." },
        { status: 502 }
      );
    }

    liquidPct = Math.round(Math.max(0, Math.min(100, liquidPct)) * 10) / 10;
    solidPct = Math.round((100 - liquidPct) * 10) / 10;

    const cleanItems = Array.isArray(parsed?.items)
      ? parsed.items.map((it) => ({
          name: String(it?.name || "").trim(),
          amount: it?.amount !== undefined && it?.amount !== null ? String(it.amount) : "",
          unit: it?.unit !== undefined && it?.unit !== null ? String(it.unit) : "",
          type: String(it?.type || "").toLowerCase() === "liquid" ? "liquid" : "solid",
          estimatedGrams: Number.isFinite(Number(it?.estimatedGrams))
            ? Math.round(Number(it.estimatedGrams) * 10) / 10
            : null,
        }))
      : [];

    const breakdown = {
      summary: typeof parsed?.summary === "string" ? parsed.summary.trim() : "",
      items: cleanItems,
      generatedAt: new Date().toISOString(),
    };

    const updated = await prisma.recipe.update({
      where: { id: recipeId },
      data: {
        liquidPercentage: liquidPct,
        solidPercentage: solidPct,
        liquidSolidBreakdown: breakdown,
      },
      select: {
        id: true,
        liquidPercentage: true,
        solidPercentage: true,
        liquidSolidBreakdown: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error) {
    console.error("Error POST /api/client/recipes/[id]/liquid-solid:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
