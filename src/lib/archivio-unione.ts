// Fusione dei salvataggi dei dispositivi nell'archivio di un'azienda. Puro: nessun accesso a file.
// Regola di fondo: un salvataggio aggiunge o aggiorna, non toglie mai. Nessun dispositivo può sostituire l'archivio.
// Collezioni con ID: il server fonde per ID invece di sovrascrivere.
const PREPEND = ["vehicles", "parts", "annunci", "orders", "docs", "firs"] as const; // i nuovi in cima
const APPEND = ["audit", "wasteMoves", "inventory", "rules", "soggetti", "warehouses"] as const; // i nuovi in fondo
const LISTE = [...PREPEND, ...APPEND] as const;
// Il codice lo decide chi usa il gestionale (tipo di ricambio, sigla del magazzino): stesso codice = stessa cosa, non si rinumera
const SENZA_NUMERO: readonly string[] = ["audit", "rules", "soggetti", "warehouses"];
const WHOLE = ["listini", "moduli"] as const; // piccole: si sostituiscono intere

const RICORDA_MODIFICHE = 500; // quante ne ricorda il server per riconoscere un invio ripetuto

type Lista = (typeof LISTE)[number];
export type Rec = Record<string, unknown> & { id?: string; typeId?: string };
export interface Stored {
  schema: string;
  version: number;
  state: Record<string, unknown> | null;
}
export interface Push {
  schema: string;
  changes?: Partial<Record<Lista, Rec[]>>;
  /**
   * Record creati su questo dispositivo e non ancora sul server: lista → id → gettone casuale. Il numero (V-000005) lo
   * sceglie il dispositivo, quindi due telefoni possono scegliere lo stesso: il gettone dice se è lo stesso record
   * rimandato (risposta persa) o un altro, che allora prende un numero nuovo.
   */
  nuovi?: Partial<Record<Lista, Record<string, string>>>;
  /** Record già noti e modificati: lista → id → campi cambiati. Solo quelli si scrivono: due persone possono lavorare sullo stesso veicolo. */
  campi?: Partial<Record<Lista, Record<string, string[]>>>;
  /** Com'erano elenchi e oggetti di `campi` prima della modifica: lista → id → campo → valore. Serve a unire, non a sostituire. */
  basi?: Partial<Record<Lista, Record<string, Record<string, unknown>>>>;
  /** Gettone di ogni modifica: lista → id → gettone. Una modifica già scritta e rimandata (risposta persa) si salta. */
  n?: Partial<Record<Lista, Record<string, string>>>;
  whole?: Partial<Record<(typeof WHOLE)[number], unknown>>;
  /** Com'erano gli elenchi di `whole` prima della modifica. */
  wholeBasi?: Partial<Record<(typeof WHOLE)[number], unknown>>;
  counters?: Record<string, unknown>;
}
/** Numeri cambiati dal server: vecchio id → nuovo id. Il dispositivo li applica ai suoi dati. */
export type Rinominati = Record<string, string>;

const keyOf = (r: Rec) => r.id ?? r.typeId ?? "";
// Registro attività e movimenti: due dispositivi possono generare lo stesso numero nello stesso istante,
// quindi la chiave comprende anche l'ora, così nessuna riga va persa
const keyOfLog = (r: Rec) => `${r.id ?? ""}|${String((r as { at?: string }).at ?? "")}`;
export const chiaveDi = (k: Lista) => (k === "audit" || k === "wasteMoves" ? keyOfLog : keyOf);

const isRec = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
// Confronto per contenuto. Le chiavi si ordinano: il database restituisce gli oggetti con le chiavi in un altro ordine.
const canone = (x: unknown): string =>
  JSON.stringify(x, (_k, v) => (isRec(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v)) ?? "undefined";
export const uguali = (a: unknown, b: unknown): boolean => a === b || canone(a) === canone(b);

const chiaveElemento = (x: unknown) => (isRec(x) && typeof x.id === "string" && x.id ? `id:${x.id}` : canone(x));

function fondiListe(base: unknown[], mio: unknown[], suo: unknown[]): unknown[] {
  const b = new Map(base.map((x) => [chiaveElemento(x), x]));
  const m = new Map(mio.map((x) => [chiaveElemento(x), x]));
  const gia = new Set(suo.map(chiaveElemento));
  return [
    // tolti da me: c'erano prima e nel mio elenco non ci sono più
    ...suo.filter((x) => m.has(chiaveElemento(x)) || !b.has(chiaveElemento(x))).map((x) => (m.has(chiaveElemento(x)) ? fondi(b.get(chiaveElemento(x)), m.get(chiaveElemento(x)), x) : x)),
    // aggiunti da me (quelli che c'erano già e mancano sul server li ha tolti un altro)
    ...mio.filter((x) => !gia.has(chiaveElemento(x)) && !(b.has(chiaveElemento(x)) && uguali(x, b.get(chiaveElemento(x))))),
  ];
}

/**
 * Due persone hanno cambiato lo stesso campo partendo da `base`: restano le modifiche di tutte e due (foto, righe, voci
 * di un oggetto). Solo sullo stesso identico valore vince chi arriva dopo (`mio`).
 */
export function fondi(base: unknown, mio: unknown, suo: unknown): unknown {
  if (base !== undefined) {
    if (uguali(suo, base)) return mio;
    if (uguali(mio, base)) return suo;
  }
  if (Array.isArray(mio) && Array.isArray(suo)) return fondiListe(Array.isArray(base) ? base : [], mio, suo);
  if (isRec(mio) && isRec(suo)) {
    const b = isRec(base) ? base : {};
    const out: Record<string, unknown> = {};
    for (const k of new Set([...Object.keys(suo), ...Object.keys(mio)])) {
      if (k in mio && k in suo) out[k] = fondi(b[k], mio[k], suo[k]);
      else if (k in b && uguali(b[k], k in mio ? mio[k] : suo[k])) continue; // tolto dall'altro, qui non toccato
      else out[k] = k in mio ? mio[k] : suo[k];
    }
    return out;
  }
  return mio;
}

export function mergeList(
  cur: Rec[] = [],
  changed: Rec[] = [],
  prepend: boolean,
  key: (r: Rec) => string = keyOf,
  campi: Record<string, string[]> = {},
  basi: Record<string, Record<string, unknown>> = {},
) {
  const byId = new Map(changed.map((r) => [key(r), r]));
  const next = cur.map((r) => {
    const n = byId.get(key(r));
    if (!n) return r;
    const soli = Object.hasOwn(campi, keyOf(r)) ? campi[keyOf(r)] : undefined;
    if (!soli) return n;
    const b = Object.hasOwn(basi, keyOf(r)) ? basi[keyOf(r)] : {};
    const out: Rec = { ...r };
    for (const c of soli) {
      if (c === "id" || c === "uid") continue;
      if (c in n) out[c] = fondi(Object.hasOwn(b, c) ? b[c] : undefined, n[c], r[c]);
      else delete out[c]; // campo tolto sul dispositivo
    }
    return out;
  });
  const known = new Set(cur.map(key));
  const added = changed.filter((r) => !known.has(key(r)));
  return prepend ? [...added, ...next] : [...next, ...added];
}

// Contatori: vince sempre il più alto, così due dispositivi non riusano lo stesso numero più del necessario
export function maxCounters(a: unknown, b: unknown): unknown {
  if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
  if (a && b && typeof a === "object" && typeof b === "object") {
    const out: Record<string, unknown> = { ...(a as object) };
    for (const [k, v] of Object.entries(b as object)) out[k] = k in out ? maxCounters(out[k], v) : v;
    return out;
  }
  return b ?? a;
}

// Riferimenti dentro i testi: "R-000012", "FT-2026-0007", "/api/…/A-000004". Un numero più lungo non si tocca.
// (Niente «lookbehind» nell'espressione: i Safari prima del 16.4 non lo leggono e la pagina non partirebbe.)
const NUMERO = /(^|[^A-Za-z0-9])([A-Z]{1,3}-(?:\d{4}-)?\d{4,})(?!\d)/g;

/** Applica i numeri nuovi ovunque compaiano (id, riferimenti, righe del registro attività). */
export function rinomina<T>(x: T, mappa: Rinominati): T {
  if (!Object.keys(mappa).length) return x;
  const testo = (v: string) => (v.length > 2000 ? v : v.replace(NUMERO, (tutto, prima: string, n: string) => (Object.hasOwn(mappa, n) ? prima + mappa[n] : tutto)));
  const va = (v: unknown): unknown => {
    if (typeof v === "string") return testo(v);
    if (Array.isArray(v)) {
      const out = v.map(va);
      return out.some((y, i) => y !== v[i]) ? out : v;
    }
    if (v && typeof v === "object") {
      let cambiato = false;
      const out: Record<string, unknown> = {};
      for (const [k, y] of Object.entries(v)) {
        const k2 = testo(k); // anche le chiavi: i prezzi di un ordine sono «codice del pezzo → prezzo»
        out[k2] = va(y);
        if (k2 !== k || out[k2] !== y) cambiato = true;
      }
      return cambiato ? out : v;
    }
    return v;
  };
  return va(x) as T;
}

const CON_NUMERO = /^(.*-)(\d+)$/;

/** Numero libero con lo stesso formato: più alto di quelli dell'archivio, dell'invio e dei contatori già visti. */
export function prossimo(id: string, occupati: Set<string>): string {
  const m = CON_NUMERO.exec(id);
  if (!m) {
    for (let i = 2; ; i++) if (!occupati.has(`${id}-${i}`)) return `${id}-${i}`;
  }
  let max = 0;
  for (const o of occupati) {
    const x = CON_NUMERO.exec(o);
    if (x && x[1] === m[1]) max = Math.max(max, Number(x[2]));
  }
  return `${m[1]}${String(max + 1).padStart(m[2].length, "0")}`;
}

const CONTATORE: Partial<Record<Lista, string>> = { vehicles: "vehicle", parts: "part", annunci: "annuncio", orders: "order", firs: "fir", wasteMoves: "move", inventory: "inventory" };

const annoDi = (iso: unknown) => (typeof iso === "string" ? new Date(iso).getFullYear() : NaN);

/**
 * Numeri già presi da un altro dispositivo: il record in arrivo ne prende uno nuovo e tutto l'invio lo segue.
 * Un record rimandato (stesso gettone) tiene il numero che il server gli aveva già dato.
 */
function assegnaNumeri(st: Record<string, unknown>, body: Push): { body: Push; rinominati: Rinominati } {
  const mappa: Rinominati = {};
  if (!body.nuovi && !body.campi) return { body, rinominati: mappa }; // versione precedente del gestionale ancora aperta
  for (const k of LISTE) {
    const gettoni = body.nuovi?.[k];
    const arrivo = body.changes?.[k];
    if (SENZA_NUMERO.includes(k) || !gettoni || !arrivo?.length) continue;
    const cur = (st[k] as Rec[] | undefined) ?? [];
    const perId = new Map(cur.map((r) => [keyOf(r), r]));
    const perGettone = new Map(cur.filter((r) => typeof r.uid === "string").map((r) => [r.uid as string, r]));
    const occupati = new Set([...cur.map(keyOf), ...arrivo.map(keyOf)]);
    for (const r of arrivo) {
      const id = keyOf(r);
      if (!Object.hasOwn(gettoni, id)) continue;
      const gia = perGettone.get(gettoni[id]);
      if (gia) {
        if (keyOf(gia) !== id) mappa[id] = keyOf(gia);
      } else if (perId.has(id)) {
        mappa[id] = prossimo(id, occupati);
        occupati.add(mappa[id]);
      }
    }
  }
  const b: Push = {
    ...body,
    changes: rinomina(body.changes ?? {}, mappa),
    nuovi: rinomina(body.nuovi, mappa),
    campi: rinomina(body.campi, mappa),
    basi: rinomina(body.basi, mappa),
    n: rinomina(body.n, mappa),
  };
  // Un record «nuovo» che qui c'è già è un invio ripetuto (la risposta si era persa): da allora altri possono averci
  // lavorato. Non si riscrive: passano solo i campi cambiati sul dispositivo dopo la prima partenza.
  for (const k of LISTE) {
    const g = b.nuovi?.[k];
    if (!g) continue;
    const noti = new Set(((st[k] as Rec[] | undefined) ?? []).map(keyOf));
    for (const r of b.changes?.[k] ?? []) {
      const id = keyOf(r);
      if (!Object.hasOwn(g, id) || !noti.has(id) || k === "audit" || Object.hasOwn(b.campi?.[k] ?? {}, id)) continue;
      b.campi = { ...b.campi, [k]: { ...b.campi?.[k], [id]: SENZA_NUMERO.includes(k) ? Object.keys(r) : [] } };
    }
  }
  // Il gettone resta nel record: serve a riconoscerlo se lo stesso invio arriva due volte
  for (const k of LISTE) {
    const g = b.nuovi?.[k];
    if (g && !SENZA_NUMERO.includes(k) && b.changes?.[k]) b.changes[k] = b.changes[k]!.map((r) => (Object.hasOwn(g, keyOf(r)) ? { ...r, uid: g[keyOf(r)] } : r));
  }
  // Numero progressivo del registro rifiuti: unico nell'anno e, una volta assegnato, fisso. Se un altro dispositivo
  // l'ha già usato si prende il successivo.
  if (b.changes?.wasteMoves?.length) {
    const cur = (st.wasteMoves as Rec[] | undefined) ?? [];
    const perId = new Map(cur.map((r) => [keyOf(r), r]));
    const usati = new Map<number, Set<number>>(); // anno → numeri
    const anno = (r: Rec) => {
      const a = annoDi(r.registeredAt);
      if (!usati.has(a)) usati.set(a, new Set());
      return usati.get(a)!;
    };
    for (const r of cur) if (typeof r.numero === "number") anno(r).add(r.numero);
    b.changes.wasteMoves = b.changes.wasteMoves.map((r) => {
      if (typeof r.numero !== "number") return r;
      const gia = perId.get(keyOf(r))?.numero;
      if (typeof gia === "number") return gia === r.numero ? r : { ...r, numero: gia };
      const n = anno(r);
      const libero = n.has(r.numero) ? Math.max(...n) + 1 : r.numero;
      n.add(libero);
      return libero === r.numero ? r : { ...r, numero: libero };
    });
  }
  return { body: b, rinominati: mappa };
}

/** Porta i contatori almeno al numero più alto presente in ogni lista. */
export function contatoriAlmeno(st: Record<string, unknown>): unknown {
  const minimi: Record<string, unknown> = {};
  for (const [k, c] of Object.entries(CONTATORE)) {
    const max = Math.max(0, ...((st[k] as Rec[] | undefined) ?? []).map((r) => Number(CON_NUMERO.exec(keyOf(r))?.[2] ?? 0)));
    if (max) minimi[c] = max;
  }
  const docs: Record<string, number> = {};
  for (const r of (st.docs as Rec[] | undefined) ?? []) {
    const m = /^([A-Z]+)-\d{4}-(\d+)$/.exec(keyOf(r));
    if (m) docs[m[1]] = Math.max(docs[m[1]] ?? 0, Number(m[2]));
  }
  if (Object.keys(docs).length) minimi.docs = docs;
  return maxCounters(st.counters, minimi);
}

export function unisciConNumeri(s: Stored, arrivo: Push): { stored: Stored; rinominati: Rinominati } {
  if (!s.state) throw new Error("Archivio assente: niente da unire.");
  const st = { ...s.state };
  const { body, rinominati } = assegnaNumeri(st, arrivo);
  // Modifiche già scritte la prima volta: rimandarle annullerebbe quello che un altro ha cambiato dopo
  const fatte = new Set(Array.isArray(st.applicati) ? (st.applicati as string[]) : []);
  const nuove: string[] = [];
  for (const k of LISTE) {
    const n = body.n?.[k];
    if (!n || !body.changes?.[k]) continue;
    body.changes[k] = body.changes[k]!.filter((r) => {
      const g = Object.hasOwn(n, keyOf(r)) ? n[keyOf(r)] : undefined;
      if (typeof g !== "string") return true;
      if (fatte.has(g)) return false;
      nuove.push(g.slice(0, 40));
      return true;
    });
  }
  if (nuove.length) st.applicati = [...fatte, ...nuove].slice(-RICORDA_MODIFICHE);
  for (const k of LISTE) {
    const righe = body.changes?.[k];
    if (righe?.length) st[k] = mergeList(st[k] as Rec[], righe, (PREPEND as readonly string[]).includes(k), chiaveDi(k), body.campi?.[k], body.basi?.[k]);
  }
  for (const k of WHOLE) if (body.whole?.[k] !== undefined) st[k] = body.wholeBasi?.[k] !== undefined ? fondi(body.wholeBasi[k], body.whole[k], st[k]) : body.whole[k];
  if (body.counters) st.counters = maxCounters(st.counters, body.counters);
  if (Object.keys(rinominati).length) st.counters = contatoriAlmeno(st);
  return { stored: { schema: s.schema, version: s.version + 1, state: st }, rinominati };
}

/**
 * Sul dispositivo: il numero dato dal server può essere già usato qui da un record creato mentre l'invio era in viaggio.
 * Quel record, che il server non ha ancora, si sposta su un numero libero: due record non si confondono mai.
 */
export function mappaCompleta(mappa: Rinominati, idLocali: Iterable<string>): Rinominati {
  const locali = new Set(idLocali);
  const out: Rinominati = { ...mappa };
  const occupati = new Set([...locali, ...Object.values(mappa)]);
  for (const nuovo of Object.values(mappa)) {
    if (!locali.has(nuovo) || Object.hasOwn(mappa, nuovo)) continue;
    out[nuovo] = prossimo(nuovo, occupati);
    occupati.add(out[nuovo]);
  }
  return out;
}

export const unisciPush = (s: Stored, body: Push): Stored => unisciConNumeri(s, body).stored;

/** Un salvataggio si unisce solo a un archivio che c'è e ha lo stesso schema. Altrimenti 409: non si sostituisce mai nulla. */
export function esitoPush(cur: Stored, body: Push): "unisci" | 409 {
  return cur.state && cur.schema === body.schema ? "unisci" : 409;
}

/**
 * Cintura di sicurezza prima di ogni scrittura: le righe che c'erano ci sono ancora tutte. Restituisce cosa manca
 * (vuoto: tutto a posto). Veicoli, registro rifiuti e documenti non si cancellano mai dal gestionale.
 */
export function righePerse(prima: Record<string, unknown> | null, dopo: Record<string, unknown> | null): string[] {
  if (!prima) return [];
  const perse: string[] = [];
  for (const k of LISTE) {
    const c = chiaveDi(k);
    const ora = new Set(((dopo?.[k] as Rec[] | undefined) ?? []).map(c));
    for (const r of (prima[k] as Rec[] | undefined) ?? []) if (!ora.has(c(r))) perse.push(`${k}:${c(r)}`);
  }
  return perse;
}
