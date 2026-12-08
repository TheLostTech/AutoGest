import type { Part } from "@/lib/types";

// Dal QR arriva l'URL o l'ID completo; a mano si scrive spesso abbreviato ("r-2389", "2389", "R2389")
export function extractId(raw: string) {
  const s = raw.toUpperCase().trim();
  const full = s.match(/R-\d{6}/);
  if (full) return full[0];
  const short = s.match(/^R?-?\s*(\d{1,6})$/);
  return short ? `R-${short[1].padStart(6, "0")}` : undefined;
}

// Il pezzo di un codice letto: ID del gestionale (anche dentro l'URL del QR) o codice del vecchio gestionale
export function findPartByCode<P extends Pick<Part, "id" | "legacyCode">>(parts: P[], raw: string): P | undefined {
  const id = extractId(raw);
  const legacy = raw.trim().toUpperCase();
  return parts.find((x) => x.id === id) ?? parts.find((x) => !!x.legacyCode && x.legacyCode === legacy);
}
