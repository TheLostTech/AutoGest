// Quali indirizzi sono allegati della pratica da aprire nel visore del gestionale (components/VisoreAllegati.tsx):
// gli allegati (/api/allegati/<nome>.pdf|jpg) e il PDF della visura PRA (/api/visura/<id>/pdf). Modulo puro.
export function tipoAllegato(percorso: string): "pdf" | "jpg" | undefined {
  const a = percorso.match(/^\/api\/allegati\/[a-z0-9]+\.(pdf|jpg)$/);
  if (a) return a[1] as "pdf" | "jpg";
  if (/^\/api\/visura\/[A-Za-z0-9_-]+\/pdf$/.test(percorso)) return "pdf";
  return undefined;
}

/** Nome del file salvato dal visore: dal titolo del link (leggibile in «File» o in una mail), se no dall'indirizzo. */
export function nomeAllegato(percorso: string, titolo: string): string {
  const est = tipoAllegato(percorso) ?? "pdf";
  const base = titolo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");
  if (base && base !== "documento") return `${base}.${est}`;
  const a = percorso.match(/^\/api\/allegati\/([a-z0-9]+)\.(pdf|jpg)$/);
  if (a) return `${a[1]}.${a[2]}`;
  const v = percorso.match(/^\/api\/visura\/([A-Za-z0-9_-]+)\/pdf$/);
  return v ? `visura-${v[1]}.pdf` : `documento.${est}`;
}
