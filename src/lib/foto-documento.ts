// Foto dei documenti (identità, codice fiscale, libretto, proprietà, targhe…) come vanno sul server:
// in bianco e nero, al massimo 1280 px sul lato lungo e sotto i 150 KB, qualunque sia il telefono e le sue impostazioni
// della fotocamera. Così l'archivio non cresce a vista d'occhio con le pratiche.
// La lettura dei dati (codice a barre, testo, fascia MRZ) si fa prima, sulla foto originale, che resta sul telefono.
// Le funzioni pure (grigio, tentativi, pesoDataUrl) si provano con `npm test`; quella con il canvas solo nel browser.

export const FOTO_DOCUMENTO = {
  pesoMax: 150 * 1024,
  /** Lato lungo e qualità JPEG da provare in ordine finché la foto sta sotto il peso massimo. */
  tentativi: [
    { lato: 1280, qualita: 0.6 },
    { lato: 1280, qualita: 0.5 },
    { lato: 1280, qualita: 0.42 },
    { lato: 1100, qualita: 0.42 },
    { lato: 960, qualita: 0.4 },
  ],
} as const;

/** Byte veri di un'immagine in data URL base64 (senza il prefisso, tolto il riempimento «=»). */
export function pesoDataUrl(dataUrl: string): number {
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
  const pad = b64.endsWith("==") ? 2 : b64.endsWith("=") ? 1 : 0;
  return Math.floor((b64.length * 3) / 4) - pad;
}

/** Misura del canvas per un lato lungo massimo, senza ingrandire le foto piccole. */
export function misura(larghezza: number, altezza: number, lato: number): { w: number; h: number } {
  const k = Math.min(1, lato / Math.max(larghezza, altezza));
  return { w: Math.max(1, Math.round(larghezza * k)), h: Math.max(1, Math.round(altezza * k)) };
}

/**
 * Pixel RGBA in bianco e nero, con il contrasto steso tra il 1° e il 99° percentile: il testo resta nero su fondo
 * chiaro anche con poca luce, e la foto si comprime meglio. Lavora sul vettore che riceve.
 */
export function grigio(px: Uint8ClampedArray): Uint8ClampedArray {
  const n = px.length / 4;
  const y = new Uint8Array(n);
  const istogramma = new Uint32Array(256);
  for (let i = 0; i < n; i++) {
    const v = Math.round(0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2]);
    y[i] = v;
    istogramma[v]++;
  }
  const soglia = (quota: number) => {
    let somma = 0;
    for (let v = 0; v < 256; v++) {
      somma += istogramma[v];
      if (somma >= quota) return v;
    }
    return 255;
  };
  const basso = soglia(n * 0.01);
  const alto = soglia(n * 0.99);
  const ampiezza = alto - basso;
  for (let i = 0; i < n; i++) {
    // Foto quasi uniforme (tutta bianca o tutta nera): niente stiramento, che farebbe solo rumore
    const v = ampiezza < 16 ? y[i] : Math.round(((y[i] - basso) * 255) / ampiezza);
    const c = v < 0 ? 0 : v > 255 ? 255 : v;
    px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = c;
    px[i * 4 + 3] = 255;
  }
  return px;
}

// Riduzione a metà per volta con la levigatura migliore: fa la media dei pixel e toglie il rumore della fotocamera,
// che altrimenti, con il contrasto steso, peserebbe nel JPEG (provato: da 153 KB a 120 KB su una foto molto rumorosa)
function riduci(src: CanvasImageSource & { width: number; height: number }, w: number, h: number): HTMLCanvasElement {
  let cur: CanvasImageSource = src;
  let cw = src.width;
  let ch = src.height;
  const tela = (lw: number, lh: number) => {
    const c = document.createElement("canvas");
    c.width = lw;
    c.height = lh;
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    return { c, ctx };
  };
  while (cw / 2 >= w) {
    const { c, ctx } = tela(Math.round(cw / 2), Math.round(ch / 2));
    ctx.drawImage(cur, 0, 0, c.width, c.height);
    cur = c;
    cw = c.width;
    ch = c.height;
  }
  const { c, ctx } = tela(w, h);
  ctx.drawImage(cur, 0, 0, w, h);
  return c;
}

/** Nel browser: dalla foto della fotocamera alla versione leggera da salvare (JPEG in data URL). */
export async function fotoDocumentoLeggera(file: Blob): Promise<string> {
  // createImageBitmap applica l'orientamento della foto (telefoni tenuti in verticale)
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    let ultima = "";
    for (const t of FOTO_DOCUMENTO.tentativi) {
      const { w, h } = misura(bmp.width, bmp.height, t.lato);
      const c = riduci(bmp, w, h);
      const ctx = c.getContext("2d", { willReadFrequently: true })!;
      const dati = ctx.getImageData(0, 0, w, h);
      grigio(dati.data);
      ctx.putImageData(dati, 0, 0);
      ultima = c.toDataURL("image/jpeg", t.qualita);
      if (pesoDataUrl(ultima) <= FOTO_DOCUMENTO.pesoMax) return ultima;
    }
    // Anche l'ultimo tentativo pesa di più (foto piena di dettagli): si tiene il più leggero
    return ultima;
  } finally {
    bmp.close();
  }
}
