// Cornice per fotografare i documenti: la forma giusta per ogni documento e il ritaglio dello scatto sulla cornice.
// Modulo puro (niente browser): si prova con `npm test`. La fotocamera è in components/FotocameraCornice.tsx.
import type { CosaFoto } from "./types";

export interface Forma {
  /** larghezza / altezza della cornice */
  rapporto: number;
  /** cosa dire sotto la cornice */
  testo: string;
}

// Tessera (formato ID-1, 85,6 × 54 mm): carta d'identità elettronica, patente, tessera sanitaria
const TESSERA: Forma = { rapporto: 85.6 / 54, testo: "Metti la tessera dentro la cornice, dritta e senza riflessi" };
// Carta di circolazione aperta sulla pagina con le sigle: più alta che larga
const LIBRETTO: Forma = { rapporto: 0.62, testo: "Inquadra la pagina con le sigle (A), (E), (P.5) dentro la cornice" };
// Targa italiana (520 × 110 mm)
const TARGA: Forma = { rapporto: 520 / 110, testo: "Inquadra la targa intera dentro la cornice" };
// Foglio A4 in verticale: certificato di proprietà, delega, denuncia, attestazione
const FOGLIO: Forma = { rapporto: 210 / 297, testo: "Metti il foglio intero dentro la cornice" };

export function formaPer(cosa: CosaFoto): Forma {
  if (cosa === "cf" || cosa === "fronte" || cosa === "retro" || cosa === "prop-fronte" || cosa === "prop-retro") return TESSERA;
  if (cosa === "libretto" || cosa === "libretto-retro") return LIBRETTO;
  if (cosa === "targa-ant" || cosa === "targa-post") return TARGA;
  return FOGLIO;
}

type Rett = { x: number; y: number; w: number; h: number };

/** Cornice sullo schermo: la più grande che sta nel 90% della larghezza e nel 70% dell'altezza, al centro. */
export function corniceSulloSchermo(schermo: { w: number; h: number }, rapporto: number): Rett {
  const maxW = schermo.w * 0.9;
  const maxH = schermo.h * 0.7;
  let w = maxW;
  let h = w / rapporto;
  if (h > maxH) {
    h = maxH;
    w = h * rapporto;
  }
  return { x: (schermo.w - w) / 2, y: (schermo.h - h) / 2, w, h };
}

/**
 * Ritaglio nel fotogramma della fotocamera che corrisponde alla cornice vista sullo schermo. Il video riempie lo
 * schermo tagliando i bordi (object-fit: cover), quindi i conti tengono la scala e lo spostamento. Si allarga un poco
 * (margine) per non tagliare i bordi del documento, senza uscire dal fotogramma.
 */
export function ritaglioCornice(video: { w: number; h: number }, schermo: { w: number; h: number }, cornice: Rett, margine = 0.04): Rett {
  const scala = Math.max(schermo.w / video.w, schermo.h / video.h);
  const dx = (video.w * scala - schermo.w) / 2;
  const dy = (video.h * scala - schermo.h) / 2;
  const mx = cornice.w * margine;
  const my = cornice.h * margine;
  const x0 = Math.max(0, (cornice.x - mx + dx) / scala);
  const y0 = Math.max(0, (cornice.y - my + dy) / scala);
  const x1 = Math.min(video.w, (cornice.x + cornice.w + mx + dx) / scala);
  const y1 = Math.min(video.h, (cornice.y + cornice.h + my + dy) / scala);
  return { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
}
