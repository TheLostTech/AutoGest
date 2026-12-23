// Foto scattate senza rete che non stanno più in localStorage (circa 5 MB, una quindicina di foto). Vanno una a una in
// IndexedDB, che sui telefoni ha molto più spazio; veicoli, pezzi e movimenti restano sempre nel diario. Solo browser.
const BASE = "piazzale";
const TABELLA = "diario";

function apri(): Promise<IDBDatabase> {
  return new Promise((ok, no) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => void r.result.createObjectStore(TABELLA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error("IndexedDB occupato"));
  });
}

async function fai<T>(modo: IDBTransactionMode, corpo: (t: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await apri();
  try {
    return await new Promise<T>((ok, no) => {
      const tx = db.transaction(TABELLA, modo);
      const r = corpo(tx.objectStore(TABELLA));
      // Fatto solo a transazione chiusa: prima non è detto che sia sul disco
      tx.oncomplete = () => ok(r.result);
      tx.onerror = () => no(tx.error);
      tx.onabort = () => no(tx.error);
    });
  } finally {
    db.close();
  }
}

export const scriviGrande = (chiave: string, testo: string): Promise<void> => fai("readwrite", (t) => t.put(testo, chiave)).then(() => undefined);
export const leggiGrande = (chiave: string): Promise<string | null> => fai<unknown>("readonly", (t) => t.get(chiave)).then((v) => (typeof v === "string" ? v : null));
export const togliGrande = (chiave: string): Promise<void> => fai("readwrite", (t) => t.delete(chiave)).then(() => undefined);
