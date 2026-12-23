// Prezzi: listini per tipo di cliente (di partenza, ogni impianto li cambia da Listini) e prezzo online.

export interface Listino {
  id: string;
  name: string;
  pct: number; // variazione sul prezzo base, es. -15
}

export const DEFAULT_LISTINI: Listino[] = [
  { id: "base", name: "Privati", pct: 0 },
  { id: "officine", name: "Officine", pct: -15 },
  { id: "ricambisti", name: "Ricambisti", pct: -25 },
];

// Canali online (negozio, eBay e altri marketplace): al prezzo dell'autodemolizione si aggiunge
// la commissione di gestione del venduto. Al banco no. Calcoli e IVA: docs/INTEGRAZIONI.md, sezione eBay.
export const ONLINE_FEE_PCT = 8;
export const onlinePrice = (base: number | undefined) => (base === undefined ? undefined : Math.round(base * (100 + ONLINE_FEE_PCT)) / 100);

export const listPrice =(base: number | undefined, l: Listino | undefined) => (base === undefined ? undefined : Math.round(base * (1 + (l?.pct ?? 0) / 100)));
