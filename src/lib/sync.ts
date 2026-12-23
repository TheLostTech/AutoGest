"use client";

// Sincronizzazione tra i dispositivi dell'azienda (telefoni, computer) tramite /api/archivio.
// Ruolo e veicolo attivo restano propri di ogni dispositivo; tutto il resto è condiviso.
// Ogni modifica entra subito nel diario del dispositivo (sync-in-sospeso.ts) e ne esce solo quando il server l'ha
// scritta. Finché il diario non è vuoto non si applica mai uno stato letto dal server: cancellerebbe il lavoro non inviato.
import { useSyncExternalStore } from "react";
import { abilitaSalvataggioLocale, STORE_SCHEMA, useStore } from "./store";
import { normalizzaMovimenti } from "./periodo";
import { percorsoPubblico } from "./accesso/percorsi";
import { intestazioniPassive } from "./accesso/attivita";
import { contatoriAlmeno, mappaCompleta, maxCounters, rinomina, uguali, type Rinominati } from "./archivio-unione";
import { leggiGrande, scriviGrande, togliGrande } from "./diario-grande";
import { aggiungiInSospeso, applicaCoda, fotoCaricata, idDi, leggiCoda, primaFoto, prossimoInvio, quante, segnaPartite, SEGNO_FOTO, sostituisci, togliInviate, vuota, type CodaInSospeso, type Modifica } from "./sync-in-sospeso";
import { aziendaFissata, fetchAzienda, segnalaAziendaCambiata, suAziendaCambiata } from "./accesso/azienda-client";
import { MOTIVO_AZIENDA_CAMBIATA } from "./accesso/regole";
import { riprendeDopoPagamento } from "./abbonamento";

const PREPEND = ["vehicles", "parts", "annunci", "orders", "docs", "firs"] as const;
const APPEND = ["audit", "wasteMoves", "inventory", "rules", "soggetti", "warehouses"] as const;
const LISTS = [...PREPEND, ...APPEND] as const;
const WHOLE = ["listini", "moduli"] as const;
const SHARED = [...LISTS, ...WHOLE, "counters"] as const;

type S = ReturnType<typeof useStore.getState>;
type Rec = { id?: string; typeId?: string };

let version = 0;
let applying = false;
let inviando: Promise<void> | null = null; // un invio per volta
let leggendo: Promise<void> | null = null; // una lettura per volta
let invii = 0; // invii finiti: una lettura partita prima di un invio ha dati vecchi e si butta
let timer: ReturnType<typeof setTimeout> | undefined;
let synced: Partial<S> = {}; // ultimo stato già nel diario o sul server (riferimenti), per calcolare cosa è cambiato

// Primo allineamento vero con il server (lettura riuscita). Il riallineamento eBay e
// l'import delle vendite lo aspettano: con dati vecchi del dispositivo manderebbero a eBay quantità sbagliate.
let allineato = false;
let segnaAllineato: () => void = () => undefined;
const primoAllineamento = new Promise<void>((r) => {
  segnaAllineato = () => {
    allineato = true;
    r();
  };
});
/** Si risolve dopo la prima lettura riuscita dal server. Il timeout di avvio non conta. */
export const syncPronto = (): Promise<void> => primoAllineamento;
export const syncAllineato = (): boolean => allineato;

// Avviso per l'utente quando la sincronizzazione si ferma (archivio di versione diversa, accesso perso).
// Dopo l'avviso non si riprova da soli: niente cicli di richieste.
export type AvvisoSync = { titolo: string; testo: string; ricarica?: boolean };
let avviso: AvvisoSync | null = null;
let fermata = false;
let inUscita = false; // uscita in corso (blocco per inattività, "Esci"): chi esce porta già all'accesso

// Il server ha rifiutato una scrittura con 402 (abbonamento non pagato). Finché resta così non si scrive: le letture
// continuano, le modifiche restano nel diario e partono quando una lettura dice che l'azienda non è più bloccata.
// Non si azzera al cambio di azienda perché la pagina non cambia mai azienda senza ricaricarsi (fissaAzienda, Hydrator).
let attesaPagamento = false;
/** Le modifiche di questo dispositivo aspettano il pagamento dell'abbonamento (le legge il riquadro di pagamento). */
export const inAttesaDiPagamento = (): boolean => attesaPagamento;
const ascoltatoriAvviso = new Set<() => void>();
function mostraAvviso(titolo: string, testo: string, ricarica = false) {
  avviso = { titolo, testo, ...(ricarica ? { ricarica } : {}) };
  ascoltatoriAvviso.forEach((f) => f());
}
function fermaConAvviso(testo: string, titolo = "Archivio con versione diversa.", ricarica = false) {
  fermata = true;
  clearTimeout(timer);
  mostraAvviso(titolo, testo, ricarica);
}
export const useSyncAvviso = (): AvvisoSync | null =>
  useSyncExternalStore(
    (f) => (ascoltatoriAvviso.add(f), () => void ascoltatoriAvviso.delete(f)),
    () => avviso,
    () => null,
  );

class ErroreApi extends Error {
  readonly stato: number;
  readonly motivo?: string;
  constructor(stato: number, motivo?: string) {
    super(`archivio ${stato}`);
    this.stato = stato;
    this.motivo = motivo;
  }
}

// La sessione è passata a un'altra azienda (altra scheda): questa scheda smette subito di leggere e scrivere.
// Le modifiche non ancora inviate restano nel diario di QUESTA azienda (la chiave dello store è la sua) e
// partono al prossimo ingresso in questa azienda; il salvataggio nel browser si spegne, così la copia locale di questa
// azienda non viene riscritta mentre un'altra scheda lavora su un'altra.
function fermaPerAziendaCambiata() {
  if (fermata && avviso?.ricarica) return;
  const giaFermata = fermata;
  fermata = true;
  clearTimeout(timer);
  if (!giaFermata) annota();
  abilitaSalvataggioLocale(false);
  mostraAvviso(
    "Azienda cambiata.",
    "In un'altra scheda di questo browser è stata aperta un'altra azienda: questa pagina non legge e non salva più nulla. Ricarica per continuare.",
    true,
  );
}
suAziendaCambiata(fermaPerAziendaCambiata);

// 401: la sessione non vale più, si torna all'accesso (tranne sulle pagine pubbliche). 403/409: ci si ferma con un avviso.
// 402: abbonamento non pagato, le modifiche aspettano il pagamento. In ogni caso il diario resta com'è: niente si butta.
function gestisciRifiuto(e: unknown): boolean {
  if (!(e instanceof ErroreApi)) return false;
  if (e.stato === 402 && e.motivo === "abbonamento") {
    attesaPagamento = true;
    return true;
  }
  if (e.stato === 409 && e.motivo === MOTIVO_AZIENDA_CAMBIATA) {
    segnalaAziendaCambiata(); // già segnalato da fetchAzienda: qui per sicurezza
    return true;
  }
  if (e.stato === 401) {
    fermata = true;
    if (typeof window !== "undefined" && !inUscita && !percorsoPubblico(window.location.pathname)) {
      window.location.assign(`/accesso?da=${encodeURIComponent(window.location.pathname + window.location.search)}`);
    }
    return true;
  }
  if (e.stato === 409) {
    fermaConAvviso("L'archivio dell'azienda ha una versione diversa da quella di questo dispositivo: i dati non vengono più sincronizzati. Contatta l'assistenza.");
    return true;
  }
  if (e.stato === 403) {
    fermaConAvviso("Non hai più accesso a questa azienda: i dati non vengono più sincronizzati. Accedi di nuovo.", "Accesso cambiato.");
    return true;
  }
  return false;
}

const pick = (s: S) => Object.fromEntries(SHARED.map((k) => [k, s[k]])) as Partial<S>;

// Dal server si accettano solo i campi condivisi, e solo se hanno la forma attesa:
// ruolo, veicolo attivo e funzioni dello store non possono essere sovrascritti da fuori.
function sanitize(raw: unknown): Partial<S> | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of [...LISTS, ...WHOLE]) {
    if (!(k in r)) continue;
    if (!Array.isArray(r[k]) || !(r[k] as unknown[]).every((x) => x && typeof x === "object")) return null;
    out[k] = r[k];
  }
  if (Array.isArray(out.wasteMoves)) out.wasteMoves = normalizzaMovimenti(out.wasteMoves as { causale?: string }[]);
  if ("counters" in r) {
    const c = r.counters;
    if (!c || typeof c !== "object" || Array.isArray(c)) return null;
    out.counters = c;
  }
  return out as Partial<S>;
}
// Una richiesta che non risponde mai non deve bloccare le successive. Ripetere un invio non crea doppioni.
const entro = (secondi: number) => (typeof AbortSignal.timeout === "function" ? AbortSignal.timeout(secondi * 1000) : undefined);

async function api(method: "GET" | "PUT", body?: unknown) {
  // `da`: se la versione è ancora quella che abbiamo il server non rimanda tutto l'archivio
  const r = await fetchAzienda(method === "GET" && version ? `/api/archivio?da=${version}` : "/api/archivio", {
    method,
    cache: "no-store",
    // Le letture partono da sole ogni 2,5 s: non sono attività della persona (le scritture sì)
    headers: body ? { "Content-Type": "application/json" } : method === "GET" ? intestazioniPassive() : undefined,
    body: body ? JSON.stringify(body) : undefined,
    signal: entro(method === "GET" ? 30 : 60),
  });
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { motivo?: string };
    throw new ErroreApi(r.status, j.motivo);
  }
  return r.json();
}

// ——— Diario delle modifiche ———
// Accanto alla copia locale della stessa azienda (la chiave dello store contiene l'id dell'azienda).
const chiaveDiario = () => `${useStore.persist.getOptions().name}:in-sospeso`;
const CAMPI_DIARIO = { liste: LISTS, interi: WHOLE };
// Solo se il browser non lascia scrivere niente: il diario vive in memoria e l'avviso dice di non chiudere la pagina.
let inMemoria: CodaInSospeso | null = null;
// Foto che non stanno in localStorage: nel diario c'è un segno, la foto è in IndexedDB (e qui, finché la pagina è aperta)
const fotoDi = new Map<string, string>(); // segno → foto
const fotoDaScrivere = new Set<string>(); // segni non ancora sul disco
const RE_SEGNO = new RegExp(`${SEGNO_FOTO}[a-z0-9-]+`, "g");

// Cosa vede l'utente: quante modifiche aspettano, da quando, e se stanno solo in memoria (chiudendo la pagina si perderebbero)
export type DaInviare = { quante: number; da: number; aRischio: boolean };
let daInviare: DaInviare | null = null;
const ascoltatoriDiario = new Set<() => void>();
function aggiornaDaInviare(c: CodaInSospeso | null) {
  const n = quante(c);
  const nuovo = n ? { quante: n, da: daInviare?.da ?? Date.now(), aRischio: inMemoria !== null || fotoDaScrivere.size > 0 } : null;
  if (JSON.stringify(nuovo) === JSON.stringify(daInviare)) return;
  daInviare = nuovo;
  ascoltatoriDiario.forEach((f) => f());
}
export const useDaInviare = (): DaInviare | null =>
  useSyncExternalStore(
    (f) => (ascoltatoriDiario.add(f), () => void ascoltatoriDiario.delete(f)),
    () => daInviare,
    () => null,
  );

const conSegni = (t: string) => {
  let out = t;
  for (const [segno, foto] of fotoDi) out = out.replaceAll(`"${foto}"`, `"${segno}"`);
  return out;
};

function leggiDiario(): CodaInSospeso | null {
  if (inMemoria) return inMemoria;
  try {
    const t = localStorage.getItem(chiaveDiario());
    if (!t) return null;
    return leggiCoda(JSON.parse(t, (_k, v) => (typeof v === "string" && v.startsWith(SEGNO_FOTO) ? (fotoDi.get(v) ?? v) : v)), STORE_SCHEMA, CAMPI_DIARIO);
  } catch {
    return null;
  }
}

function scriviDiario(c: CodaInSospeso | null) {
  const k = chiaveDiario();
  let testo = vuota(c) ? null : conSegni(JSON.stringify(c));
  let scritto = scriviPiccolo(k, testo);
  if (!scritto && testo) {
    // Non ci sta: una foto alla volta va in IndexedDB, finché il resto si scrive subito qui. Prima quelle nuove: quelle
    // già al sicuro in questa memoria restano dove sono.
    let salvato = "";
    try {
      salvato = localStorage.getItem(k) ?? "";
    } catch {}
    const foto = [...new Set([...testo.matchAll(/"(data:image\/jpeg;base64,[^"]*)"/g)].map((m) => m[1]))];
    for (const f of [...foto.filter((x) => !salvato.includes(x)), ...foto.filter((x) => salvato.includes(x)).reverse()]) {
      const segno = `${SEGNO_FOTO}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`;
      fotoDi.set(segno, f);
      fotoDaScrivere.add(segno);
      testo = testo.replaceAll(`"${f}"`, `"${segno}"`);
      scritto = scriviPiccolo(k, testo);
      if (scritto) break;
    }
  }
  inMemoria = scritto ? null : c;
  if (scritto) {
    const servono = new Set(testo?.match(RE_SEGNO) ?? []);
    for (const segno of [...fotoDi.keys()]) {
      if (servono.has(segno)) continue;
      fotoDi.delete(segno);
      fotoDaScrivere.delete(segno);
      void togliGrande(segno).catch(() => undefined);
    }
  }
  for (const segno of fotoDaScrivere) {
    void scriviGrande(segno, fotoDi.get(segno)!).then(
      () => {
        if (fotoDaScrivere.delete(segno)) aggiornaDaInviare(leggiDiario());
      },
      () => undefined, // resta da scrivere: si riprova alla prossima modifica e l'avviso dice di non chiudere la pagina
    );
  }
  aggiornaDaInviare(c);
}

function scriviPiccolo(k: string, testo: string | null): boolean {
  try {
    if (testo === null) localStorage.removeItem(k);
    else {
      try {
        localStorage.setItem(k, testo);
      } catch {
        // Memoria piena: la copia locale si può rileggere dal server, il diario no
        localStorage.removeItem(useStore.persist.getOptions().name!);
        localStorage.setItem(k, testo);
      }
    }
    return true;
  } catch {
    return testo === null;
  }
}

/** Riprende dal disco le foto di cui nel diario c'è solo il segno (app riaperta, o scattate in un'altra scheda). */
async function riprendiFoto(): Promise<boolean> {
  let trovate = false;
  let segni: string[] = [];
  try {
    segni = [...new Set(localStorage.getItem(chiaveDiario())?.match(RE_SEGNO) ?? [])].filter((s) => !fotoDi.has(s));
  } catch {}
  for (const segno of segni) {
    const foto = await leggiGrande(segno).catch(() => undefined);
    if (foto === null && Date.now() - parseInt(segno.slice(SEGNO_FOTO.length), 36) > 60_000) {
      // App chiusa prima che la foto finisse sul disco: non c'è più. Il resto del record non deve restare ad aspettarla.
      const testo = localStorage.getItem(chiaveDiario())?.replaceAll(`"${segno}",`, "").replaceAll(`,"${segno}"`, "").replaceAll(`["${segno}"]`, "[]").replaceAll(`"${segno}"`, '""');
      if (testo) scriviPiccolo(chiaveDiario(), testo);
      continue;
    }
    if (!foto) continue; // non ancora scritta dall'altra scheda, o disco che non risponde: il segno resta e si riprova
    fotoDi.set(segno, foto);
    trovate = true;
  }
  return trovate;
}

/**
 * Cambia lo stato senza che risulti una modifica della persona. I contatori restano sempre almeno al numero più alto che si
 * vede: un veicolo nuovo non deve mai prendere il numero di uno che c'è già.
 */
function imposta(patch: Partial<S>) {
  applying = true;
  useStore.setState(patch);
  const s = useStore.getState();
  const counters = contatoriAlmeno(s as unknown as Record<string, unknown>) as S["counters"];
  if (!uguali(counters, s.counters)) useStore.setState({ counters });
  applying = false;
  synced = pick(useStore.getState());
}

/** Le modifiche del diario tornano sullo schermo: la copia locale può essere vecchia, mancante o di un'altra scheda. */
function mostraDiario() {
  const patch = applicaCoda(pick(useStore.getState()) as Record<string, unknown>, leggiDiario());
  if (Object.keys(patch).length) imposta(patch as Partial<S>);
}

/** Scrive nel diario quello che è cambiato dall'ultima volta. Si chiama a ogni modifica, prima di qualunque rete. */
function annota() {
  const s = useStore.getState();
  const modifiche: Modifica[] = [];
  for (const k of LISTS) {
    if (s[k] === synced[k]) continue;
    const prima = new Map(((synced[k] as Rec[] | undefined) ?? []).map((r) => [idDi(r as Record<string, unknown>), r]));
    for (const r of s[k] as Rec[]) {
      const p = prima.get(idDi(r as Record<string, unknown>));
      if (p !== r) modifiche.push({ k, r: r as Record<string, unknown>, prima: p as Record<string, unknown> | undefined });
    }
  }
  const interi = Object.fromEntries(WHOLE.filter((k) => s[k] !== synced[k]).map((k) => [k, s[k]]));
  const interiPrima = Object.fromEntries(Object.keys(interi).map((k) => [k, synced[k as "listini"]]));
  const contatori = s.counters !== synced.counters;
  synced = pick(s);
  if (!modifiche.length && !Object.keys(interi).length && !contatori) return;
  scriviDiario(aggiungiInSospeso(leggiDiario(), STORE_SCHEMA, CAMPI_DIARIO, { modifiche, interi, interiPrima, counters: s.counters }, Date.now()));
}

// Il server ha dato un numero nuovo a un record creato qui (quello scelto era già di un altro dispositivo): i dati di
// questo dispositivo lo seguono subito, così le modifiche successive non finiscono sul record dell'altro. Anche i contatori:
// il prossimo veicolo non deve prendere un numero appena assegnato.
function applicaRinominati(mappa: Rinominati, contatori?: unknown) {
  const s = useStore.getState();
  const nuovo = rinomina(pick(s), mappa);
  const cambia = Object.keys(mappa).length > 0;
  const counters = maxCounters(cambia ? contatoriAlmeno(nuovo as Record<string, unknown>) : nuovo.counters, contatori) as S["counters"];
  if (!cambia && uguali(counters, s.counters)) return;
  imposta(cambia ? { ...nuovo, counters, activeVehicleId: rinomina(s.activeVehicleId, mappa) } : { counters });
  if (!cambia) return;
  version = 0; // la prossima lettura porta l'archivio intero, con anche il record dell'altro dispositivo
  mostraAvviso("Numero già usato da un altro dispositivo.", `${Object.entries(mappa).map(([a, b]) => `${a} è diventato ${b}`).join(", ")}. Non si è perso niente. Se avevi già stampato l'etichetta, ristampala.`);
  // Pagina aperta sul vecchio numero: adesso è di un altro
  const qui = window.location.pathname + window.location.search;
  const nuova = rinomina(qui, mappa);
  if (nuova !== qui) window.location.replace(nuova);
}
const chiaveNumeri = () => `${chiaveDiario()}:numeri`; // dice i numeri cambiati alle altre schede di questo browser

const idLocali = () => {
  const s = useStore.getState();
  const c = leggiDiario();
  return [...LISTS.flatMap((k) => (s[k] as Rec[]).map((r) => idDi(r as Record<string, unknown>))), ...(c?.voci.map((v) => idDi(v.r)) ?? [])].filter((x): x is string => !!x);
};

// Foto scattate senza rete: si caricano una a una, poi nel veicolo o nel pezzo resta solo l'indirizzo. Se una non si carica
// il resto parte lo stesso e la foto si riprova dopo.
const fotoRifiutate = new Set<string>(); // il server non le accetta: restano nel telefono
const RIPROVA_FOTO_MS = 30_000;
let riprovaFoto = 0;
const fotoDaCaricare = () => Date.now() >= riprovaFoto && primaFoto(leggiDiario(), fotoRifiutate) !== null;
async function caricaFotoDelDiario() {
  if (!fotoDaCaricare()) return;
  const salta = new Set(fotoRifiutate);
  for (;;) {
    const foto = primaFoto(leggiDiario(), salta);
    if (!foto) return;
    let r: Response;
    try {
      r = await fetchAzienda("/api/foto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: foto }), signal: entro(60) });
    } catch {
      riprovaFoto = Date.now() + RIPROVA_FOTO_MS; // rete assente o lenta: intanto si provano i dati, che pesano poco
      return;
    }
    if ([401, 402, 403, 409].includes(r.status)) throw new ErroreApi(r.status, ((await r.json().catch(() => ({}))) as { motivo?: string }).motivo);
    const url = r.ok ? ((await r.json().catch(() => ({}))) as { url?: string }).url : undefined;
    if (!url) {
      salta.add(foto);
      if (r.status === 400 || r.status === 413) fotoRifiutate.add(foto);
      else riprovaFoto = Date.now() + RIPROVA_FOTO_MS;
      continue;
    }
    annota();
    scriviDiario(fotoCaricata(leggiDiario(), foto, url));
    imposta(sostituisci(pick(useStore.getState()), foto, url));
  }
}

/** Manda il diario al server, un invio dopo l'altro. Lancia se un invio non riesce: il diario resta com'è. */
async function inviaDiario() {
  await caricaFotoDelDiario();
  for (;;) {
    const invio = prossimoInvio(leggiDiario());
    if (!invio) return;
    // Prima di partire si segna che questi record il server potrebbe averli, anche se la risposta non arriva
    const segnato = segnaPartite(leggiDiario(), invio);
    if (invio.corpo.nuovi) scriviDiario(segnato);
    const res = (await api("PUT", invio.corpo)) as { version: number; rinominati?: Rinominati; counters?: unknown };
    invii++;
    // Se nel frattempo altri hanno scritto, al prossimo giro si scarica la versione fusa
    if (res.version === version + 1) version = res.version;
    annota(); // modifiche fatte durante l'invio: nel diario con i numeri di adesso, poi si rinominano insieme
    // Solo i numeri di record che qui aspettano ancora: gli altri li ha già cambiati un'altra scheda
    const attesi = new Set(leggiDiario()?.voci.filter((v) => v.uid && v.uid === (invio.corpo.nuovi as Record<string, Record<string, string>> | undefined)?.[v.k]?.[idDi(v.r)!]).map((v) => idDi(v.r)));
    const mappa = mappaCompleta(Object.fromEntries(Object.entries(res.rinominati ?? {}).filter(([da]) => attesi.has(da))), idLocali());
    if (Object.keys(mappa).length) {
      try {
        localStorage.setItem(chiaveNumeri(), JSON.stringify({ mappa, at: Date.now() }));
      } catch {}
    }
    scriviDiario(rinomina(togliInviate(leggiDiario(), invio), mappa));
    applicaRinominati(mappa, res.counters);
  }
}

// Due schede dello stesso browser hanno lo stesso diario: lo manda una per volta. Se l'altra resta bloccata si va avanti.
let attese = 0;
async function conTurno(f: () => Promise<void>): Promise<void> {
  if (typeof navigator === "undefined" || !navigator.locks) return f();
  return navigator.locks.request(chiaveDiario(), { ifAvailable: true }, async (turno) => {
    if (!turno && ++attese < 30) return; // più del minuto che un invio può durare
    attese = 0;
    await f();
  });
}

function pushChanges(): Promise<void> {
  if (inviando) return inviando;
  if (fermata || attesaPagamento) return Promise.resolve();
  inviando = conTurno(inviaDiario)
    .catch((e) => void gestisciRifiuto(e)) // rete assente o rifiuto: il diario resta, si riprova al prossimo giro
    .finally(() => {
      inviando = null;
    });
  return inviando;
}

const daMandare = () => !vuota(leggiDiario());
/** C'è qualcosa che può partire adesso. Una foto in attesa di riprovare non conta: intanto si continua a leggere. */
const daFare = () => prossimoInvio(leggiDiario()) !== null || fotoDaCaricare();

function pull(): Promise<void> {
  leggendo ??= leggi().finally(() => {
    leggendo = null;
  });
  return leggendo;
}

async function leggi() {
  if (inviando || fermata || (daFare() && !attesaPagamento)) return;
  try {
    const prima = invii;
    const res = await api("GET");
    if (invii !== prima) return; // letta prima dell'ultimo invio: non ha il lavoro appena salvato
    // Risposta di un'altra azienda (la sessione è cambiata): mai applicarla a questa scheda
    if (typeof res.aziendaId === "string" && aziendaFissata() && res.aziendaId !== aziendaFissata()) return segnalaAziendaCambiata();
    if (attesaPagamento && riprendeDopoPagamento(res.abbonamento, Date.now())) {
      attesaPagamento = false; // pagato (o ancora in prova): parte il diario
      if (daFare()) return void (await pushChanges());
    }
    if (res.schema !== STORE_SCHEMA) {
      // Archivio vuoto o di un'altra versione: il browser non lo riempie e non lo sovrascrive.
      if (res.version) fermaConAvviso("L'archivio dell'azienda ha una versione diversa da quella di questo dispositivo: i dati non vengono più sincronizzati. Contatta l'assistenza.");
      return segnaAllineato();
    }
    if (inviando || prossimoInvio(leggiDiario())) return; // c'è lavoro non inviato: prima parte quello, poi si legge
    if (res.state && res.version !== version) {
      const clean = sanitize(res.state);
      if (!clean) return; // archivio non valido: si resta sui dati locali
      // Le foto ancora solo su questo telefono restano sullo schermo, sopra i dati degli altri
      imposta({ ...clean, ...(applicaCoda(clean as Record<string, unknown>, leggiDiario()) as Partial<S>) });
      version = res.version;
    } else if (res.abbonamento != null && res.moduli) {
      // Aziende registrate: i moduli li decide l'abbonamento, che cambia senza una versione nuova dell'archivio
      // (modulo aggiunto o tolto da Abbonamento, scadenza): si allineano anche a versione invariata.
      const moduli = sanitize({ moduli: res.moduli })?.moduli;
      if (moduli && JSON.stringify(moduli) !== JSON.stringify(useStore.getState().moduli)) {
        applying = true;
        useStore.setState({ moduli });
        applying = false;
        synced = { ...synced, moduli: useStore.getState().moduli };
      }
    }
    segnaAllineato();
  } catch (e) {
    gestisciRifiuto(e); // altrimenti server non raggiungibile: si continua in locale
  }
}

/**
 * Prova a inviare subito le modifiche in sospeso di questo dispositivo, una volta.
 * true: niente da inviare o inviate. false: non inviate; restano nel diario dell'azienda e partono al prossimo accesso
 * su questo dispositivo. Chi la chiama sta uscendo: un 401 non riporta all'accesso da qui.
 */
export async function inviaInSospeso(): Promise<boolean> {
  inUscita = true;
  clearTimeout(timer);
  if (!started) return true;
  annota();
  // Al massimo 8 secondi: chi esce non resta bloccato senza rete, il diario è già salvato
  await Promise.race([pushChanges().then(() => pushChanges()), new Promise((r) => setTimeout(r, 8000))]);
  return !daMandare();
}

let started = false;
/** La sincronizzazione con l'archivio è partita su questa pagina: lo stato dello store non va più sostituito con altri dati. */
export const syncAvviata = (): boolean => started;

/**
 * Azienda vera senza copia locale: si parte da un archivio vuoto. Solo prima che la sincronizzazione parta, e come
 * stato già "noto": regole, listini, magazzini e soggetti vuoti di partenza non si mandano mai al server.
 */
export function avviaVuotoPrimaDelSync(registrata = false): boolean {
  if (started) return false;
  applying = true;
  useStore.getState().avviaVuoto(registrata);
  applying = false;
  synced = pick(useStore.getState());
  return true;
}

// Avvia la sincronizzazione; la promessa si risolve dopo il primo allineamento (o dopo un timeout)
export async function startSync(): Promise<void> {
  if (started) return;
  started = true;
  void navigator.storage?.persist?.().catch(() => undefined); // chiede al browser di non liberare questo spazio da solo
  await riprendiFoto();
  // La copia locale è il punto di partenza: quello che il server non ha ancora è già nel diario
  imposta({});
  mostraDiario();
  aggiornaDaInviare(leggiDiario());
  // Un'altra scheda di questo browser ha segnato una modifica: si vede subito anche qui (e qui non si riusa lo stesso numero)
  window.addEventListener("storage", (e) => {
    if (e.key === chiaveNumeri() && e.newValue) {
      // L'altra scheda ha ricevuto numeri nuovi: questa deve seguirli prima che si tocchi il record sbagliato
      try {
        applicaRinominati((JSON.parse(e.newValue) as { mappa: Rinominati }).mappa);
      } catch {}
      return;
    }
    if (e.key !== chiaveDiario() || inMemoria) return;
    mostraDiario();
    aggiornaDaInviare(leggiDiario());
    void riprendiFoto().then((trovate) => trovate && mostraDiario());
  });
  useStore.subscribe((s, prev) => {
    if (applying) return;
    if (!SHARED.some((k) => s[k] !== prev[k])) return;
    annota(); // subito, nello stesso istante della modifica: da qui in poi non si perde più
    clearTimeout(timer);
    timer = setTimeout(() => void pushChanges(), 300);
  });
  const giro = () => void (daFare() && !attesaPagamento ? pushChanges() : pull());
  setInterval(giro, 2500);
  const onFocus = () => {
    riprovaFoto = 0;
    giro();
  };
  window.addEventListener("focus", onFocus);
  window.addEventListener("online", onFocus);
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && onFocus());
  // Prima le modifiche rimaste dall'ultima volta, poi la lettura: così il server le ha già unite
  const primo = pushChanges().then(pull);
  await Promise.race([primo, new Promise<void>((r) => setTimeout(r, 2000))]);
}
