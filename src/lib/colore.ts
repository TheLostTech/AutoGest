// Colore del veicolo: si sceglie all'ingresso e lo ereditano i pezzi di carrozzeria verniciati
// (scheda, etichetta, ricerca, annunci), come il codice motore. Modulo puro: lo usano pagine, store e test.
import type { Part, Vehicle } from "./types";

export interface Colore {
  nome: string;
  hex: string; // solo per il pallino accanto al nome
}

// I colori come li dicono in piazzale e come li cercano i clienti (anche eBay usa questi nomi).
export const COLORI: Colore[] = [
  { nome: "Bianco", hex: "#f4f4f2" },
  { nome: "Nero", hex: "#16181b" },
  { nome: "Grigio", hex: "#7d8288" },
  { nome: "Argento", hex: "#c3c7cc" },
  { nome: "Blu", hex: "#1f3f8f" },
  { nome: "Azzurro", hex: "#5aa2d8" },
  { nome: "Rosso", hex: "#b3201f" },
  { nome: "Verde", hex: "#2f6b3a" },
  { nome: "Giallo", hex: "#e8c21c" },
  { nome: "Arancione", hex: "#e2701e" },
  { nome: "Marrone", hex: "#6b4429" },
  { nome: "Beige", hex: "#d9c7a3" },
  { nome: "Oro", hex: "#b8952f" },
  { nome: "Viola", hex: "#5e3a7e" },
];

/** Scrittura pulita: spazi tolti, prima lettera maiuscola; un colore dell'elenco prende il suo nome esatto. */
export function normColore(raw?: string): string | undefined {
  const s = (raw ?? "").trim().replace(/\s+/g, " ");
  if (!s) return undefined;
  const noto = COLORI.find((c) => c.nome.toLowerCase() === s.toLowerCase());
  return noto ? noto.nome : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export const hexColore = (nome?: string) => COLORI.find((c) => c.nome.toLowerCase() === (nome ?? "").toLowerCase())?.hex;

// Pezzi verniciati nel colore della carrozzeria: per questi il colore conta per chi compra.
// Vetri, cerniere, serrature, ossature e parti in plastica nera non ne hanno uno.
export const VERNICIATI = new Set([
  "porta",
  "cofano",
  "portellone",
  "parafango",
  "paraurti",
  "paraurti-post",
  "specchietto",
  "calotta-specchietto",
  "maniglia",
  "spoiler",
  "minigonna",
  "sportellino-carburante",
  "modanatura",
  "tetto-apribile",
]);

export const verniciato = (typeId: string) => VERNICIATI.has(typeId);

/** Il colore che il pezzo si porta dietro: quello del veicolo d'origine, solo se il pezzo è verniciato. */
export function colorePezzo(p: Pick<Part, "typeId">, v?: Pick<Vehicle, "color">): string | undefined {
  return verniciato(p.typeId) ? normColore(v?.color) : undefined;
}
