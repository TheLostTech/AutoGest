// Fascicolo digitale della radiazione in un PDF unico, da caricare sul portale (circ. MIT-ACI 15356 §5.3: un PDF per veicolo).
// Si compone nel browser da allegati già nella pratica (pagineFascicolo in acquisizione.ts): le foto diventano pagine A4,
// il PDF del CRD si copia così com'è. Niente va a servizi esterni. pdf-lib si carica solo quando serve.
import { fetchAzienda } from "./accesso/azienda-client";
import { allegatoValido, type Pagina } from "./acquisizione";

const A4: [number, number] = [595.28, 841.89];
// Titolo di ogni pagina nel colore del testo secondario del gestionale (--ink-2, #454c55)
const INK_2 = [0x45 / 255, 0x4c / 255, 0x55 / 255] as const;
const MARGINE = 28;

export async function creaFascicoloPdf(pagine: Pagina[], titolo: string): Promise<Blob> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const out = await PDFDocument.create();
  out.setTitle(titolo);
  out.setCreator("Piazzale");
  const font = await out.embedFont(StandardFonts.Helvetica);
  for (const p of pagine) {
    if (!allegatoValido(p.url)) throw new Error(`${p.titolo}: indirizzo del file non valido`);
    const r = await fetchAzienda(p.url);
    if (!r.ok) throw new Error(`${p.titolo}: il file non si apre (${r.status})`);
    const bytes = new Uint8Array(await r.arrayBuffer());
    if (p.tipo === "pdf") {
      const src = await PDFDocument.load(bytes);
      for (const pg of await out.copyPages(src, src.getPageIndices())) out.addPage(pg);
      continue;
    }
    const img = await out.embedJpg(bytes);
    // Foto orizzontale su pagina orizzontale: la foto resta più grande e leggibile
    const [w, h] = img.width > img.height ? [A4[1], A4[0]] : A4;
    const pagina = out.addPage([w, h]);
    pagina.drawText(p.titolo, { x: MARGINE, y: h - MARGINE - 10, size: 10, font, color: rgb(...INK_2) });
    const spazio = { w: w - 2 * MARGINE, h: h - 2 * MARGINE - 22 };
    const scala = Math.min(spazio.w / img.width, spazio.h / img.height, 1.5);
    const dim = { w: img.width * scala, h: img.height * scala };
    pagina.drawImage(img, { x: (w - dim.w) / 2, y: MARGINE + (spazio.h - dim.h) / 2, width: dim.w, height: dim.h });
  }
  return new Blob([(await out.save()) as BlobPart], { type: "application/pdf" });
}
