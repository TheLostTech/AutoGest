// Lettura dei documenti di chi consegna il veicolo: codice fiscale, carta d'identità, patente, passaporto.
// Qui c'è solo la parte che si può provare con npm test: dal testo letto (codice a barre o riconoscimento
// del testo sul telefono, vedi lettore-documenti.ts) ai campi della pratica. Ogni campo è una proposta:
// l'operatore lo conferma prima di salvare (PRODUCT.md, «i suggerimenti aiutano, le persone confermano»).
import type { DocumentoIdentita, TipoDocumento } from "./types";

export const TIPI_DOCUMENTO: { value: TipoDocumento; label: string }[] = [
  { value: "cie", label: "Carta d'identità elettronica" },
  { value: "ci", label: "Carta d'identità cartacea" },
  { value: "patente", label: "Patente di guida" },
  { value: "passaporto", label: "Passaporto" },
  { value: "altro", label: "Altro documento" },
];

export const tipoDocumentoLabel = (t: TipoDocumento) => TIPI_DOCUMENTO.find((x) => x.value === t)?.label ?? "Documento";

// ——— Codice fiscale ———

const CF_RE = /^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/;
// Valori dei caratteri in posizione dispari (1ª, 3ª, …) per il carattere di controllo (DM 23/12/1976)
const DISPARI: Record<string, number> = {
  "0": 1, "1": 0, "2": 5, "3": 7, "4": 9, "5": 13, "6": 15, "7": 17, "8": 19, "9": 21,
  A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18,
  N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23,
};
const pari = (c: string) => (/\d/.test(c) ? Number(c) : c.charCodeAt(0) - 65);

/** Carattere di controllo (il 16°) dei primi 15 caratteri del codice fiscale. */
export function controlloCf(primi15: string) {
  let somma = 0;
  for (let i = 0; i < 15; i++) somma += i % 2 === 0 ? DISPARI[primi15[i]] : pari(primi15[i]);
  return String.fromCharCode(65 + (somma % 26));
}

/** Codice fiscale di persona fisica con struttura e carattere di controllo giusti (anche in omocodia). */
export function cfValido(x: string) {
  const cf = x.replace(/\s/g, "").toUpperCase();
  return CF_RE.test(cf) && controlloCf(cf) === cf[15];
}

/** Il codice fiscale in un testo (codice a barre della tessera sanitaria o testo letto), se c'è ed è valido. */
export function cfDaTesto(raw: string): string | undefined {
  const righe = raw.toUpperCase().split(/\r?\n/);
  for (const r of righe) for (const m of r.replace(/[^A-Z0-9]/g, " ").matchAll(/[A-Z0-9]{16}/g)) if (cfValido(m[0])) return m[0];
  // Spazi in mezzo o prefissi attaccati: si prova ogni tratto di 16 caratteri della stessa riga.
  // Struttura e carattere di controllo rendono quasi impossibile trovarne uno per caso.
  for (const r of righe) {
    const t = r.replace(/[^A-Z0-9]/g, "");
    for (let i = 0; i + 16 <= t.length; i++) if (cfValido(t.slice(i, i + 16))) return t.slice(i, i + 16);
  }
  return undefined;
}

const CF_LETTERE = new Set([0, 1, 2, 3, 4, 5, 8, 11, 15]); // le altre posizioni sono cifre (o lettere di omocodia)
const MAX_SCAMBI = 3;

/**
 * Codice fiscale stampato su un documento e letto dalla foto: come cfDaTesto, ma corregge fino a tre scambi tipici
 * tra lettere e cifre (O/0, S/5, I/1…) quando il carattere di controllo torna. Se le correzioni possibili sono più
 * di una non si sceglie: meglio niente che un codice sbagliato.
 */
export function cfDaFoto(raw: string): string | undefined {
  const esatto = cfDaTesto(raw);
  if (esatto) return esatto;
  const trovati = new Map<string, number>(); // codice → scambi corretti
  for (const r of raw.toUpperCase().split(/\r?\n/)) {
    const t = r.replace(/[^A-Z0-9]/g, "");
    for (let i = 0; i + 16 <= t.length; i++) {
      let prove: [string, number][] = [["", 0]];
      for (let k = 0; k < 16 && prove.length; k++) {
        const c = t[i + k];
        const lettera = CF_LETTERE.has(k);
        const scambio = lettera ? IN_LETTERA[c] : IN_CIFRA[c];
        const comeLetto = lettera ? /[A-Z]/.test(c) : /[0-9LMNPQRSTUV]/.test(c);
        prove = prove.flatMap(([s, n]) => [
          ...(comeLetto ? [[s + c, n] as [string, number]] : []),
          ...(scambio && n < MAX_SCAMBI ? [[s + scambio, n + 1] as [string, number]] : []),
        ]);
      }
      for (const [s, n] of prove) if (cfValido(s)) trovati.set(s, Math.min(n, trovati.get(s) ?? n));
    }
  }
  const minimo = Math.min(...trovati.values());
  const migliori = [...trovati].filter(([, n]) => n === minimo);
  return migliori.length === 1 ? migliori[0][0] : undefined;
}

const OMOCODIA: Record<string, string> = { L: "0", M: "1", N: "2", P: "3", Q: "4", R: "5", S: "6", T: "7", U: "8", V: "9" };
const MESI_CF = "ABCDEHLMPRST";

/** Data di nascita (AAAA-MM-GG) e sesso scritti nel codice fiscale. */
export function nascitaDaCf(cf: string, oggi = new Date()): { nascita: string; sesso: "M" | "F" } | undefined {
  if (!cfValido(cf)) return undefined;
  const c = cf.toUpperCase();
  const cifre = (s: string) => s.replace(/[LMNPQRSTUV]/g, (x) => OMOCODIA[x]);
  const aa = Number(cifre(c.slice(6, 8)));
  const mese = MESI_CF.indexOf(c[8]) + 1;
  let gg = Number(cifre(c.slice(9, 11)));
  const sesso = gg > 40 ? "F" : "M";
  if (gg > 40) gg -= 40;
  const anno = aa > oggi.getFullYear() % 100 ? 1900 + aa : 2000 + aa;
  return { nascita: `${anno}-${String(mese).padStart(2, "0")}-${String(gg).padStart(2, "0")}`, sesso };
}

// ——— Fascia MRZ (ICAO 9303): carta d'identità elettronica (3 righe da 30) e passaporto (2 righe da 44) ———

export interface LetturaMrz {
  tipo: TipoDocumento;
  numero: string;
  cognome: string;
  nome: string;
  nascita?: string; // AAAA-MM-GG
  sesso?: "M" | "F";
  scadenza?: string; // AAAA-MM-GG
  stato: string; // paese che ha rilasciato il documento (ITA)
  controlliOk: boolean; // tutte le cifre di controllo tornano: la lettura è affidabile
}

const valoreMrz = (c: string) => (c === "<" ? 0 : /\d/.test(c) ? Number(c) : c.charCodeAt(0) - 55);

/** Cifra di controllo MRZ: pesi 7, 3, 1 ripetuti, somma modulo 10. */
export function cifraMrz(s: string) {
  const pesi = [7, 3, 1];
  let t = 0;
  for (let i = 0; i < s.length; i++) t += valoreMrz(s[i]) * pesi[i % 3];
  return t % 10;
}

// Scambi tipici del riconoscimento del testo: nei campi di sole cifre una lettera è quasi sempre una cifra, e viceversa
const IN_CIFRA: Record<string, string> = { O: "0", Q: "0", D: "0", U: "0", I: "1", L: "1", Z: "2", S: "5", B: "8", G: "6", T: "7" };
const IN_LETTERA: Record<string, string> = { "0": "O", "1": "I", "2": "Z", "5": "S", "8": "B", "6": "G", "7": "T", "4": "A" };
const soloCifre = (s: string) => s.replace(/[A-Z]/g, (c) => IN_CIFRA[c] ?? c);
const soloLettere = (s: string) => s.replace(/\d/g, (c) => IN_LETTERA[c] ?? c);

// Porta una riga alla lunghezza giusta allargando o stringendo il tratto di riempimento (<) più lungo
function adatta(r: string, n: number) {
  if (r.length === n) return r;
  const runs = [...r.matchAll(/<{2,}/g)].sort((a, b) => b[0].length - a[0].length);
  if (runs.length) {
    const m = runs[0];
    const len = Math.max(1, m[0].length + n - r.length);
    const out = r.slice(0, m.index) + "<".repeat(len) + r.slice(m.index! + m[0].length);
    if (out.length === n) return out;
  }
  return r.length > n ? r.slice(0, n) : r.padEnd(n, "<");
}

function dataMrz(aammgg: string, nascita: boolean, oggi: Date) {
  if (!/^\d{6}$/.test(aammgg)) return undefined;
  const aa = Number(aammgg.slice(0, 2));
  const mm = Number(aammgg.slice(2, 4));
  const gg = Number(aammgg.slice(4, 6));
  if (mm < 1 || mm > 12 || gg < 1 || gg > 31) return undefined;
  const anno = nascita ? (aa > oggi.getFullYear() % 100 ? 1900 + aa : 2000 + aa) : 2000 + aa;
  return `${anno}-${aammgg.slice(2, 4)}-${aammgg.slice(4, 6)}`;
}

// Numero del documento: per l'Italia si conosce la forma (CIE CA00000AA, passaporto YA1234567) e si correggono le lettere
// lette come cifre; altrimenti si provano gli scambi più comuni finché la cifra di controllo torna.
function numeroMrz(grezzo: string, controllo: string, forma?: string) {
  let n = grezzo;
  if (forma && n.length === forma.length) n = [...n].map((c, i) => (forma[i] === "L" ? soloLettere(c) : forma[i] === "D" ? soloCifre(c) : c)).join("");
  const cc = soloCifre(controllo);
  if (String(cifraMrz(n)) === cc) return n;
  const dubbi = [...n].map((c, i) => (/[0O1I5S8B2Z6G]/.test(c) ? i : -1)).filter((i) => i >= 0).slice(0, 6);
  const scambio: Record<string, string> = { "0": "O", O: "0", "1": "I", I: "1", "5": "S", S: "5", "8": "B", B: "8", "2": "Z", Z: "2", "6": "G", G: "6" };
  for (let mask = 1; mask < 1 << dubbi.length; mask++) {
    const p = [...n];
    dubbi.forEach((i, b) => {
      if (mask & (1 << b)) p[i] = scambio[p[i]];
    });
    const prova = p.join("");
    if (String(cifraMrz(prova)) === cc) return prova;
  }
  return n;
}

function nomiMrz(riga: string) {
  const [cognome = "", nome = ""] = soloLettere(riga).split(/<<+/);
  // Il riempimento letto male diventa spesso K: una «parola» fatta solo di K non è un nome
  const parole = (s: string) => s.split("<").filter((w) => w && !/^K+$/.test(w));
  return { cognome: parole(cognome).join(" "), nome: parole(nome).join(" ") };
}

function td1(l1: string, l2: string, l3: string, oggi: Date): LetturaMrz {
  const stato = soloLettere(l1.slice(2, 5));
  const ita = stato === "ITA";
  let numero = l1.slice(5, 14).replace(/</g, "");
  let cNum = l1[14];
  // Numero oltre 9 caratteri: continua nei dati facoltativi, l'ultima cifra prima del < è il controllo
  const lungo = cNum === "<" && /[A-Z0-9]/.test(l1[15] ?? "");
  if (lungo) {
    const resto = l1.slice(15).split("<")[0];
    numero = l1.slice(5, 14) + resto.slice(0, -1);
    cNum = resto.slice(-1);
  }
  numero = numeroMrz(numero, cNum, ita && numero.length === 9 ? "LLDDDDDLL" : undefined);
  const nascitaGrezza = soloCifre(l2.slice(0, 6));
  const scadGrezza = soloCifre(l2.slice(8, 14));
  const c = [
    String(cifraMrz(numero)) === soloCifre(cNum),
    String(cifraMrz(nascitaGrezza)) === soloCifre(l2[6]),
    String(cifraMrz(scadGrezza)) === soloCifre(l2[14]),
  ];
  // Cifra composita: numero e dati facoltativi della prima riga, nascita, scadenza e dati facoltativi della seconda
  const parte1 = lungo ? l1.slice(5, 30) : numero.padEnd(9, "<").slice(0, 9) + soloCifre(cNum) + l1.slice(15, 30);
  const compOk = String(cifraMrz(parte1 + nascitaGrezza + soloCifre(l2[6]) + scadGrezza + soloCifre(l2[14]) + l2.slice(18, 29))) === soloCifre(l2[29]);
  const sesso = l2[7] === "M" || l2[7] === "F" ? l2[7] : undefined;
  return {
    tipo: /^[CI]/.test(l1) ? (ita ? "cie" : "altro") : "altro",
    numero,
    ...nomiMrz(l3),
    nascita: dataMrz(nascitaGrezza, true, oggi),
    sesso,
    scadenza: dataMrz(scadGrezza, false, oggi),
    stato,
    controlliOk: c.every(Boolean) && compOk,
  };
}

function td3(l1: string, l2: string, oggi: Date): LetturaMrz {
  const stato = soloLettere(l1.slice(2, 5));
  const numero = numeroMrz(l2.slice(0, 9).replace(/</g, ""), l2[9], stato === "ITA" ? "LLDDDDDDD" : undefined);
  const nascitaGrezza = soloCifre(l2.slice(13, 19));
  const scadGrezza = soloCifre(l2.slice(21, 27));
  const c = [
    String(cifraMrz(numero.padEnd(9, "<"))) === soloCifre(l2[9]),
    String(cifraMrz(nascitaGrezza)) === soloCifre(l2[19]),
    String(cifraMrz(scadGrezza)) === soloCifre(l2[27]),
  ];
  const composito = numero.padEnd(9, "<") + soloCifre(l2[9]) + nascitaGrezza + soloCifre(l2[19]) + scadGrezza + soloCifre(l2[27]) + l2.slice(28, 43);
  const compOk = String(cifraMrz(composito)) === soloCifre(l2[43]);
  const sesso = l2[20] === "M" || l2[20] === "F" ? l2[20] : undefined;
  return {
    tipo: l1[0] === "P" ? "passaporto" : "altro",
    numero,
    ...nomiMrz(l1.slice(5)),
    nascita: dataMrz(nascitaGrezza, true, oggi),
    sesso,
    scadenza: dataMrz(scadGrezza, false, oggi),
    stato,
    controlliOk: c.every(Boolean) && compOk,
  };
}

/** Cerca la fascia MRZ nel testo riconosciuto e la legge. Senza fascia: undefined. */
export function leggiMrz(testo: string, oggi = new Date()): LetturaMrz | undefined {
  const righe = testo
    .toUpperCase()
    .split(/\r?\n/)
    .map((r) => r.replace(/[«‹(\[{]/g, "<").replace(/\s+/g, "").replace(/[^A-Z0-9<]/g, ""))
    .filter((r) => r.length >= 26 && r.includes("<"));
  // Passaporto: due righe da 44, la prima comincia con P
  for (let i = 0; i + 1 < righe.length; i++) {
    const [a, b] = [righe[i], righe[i + 1]];
    if (a.length >= 40 && b.length >= 40 && /^P/.test(a)) return td3(adatta(a, 44), adatta(b, 44), oggi);
  }
  // Carta d'identità: tre righe da 30, la prima comincia con C, I o A
  for (let i = 0; i + 2 < righe.length; i++) {
    const [a, b, c] = [righe[i], righe[i + 1], righe[i + 2]];
    if ([a, b, c].every((r) => r.length >= 26 && r.length <= 34) && /^[CIA]/.test(a)) return td1(adatta(a, 30), adatta(b, 30), adatta(c, 30), oggi);
  }
  return undefined;
}

// ——— Testo del fronte: comune di emissione, scadenza, numero, patente ———

export interface LetturaTesto {
  cf?: string; // codice fiscale stampato (retro della carta elettronica), solo se il carattere di controllo torna (cfDaFoto)
  tipo?: TipoDocumento;
  numero?: string;
  scadenza?: string;
  rilasciatoDa?: string;
  cognome?: string;
  nome?: string;
}

// Date scritte sul documento (30.12.2030, 30/12/30, 30-12-2030) → AAAA-MM-GG; con l'anno a due cifre è nel 2000
function dateTesto(s: string): string[] {
  const out: string[] = [];
  for (const m of s.replace(/[oO]/g, "0").matchAll(/(?<!\d)(\d{1,2})\s?[./\-]\s?(\d{1,2})\s?[./\-]\s?(\d{4}|\d{2})(?!\d)/g)) {
    const gg = Number(m[1]);
    const mm = Number(m[2]);
    const anno = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    if (gg >= 1 && gg <= 31 && mm >= 1 && mm <= 12 && anno >= 1900 && anno <= 2100) out.push(`${anno}-${String(mm).padStart(2, "0")}-${String(gg).padStart(2, "0")}`);
  }
  return out;
}
const dataTesto = (s: string) => dateTesto(s)[0];

const maiuscoleIniziali = (s: string) =>
  s
    .toLowerCase()
    .replace(/(^|[\s'’-])([a-zà-ü])/g, (_, a: string, b: string) => a + b.toUpperCase())
    .trim();
// Nei nomi di luogo le preposizioni restano minuscole: San Giovanni in Persiceto, Reggio nell'Emilia
const PICCOLE = new Set(["di", "da", "de", "del", "della", "dei", "delle", "in", "e", "ed", "al", "sul", "sulla", "nel", "nella"]);
const ELISE = /^(nell|dell|sull|all|d)['’](.+)$/i;
const nomeDiLuogo = (s: string) =>
  maiuscoleIniziali(s)
    .split(" ")
    .map((w, i) => {
      if (i === 0) return w;
      if (PICCOLE.has(w.toLowerCase())) return w.toLowerCase();
      const e = w.match(ELISE);
      return e ? `${e[1].toLowerCase()}'${e[2]}` : w;
    })
    .join(" ");

// Valore di un'etichetta: quello che segue sulla stessa riga o, se vuota, la riga dopo
function dopoEtichetta(righe: string[], re: RegExp): { stessa: string; dopo: string[] } | undefined {
  for (let i = 0; i < righe.length; i++) {
    const m = righe[i].match(re);
    if (m) return { stessa: righe[i].slice(m.index! + m[0].length), dopo: righe.slice(i + 1, i + 3) };
  }
  return undefined;
}

// Nome di luogo da una riga letta: via le etichette in inglese e le parole con cifre (numero del documento accanto)
const nomeLuogo = (s: string) =>
  s
    .replace(/\/?\s*(MUNICIPALITY|AUTHORITY)/gi, " ")
    .split(/\s+/)
    .filter((w) => !/\d/.test(w))
    .join(" ")
    .replace(/[^A-Za-zÀ-ÿ'’ -]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Dal testo riconosciuto sul fronte di carta d'identità, patente o passaporto: le proposte trovate. */
export function leggiTestoDocumento(testo: string): LetturaTesto {
  const righe = testo
    .split(/\r?\n/)
    .map((r) => r.replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const tutto = righe.join("\n").toUpperCase();
  const out: LetturaTesto = {};
  const cf = cfDaFoto(tutto);
  if (cf) out.cf = cf;

  if (/PATENTE|DRIVING\s+LICEN/.test(tutto)) out.tipo = "patente";
  else if (/PASSAPORTO|PASSPORT/.test(tutto)) out.tipo = "passaporto";
  else if (/IDENTIT|IDENTITY\s+CARD/.test(tutto)) out.tipo = /IDENTITY\s+CARD|MUNICIPALITY|EXPIRY|ELETTRONICA/.test(tutto) ? "cie" : "ci";

  if (out.tipo === "patente") {
    // Patente europea: campi numerati. 4b = scadenza, 4c = ufficio che l'ha rilasciata, 5 = numero
    const campo = (n: string) => righe.map((r) => r.match(new RegExp(`(?:^|\\s)${n}[.,:]?\\s+(.+)$`, "i"))?.[1]).find(Boolean);
    const scad = campo("4\\s?[bB]");
    if (scad) out.scadenza = dataTesto(scad);
    const ufficio = campo("4\\s?[cC]");
    if (ufficio) out.rilasciatoDa = ufficio.replace(/\s+4\s?[bB].*$/, "").replace(/[^A-Za-z0-9 \-/]/g, "").trim().toUpperCase() || undefined;
    const num = campo("5");
    const n = num?.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (n && n.length >= 8 && n.length <= 12) out.numero = n;
    const cognome = campo("1");
    const nome = campo("2");
    if (cognome) out.cognome = maiuscoleIniziali(cognome.replace(/[^A-Za-zÀ-ÿ'’ ]/g, ""));
    if (nome) out.nome = maiuscoleIniziali(nome.replace(/[^A-Za-zÀ-ÿ'’ ]/g, ""));
    return out;
  }

  // Comune di emissione: «COMUNE DI ROMA» sulla stessa riga (cartacea) o sotto «COMUNE DI / MUNICIPALITY» (elettronica)
  const comune = dopoEtichetta(righe, /COMUNE\s+D[I1l]\b/i);
  if (comune) {
    const qui = nomeLuogo(comune.stessa);
    const luogo = qui.length >= 2 ? qui : comune.dopo.map(nomeLuogo).find((x) => x.length >= 2);
    if (luogo) out.rilasciatoDa = `Comune di ${nomeDiLuogo(luogo)}`;
  }
  if (!out.rilasciatoDa && out.tipo === "passaporto") {
    const aut = dopoEtichetta(righe, /AUTORIT[AÀ]|AUTHORITY/i);
    const qui = aut && nomeLuogo(aut.stessa);
    const valore = qui && qui.length >= 3 ? qui : aut?.dopo.map(nomeLuogo).find((x) => x.length >= 3);
    if (valore) out.rilasciatoDa = nomeDiLuogo(valore);
  }

  // Scadenza: la data più avanti vicino all'etichetta (sulla carta elettronica «EMISSIONE» e «SCADENZA» sono affiancate)
  const scad = dopoEtichetta(righe, /SCADENZA|EXPIRY|VALIDA\s+FINO/i);
  if (scad) out.scadenza = [scad.stessa, ...scad.dopo].flatMap(dateTesto).sort().pop();

  // Numero: CIE CA00000AA, cartacea AA 1234567, passaporto YA1234567
  const cie = tutto.match(/\b([A-Z]{2})\s?([0-9O]{5})\s?([A-Z]{2})\b/);
  const sette = tutto.match(/\b([A-Z]{2})\s?(\d{7})\b/);
  if (out.tipo !== "ci" && cie) out.numero = cie[1] + cie[2].replace(/O/g, "0") + cie[3];
  else if (sette) out.numero = sette[1] + sette[2];
  else if (cie) out.numero = cie[1] + cie[2].replace(/O/g, "0") + cie[3];
  return out;
}

// ——— Dalle letture alla pratica ———

export type Fonte = "barre" | "mrz" | "mrz-dubbia" | "testo" | "libretto";

export const FONTI: Record<Fonte, string> = {
  barre: "dal codice a barre",
  mrz: "dalla fascia MRZ, cifre di controllo giuste",
  "mrz-dubbia": "dalla fascia MRZ, ma le cifre di controllo non tornano: controlla bene",
  testo: "dal testo del documento: controlla bene",
  libretto: "dal libretto: controlla bene",
};

export interface Proposte {
  nome?: { valore: string; fonte: Fonte };
  cf?: { valore: string; fonte: Fonte };
  tipo?: { valore: TipoDocumento; fonte: Fonte };
  numero?: { valore: string; fonte: Fonte };
  scadenza?: { valore: string; fonte: Fonte };
  rilasciatoDa?: { valore: string; fonte: Fonte };
  nascita?: string; // per confrontarla con il codice fiscale
}

/** Mette insieme le letture. Vince la fonte più sicura: codice a barre, poi MRZ con i controlli giusti, poi il testo. */
export function unisciLetture(l: { cf?: string; mrz?: LetturaMrz; testo?: LetturaTesto }[]): Proposte {
  const p: Proposte = {};
  // La MRZ con le cifre di controllo sbagliate vale quanto il testo: a parità resta la prima lettura (il fronte)
  const rango: Record<Fonte, number> = { barre: 3, mrz: 2, "mrz-dubbia": 0, testo: 0, libretto: 0 };
  const metti = <K extends Exclude<keyof Proposte, "nascita">>(k: K, valore: NonNullable<Proposte[K]>["valore"] | undefined, fonte: Fonte) => {
    if (!valore) return;
    const prima = p[k];
    if (!prima || rango[fonte] > rango[prima.fonte]) p[k] = { valore, fonte } as Proposte[K];
  };
  for (const x of l) {
    if (x.cf) metti("cf", x.cf, "barre");
    if (x.mrz) {
      const f: Fonte = x.mrz.controlliOk ? "mrz" : "mrz-dubbia";
      metti("nome", maiuscoleIniziali(`${x.mrz.nome} ${x.mrz.cognome}`), f);
      metti("tipo", x.mrz.tipo === "altro" ? undefined : x.mrz.tipo, f);
      metti("numero", x.mrz.numero, f);
      metti("scadenza", x.mrz.scadenza, f);
      if (x.mrz.nascita && x.mrz.controlliOk) p.nascita = x.mrz.nascita;
    }
    if (x.testo) {
      metti("cf", x.testo.cf, "testo");
      if (x.testo.nome && x.testo.cognome) metti("nome", `${x.testo.nome} ${x.testo.cognome}`, "testo");
      metti("tipo", x.testo.tipo, "testo");
      metti("numero", x.testo.numero, "testo");
      metti("scadenza", x.testo.scadenza, "testo");
      metti("rilasciatoDa", x.testo.rilasciatoDa, "testo");
    }
  }
  return p;
}

/** Il codice fiscale ha una data di nascita diversa da quella del documento: forse è di un'altra persona. */
export function cfDiAltraPersona(cf: string, nascitaDocumento?: string) {
  if (!nascitaDocumento) return false;
  const d = nascitaDaCf(cf);
  return !!d && d.nascita !== nascitaDocumento;
}

export const giornoIt = (aaaammgg: string) => aaaammgg.split("-").reverse().join("/");

/** Documento scaduto alla data di oggi (il giorno della scadenza vale ancora). */
export const documentoScaduto = (scadenza: string | undefined, oggi = new Date()) => {
  if (!scadenza) return false;
  const g = `${oggi.getFullYear()}-${String(oggi.getMonth() + 1).padStart(2, "0")}-${String(oggi.getDate()).padStart(2, "0")}`;
  return scadenza < g;
};

/** Il documento in una riga, per il certificato e per chi legge la pratica. */
export function documentoInRiga(d: DocumentoIdentita) {
  return [
    `${tipoDocumentoLabel(d.tipo)} ${d.numero}`.trim(),
    d.intestatario && `di ${d.intestatario}`,
    d.rilasciatoDa,
    d.scadenza && `scade il ${giornoIt(d.scadenza)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
