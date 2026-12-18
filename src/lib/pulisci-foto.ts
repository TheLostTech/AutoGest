// Pulizia della foto del libretto prima della lettura: il fondo a trama e le ombre confondono il riconoscimento
// del testo (le sigle «(E)», «(P.1)» si perdono). Si leviga la trama e si tiene solo ciò che è più scuro della
// zona intorno. Modulo puro (vettori di grigi): si prova con `npm test`; il canvas è in lettore-documenti.ts.

/** Media mobile su un quadrato di lato 2r+1, ai bordi solo sui pixel che ci sono. */
export function media(src: ArrayLike<number>, w: number, h: number, r: number): Float32Array {
  const righe = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const riga = y * w;
    let somma = 0;
    for (let x = 0; x < Math.min(r, w); x++) somma += src[riga + x];
    for (let x = 0; x < w; x++) {
      if (x + r < w) somma += src[riga + x + r];
      if (x - r - 1 >= 0) somma -= src[riga + x - r - 1];
      righe[riga + x] = somma / (Math.min(w - 1, x + r) - Math.max(0, x - r) + 1);
    }
  }
  const out = new Float32Array(w * h);
  const colonne = new Float64Array(w);
  for (let y = 0; y < Math.min(r, h); y++) for (let x = 0; x < w; x++) colonne[x] += righe[y * w + x];
  for (let y = 0; y < h; y++) {
    const n = Math.min(h - 1, y + r) - Math.max(0, y - r) + 1;
    for (let x = 0; x < w; x++) {
      if (y + r < h) colonne[x] += righe[(y + r) * w + x];
      if (y - r - 1 >= 0) colonne[x] -= righe[(y - r - 1) * w + x];
      out[y * w + x] = colonne[x] / n;
    }
  }
  return out;
}

/**
 * Da grigi a solo nero e bianco: nero dove il punto è più scuro della zona intorno (ombre e fogli ingialliti non contano).
 * leviga = raggio della levigatura che toglie la trama; soglia = quanto scuro rispetto alla zona (0-1).
 */
export function senzaSfondo(grigi: ArrayLike<number>, w: number, h: number, leviga: number, soglia: number): Uint8ClampedArray {
  const g = media(media(grigi, w, h, leviga), w, h, leviga);
  const zona = media(g, w, h, Math.max(4, Math.round(Math.max(w, h) / 50)));
  const out = new Uint8ClampedArray(w * h);
  for (let i = 0; i < out.length; i++) out[i] = g[i] < zona[i] * soglia ? 0 : 255;
  return out;
}
