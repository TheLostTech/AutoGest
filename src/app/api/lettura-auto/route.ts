// Nuovo ingresso: GET dice se Gemini è collegato, POST legge targa e modello dalla foto.
// La foto passa e basta: qui non si salva (la salva /api/foto).
import { connection } from "next/server";
import { accessoDaRichiesta, soloRuoli } from "@/lib/accesso/server";
import { altroSito, richiestaDellApp } from "@/lib/collegamenti-server";
import { credenzialiGemini, ErroreGemini, leggiAuto } from "@/lib/gemini-server";
import { MAX_FILE_BYTES, MESSAGGIO_TROPPO_GRANDE } from "@/lib/limiti-file";

const PREFIX = "data:image/jpeg;base64,";
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
const errore = (e: unknown) => {
  if (e instanceof ErroreGemini) return json({ error: e.message }, e.status);
  console.error("Lettura dell'auto non riuscita", e);
  return json({ error: "Lettura non riuscita." }, 500);
};

export async function GET(req: Request) {
  await connection();
  if (altroSito(req)) return json({ error: "Richiesta da un altro sito" }, 403);
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  try {
    return json({ collegato: !!(await credenzialiGemini(acc.azienda.id)) });
  } catch (e) {
    return errore(e);
  }
}

export async function POST(req: Request) {
  await connection();
  // Ogni lettura consuma la chiave dell'azienda: solo dall'app, solo da chi registra gli ingressi
  if (!richiestaDellApp(req)) return json({ error: "Richiesta da un altro sito" }, 403);
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  const vietato = soloRuoli(acc, "accettazione", "responsabile");
  if (vietato) return vietato;
  const { data } = ((await req.json().catch(() => null)) ?? {}) as { data?: unknown };
  if (typeof data !== "string" || !data.startsWith(PREFIX) || data.length === PREFIX.length) return json({ error: "Serve una foto JPEG" }, 400);
  if (data.length - PREFIX.length > Math.ceil((MAX_FILE_BYTES * 4) / 3) + 4) return json({ error: MESSAGGIO_TROPPO_GRANDE }, 413);
  try {
    const cred = await credenzialiGemini(acc.azienda.id);
    if (!cred) return json({ error: "Gemini non è collegato" }, 409);
    return json(await leggiAuto(cred, data.slice(PREFIX.length)));
  } catch (e) {
    return errore(e);
  }
}
