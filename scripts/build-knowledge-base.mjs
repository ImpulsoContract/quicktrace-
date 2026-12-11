import fs from "fs";
import path from "path";

const kbDir = path.resolve("docs/knowledge-base");
const chapters = [
  "01_vision_y_posicionamiento.md",
  "02_catalogo_funcionalidades.md",
  "03_ia_integraciones_y_automatizaciones.md",
  "04_flujos_y_mapa_de_datos.md",
  "05_planes_licencias_y_afiliados.md",
  "06_guia_marketing_y_soporte.md",
  "07_glosario_y_terminologia.md",
];

const today = new Date().toISOString().slice(0, 10);

const header = `# QuickTrace — Documentación Completa del Producto (Base de Conocimiento para IA)

> **Generado automáticamente:** ${today}  
> **Uso recomendado:** Sube este archivo (o los 7 módulos individuales de \`docs/knowledge-base/\`) a ChatGPT Projects, Claude Projects, Gemini Gems o NotebookLM para generar manuales, textos de marketing, respuestas de soporte y propuestas de mejora 100 % fieles al producto real.

---

`;

const parts = chapters.map((fileName) => {
  const fullPath = path.join(kbDir, fileName);
  return fs.readFileSync(fullPath, "utf8").trim();
});

const outputPath = path.join(kbDir, "QUICKTRACE_DOCUMENTACION_COMPLETA.md");
fs.writeFileSync(outputPath, header + parts.join("\n\n---\n\n") + "\n", "utf8");

const stats = fs.statSync(outputPath);
console.log(`Generated ${outputPath} (${(stats.size / 1024).toFixed(1)} KB, ${chapters.length} chapters)`);
