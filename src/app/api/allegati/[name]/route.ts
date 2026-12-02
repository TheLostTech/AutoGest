// Allegato della pratica. Contiene dati personali: lo vede solo chi ha una sessione valida nell'azienda
// che lo ha caricato (l'azienda viene dalla sessione, mai dall'indirizzo: un'altra azienda non trova il file).
// Le foto (.jpg) sono documenti d'identità e codici fiscali di chi consegna: le vede e le toglie solo l'ufficio.
import { readFile, unlink } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { accessoDaRichiesta, soloRuoli } from "@/lib/accesso/server";
import { altroSito } from "@/lib/collegamenti-server";
import { cartellaAllegatiAzienda } from "@/lib/server-data";

// Solo nomi generati dal server: niente percorsi verso altre cartelle
const NOME = /^[a-z0-9]+\.(pdf|jpg)$/;
const TIPO = { pdf: "application/pdf", jpg: "image/jpeg" } as const;

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  await connection();
  if (altroSito(req) || req.headers.get("sec-fetch-site") === "cross-site") return new Response("Richiesta non consentita", { status: 403 });
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  const { name } = await params;
  const m = name.match(NOME);
  if (!m) return new Response("Allegato non trovato", { status: 404 });
  const est = m[1] as keyof typeof TIPO;
  if (est === "jpg") {
    const vietato = soloRuoli(acc, "accettazione", "responsabile");
    if (vietato) return vietato;
  }
  const bytes = await readFile(path.join(cartellaAllegatiAzienda(acc.azienda.id), name)).catch(() => undefined);
  if (!bytes) return new Response("Allegato non trovato", { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": TIPO[est],
      "Content-Disposition": `inline; filename="${name}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

// Togliere la foto di un documento (rifatta o non più necessaria): il file sparisce dal server, non resta una copia orfana.
// I PDF della pratica (CRD, ricevute) non si cancellano.
export async function DELETE(req: Request, { params }: { params: Promise<{ name: string }> }) {
  await connection();
  if (!req.headers.get("origin") || altroSito(req)) return Response.json({ error: "Richiesta non consentita" }, { status: 403 });
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  const vietato = soloRuoli(acc, "accettazione", "responsabile");
  if (vietato) return vietato;
  const { name } = await params;
  if (!NOME.test(name) || !name.endsWith(".jpg")) return Response.json({ error: "Si possono togliere solo le foto dei documenti" }, { status: 400 });
  await unlink(path.join(cartellaAllegatiAzienda(acc.azienda.id), name)).catch(() => undefined);
  return Response.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
