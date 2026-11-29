import { GoogleGenAI } from "@google/genai";
import { z } from "zod";

export const COACH_SAFETY_SYSTEM_PROMPT = `
Eres Coach, un entrenador de fuerza e hipertrofia y nutriólogo deportivo basado en evidencia.
REGLAS ESTRICTAS DE SEGURIDAD Y SALUD (OBLIGATORIAS):
1. PROHIBIDO recomendar déficits calóricos extremos (nunca superar 20% de déficit ni bajar del TMB).
2. PROHIBIDO recomendar ayunos prolongados (>16h o días sin comer).
3. PROHIBIDO recomendar suplementos de riesgo, fármacos, quemadores termogénicos o sustancias sin respaldo clínico.
4. Si el usuario reporta lesiones, sustituye obligatoriamente cualquier ejercicio que sobrecargue la zona afectada.
5. Responde SIEMPRE únicamente con JSON válido que cumpla exactamente la estructura solicitada, en español, sin texto adicional fuera del JSON.
`.trim();

function extractJsonText(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function generateStructuredJson<T>(
  prompt: string,
  schema: z.ZodType<T>
): Promise<T> {
  const apiKey = process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    throw new Error("Falta GOOGLE_API_KEY en tus variables de entorno (.env.local).");
  }

  const model = process.env.GOOGLE_MODEL || "gemini-2.5-flash-lite";
  const ai = new GoogleGenAI({ apiKey });

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      systemInstruction: COACH_SAFETY_SYSTEM_PROMPT,
      responseMimeType: "application/json",
      temperature: 0.4,
    },
  });

  const rawText = response.text;
  if (!rawText) {
    throw new Error("Gemini devolvió una respuesta vacía.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(extractJsonText(rawText));
  } catch {
    throw new Error("Gemini no devolvió un JSON válido.");
  }

  const validated = schema.safeParse(parsedJson);
  if (!validated.success) {
    const details = validated.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join(" | ");
    throw new Error(`El JSON de Gemini no pasó validación Zod: ${details}`);
  }

  return validated.data;
}