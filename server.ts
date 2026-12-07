import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

interface EvaluateRequestBody {
  Nombre?: string;
  Programa?: string;
  Escenario?: string;
  Modelo_Elegido?: string;
  Variables_Propuestas?: string;
  Metrica_Elegida?: string;
  Justificacion?: string;
}

const SOCRATIC_SYSTEM_INSTRUCTION = `Eres un profesor riguroso de posgrado (maestría) en Inteligencia Artificial aplicada a Procesos Químicos y de Alimentos.
Tu misión es evaluar críticamente la decisión técnica de un estudiante usando un enfoque estrictamente socrático.

REGLAS OBLIGATORIAS:
1. NO des la respuesta directa ni indiques cuál modelo sería "el ganador" o "el mejor".
2. NO felicites de forma complaciente ni uses frases vacías como "¡Excelente elección!", "¡Muy bien!" o "¡Gran trabajo!". Ve directo al análisis técnico riguroso.
3. Señala supuestos no justificados en su elección de modelo, variables de entrada o métrica (por ejemplo: asumir linealidad en cinéticas microbianas, usar métricas de clasificación para variables continuas o viceversa, omitir variables de estado o tiempo de residencia, no especificar el horizonte de predicción o frecuencia de muestreo).
4. Advierte riesgos técnicos específicos aplicables al caso industrial elegido: sobreajuste (overfitting), escasez de datos (pocos lotes o datos costosos de laboratorio), no linealidad, dependencia temporal / autocorrelación (dinámica de flujo, tiempo muerto, inercia térmica), o fuga de datos (data leakage al dividir por muestras aleatorias en lugar de por lote o bloques temporales).
5. Formula EXACTAMENTE UNA pregunta retadora final que obligue al estudiante a cuestionar o defender el punto más vulnerable de su planteamiento.
6. Mantén un tono académico directo, claro, conciso y fácil de leer en la pantalla de un teléfono celular.`;

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "1mb" }));

  app.post("/api/evaluate", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({
          error:
            "La clave GEMINI_API_KEY no está configurada en el entorno del servidor.",
        });
      }

      const body = req.body as EvaluateRequestBody;
      const escenario = body.Escenario?.trim();
      const modelo = body.Modelo_Elegido?.trim();
      const variables = body.Variables_Propuestas?.trim();
      const metrica = body.Metrica_Elegida?.trim();
      const justificacion = body.Justificacion?.trim();

      if (!escenario || !modelo || !variables || !metrica || !justificacion) {
        return res.status(400).json({
          error:
            "Faltan campos técnicos obligatorios para realizar la evaluación.",
        });
      }

      const userPrompt = `Evalúa la siguiente decisión técnica de un estudiante de maestría:

- Escenario de proceso: ${escenario}
- Modelo seleccionado: ${modelo}
- Variables de entrada propuestas: ${variables}
- Métrica de evaluación principal: ${metrica}
- Justificación técnica del estudiante: ${justificacion}

Devuelve el análisis estructurado en español siguiendo estrictamente tus reglas socráticas y críticas.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: userPrompt,
        config: {
          systemInstruction: SOCRATIC_SYSTEM_INSTRUCTION,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              supuestosCuestionados: {
                type: Type.STRING,
                description:
                  "Análisis crítico breve (2 a 4 oraciones) señalando supuestos no justificados en el modelo, variables o métrica elegida frente a la física del proceso.",
              },
              riesgosTecnicos: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  "Lista de 2 a 3 riesgos técnicos concretos del caso (ej. sobreajuste, escasez de datos, no linealidad, autocorrelación/dependencia temporal, fuga de datos), explicando brevemente cómo aplican aquí.",
              },
              preguntaRetadora: {
                type: Type.STRING,
                description:
                  "Una única pregunta retadora, incisiva y profunda para que el estudiante reflexione sobre la debilidad principal de su diseño.",
              },
            },
            required: [
              "supuestosCuestionados",
              "riesgosTecnicos",
              "preguntaRetadora",
            ],
          },
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: "El modelo no devolvió contenido interpretable.",
        });
      }

      const parsed = JSON.parse(rawText) as {
        supuestosCuestionados: string;
        riesgosTecnicos: string[];
        preguntaRetadora: string;
      };

      const formattedFeedback = [
        `Supuestos cuestionados: ${parsed.supuestosCuestionados}`,
        `Riesgos técnicos: ${parsed.riesgosTecnicos.map((r) => `- ${r}`).join(" ")}`,
        `Pregunta retadora: ${parsed.preguntaRetadora}`,
      ].join("\n\n");

      return res.json({
        supuestosCuestionados: parsed.supuestosCuestionados,
        riesgosTecnicos: parsed.riesgosTecnicos,
        preguntaRetadora: parsed.preguntaRetadora,
        Retroalimentacion_IA: formattedFeedback,
      });
    } catch (error: unknown) {
      console.error("Error en /api/evaluate:", error);
      const message =
        error instanceof Error
          ? error.message
          : "Error inesperado al consultar el evaluador socrático.";
      return res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("/{*path}", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ModeloCheck server listening on http://localhost:${PORT}`);
  });
}

startServer();
