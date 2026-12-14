// I codici del pezzo presi dal libretto del veicolo d'origine (foto del libretto al passo 1 della pratica).
// Il codice motore (P.5) è quello che chiedono i clienti e i ricambisti: va sempre in evidenza.
// Modulo puro: lo usano lo smontaggio (campo/[id]/nuovo) e la scheda del pezzo (CodiciPezzo).
import type { Vehicle } from "./types";

export interface CodiceLibretto {
  sigla: string; // sigla europea del campo sul libretto
  nome: string;
  valore: string;
}

type DatiLibretto = Pick<Vehicle, "codiceMotore" | "vin" | "cilindrataCc" | "potenzaKw" | "fuel" | "primaImmatricolazione">;

/** Codici dal libretto, il motore per primo. Solo quelli presenti. */
export function codiciLibretto(v: DatiLibretto): CodiceLibretto[] {
  const c: (CodiceLibretto | false)[] = [
    !!v.codiceMotore && { sigla: "P.5", nome: "Codice motore", valore: v.codiceMotore },
    !!v.vin && { sigla: "E", nome: "Telaio", valore: v.vin },
    !!v.cilindrataCc && { sigla: "P.1", nome: "Cilindrata", valore: `${v.cilindrataCc.toLocaleString("it-IT")} cc` },
    !!v.potenzaKw && { sigla: "P.2", nome: "Potenza", valore: `${v.potenzaKw} kW` },
    !!v.fuel && { sigla: "P.3", nome: "Alimentazione", valore: v.fuel },
    !!v.primaImmatricolazione && { sigla: "B", nome: "Prima immatricolazione", valore: v.primaImmatricolazione.split("-").reverse().join("/") },
  ];
  return c.filter((x): x is CodiceLibretto => !!x);
}
