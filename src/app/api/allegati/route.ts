// Allegati della pratica: PDF (es. ricevuta di avvenuta radiazione) e foto dei documenti di chi consegna
// (codice fiscale, documento d'identità, carta di circolazione) al posto delle fotocopie.
// Si salvano nella cartella dell'azienda della sessione, nel veicolo resta solo l'indirizzo.
// Contengono dati personali: li carica solo chi fa le pratiche.
import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { accessoDaRichiesta, soloRuoli } from "@/lib/accesso/server";
import { richiestaDellApp } from "@/lib/collegamenti-server";
import { moduloAttivoSulServer } from "@/lib/moduli-server";
import { cartellaAllegatiAzienda } from "@/lib/server-data";

const TIPI = {
  pdf: { prefisso: "data:application/pdf;base64,", firma: (b: Buffer) => b.subarray(0, 4).toString() === "%PDF", errore: "Il file non è un PDF" },
  jpg: { prefisso: "data:image/jpeg;base64,", firma: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, errore: "La foto non è un JPEG" },
} as const;
const MAX_BYTES = 8 * 1024 * 1024;

export async function POST(req: Request) {
  await connection();
  if (!richiestaDellApp(req)) return Response.json({ error: "Richiesta non consentita" }, { status: 403 });
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  const vietato = soloRuoli(acc, "accettazione", "responsabile");
  if (vietato) return vietato;
  // Le ricevute sono della pratica, cioè del modulo Accettazione: spento, non si caricano nemmeno per vie traverse
  if (!(await moduloAttivoSulServer(acc.azienda.id, "accettazione"))) return Response.json({ error: "Il modulo Accettazione non è attivo" }, { status: 403 });
  const { data } = (await req.json().catch(() => ({}))) as { data?: unknown };
  const est = typeof data === "string" ? (Object.keys(TIPI) as (keyof typeof TIPI)[]).find((k) => data.startsWith(TIPI[k].prefisso)) : undefined;
  if (!est || typeof data !== "string") return Response.json({ error: "Serve un file PDF o una foto JPEG" }, { status: 400 });
  // L'azienda demo è aperta a tutti i visitatori della vetrina: lì le foto dei documenti d'identità non si salvano
  if (est === "jpg" && acc.azienda.demo) return Response.json({ error: "Nella demo le foto dei documenti non si salvano." }, { status: 403 });
  const bytes = Buffer.from(data.slice(TIPI[est].prefisso.length), "base64");
  if (bytes.length === 0 || bytes.length > MAX_BYTES) return Response.json({ error: "File vuoto o più grande di 8 MB" }, { status: 413 });
  if (!TIPI[est].firma(bytes)) return Response.json({ error: TIPI[est].errore }, { status: 400 });
  const name = `${Date.now().toString(36)}${randomBytes(9).toString("hex")}.${est}`;
  const dir = cartellaAllegatiAzienda(acc.azienda.id);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), bytes, { mode: 0o600 });
  return Response.json({ url: `/api/allegati/${name}` }, { headers: { "Cache-Control": "no-store" } });
}
