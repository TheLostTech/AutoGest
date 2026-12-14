// Piantina del magazzino: il demolitore disegna la sua struttura su una griglia a quadretti (circa 1 m ciascuno)
// e poi posiziona i pezzi su quella. Due elementi:
// - scaffale: corsia + numero (T01 · 103), ripiani (A dal basso) e colonne (= contenitore). Codice di sempre: 1/T01-103-B-2.
// - fila in cortile: pile di pezzi grandi (porte, cofani, portelloni) impilati come piatti. Codice P/F1-2 = fila 1, pila 2;
//   il pezzo nuovo va in cima e l'altezza nella pila la calcola il gestionale dall'ordine di arrivo.
// Modulo puro: lo usano editor, mappa, scelta della posizione, etichette e test.
import type { Location, Part } from "./types";
import { corsiaId, firstFreeSlot, isPila, layoutOf, locToString, natural, scaffaleId, type Warehouse } from "./warehouse";

export type Taglia = "grande" | "piccolo";

export interface ElScaffale {
  tipo: "scaffale";
  id: string;
  x: number;
  y: number;
  ruotato?: boolean; // in verticale sulla piantina
  taglia: Taglia; // grande = pallet (3 quadretti), piccolo = 2 quadretti
  corsia: string;
  scaffale: string;
  ripiani: number; // lettere dal basso: 3 = A, B, C
  colonne: number; // 0 = ripiano intero (nessun contenitore)
}

export interface ElFila {
  tipo: "fila";
  id: string;
  x: number;
  y: number;
  ruotato?: boolean;
  codice: string; // F1, F2…
  nome: string; // «Porte»
  pile: number; // pile affiancate, una per quadretto
  tipi?: string[]; // tipi di pezzo che vanno qui (per la «prima posizione libera»)
}

export type Elemento = ElScaffale | ElFila;

export interface Piantina {
  larghezza: number; // quadretti
  altezza: number;
  elementi: Elemento[];
}

export const LETTERE = "ABCDEFGHIJ";
export const MAX_LATO = 60;
// Pezzi grandi che si impilano in cortile
export const TIPI_FILA = ["porta", "cofano", "portellone", "parafango", "paraurti", "paraurti-post"];

export const codiceFila = /^F\d+$/;

/** Quadretti occupati: larghezza × altezza sulla piantina. */
export function lato(el: Elemento): { w: number; h: number } {
  const lungo = el.tipo === "scaffale" ? (el.taglia === "grande" ? 3 : 2) : Math.max(1, el.pile);
  return el.ruotato ? { w: 1, h: lungo } : { w: lungo, h: 1 };
}

const celle = (el: Elemento) => {
  const { w, h } = lato(el);
  const out: string[] = [];
  for (let dx = 0; dx < w; dx++) for (let dy = 0; dy < h; dy++) out.push(`${el.x + dx},${el.y + dy}`);
  return out;
};

/** Entra nella piantina senza sovrapporsi agli altri elementi? */
export function staQui(p: Piantina, el: Elemento): boolean {
  const { w, h } = lato(el);
  if (el.x < 0 || el.y < 0 || el.x + w > p.larghezza || el.y + h > p.altezza) return false;
  const occupate = new Set(p.elementi.filter((e) => e.id !== el.id).flatMap(celle));
  return celle(el).every((c) => !occupate.has(c));
}

/** Primo punto libero (da sinistra in alto) dove l'elemento sta, o undefined se la piantina è piena. */
export function postoLibero(p: Piantina, el: Elemento): { x: number; y: number } | undefined {
  for (let y = 0; y < p.altezza; y++) for (let x = 0; x < p.larghezza; x++) if (staQui(p, { ...el, x, y })) return { x, y };
  return undefined;
}

export const ripianiDi = (el: ElScaffale) => LETTERE.slice(0, Math.max(1, Math.min(LETTERE.length, el.ripiani))).split("");
export const colonneDi = (el: ElScaffale): (string | undefined)[] => (el.colonne > 0 ? Array.from({ length: el.colonne }, (_, i) => String(i + 1)) : [undefined]);
export const nomeElemento = (el: Elemento) => (el.tipo === "scaffale" ? `${el.corsia}-${el.scaffale}` : `${el.codice}${el.nome ? ` · ${el.nome}` : ""}`);

/** Tutte le posizioni previste dalla piantina: caselle degli scaffali e pile delle file. */
export function posizioni(mag: string, p: Piantina): Location[] {
  const out: Location[] = [];
  for (const el of p.elementi) {
    if (el.tipo === "scaffale") {
      for (const r of ripianiDi(el)) for (const c of colonneDi(el)) out.push({ mag, corsia: el.corsia, scaffale: el.scaffale, ripiano: r, contenitore: c });
    } else for (let i = 1; i <= el.pile; i++) out.push({ mag, corsia: el.codice, scaffale: String(i), ripiano: "" });
  }
  return out;
}

/** L'elemento della piantina su cui sta questa posizione (undefined = fuori piantina). */
export function elementoDi(p: Piantina, l: Location): Elemento | undefined {
  for (const el of p.elementi) {
    if (el.tipo === "scaffale") {
      if (l.corsia !== el.corsia || l.scaffale !== el.scaffale) continue;
      if (!ripianiDi(el).includes(l.ripiano)) return undefined;
      // Con le colonne il pezzo può stare in un contenitore o sul ripiano senza contenitore (come oggi)
      if (l.contenitore && !(el.colonne > 0 && /^\d+$/.test(l.contenitore) && Number(l.contenitore) >= 1 && Number(l.contenitore) <= el.colonne)) return undefined;
      return el;
    }
    if (l.corsia === el.codice && isPila(l)) return /^\d+$/.test(l.scaffale) && Number(l.scaffale) >= 1 && Number(l.scaffale) <= el.pile ? el : undefined;
  }
  return undefined;
}

const presente = (p: Part) => !!p.location && p.status !== "venduto" && p.status !== "scartato";
export const pezziDi = (mag: string, parts: Part[]) => parts.filter((p) => presente(p) && p.location!.mag === mag);

/** Pezzi del magazzino la cui posizione non sta in nessuno scaffale o fila della piantina. */
export function fuoriPiantina(mag: string, p: Piantina, parts: Part[]): Part[] {
  return pezziDi(mag, parts).filter((x) => !elementoDi(p, x.location!));
}

export function pezziSu(mag: string, el: Elemento, parts: Part[]): Part[] {
  return pezziDi(mag, parts).filter((x) =>
    el.tipo === "scaffale" ? x.location!.corsia === el.corsia && x.location!.scaffale === el.scaffale && !isPila(x.location!) : x.location!.corsia === el.codice && isPila(x.location!),
  );
}

// Quando il pezzo è stato messo lì: posatoAt dal momento della posa, altrimenti la data di creazione
const posato = (p: Part) => p.posatoAt ?? p.createdAt;

/** I pezzi di una pila dall'alto in basso: l'ultimo arrivato è in cima. */
export function pila(mag: string, codice: string, n: string, parts: Part[]): Part[] {
  return pezziDi(mag, parts)
    .filter((x) => x.location!.corsia === codice && x.location!.scaffale === n && isPila(x.location!))
    .sort((a, b) => posato(b).localeCompare(posato(a)) || b.id.localeCompare(a.id));
}

/** «1° dall'alto», «3° dall'alto»: dove sta il pezzo nella sua pila (undefined se non è in una pila). */
export function altezzaInPila(part: Part, parts: Part[]): number | undefined {
  const l = part.location;
  if (!l || !isPila(l)) return undefined;
  const i = pila(l.mag, l.corsia, l.scaffale, parts).findIndex((x) => x.id === part.id);
  return i >= 0 ? i + 1 : undefined;
}

let seq = 0;
export const nuovoId = (prefisso: string) => `${prefisso}${Date.now().toString(36)}${(seq++).toString(36)}`;

/**
 * Piantina disegnata in automatico per un magazzino che non ne ha ancora una: una riga per corsia, gli scaffali affiancati,
 * un corridoio tra una corsia e l'altra. Ci finiscono le corsie e gli scaffali previsti più quelli già scritti sui pezzi,
 * così i codici dei pezzi non cambiano.
 */
export function piantinaAuto(w: Warehouse, parts: Part[]): Piantina {
  const lay = layoutOf(w, parts.filter((p) => !p.location || !isPila(p.location)));
  const previste = new Set(Array.from({ length: w.corsie }, (_, i) => corsiaId(i + 1)));
  const scaffaliPrevisti = Array.from({ length: w.scaffali }, (_, i) => scaffaleId(i + 1, w));
  const taglia: Taglia = w.contenitori > 0 ? "piccolo" : "grande";
  const lungo = taglia === "grande" ? 3 : 2;
  const elementi: Elemento[] = [];
  lay.corsie.forEach((c, i) => {
    const usati = lay.inside.filter((p) => p.location!.corsia === c);
    const scaffali = [...new Set([...(previste.has(c) ? scaffaliPrevisti : []), ...usati.map((p) => p.location!.scaffale)])].sort(natural);
    scaffali.forEach((s, j) => {
      const su = usati.filter((p) => p.location!.scaffale === s);
      const lettere = su.map((p) => LETTERE.indexOf(p.location!.ripiano) + 1);
      const colonne = su.map((p) => (/^\d+$/.test(p.location!.contenitore ?? "") ? Number(p.location!.contenitore) : 0));
      elementi.push({
        tipo: "scaffale",
        id: `s-${c}-${s}`,
        x: j * lungo,
        y: i * 2,
        taglia,
        corsia: c,
        scaffale: s,
        ripiani: Math.max(1, w.ripiani.length, ...lettere),
        colonne: Math.min(20, Math.max(w.contenitori, ...colonne)),
      });
    });
  });
  const larghezza = Math.min(MAX_LATO, Math.max(12, ...elementi.map((e) => e.x + lato(e).w)));
  const altezza = Math.min(MAX_LATO, Math.max(8, lay.corsie.length * 2 + 1));
  return { larghezza, altezza, elementi };
}

/** La piantina del magazzino: quella salvata, o quella disegnata in automatico finché non se ne salva una. */
export const piantinaDi = (w: Warehouse, parts: Part[]): Piantina => w.piantina ?? piantinaAuto(w, parts);

/** Problemi che impediscono di salvare: codici doppi, elementi fuori dalla piantina o sovrapposti. */
export function problemi(p: Piantina): string[] {
  const out: string[] = [];
  const visti = new Map<string, number>();
  for (const el of p.elementi) {
    const k = el.tipo === "scaffale" ? `scaffale ${el.corsia}-${el.scaffale}` : `fila ${el.codice}`;
    visti.set(k, (visti.get(k) ?? 0) + 1);
    if (el.tipo === "scaffale" && (!el.corsia || !el.scaffale)) out.push("Uno scaffale non ha corsia o numero");
    if (el.tipo === "fila" && !codiceFila.test(el.codice)) out.push(`Il codice della fila «${el.codice}» deve essere F e un numero (F1, F2…)`);
    if (!staQui(p, el)) out.push(`${el.tipo === "scaffale" ? `Lo scaffale ${el.corsia}-${el.scaffale}` : `La fila ${el.codice}`} esce dalla piantina o ne copre un altro`);
  }
  for (const [k, n] of visti) if (n > 1) out.push(`C'è due volte lo ${k}`.replace("lo fila", "la fila"));
  return [...new Set(out)];
}

/**
 * Pezzi che con la piantina nuova resterebbero senza posto: erano su uno scaffale, ripiano, colonna o pila che la
 * modifica toglie. Uno scaffale con pezzi sopra non si toglie: prima si spostano i pezzi.
 */
export function pezziSenzaPosto(mag: string, prima: Piantina, dopo: Piantina, parts: Part[]): Part[] {
  return pezziDi(mag, parts).filter((x) => elementoDi(prima, x.location!) && !elementoDi(dopo, x.location!));
}

export function spiegaSenzaPosto(lista: Part[]): string {
  const per = new Map<string, number>();
  for (const p of lista) {
    const l = p.location!;
    const k = isPila(l) ? `pila ${l.corsia}-${l.scaffale}` : `${l.corsia}-${l.scaffale}-${l.ripiano}${l.contenitore ? `-${l.contenitore}` : ""}`;
    per.set(k, (per.get(k) ?? 0) + 1);
  }
  const parti = [...per].slice(0, 4).map(([k, n]) => `${k} (${n === 1 ? "1 pezzo" : `${n} pezzi`})`);
  return `Ci sono pezzi su ${parti.join(", ")}${per.size > 4 ? " e altri" : ""}: spostali prima di togliere quel posto.`;
}

/** Prossimo codice fila libero: F1, F2… */
export function prossimaFila(p: Piantina): string {
  const usati = new Set(p.elementi.filter((e): e is ElFila => e.tipo === "fila").map((e) => e.codice));
  let n = 1;
  while (usati.has(`F${n}`)) n++;
  return `F${n}`;
}

/** Numero del prossimo scaffale nella corsia: il più alto + 1, oppure il primo della numerazione del magazzino. */
export function prossimoScaffale(p: Piantina, corsia: string, w: Pick<Warehouse, "primoScaffale">): string {
  const nums = p.elementi.filter((e): e is ElScaffale => e.tipo === "scaffale" && e.corsia === corsia).map((e) => Number(e.scaffale)).filter((n) => Number.isFinite(n));
  return String(nums.length ? Math.max(...nums) + 1 : scaffaleId(1, w));
}

/** Fila della piantina dove vanno i pezzi di questo tipo (porte → fila «Porte»). */
export function filaPerTipo(warehouses: Warehouse[], typeId: string): { w: Warehouse; fila: ElFila } | undefined {
  for (const w of warehouses) {
    const fila = w.piantina?.elementi.find((e): e is ElFila => e.tipo === "fila" && !!e.tipi?.includes(typeId));
    if (fila) return { w, fila };
  }
  return undefined;
}

/**
 * Prima posizione libera. Se il pezzo ha una fila sua (porte → fila «Porte»), la pila più bassa di quella fila;
 * altrimenti la prima casella degli scaffali della piantina con spazio; senza piantina salvata, come sempre.
 */
export function primaLibera(w: Warehouse, parts: Part[], typeId?: string, warehouses: Warehouse[] = [w]): Location | undefined {
  const perTipo = typeId ? filaPerTipo(warehouses, typeId) : undefined;
  if (perTipo) {
    const { w: wf, fila } = perTipo;
    let best = 1;
    let bestN = Infinity;
    for (let i = 1; i <= fila.pile; i++) {
      const n = pila(wf.id, fila.codice, String(i), parts).length;
      if (n < bestN) [best, bestN] = [i, n];
    }
    return { mag: wf.id, corsia: fila.codice, scaffale: String(best), ripiano: "" };
  }
  if (!w.piantina) return firstFreeSlot(w, parts);
  const cap = w.perSlot > 0 ? w.perSlot : 1;
  const occupati = new Map<string, number>();
  for (const p of pezziDi(w.id, parts)) occupati.set(locToString(p.location), (occupati.get(locToString(p.location)) ?? 0) + 1);
  const scaffali = w.piantina.elementi.filter((e): e is ElScaffale => e.tipo === "scaffale").sort((a, b) => natural(a.corsia, b.corsia) || natural(a.scaffale, b.scaffale));
  for (const el of scaffali)
    for (const r of ripianiDi(el))
      for (const c of colonneDi(el)) {
        const l: Location = { mag: w.id, corsia: el.corsia, scaffale: el.scaffale, ripiano: r, contenitore: c };
        if ((occupati.get(locToString(l)) ?? 0) < cap) return l;
      }
  return undefined;
}
