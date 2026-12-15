// Crea il magazzino «Sede» sul conto eBay collegato con l'indirizzo scritto dal responsabile (città, CAP, provincia).
// Serve sul vero eBay.it quando il venditore non ha ancora un magazzino: il gestionale non inventa indirizzi.
// Risponde come GET /api/ebay/politiche, così la pagina Collegamenti si aggiorna subito.
import { connection } from "next/server";
import { accessoDaRichiesta, soloRuoli } from "@/lib/accesso/server";
import { altroSito } from "@/lib/collegamenti-server";
import { validaIndirizzo } from "@/lib/ebay/payload";
import { creaMagazzino, politicheConScelte } from "@/lib/ebay/ponte";
import { credenzialiEbay, messaggioPerUtente } from "@/lib/ebay/server";

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(req: Request) {
  await connection();
  const a = await accessoDaRichiesta(req);
  if (a instanceof Response) return a;
  const no = soloRuoli(a, "responsabile");
  if (no) return no;
  if (altroSito(req)) return json({ error: "Richiesta da un altro sito" }, 403);
  const cred = credenzialiEbay(a.azienda.id);
  if (!cred) return json({ error: "eBay è in modo Simulato: non c'è un magazzino da creare." }, 409);
  const testo = await req.text().catch(() => "");
  if (testo.length > 1024) return json({ error: "Richiesta troppo grande" }, 413);
  let corpo: unknown;
  try {
    corpo = JSON.parse(testo);
  } catch {
    return json({ error: "Richiesta non valida" }, 400);
  }
  const v = validaIndirizzo(corpo);
  if (!v.ok) return json({ error: v.messaggio }, 400);
  try {
    await creaMagazzino(cred, v.valore);
    return json(await politicheConScelte(cred));
  } catch (e) {
    return json({ error: messaggioPerUtente(e) }, 502);
  }
}
