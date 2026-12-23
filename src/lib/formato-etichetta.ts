import { useSyncExternalStore } from "react";

// Su cosa stampa QUESTO computer: etichette già tagliate 100 × 50 mm (Zebra e simili)
// oppure rotolo continuo da 62 mm (Brother QL). Dipende dalla stampante collegata, non dall'azienda:
// la scelta resta nel browser.
export type FormatoEtichetta = "100x50" | "rotolo62";

export const FORMATI: { id: FormatoEtichetta; nome: string; pagina: string; aiuto: string }[] = [
  { id: "100x50", nome: "Etichette 100 × 50 mm", pagina: "100mm 50mm", aiuto: "Nella finestra di stampa scegli la stampante delle etichette, margini «Nessuno» e scala 100." },
  { id: "rotolo62", nome: "Rotolo 62 mm (Brother QL)", pagina: "62mm 100mm", aiuto: "Nella finestra di stampa scegli la Brother, formato carta 62 × 100 mm, orientamento verticale, margini «Nessuno» e scala 100. L'etichetta esce già girata." },
];

const CHIAVE = "piazzale:formato-etichetta";

export const formatoValido = (v: unknown): FormatoEtichetta => (FORMATI.some((f) => f.id === v) ? (v as FormatoEtichetta) : "100x50");
export const datiFormato = (id: FormatoEtichetta) => FORMATI.find((f) => f.id === id)!;

const ascoltatori = new Set<() => void>();
let inMemoria: FormatoEtichetta | undefined; // se il browser non lascia salvare, vale almeno per questa pagina

function leggi(): FormatoEtichetta {
  try {
    return formatoValido(localStorage.getItem(CHIAVE) ?? inMemoria);
  } catch {
    return formatoValido(inMemoria);
  }
}

export function scegliFormato(f: FormatoEtichetta) {
  inMemoria = f;
  try {
    localStorage.setItem(CHIAVE, f);
  } catch {}
  ascoltatori.forEach((a) => a());
}

function ascolta(a: () => void) {
  ascoltatori.add(a);
  window.addEventListener("storage", a);
  return () => {
    ascoltatori.delete(a);
    window.removeEventListener("storage", a);
  };
}

export const useFormatoEtichetta = () => useSyncExternalStore(ascolta, leggi, (): FormatoEtichetta => "100x50");
