// Google Gemini: legge targa, marca, modello e colore dalla foto del veicolo. Solo server: la chiave non va al browser.
// La chiave è dell'azienda (Impostazioni → Collegamenti → Google Gemini), cifrata come le altre.
// Documentazione: https://ai.google.dev/api/generate-content
import { leggiValori } from "@/lib/collegamenti-server";
import { ISTRUZIONI, pulisciLettura, SCHEMA, type LetturaAuto } from "@/lib/lettura-auto";

// Il modello più leggero tra quelli stabili aperti ai progetti nuovi
const MODELLO = "gemini-3.5-flash-lite";
const BASE = "https://generativelanguage.googleapis.com";

export class ErroreGemini extends Error {
  readonly status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.status = status;
  }
}

/** Chiave dell'azienda; undefined = non collegato. */
export async function chiaveGemini(aziendaId: string): Promise<string | undefined> {
  const v = await leggiValori(aziendaId, "gemini").catch(() => {
    throw new ErroreGemini("Il file dei collegamenti non si legge: avvisa l'assistenza.", 500);
  });
  return (typeof v.chiave === "string" && v.chiave.trim()) || undefined;
}

interface Risposta {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  error?: { status?: string; details?: { reason?: string }[] };
}

export async function leggiAuto(chiave: string, jpegBase64: string): Promise<LetturaAuto> {
  let res: Response;
  try {
    // GEMINI_URL serve solo per le prove con un server finto
    res = await fetch(`${process.env.GEMINI_URL || BASE}/v1beta/models/${MODELLO}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": chiave },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: ISTRUZIONI }] },
        contents: [{ role: "user", parts: [{ inlineData: { mimeType: "image/jpeg", data: jpegBase64 } }, { text: "Compila i campi." }] }],
        generationConfig: { responseMimeType: "application/json", responseSchema: SCHEMA, thinkingConfig: { thinkingLevel: "MINIMAL" } },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new ErroreGemini("Gemini non risponde.");
  }
  const b = (await res.json().catch(() => ({}))) as Risposta;
  if (!res.ok) {
    if (res.status === 401 || res.status === 403 || b.error?.details?.some((d) => d.reason === "API_KEY_INVALID"))
      throw new ErroreGemini("Gemini rifiuta la chiave: controllala in Impostazioni → Collegamenti.");
    if (res.status === 402) throw new ErroreGemini("Credito Gemini esaurito.");
    if (res.status === 429) throw new ErroreGemini("Troppe foto in poco tempo per il piano Gemini.");
    console.error("Gemini", res.status, b.error?.status);
    throw new ErroreGemini("Lettura con Gemini non riuscita.");
  }
  const testo = b.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
  try {
    return pulisciLettura(JSON.parse(testo));
  } catch {
    throw new ErroreGemini("Gemini non ha saputo leggere la foto.");
  }
}
