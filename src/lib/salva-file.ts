"use client";

// Salvare un file dal gestionale senza restare bloccati. Sull'iPhone, con l'app dalla schermata Home, un download
// apre il file a tutto schermo senza modo di tornare: lì (e sugli altri telefoni che lo permettono) si usa il menu
// Condividi del sistema, da cui si sceglie «Salva su File», Mail, WhatsApp o Stampa e poi si torna all'app.
// Sul computer, e nell'app Android (che il menu Condividi delle pagine non lo ha), resta il download normale.
//
// Il menu Condividi si apre solo subito dopo un tocco: il file va preparato prima (puoCondividere dice se serve).

const telefono = () => typeof window !== "undefined" && !!window.matchMedia?.("(pointer: coarse)").matches;

const comeFile = (dati: Blob, nome: string) => new File([dati], nome, { type: dati.type || "application/octet-stream" });

/** Su questo dispositivo il file si salva dal menu Condividi (telefono che lo permette). */
export function puoCondividere(dati: Blob, nome: string): boolean {
  if (!telefono() || typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [comeFile(dati, nome)] });
  } catch {
    return false;
  }
}

/**
 * Salva o condivide il file. Da chiamare dentro il tocco, senza attese prima (altrimenti il telefono rifiuta il menu).
 * `indirizzo`: dove si scarica lo stesso file dal server; si usa per il download normale, che funziona anche nell'app
 * Android (lì un file fatto nella pagina non si scarica). `dati` null: solo il download da `indirizzo`. Restituisce false se il menu è stato chiuso senza scegliere.
 */
export async function salvaFile(dati: Blob | null, nome: string, indirizzo?: string): Promise<boolean> {
  if (dati && puoCondividere(dati, nome)) {
    try {
      await navigator.share({ files: [comeFile(dati, nome)], title: nome });
      return true;
    } catch (e) {
      // Menu chiuso senza scegliere: non è un errore
      if ((e as Error)?.name === "AbortError") return false;
      // Su un telefono il download aprirebbe il file senza modo di tornare: meglio dirlo
      throw new Error("Il telefono non ha aperto il menu per salvare: riprova toccando di nuovo");
    }
  }
  if (!dati && !indirizzo) throw new Error("Il file non c'è");
  const url = indirizzo || URL.createObjectURL(comeFile(dati!, nome));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (!indirizzo) setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
