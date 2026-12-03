import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LANGUAGE_MAP = {
  ca: "Catalán (Català)",
  en: "Inglés (English)",
  fr: "Francés (Français)",
  it: "Italiano (Italiano)",
  pt: "Portugués (Português)"
};

// Normalize typographic punctuation to Latin-1 safe characters for jsPDF Helvetica
function sanitizeForPdf(val) {
  if (typeof val === "string") {
    return val
      .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
      .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/\u2026/g, "...")
      .replace(/\u00A0/g, " ");
  }
  if (Array.isArray(val)) {
    return val.map(sanitizeForPdf);
  }
  if (val && typeof val === "object") {
    const out = {};
    for (const [k, v] of Object.entries(val)) {
      out[k] = sanitizeForPdf(v);
    }
    return out;
  }
  return val;
}

export async function POST(req) {
  const session = await getServerSession(authOptions);
  if (!session || !["CLIENT", "WORKER", "ADMIN"].includes(session.user.role)) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (session.user.role === "WORKER" && !session.user.permissions?.hasTraceability) {
    return NextResponse.json({ error: "No tienes permiso para acceder a trazabilidad" }, { status: 403 });
  }

  try {
    const apiKey = (process.env.GEMINI_API_KEY || "").replace(/['"]/g, "").trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta configurar la variable de entorno GEMINI_API_KEY en el servidor." },
        { status: 500 }
      );
    }

    const body = await req.json();
    const { targetLanguage, content } = body || {};

    const targetLangName = LANGUAGE_MAP[targetLanguage];
    if (!targetLangName) {
      return NextResponse.json({ error: "Idioma de traducción no válido." }, { status: 400 });
    }

    if (!content || typeof content !== "object") {
      return NextResponse.json({ error: "Contenido de la etiqueta requerido." }, { status: 400 });
    }

    const promptText = `Eres un traductor profesional especializado en etiquetado alimentario y gastronomía conforme a la normativa europea (Reglamento UE 1169/2011).

Tu tarea es traducir con precisión y naturalidad al idioma "${targetLangName}" TODOS los textos del siguiente objeto JSON que corresponden al contenido de una etiqueta de producto alimentario.

Reglas estrictas:
1. Devuelve ÚNICA Y EXCLUSIVAMENTE un objeto JSON válido con EXACTAMENTE la misma estructura y claves que el JSON de entrada.
2. Mantén exactamente la misma longitud y el mismo orden en los arrays "ingredients" y "allergens".
3. Si un campo de texto está vacío (""), devuélvelo vacío ("").
4. En el objeto "labels", traduce cada etiqueta manteniendo saltos de línea ("\\n") y espacios/dos puntos finales si los hubiera (por ejemplo, si termina en ": ", mantén ": ").
5. Conserva intactos números, porcentajes, códigos de lote, temperaturas, gramos/unidades numéricas y abreviaturas técnicas universales (kcal, kJ, g, kg, ml, ºC, etc.).
6. Utiliza comillas simples rectas (') y guiones estándar (-), evitando símbolos tipográficos especiales que puedan fallar en PDFs estándar.

JSON de entrada a traducir:
${JSON.stringify(content, null, 2)}`;

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const geminiBody = {
      contents: [
        {
          parts: [{ text: promptText }]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1
      }
    };

    const geminiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(geminiBody)
    });

    if (!geminiRes.ok) {
      const errText = await geminiRes.text();
      console.error("Gemini API error in label translation:", geminiRes.status, errText);
      return NextResponse.json(
        { error: "Error al comunicarse con el servicio de traducción de IA." },
        { status: 502 }
      );
    }

    const geminiJson = await geminiRes.json();
    const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!rawText) {
      return NextResponse.json(
        { error: "La IA no devolvió una respuesta válida para la traducción." },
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
      console.error("Error parsing Gemini translation JSON:", parseErr, rawText);
      return NextResponse.json(
        { error: "Error al interpretar la traducción generada por la IA." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      targetLanguage,
      translated: sanitizeForPdf(parsed)
    });
  } catch (error) {
    console.error("Error POST /api/client/labels/translate:", error);
    return NextResponse.json(
      { error: "Error interno del servidor", details: error.message },
      { status: 500 }
    );
  }
}
