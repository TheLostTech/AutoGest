// Lettura delle foto dei documenti SUL TELEFONO (o sul computer): nessuna foto va a servizi esterni.
// - Codice a barre (tessera sanitaria, tesserino del codice fiscale): lettore del browser o ZXing in WebAssembly,
//   come in Scansione.
// - Testo e fascia MRZ: Tesseract in WebAssembly, servito dal gestionale da /tesseract (copiato da
//   scripts/copia-lettori.mjs). La prima volta il telefono scarica circa 5 MB, poi li tiene in memoria.
// I risultati sono proposte: la pratica li fa confermare all'operatore (documenti-identita.ts).
import { cfDaTesto, leggiMrz, leggiTestoDocumento, type LetturaMrz, type LetturaTesto } from "./documenti-identita";
import { concorda, leggiLibretto, letturaSicura, targaNelTesto, telaioNelTesto, type LetturaLibretto } from "./libretto";
import { senzaSfondo } from "./pulisci-foto";
import type { CosaFoto } from "./types";

export interface LetturaFoto {
  cf?: string; // dal codice a barre
  mrz?: LetturaMrz;
  testo?: LetturaTesto;
  libretto?: LetturaLibretto; // carta di circolazione: codice motore (P.5), telaio, dati tecnici
  targa?: string; // foto della targa
  proprieta?: { cf?: string; targa?: string; telaio?: string }; // certificato di proprietà: intestatario e veicolo
}

type Avanzamento = (messaggio: string) => void;

// ——— Immagine ———

async function caricaImmagine(file: Blob, max: number): Promise<HTMLCanvasElement> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => ko(new Error("Foto non leggibile"));
      i.src = url;
    });
    const scala = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scala);
    c.height = Math.round(img.naturalHeight * scala);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function ritaglia(src: HTMLCanvasElement, x: number, y: number, w: number, h: number, larghezza: number) {
  const scala = larghezza / w;
  const c = document.createElement("canvas");
  c.width = Math.round(w * scala);
  c.height = Math.round(h * scala);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.filter = "grayscale(1) contrast(1.4)";
  g.drawImage(src, x, y, w, h, 0, 0, c.width, c.height);
  return c;
}

/** Foto del libretto in nero su bianco, senza la trama del fondo, alla misura giusta per il lettore (2600 px). */
function sfondoTolto(src: HTMLCanvasElement, leviga: number, soglia: number) {
  const scala = 2600 / Math.max(src.width, src.height);
  const c = document.createElement("canvas");
  c.width = Math.round(src.width * scala);
  c.height = Math.round(src.height * scala);
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  const dati = g.getImageData(0, 0, c.width, c.height);
  const px = dati.data;
  const grigi = new Uint8Array(c.width * c.height);
  for (let i = 0; i < grigi.length; i++) grigi[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  const puliti = senzaSfondo(grigi, c.width, c.height, leviga, soglia);
  for (let i = 0; i < puliti.length; i++) px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = puliti[i];
  g.putImageData(dati, 0, 0);
  return c;
}

function ruota(src: HTMLCanvasElement) {
  const c = document.createElement("canvas");
  c.width = src.height;
  c.height = src.width;
  const g = c.getContext("2d")!;
  g.translate(c.width / 2, c.height / 2);
  g.rotate(Math.PI / 2);
  g.drawImage(src, -src.width / 2, -src.height / 2);
  return c;
}

// ——— Codici a barre ———

type Rilevatore = { detect: (src: HTMLCanvasElement) => Promise<{ rawValue: string }[]> };
type ClasseRilevatore = { new (o: { formats: string[] }): Rilevatore; getSupportedFormats?: () => Promise<string[]> };
const FORMATI = ["code_39", "code_128", "pdf417", "qr_code", "data_matrix"];
let rilevatore: Promise<Rilevatore> | undefined;

function lettoreCodici() {
  rilevatore ??= (async () => {
    const Nativo = (window as unknown as { BarcodeDetector?: ClasseRilevatore }).BarcodeDetector;
    if (Nativo) {
      try {
        const f = (await Nativo.getSupportedFormats?.()) ?? [];
        const ok = FORMATI.filter((x) => f.includes(x));
        if (ok.includes("code_39")) return new Nativo({ formats: ok });
      } catch {}
    }
    const mod = await import("barcode-detector/ponyfill");
    mod.prepareZXingModule({ overrides: { locateFile: (p: string, prefix: string) => (p.endsWith(".wasm") ? "/zxing/zxing_reader.wasm" : prefix + p) } });
    return new mod.BarcodeDetector({ formats: FORMATI as never }) as unknown as Rilevatore;
  })();
  return rilevatore;
}

async function cfDaCodici(img: HTMLCanvasElement): Promise<string | undefined> {
  const det = await lettoreCodici();
  for (const prova of [img, ruota(img)]) {
    const trovati = await det.detect(prova).catch(() => []);
    for (const t of trovati) {
      const cf = cfDaTesto(t.rawValue);
      if (cf) return cf;
    }
  }
  return undefined;
}

// ——— Testo (Tesseract) ———

type Tess = typeof import("tesseract.js");
type Lettore = Awaited<ReturnType<Tess["createWorker"]>>;
let lettore: Promise<{ w: Lettore; PSM: Tess["PSM"] }> | undefined;
let avvisa: Avanzamento | undefined;

function lettoreTesto(onAvanza?: Avanzamento) {
  avvisa = onAvanza;
  lettore ??= (async () => {
    const { createWorker, OEM, PSM } = await import("tesseract.js");
    const base = `${location.origin}/tesseract`;
    const w = await createWorker("ita", OEM.LSTM_ONLY, {
      workerPath: `${base}/worker.min.js`,
      corePath: base,
      langPath: base,
      workerBlobURL: false,
      logger: (m) => {
        if (m.status === "recognizing text") avvisa?.(`Leggo il testo… ${Math.round(m.progress * 100)}%`);
        else if (/loading|initializ/.test(m.status)) avvisa?.("Preparo il lettore: la prima volta scarica circa 5 MB");
      },
    });
    return { w, PSM };
  })().catch((e) => {
    lettore = undefined; // si riprova alla prossima foto (es. rete assente al primo uso)
    throw e;
  });
  return lettore;
}

// Righe con la loro posizione, per ritrovare la fascia MRZ e rileggerla da vicino
type Riga = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };
function righeDi(blocks: unknown): Riga[] {
  const out: Riga[] = [];
  for (const b of (blocks as { paragraphs?: { lines?: Riga[] }[] }[] | null) ?? []) for (const p of b.paragraphs ?? []) for (const l of p.lines ?? []) out.push(l);
  return out;
}

async function leggiTesto(img: HTMLCanvasElement, conMrz: boolean, onAvanza?: Avanzamento): Promise<{ testo?: LetturaTesto; mrz?: LetturaMrz; grezzo: string }> {
  const { w, PSM } = await lettoreTesto(onAvanza);
  await w.setParameters({ tessedit_pageseg_mode: PSM.AUTO, tessedit_char_whitelist: "" });
  const r = await w.recognize(img, {}, { text: true, blocks: true });
  const testo = r.data.text;
  let mrz = leggiMrz(testo);
  if (conMrz && !mrz?.controlliOk) {
    // Seconda lettura solo della fascia: le righe con i «<», o in mancanza il terzo in basso, ingrandite e con i soli caratteri MRZ
    const righe = righeDi(r.data.blocks).filter((l) => (l.text.match(/[<«]/g)?.length ?? 0) >= 3);
    const box = righe.length
      ? righe.reduce((a, l) => ({ x0: Math.min(a.x0, l.bbox.x0), y0: Math.min(a.y0, l.bbox.y0), x1: Math.max(a.x1, l.bbox.x1), y1: Math.max(a.y1, l.bbox.y1) }), { x0: img.width, y0: img.height, x1: 0, y1: 0 })
      : { x0: 0, y0: Math.round(img.height * 0.6), x1: img.width, y1: img.height };
    const mx = Math.round((box.x1 - box.x0) * 0.04);
    const my = Math.round((box.y1 - box.y0) * 0.25);
    const x = Math.max(0, box.x0 - mx);
    const y = Math.max(0, box.y0 - my);
    const fascia = ritaglia(img, x, y, Math.min(img.width - x, box.x1 - box.x0 + 2 * mx), Math.min(img.height - y, box.y1 - box.y0 + 2 * my), 1600);
    await w.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK, tessedit_char_whitelist: "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<" });
    const r2 = await w.recognize(fascia);
    const seconda = leggiMrz(r2.data.text);
    if (seconda && (!mrz || seconda.controlliOk)) mrz = seconda;
  }
  return { testo: leggiTestoDocumento(testo), mrz, grezzo: testo };
}

/**
 * Legge una foto: sul libretto le sigle (P.5 codice motore e le altre); sul codice fiscale il codice a barre
 * (il testo solo se il codice a barre manca); sul documento d'identità codice a barre, testo e MRZ.
 */
export async function leggiFoto(file: Blob, cosa: CosaFoto, onAvanza?: Avanzamento): Promise<LetturaFoto> {
  // Allegati e basta: si fotografano, non c'è niente da leggere
  if (cosa === "delega" || cosa === "denuncia" || cosa === "attestazione") return {};
  const libretto = cosa === "libretto" || cosa === "libretto-retro";
  // Libretto e certificato hanno caratteri piccoli: si leggono più grandi
  const img = await caricaImmagine(file, libretto || cosa === "proprieta" ? 2600 : 2000);
  if (libretto) {
    // Il fondo a trama confonde il lettore: prima si legge con lo sfondo tolto in due modi, poi la foto com'è.
    // Ogni dato vale se torna in più letture (libretto.ts, concorda); quando i principali sono sicuri ci si ferma.
    const prove = [() => sfondoTolto(img, 1, 0.72), () => sfondoTolto(img, 2, 0.75), () => sfondoTolto(img, 1, 0.78), () => img];
    const letture: LetturaLibretto[] = [];
    for (const [i, prova] of prove.entries()) {
      const { grezzo } = await leggiTesto(prova(), false, (m) => onAvanza?.(i ? `${m} (controllo ${i})` : m));
      letture.push(leggiLibretto(grezzo));
      if (letturaSicura(letture)) break;
    }
    return { libretto: concorda(letture) };
  }
  if (cosa === "targa-ant" || cosa === "targa-post") {
    const { grezzo } = await leggiTesto(img, false, onAvanza);
    return { targa: targaNelTesto(grezzo) };
  }
  if (cosa === "proprieta") {
    const { grezzo } = await leggiTesto(img, false, onAvanza);
    return { proprieta: { cf: cfDaTesto(grezzo), targa: targaNelTesto(grezzo), telaio: telaioNelTesto(grezzo) } };
  }
  onAvanza?.("Cerco il codice a barre…");
  const cf = await cfDaCodici(img).catch(() => undefined);
  if (cosa === "cf") {
    if (cf) return { cf };
    // Tessera senza codice a barre leggibile: il codice fiscale stampato, solo se il carattere di controllo torna
    const { testo } = await leggiTesto(img, false, onAvanza);
    return testo?.cf ? { testo: { cf: testo.cf } } : {};
  }
  const { testo, mrz } = await leggiTesto(img, true, onAvanza);
  return { cf, testo, mrz };
}

/** Chiude il lettore del testo quando non serve più (libera la memoria del telefono). */
export async function chiudiLettore() {
  const l = lettore;
  lettore = undefined;
  if (l) await (await l.catch(() => undefined))?.w.terminate();
}
