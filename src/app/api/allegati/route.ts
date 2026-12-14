// Allegati della pratica: PDF (es. ricevuta di avvenuta radiazione, CRD) e foto dei documenti di chi consegna
// (codice fiscale, documento d'identità, carta di circolazione) al posto delle fotocopie.
// Si salvano nel deposito dell'azienda della sessione (disco in locale, Supabase online), nel veicolo resta solo
// l'indirizzo. Contengono dati personali: li carica solo chi fa le pratiche.
import { randomBytes } from "node:crypto";
import { connection } from "next/server";
import { accessoDaRichiesta, soloRuoli } from "@/lib/accesso/server";
import { richiestaDellApp } from "@/lib/collegamenti-server";
import { rispostaModuloSpento } from "@/lib/moduli-server";
import { deposito } from "@/lib/deposito";
import { controllaDimensione, MAX_FILE_BYTES, MESSAGGIO_TROPPO_GRANDE } from "@/lib/limiti-file";

const TIPI = {
  pdf: { prefisso: "data:application/pdf;base64,", firma: (b: Buffer) => b.subarray(0, 4).toString() === "%PDF", errore: "Il file non è un PDF" },
  jpg: { prefisso: "data:image/jpeg;base64,", firma: (b: Buffer) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, errore: "La foto non è un JPEG" },
} as const;

export async function POST(req: Request) {
  await connection();
  if (!richiestaDellApp(req)) return Response.json({ error: "Richiesta non consentita" }, { status: 403 });
  const acc = await accessoDaRichiesta(req);
  if (acc instanceof Response) return acc;
  const vietato = soloRuoli(acc, "accettazione", "responsabile");
  if (vietato) return vietato;
  // Le ricevute sono della pratica, cioè del modulo Accettazione: spento, non si caricano nemmeno per vie traverse
  const spento = await rispostaModuloSpento(acc.azienda, "accettazione", "Accettazione");
  if (spento) return spento;
  const { data } = (await req.json().catch(() => ({}))) as { data?: unknown };
  const est = typeof data === "string" ? (Object.keys(TIPI) as (keyof typeof TIPI)[]).find((k) => data.startsWith(TIPI[k].prefisso)) : undefined;
  if (!est || typeof data !== "string") return Response.json({ error: "Serve un file PDF o una foto JPEG" }, { status: 400 });
  // L'azienda demo è aperta a tutti i visitatori della vetrina: lì le foto dei documenti d'identità non si salvano
  if (est === "jpg" && acc.azienda.demo) return Response.json({ error: "Nella demo le foto dei documenti non si salvano." }, { status: 403 });
  const prefisso = TIPI[est].prefisso;
  // Prima di decodificare: una stringa enorme non deve diventare un buffer enorme
  if (data.length - prefisso.length > Math.ceil((MAX_FILE_BYTES * 4) / 3) + 4) return Response.json({ error: MESSAGGIO_TROPPO_GRANDE }, { status: 413 });
  const bytes = Buffer.from(data.slice(prefisso.length), "base64");
  const dim = controllaDimensione(bytes.length);
  if (!dim.ok) return Response.json({ error: dim.messaggio }, { status: 413 });
  if (!TIPI[est].firma(bytes)) return Response.json({ error: TIPI[est].errore }, { status: 400 });
  const name = `${Date.now().toString(36)}${randomBytes(9).toString("hex")}.${est}`;
  await deposito().salvaFile(acc.azienda.id, "allegati", name, bytes);
  return Response.json({ url: `/api/allegati/${name}` }, { headers: { "Cache-Control": "no-store" } });
}
