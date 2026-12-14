// Radiazione cumulativa: i veicoli presi in carico e non ancora radiati si raccolgono in un'unica istanza
// cumulativa da presentare nel RVFU (ilportaledeltrasporto.it), invece di una pratica con bollo per veicolo.
// Qui: scadenza dei 30 giorni, scelta dei veicoli, elenco da seguire sul portale, esito per tutti in un colpo solo.
// Regole (circolare MIT-ACI prot. 15356 del 29/05/2024, par. 5.3; Scheda ACI 24): nella stessa istanza solo
// veicoli dello stesso tipo e con lo stesso formato di targa, presentati lo stesso giorno; un bollo da 32 € per
// l'istanza e 13,50 € di emolumenti per ogni veicolo; una ricevuta del PRA per veicolo.
// Modulo puro, senza dipendenze dal browser: si prova con `npm test`. Fonti in docs/INTEGRAZIONI.md.
import { ATTESTAZIONE, RADIAZIONE, serveAttestazione } from "./pratica.ts";
import type { Vehicle } from "./types";

const GIORNO = 864e5;

/** Da quanti giorni prima della scadenza un veicolo è segnalato come vicino. */
export const AVVISO_GIORNI = 7;

/** Quanti veicoli si scelgono da soli con «Scegli i più urgenti»: Alessandro ne mette una cinquantina per richiesta. */
export const VEICOLI_PER_RICHIESTA = 50;

/**
 * Costi dell'istanza cumulativa: un'imposta di bollo per istanza (art. 13 p. 15 DPR 642/1972, Scheda ACI 24)
 * e gli emolumenti ACI per veicolo. Il bollo unico è il motivo per cui si fa cumulativa.
 * Diritti MIT: 0 € per la radiazione per demolizione nella Scheda ACI 24, 10,20 € sulla pagina ACI per i privati (da confermare).
 */
export const COSTI_CUMULATIVA = {
  bolloPerRichiesta: RADIAZIONE.costi.find((c) => c.voce === "Imposta di bollo")!.euro,
  emolumentiPerVeicolo: RADIAZIONE.costi.find((c) => c.voce === "Emolumenti ACI (PRA)")!.euro,
};

// Giorno locale a mezzanotte: la scadenza si conta a giorni di calendario, non a ore
const mezzanotte = (d: Date | string) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/**
 * Ultimo giorno utile per chiedere la radiazione: 30 giorni naturali e consecutivi «dalla consegna del veicolo ed
 * emissione del certificato di rottamazione» (art. 5 c. 8 D.Lgs. 209/2003), cioè dalla data del CRD.
 * Per moto e rimorchi (art. 231 c. 5 D.Lgs. 152/2006) i giorni sono 90: qui si usano 30 per tutti, che è il più prudente.
 */
export function scadenzaRadiazione(v: Pick<Vehicle, "presaInCarico">): string | undefined {
  if (!v.presaInCarico) return undefined;
  const d = mezzanotte(v.presaInCarico.at);
  d.setDate(d.getDate() + RADIAZIONE.terminiGiorni);
  d.setHours(23, 59, 59, 999);
  return d.toISOString();
}

/** Giorni di calendario che mancano alla scadenza: 0 = scade oggi, negativo = scaduta. */
export function giorniAllaScadenza(v: Pick<Vehicle, "presaInCarico">, ora = new Date()): number | undefined {
  const s = scadenzaRadiazione(v);
  if (!s) return undefined;
  return Math.round((mezzanotte(s).getTime() - mezzanotte(ora).getTime()) / GIORNO);
}

export type LivelloScadenza = "scaduta" | "oggi" | "vicina" | "in tempo";

export function livelloScadenza(giorni: number): LivelloScadenza {
  return giorni < 0 ? "scaduta" : giorni === 0 ? "oggi" : giorni <= AVVISO_GIORNI ? "vicina" : "in tempo";
}

export function testoScadenza(giorni: number): string {
  if (giorni < 0) return giorni === -1 ? "scaduta ieri" : `scaduta da ${-giorni} giorni`;
  if (giorni === 0) return "scade oggi";
  if (giorni === 1) return "scade domani";
  return `${giorni} giorni`;
}

/** Il veicolo aspetta di essere messo in una richiesta: preso in carico, non radiato, non già inviato. */
export const daRichiedere = (v: Vehicle) =>
  !!v.presaInCarico && (!v.radiazione || v.radiazione.stato === "da richiedere" || v.radiazione.stato === "da integrare");

// Nella stessa istanza cumulativa vanno veicoli dello stesso tipo e con lo stesso formato di targa.
// Il tipo si ricava dalla targa: le targhe dei rimorchi iniziano con X, le moto hanno 2 lettere e 5 cifre,
// le targhe provinciali (prima del 1994) sono un formato a parte.
export type GruppoTarga = "auto" | "auto-vecchia" | "moto" | "rimorchio";
export const GRUPPI: Record<GruppoTarga, string> = {
  auto: "Autoveicoli, targa dal 1994",
  "auto-vecchia": "Targa di vecchio formato",
  moto: "Moto",
  rimorchio: "Rimorchi",
};

export function gruppoTarga(plate: string): GruppoTarga {
  const t = plate.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (/^X[A-Z]\d{3}[A-Z]{2}$/.test(t)) return "rimorchio";
  if (/^[A-Z]{2}\d{3}[A-Z]{2}$/.test(t)) return "auto";
  if (/^[A-Z]{2}\d{5}$/.test(t)) return "moto";
  return "auto-vecchia";
}

export interface RigaRadiazione {
  v: Vehicle;
  scadenza: string;
  giorni: number;
  livello: LivelloScadenza;
  gruppo: GruppoTarga;
}

/** Veicoli da mettere in una richiesta, dal più urgente. */
export function elencoDaRadiare(vehicles: Vehicle[], ora = new Date()): RigaRadiazione[] {
  return vehicles
    .filter(daRichiedere)
    .map((v) => {
      const giorni = giorniAllaScadenza(v, ora)!;
      return { v, scadenza: scadenzaRadiazione(v)!, giorni, livello: livelloScadenza(giorni), gruppo: gruppoTarga(v.plate) };
    })
    .sort((a, b) => a.scadenza.localeCompare(b.scadenza) || a.v.id.localeCompare(b.v.id));
}

/** I più urgenti che si possono già mettere in richiesta, fino al numero indicato. */
export const piuUrgenti = (righe: RigaRadiazione[], quanti = VEICOLI_PER_RICHIESTA) =>
  righe.filter((r) => !motivoEscluso(r.v)).slice(0, quanti).map((r) => r.v.id);

export function costiCumulativa(n: number) {
  const { bolloPerRichiesta: bollo, emolumentiPerVeicolo: emo } = COSTI_CUMULATIVA;
  const tond = (x: number) => Math.round(x * 100) / 100;
  const cumulativa = n > 0 ? tond(bollo + emo * n) : 0;
  const singole = tond((bollo + emo) * n);
  return { bollo: n > 0 ? bollo : 0, emolumenti: tond(emo * n), cumulativa, singole, risparmio: tond(singole - cumulativa) };
}

// ——— La richiesta cumulativa (un "lotto" di veicoli con lo stesso numero) ———

export interface Richiesta {
  id: string; // RC-2026-001
  at: string; // preparata il
  veicoli: Vehicle[];
  stato: "da registrare" | "registrata";
  completataAt?: string;
  estremi?: string; // estremi dell'istanza cumulativa (ogni veicolo ha poi la sua ricevuta)
}

/** Richieste cumulative ricavate dai veicoli: ogni veicolo porta il numero della sua. Le più recenti prima. */
export function richieste(vehicles: Vehicle[]): Richiesta[] {
  const per = new Map<string, Vehicle[]>();
  for (const v of vehicles) {
    const id = v.radiazione?.lotto;
    if (id) per.set(id, [...(per.get(id) ?? []), v]);
  }
  return [...per.entries()]
    .map(([id, vs]) => {
      const veicoli = [...vs].sort((a, b) => a.id.localeCompare(b.id));
      const aperti = veicoli.filter((v) => v.radiazione?.stato === "richiesta");
      const fatti = veicoli.filter((v) => v.radiazione?.stato === "completata");
      return {
        id,
        at: veicoli.map((v) => v.radiazione?.richiestaAt ?? "").sort()[0],
        veicoli,
        stato: aperti.length ? ("da registrare" as const) : ("registrata" as const),
        completataAt: fatti[0]?.radiazione?.completataAt,
        estremi: fatti[0]?.radiazione?.estremiIstanza ?? fatti[0]?.radiazione?.estremi,
      };
    })
    .sort((a, b) => b.id.localeCompare(a.id));
}

/** Numero della prossima richiesta cumulativa dell'anno: RC-2026-001, RC-2026-002… */
export function nuovoNumeroRichiesta(vehicles: Vehicle[], at = new Date().toISOString()): string {
  const anno = new Date(at).getFullYear();
  const prefisso = `RC-${anno}-`;
  const usati = vehicles.map((v) => v.radiazione?.lotto).filter((x): x is string => !!x?.startsWith(prefisso));
  const max = Math.max(0, ...usati.map((x) => Number(x.slice(prefisso.length)) || 0));
  return `${prefisso}${String(max + 1).padStart(3, "0")}`;
}

/** Perché un veicolo non può entrare in una richiesta (vuoto se può). */
export function motivoEscluso(v: Vehicle): string | undefined {
  if (!v.presaInCarico) return "non ancora preso in carico";
  if (!v.dossier.number) return "manca il numero del certificato di rottamazione";
  if (v.radiazione?.stato === "completata") return "già radiato";
  if (serveAttestazione(v)) return "c'è un fermo amministrativo: spunta l'attestazione di inutilizzabilità nella pratica";
  if (v.radiazione?.stato === "richiesta") return v.radiazione.lotto ? `già nella richiesta ${v.radiazione.lotto}` : "radiazione già inviata da sola";
  return undefined;
}

export type Modifica = { id: string; patch: Partial<Vehicle> };
type Esito<T> = { ok: true; value: T } | { ok: false; error: string };

/** Mette i veicoli scelti in una nuova richiesta cumulativa: passano a «richiesta» con lo stesso numero. */
export function preparaRichiesta(vehicles: Vehicle[], ids: string[], at = new Date().toISOString()): Esito<{ id: string; modifiche: Modifica[] }> {
  const scelti = [...new Set(ids)].map((id) => vehicles.find((v) => v.id === id));
  if (scelti.length === 0) return { ok: false, error: "Scegli almeno un veicolo." };
  if (scelti.some((v) => !v)) return { ok: false, error: "Un veicolo scelto non c'è più: ricarica la pagina." };
  const bloccati = scelti.flatMap((v) => (motivoEscluso(v!) ? [`${v!.id}: ${motivoEscluso(v!)}`] : []));
  if (bloccati.length) return { ok: false, error: `Non si possono mettere in richiesta: ${bloccati.join("; ")}.` };
  const gruppi = new Set(scelti.map((v) => gruppoTarga(v!.plate)));
  if (gruppi.size > 1)
    return { ok: false, error: `Nella stessa richiesta vanno veicoli dello stesso tipo e con lo stesso formato di targa: hai scelto ${[...gruppi].map((g) => GRUPPI[g].toLowerCase()).join(" e ")}. Fai una richiesta per ciascuno.` };
  const id = nuovoNumeroRichiesta(vehicles, at);
  return {
    ok: true,
    value: {
      id,
      modifiche: scelti.map((v) => ({
        id: v!.id,
        patch: {
          radiazione: {
            ...v!.radiazione,
            stato: "richiesta",
            codice: "C05332",
            canale: "rvfu",
            fascicolo: [
              ...["libretto", "proprieta", "crd", "istanza"].filter((k) => k !== "proprieta" || !!v!.documenti?.includes("proprieta")),
              ...(v!.visura?.fermo ? [ATTESTAZIONE.key] : []),
            ],
            richiestaAt: at,
            lotto: id,
          },
        },
      })),
    },
  };
}

/** Toglie un veicolo da una richiesta non ancora registrata: torna tra quelli da radiare. */
export function togliDallaRichiesta(v: Vehicle): Modifica | undefined {
  const r = v.radiazione;
  if (!r?.lotto || r.stato !== "richiesta") return undefined;
  return { id: v.id, patch: { radiazione: { ...r, stato: "da richiedere", lotto: undefined, richiestaAt: undefined } } };
}

/**
 * Esito della richiesta: i veicoli radiati passano a «completata» con la stessa data e gli estremi dell'istanza;
 * il numero della ricevuta di ogni veicolo, se c'è, va in `ricevute`. Quelli che il PRA non ha radiato tornano
 * tra i da radiare (o «da integrare», con la nota del PRA).
 */
export function registraRadiazione(
  vehicles: Vehicle[],
  lotto: string,
  esito: { data: string; estremi: string; ricevuta?: string; pagamento?: string; ricevute?: Record<string, string>; nonRadiati?: string[]; nota?: string },
  ora = new Date(),
): Esito<Modifica[]> {
  const veicoli = vehicles.filter((v) => v.radiazione?.lotto === lotto && v.radiazione.stato === "richiesta");
  if (veicoli.length === 0) return { ok: false, error: `La richiesta ${lotto} non ha veicoli in attesa.` };
  const estremi = esito.estremi.trim();
  if (!estremi) return { ok: false, error: "Scrivi gli estremi dell'istanza o della ricevuta del PRA." };
  const t = new Date(esito.data).getTime();
  const prima = Math.min(...veicoli.map((v) => mezzanotte(v.radiazione!.richiestaAt ?? v.presaInCarico!.at).getTime()));
  if (!Number.isFinite(t) || t > ora.getTime() || t < prima) return { ok: false, error: "La data della radiazione deve essere tra la richiesta e oggi." };
  const no = new Set(esito.nonRadiati ?? []);
  if (no.size === veicoli.length) return { ok: false, error: "Nessun veicolo radiato: togli la spunta solo da quelli che il PRA non ha radiato." };
  const nota = esito.nota?.trim();
  return {
    ok: true,
    value: veicoli.map((v) =>
      no.has(v.id)
        ? {
            id: v.id,
            patch: {
              radiazione: nota
                ? { ...v.radiazione!, stato: "da integrare", lotto: undefined, integrazione: { at: ora.toISOString(), nota } }
                : { ...v.radiazione!, stato: "da richiedere", lotto: undefined, richiestaAt: undefined },
            },
          }
        : {
            id: v.id,
            patch: {
              radiazione: {
                ...v.radiazione!,
                stato: "completata",
                completataAt: new Date(t).toISOString(),
                estremi: esito.ricevute?.[v.id]?.trim() || estremi,
                estremiIstanza: estremi,
                ricevuta: esito.ricevuta ?? v.radiazione!.ricevuta,
                pagamento: esito.pagamento ?? v.radiazione!.pagamento,
              },
              dossier: { ...v.dossier, status: "completata" },
            },
          },
    ),
  };
}

// ——— Elenco da seguire sul portale (o da portare in agenzia) ———
// Nessun file da caricare trovato nelle fonti: nel RVFU si scelgono i veicoli già presi in carico. L'elenco serve
// per non dimenticarne nessuno e per l'agenzia; il CSV si apre in Excel.

const COLONNE = ["n", "targa", "telaio", "marca", "modello", "numero certificato di rottamazione", "data presa in carico", "scadenza 30 giorni", "intestatario", "codice fiscale intestatario", "id interno"];

// Un testo scritto a mano (nome, intestatario) che inizia con = + - @ Excel lo eseguirebbe come formula:
// davanti si mette un apostrofo, così resta testo
const cella = (x: string | number | undefined) => {
  let s = String(x ?? "");
  if (typeof x === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r\t]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const giornoIt = (iso?: string) => {
  if (!iso) return "";
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
};

/** CSV con il punto e virgola (si apre in Excel italiano), una riga per veicolo. */
export function elencoCsv(veicoli: Vehicle[]): string {
  const righe = veicoli.map((v, i) => [
    i + 1,
    v.plate,
    v.vin,
    v.make,
    v.model,
    v.dossier.number,
    giornoIt(v.presaInCarico?.at),
    giornoIt(scadenzaRadiazione(v)),
    v.visura?.intestatario || v.conferente?.nome || "",
    v.conferente?.cf ?? "",
    v.id,
  ]);
  return "﻿" + [COLONNE, ...righe].map((r) => r.map(cella).join(";")).join("\r\n") + "\r\n";
}
