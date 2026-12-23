// Diario delle modifiche non ancora arrivate al server. Ogni modifica ci entra nell'istante in cui si fa (nel browser,
// accanto alla copia locale dell'azienda) e ne esce solo quando il server ha risposto che l'ha scritta: app chiusa, telefono
// spento, rete assente, sessione scaduta o abbonamento da pagare non fanno perdere niente. Nessuna scadenza.
// Puro. Quello che si rimanda al server si ricostruisce campo per campo (nel browser chiunque può modificarlo).
import { chiaveDi, maxCounters, mergeList, uguali, type Push } from "./archivio-unione";

type Rec = Record<string, unknown>;
const IN_CIMA = ["vehicles", "parts", "annunci", "orders", "docs", "firs"]; // i nuovi in cima all'elenco
/**
 * uid: record creato qui e non ancora sul server. campi: record noto, solo questi campi sono cambiati. Nessuno dei due:
 * code salvate da versioni precedenti (record intero). n: cambia a ogni modifica, dice se la voce è ancora quella inviata.
 * partita: il record nuovo è già stato mandato almeno una volta, ma la risposta può essersi persa: da lì in poi si segnano
 * anche i campi cambiati, così un invio ripetuto non copre quello che altri hanno scritto nel frattempo.
 * basi: com'erano elenchi e oggetti prima della modifica, per unirli a quelli degli altri.
 * soloFoto: il server ha già tutto tranne le foto di `campi`, che sono ancora solo su questo telefono.
 */
type Voce = { k: string; r: Rec; at: number; uid?: string; campi?: string[]; n?: string; partita?: true; basi?: Rec; soloFoto?: true };
type Intero = { v: unknown; n: string; base?: unknown };
export type Contatori = Record<string, number | Record<string, number>>;
export type CodaInSospeso = {
  v: 1;
  schema: string;
  voci: Voce[];
  interi?: Record<string, Intero>;
  counters?: { valori: Contatori; at: number };
};
/** Una modifica: il record com'è adesso e com'era l'ultima volta che il diario o il server lo conoscevano (assente: è nuovo). */
export type Modifica = { k: string; r: Rec; prima?: Rec };
export type Liste = { liste: readonly string[]; interi: readonly string[] };

const isRec = (x: unknown): x is Rec => !!x && typeof x === "object" && !Array.isArray(x);
export const idDi = (r: Rec): string | null => (typeof r.id === "string" && r.id ? r.id : typeof r.typeId === "string" && r.typeId ? r.typeId : null);
const numero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const gettone = () => (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`);
const gettoneCorto = () => gettone().replaceAll("-", "").slice(0, 12);
// Come sul server: due dispositivi (o due schede) possono dare lo stesso numero a due righe del registro attività
const chiave = (k: string, r: Rec) => `${k}\u0000${idDi(r)}${k === "audit" ? `|${String(r.at ?? "")}` : ""}`;

// Contatori: numeri, e al massimo un livello annidato di numeri (es. docs: { P, DC, FT, NC }: la numerazione dei
// documenti fiscali, che non va persa). Tutto il resto si scarta.
function numeri(x: unknown): Contatori | null {
  if (!isRec(x)) return null;
  const out: Contatori = {};
  for (const [k, v] of Object.entries(x)) {
    if (numero(v)) out[k] = v;
    else if (isRec(v)) {
      const dentro = Object.fromEntries(Object.entries(v).filter(([, n]) => numero(n))) as Record<string, number>;
      if (Object.keys(dentro).length) out[k] = dentro;
    }
  }
  return Object.keys(out).length ? out : null;
}

// Unione di due serie di contatori: le chiavi annidate si uniscono una per una, vince il valore più recente
function unisciContatori(a: Contatori, b: Contatori): Contatori {
  const out: Contatori = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const prima = out[k];
    out[k] = isRec(v) && isRec(prima) ? { ...prima, ...v } : v;
  }
  return out;
}

/** Legge un diario salvato tenendo solo ciò che ha la forma attesa ed è dello schema giusto. */
export function leggiCoda(raw: unknown, schema: string, l: Liste): CodaInSospeso | null {
  if (!isRec(raw) || raw.v !== 1 || raw.schema !== schema || !Array.isArray(raw.voci)) return null;
  const voci: Voce[] = [];
  for (const v of raw.voci) {
    if (!isRec(v) || typeof v.k !== "string" || !l.liste.includes(v.k) || !isRec(v.r) || !idDi(v.r)) continue;
    voci.push({
      k: v.k,
      r: v.r,
      at: numero(v.at) ? v.at : 0,
      ...(typeof v.uid === "string" && v.uid ? { uid: v.uid } : {}),
      ...(Array.isArray(v.campi) ? { campi: v.campi.filter((c): c is string => typeof c === "string") } : {}),
      ...(typeof v.n === "string" ? { n: v.n } : {}),
      ...(v.partita === true ? { partita: true as const } : {}),
      ...(isRec(v.basi) ? { basi: v.basi } : {}),
      ...(v.soloFoto === true ? { soloFoto: true as const } : {}),
    });
  }
  const interi: Record<string, Intero> = {};
  if (isRec(raw.interi)) for (const k of l.interi) {
    const x = raw.interi[k];
    if (isRec(x) && Array.isArray(x.v) && typeof x.n === "string") interi[k] = { v: x.v, n: x.n, ...(Array.isArray(x.base) ? { base: x.base } : {}) };
  }
  const c = isRec(raw.counters) ? numeri(raw.counters.valori) : null;
  return {
    v: 1,
    schema,
    voci,
    ...(Object.keys(interi).length ? { interi } : {}),
    ...(c ? { counters: { valori: c, at: numero((raw.counters as Rec).at) ? ((raw.counters as Rec).at as number) : 0 } } : {}),
  };
}

const cambiati = (r: Rec, prima: Rec) => [...new Set([...Object.keys(r), ...Object.keys(prima)])].filter((c) => !uguali(r[c], prima[c]));

// ——— Foto ancora solo nel telefono ———
// Nel record mandato al server non ci sono mai: si caricano una a una e poi ci va il loro indirizzo. Intanto il resto del
// record parte: una foto che non si carica non deve fermare un veicolo.
const INIZIO_FOTO = "data:image/jpeg;base64,";
/** Foto spostata in IndexedDB perché nella memoria normale del browser non ci stava: nel diario resta questo segno. */
export const SEGNO_FOTO = "foto-telefono:";
const locale = (x: unknown) => typeof x === "string" && (x.startsWith(INIZIO_FOTO) || x.startsWith(SEGNO_FOTO));
const conFoto = (x: unknown): boolean => locale(x) || (!!x && typeof x === "object" && Object.values(x).some(conFoto));
/** Il record come lo può avere il server: senza le foto che sono ancora solo qui. */
export function senzaFoto<T>(x: T): T {
  if (!conFoto(x)) return x;
  if (Array.isArray(x)) return x.filter((v) => !locale(v) && !(isRec(v) && Object.values(v).some(locale))).map(senzaFoto) as T;
  return Object.fromEntries(Object.entries(x as Rec).filter(([, v]) => !locale(v)).map(([k, v]) => [k, senzaFoto(v)])) as T;
}
const campiConFoto = (v: Voce) => Object.keys(v.r).filter((c) => (v.uid && !v.partita ? true : v.campi ? v.campi.includes(c) : true) && conFoto(v.r[c]));
const basiDi = (r: Rec, campi: string[]): Rec =>
  Object.fromEntries(campi.filter((c) => !!r[c] && typeof r[c] === "object").map((c) => [c, senzaFoto(r[c])]));

/** Aggiunge al diario le modifiche di adesso. Per ogni record resta una voce sola, con la copia più recente. */
export function aggiungiInSospeso(
  prima: unknown,
  schema: string,
  l: Liste,
  mod: { modifiche?: Modifica[]; interi?: Record<string, unknown>; interiPrima?: Record<string, unknown>; counters?: unknown },
  ora: number,
): CodaInSospeso {
  const base = leggiCoda(prima, schema, l) ?? { v: 1 as const, schema, voci: [] };
  const per = new Map(base.voci.map((v) => [chiave(v.k, v.r), v]));
  for (const m of mod.modifiche ?? []) {
    if (!l.liste.includes(m.k) || !isRec(m.r)) continue;
    const id = idDi(m.r);
    if (!id) continue;
    const gia = per.get(chiave(m.k, m.r));
    const v: Voce = { k: m.k, r: m.r, at: ora, n: gettoneCorto() };
    // Campi cambiati da quando il server conosce il record (o potrebbe conoscerlo), con i valori di partenza
    const segna = (prima: Rec) => {
      const ora = cambiati(m.r, prima);
      v.campi = [...new Set([...(gia?.campi ?? []), ...ora])];
      v.basi = { ...basiDi(prima, ora.filter((c) => !gia?.campi?.includes(c))), ...gia?.basi };
    };
    if (gia?.uid) {
      v.uid = gia.uid; // creato qui e non ancora confermato: resta nuovo
      if (gia.partita) {
        v.partita = true;
        segna(m.prima ?? gia.r);
      }
    } else if (gia && !gia.campi) {
      // voce di una versione precedente: si continua a mandare il record intero
    } else if (m.prima) {
      segna(m.prima);
      if (!v.campi!.length) continue; // stesso contenuto di prima: niente da mandare
    } else v.uid = gettone();
    per.set(chiave(m.k, m.r), v);
  }
  const interi = { ...base.interi };
  for (const [k, v] of Object.entries(mod.interi ?? {})) {
    if (!l.interi.includes(k) || !Array.isArray(v)) continue;
    const base = interi[k] ? interi[k].base : mod.interiPrima?.[k];
    interi[k] = { v, n: gettone(), ...(Array.isArray(base) ? { base } : {}) };
  }
  const c = numeri(mod.counters);
  const cont = c ? { valori: unisciContatori(base.counters?.valori ?? {}, c), at: ora } : base.counters;
  return {
    v: 1,
    schema,
    voci: [...per.values()],
    ...(Object.keys(interi).length ? { interi } : {}),
    ...(cont ? { counters: cont } : {}),
  };
}

export const quante = (c: CodaInSospeso | null): number => (c ? c.voci.filter((v) => v.k !== "audit").length + Object.keys(c.interi ?? {}).length : 0);
export const vuota = (c: CodaInSospeso | null): boolean => !c || (c.voci.length === 0 && !c.interi && !c.counters);

// Vercel accetta corpi fino a 4,5 MB: con molte foto rimaste nel telefono l'invio si divide. I veicoli per primi, poi
// il resto nell'ordine in cui è stato fatto.
export const INVIO_MASSIMO = 2_000_000;
export type Invio = { corpo: Push; voci: { c: string; n?: string; foto: string[]; r: Rec }[]; interi: Record<string, string>; contatori: Contatori | null; ultimo: boolean };

/** Il prossimo invio, ricostruito solo dai campi tipizzati; null se non c'è niente da mandare. */
export function prossimoInvio(c: CodaInSospeso | null, massimo = INVIO_MASSIMO): Invio | null {
  if (vuota(c)) return null;
  // Quelle a cui manca solo una foto aspettano la foto
  const mandabili = c!.voci.filter((v) => !(v.soloFoto && campiConFoto(v).length));
  const voci = [...mandabili.filter((v) => v.k === "vehicles"), ...mandabili.filter((v) => v.k !== "vehicles")];
  if (!voci.length && !c!.interi && !c!.counters) return null;
  const changes: Record<string, Rec[]> = {};
  const nuovi: Record<string, Record<string, string>> = {};
  const campi: Record<string, Record<string, string[]>> = {};
  const basi: Record<string, Record<string, Rec>> = {};
  const gettoni: Record<string, Record<string, string>> = {};
  const prese: Invio["voci"] = [];
  let peso = 0;
  for (const v of voci) {
    const foto = campiConFoto(v);
    const r = senzaFoto(v.r);
    const p = JSON.stringify(r).length + JSON.stringify(v.basi ?? {}).length;
    if (prese.length && peso + p > massimo) break;
    peso += p;
    const id = idDi(v.r)!;
    (changes[v.k] ??= []).push(r);
    if (v.uid) (nuovi[v.k] ??= {})[id] = v.uid;
    // Con una foto ancora da caricare la stessa voce parte due volte (prima i dati, poi la foto): non è un invio ripetuto
    if (v.campi && v.n && !v.soloFoto) (gettoni[v.k] ??= {})[id] = v.n;
    if (v.campi || v.partita) (campi[v.k] ??= {})[id] = v.campi ?? [];
    if (v.basi && Object.keys(v.basi).length) (basi[v.k] ??= {})[id] = v.basi;
    prese.push({ c: chiave(v.k, v.r), n: v.n, foto, r });
  }
  const ultimo = prese.length === voci.length;
  const interi = ultimo ? (c!.interi ?? {}) : {};
  return {
    corpo: {
      schema: c!.schema,
      changes,
      ...(Object.keys(nuovi).length ? { nuovi } : {}),
      ...(Object.keys(campi).length ? { campi } : {}),
      ...(Object.keys(basi).length ? { basi } : {}),
      ...(Object.keys(gettoni).length ? { n: gettoni } : {}),
      ...(Object.keys(interi).length ? { whole: Object.fromEntries(Object.entries(interi).map(([k, x]) => [k, x.v])) } : {}),
      ...(Object.values(interi).some((x) => x.base) ? { wholeBasi: Object.fromEntries(Object.entries(interi).filter(([, x]) => x.base).map(([k, x]) => [k, x.base])) } : {}),
      ...(c!.counters ? { counters: c!.counters.valori } : {}),
    },
    voci: prese,
    interi: Object.fromEntries(Object.entries(interi).map(([k, x]) => [k, x.n])),
    contatori: c!.counters?.valori ?? null,
    ultimo,
  };
}

/** Da chiamare (e salvare) prima di mandare: i record nuovi dell'invio potrebbero arrivare anche se la risposta si perde. */
export function segnaPartite(c: CodaInSospeso | null, invio: Invio): CodaInSospeso | null {
  const inviate = new Set(invio.voci.map((v) => v.c));
  if (!c?.voci.some((v) => v.uid && !v.partita && inviate.has(chiave(v.k, v.r)))) return c;
  // Le foto non partite contano come già cambiate: il server il record l'ha avuto senza
  return {
    ...c,
    voci: c.voci.map((v) => {
      if (!v.uid || v.partita || !inviate.has(chiave(v.k, v.r))) return v;
      const foto = campiConFoto(v);
      return { ...v, partita: true as const, ...(foto.length ? { campi: foto, basi: basiDi(v.r, foto) } : {}) };
    }),
  };
}

/** Il primo testo che sta nel diario e somiglia a una foto rimasta nel telefono (saltando quelle già rifiutate dal server). */
export function primaFoto(c: CodaInSospeso | null, salta: ReadonlySet<string>): string | null {
  let trovata: string | null = null;
  const cerca = (x: unknown): boolean => {
    if (typeof x === "string") {
      if (!x.startsWith(INIZIO_FOTO) || salta.has(x)) return false;
      trovata = x;
      return true;
    }
    return !!x && typeof x === "object" && Object.values(x).some(cerca);
  };
  c?.voci.some((v) => cerca(v.r));
  return trovata;
}

/** Sostituisce un testo ovunque compaia per intero (la foto rimasta nel telefono → il suo indirizzo sul server). */
export function sostituisci<T>(x: T, da: string, a: string): T {
  if (x === (da as unknown)) return a as T;
  if (Array.isArray(x)) {
    const out = x.map((v) => sostituisci(v, da, a));
    return (out.some((v, i) => v !== x[i]) ? out : x) as T;
  }
  if (x && typeof x === "object") {
    const voci = Object.entries(x).map(([k, v]) => [k, sostituisci(v, da, a)] as const);
    return voci.some(([k, v]) => v !== (x as Rec)[k]) ? (Object.fromEntries(voci) as T) : x;
  }
  return x;
}

/** Foto caricata: nel diario al suo posto va l'indirizzo. Le voci toccate sono modifiche nuove, il server non le salta. */
export function fotoCaricata(c: CodaInSospeso | null, foto: string, url: string): CodaInSospeso | null {
  if (!c) return null;
  return {
    ...c,
    voci: c.voci.map((v) => {
      const r = sostituisci(v.r, foto, url);
      return r === v.r ? v : { ...v, r, n: gettoneCorto() };
    }),
  };
}

/** Rimette nello stato le modifiche del diario (copia locale vecchia o mancante, oppure fatte in un'altra scheda). */
export function applicaCoda(stato: Rec, c: CodaInSospeso | null): Rec {
  if (!c) return {};
  const out: Rec = {};
  for (const k of new Set(c.voci.map((v) => v.k))) {
    const voci = c.voci.filter((v) => v.k === k);
    const note = voci.filter((v) => !v.uid && v.campi);
    const campi = Object.fromEntries(note.map((v) => [idDi(v.r)!, v.campi!]));
    const basi = Object.fromEntries(note.map((v) => [idDi(v.r)!, v.basi ?? {}]));
    out[k] = mergeList(stato[k] as Rec[] | undefined, voci.map((v) => v.r), IN_CIMA.includes(k), chiaveDi(k as "audit"), campi, basi);
  }
  for (const [k, x] of Object.entries(c.interi ?? {})) out[k] = x.v;
  if (c.counters) out.counters = maxCounters(stato.counters, c.counters.valori);
  return out;
}

const ugualiNumeri = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Il server ha scritto `invio`: escono dal diario solo le voci rimaste com'erano quando sono partite. Quelle cambiate nel
 * frattempo restano, con i soli campi cambiati (il resto il server ce l'ha). Restano anche le foto non ancora caricate.
 */
export function togliInviate(c: CodaInSospeso | null, invio: Invio): CodaInSospeso | null {
  if (!c) return null;
  const inviate = new Map(invio.voci.map((v) => [v.c, v]));
  const voci = c.voci.flatMap((v): Voce[] => {
    const inv = inviate.get(chiave(v.k, v.r));
    if (!inv) return [v];
    const { uid: _uid, partita: _p, soloFoto: _s, ...resto } = v;
    void _uid, _p, _s;
    const arrivato = (campi: string[]) => ({ campi, basi: basiDi(inv.r, campi) });
    if (inv.n === v.n) return inv.foto.length ? [{ ...resto, ...arrivato(inv.foto), soloFoto: true }] : [];
    // I valori appena arrivati sul server sono la nuova base
    const campi = [...new Set([...cambiati(v.r, inv.r), ...inv.foto])];
    return campi.length ? [{ ...resto, ...arrivato(campi) }] : [];
  });
  const interi = Object.fromEntries(
    Object.entries(c.interi ?? {}).flatMap(([k, x]) => {
      if (!(k in invio.interi)) return [[k, x]];
      return invio.interi[k] === x.n ? [] : [[k, { ...x, base: (invio.corpo.whole as Rec)[k] }]];
    }),
  ) as Record<string, Intero>;
  const cont = c.counters && !(invio.ultimo && ugualiNumeri(c.counters.valori, invio.contatori)) ? c.counters : undefined;
  const out: CodaInSospeso = { v: 1, schema: c.schema, voci, ...(Object.keys(interi).length ? { interi } : {}), ...(cont ? { counters: cont } : {}) };
  return vuota(out) ? null : out;
}
