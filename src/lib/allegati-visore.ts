// Quali indirizzi sono allegati della pratica da aprire nel visore del gestionale (components/VisoreAllegati.tsx):
// gli allegati (/api/allegati/<nome>.pdf|jpg) e il PDF della visura PRA (/api/visura/<id>/pdf). Modulo puro.
export function tipoAllegato(percorso: string): "pdf" | "jpg" | undefined {
  const a = percorso.match(/^\/api\/allegati\/[a-z0-9]+\.(pdf|jpg)$/);
  if (a) return a[1] as "pdf" | "jpg";
  if (/^\/api\/visura\/[A-Za-z0-9_-]+\/pdf$/.test(percorso)) return "pdf";
  return undefined;
}
