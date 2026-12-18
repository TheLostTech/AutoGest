// Quantità con la virgola scritte a mano. Il campo tiene il testo com'è mentre si scrive: se a ogni tasto diventa
// un numero, «3,» torna «3» e chi voleva 3,5 si ritrova 35. Modulo puro: si prova con `npm test`.

/** Testo del campo mentre si scrive: solo cifre e una virgola (il punto della tastiera vale come virgola). */
export function testoQuantita(scritto: string): string {
  const [intero, ...resto] = scritto.replace(/[^0-9.,]/g, "").replace(/\./g, ",").split(",");
  return resto.length ? `${intero},${resto.join("")}` : intero;
}

/** Numero scritto nel campo: «3,5» è 3.5; vuoto o solo la virgola è 0. */
export const numeroQuantita = (testo: string) => Number(testo.replace(",", ".")) || 0;

/** Numero come si scrive nel campo. */
export const quantitaInCampo = (n: number) => String(n).replace(".", ",");
