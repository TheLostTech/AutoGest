// Lettura della carta di circolazione (o Documento Unico) dal testo riconosciuto sulla foto.
// I campi hanno la sigla europea (Dir. 1999/37/CE): (A) targa, (B) prima immatricolazione, (D.1) marca,
// (D.3) denominazione commerciale, (E) telaio, (G) massa in ordine di marcia, (P.1) cilindrata, (P.2) potenza in kW,
// (P.3) alimentazione, (P.5) codice motore. Sono proposte: l'operatore le conferma (PRODUCT.md).
// Attenzione: (I) è la data dell'immatricolazione a cui si riferisce la carta, non la prima: non si usa.

export interface LetturaLibretto {
  targa?: string;
  telaio?: string; // 17 caratteri validi
  telaioIncerto?: string; // letto ma non di 17 caratteri validi: solo per il confronto con il veicolo
  marca?: string;
  modello?: string;
  tipoVariante?: string; // tipo, variante e versione: in (D.2), o nei libretti vecchi dentro (D.1) dopo il costruttore
  codiceMotore?: string;
  cilindrataCc?: number;
  potenzaKw?: number;
  alimentazione?: string; // come nel gestionale: Benzina, Diesel, GPL, Metano, Ibrida, Elettrica
  massaKg?: number;
  primaImmatricolazione?: string; // AAAA-MM-GG
  incerti?: (keyof LetturaLibretto)[]; // letti in modi diversi: si propongono, non entrano da soli nei campi
}

// Sigla tra parentesi come la legge il riconoscimento del testo: «(P.5)», «(P.:2)», «(S 2)», «(Vv .1)», «(P_5)»,
// e sporca dal fondo a trama: «CE)», «CD. 1)», «<a)», «(DD. 3)», «co. 1)», «F.1)» a inizio riga.
const SIGLA = /(?:[(<{«]\s*|(?<![A-Za-z0-9.])[Cc](?=[A-Za-z0-9]{1,2}[\s.,:;_-]{0,3}\d?\s?[)>}])|^\W{0,3}(?=[A-Za-z]\s?[.,:;_-]\s?\d\s?[)>}]))([A-Za-z0-9$])([A-Za-z0-9])?\s*(?:[.,:;_-]{0,2}\s*(\d)\s*)?[)>}]/g;
// Lettere uscite come cifre: (8) è (B), (6) è (G), (1) è (I), (5.1) e ($.1) sono (S.1)
const LETTERA: Record<string, string> = { "8": "B", "6": "G", "1": "I", "5": "S", $: "S" };
// Sigle della carta di circolazione (Dir. 1999/37/CE): quello che non è qui chiude il campo prima e basta
const SIGLE = /^(A|B|C\.[1-4]|D\.[1-3]|E|F\.[1-3]|G|H|I|J|J\.[12]|K|L|M|N\.[1-5]|O\.[12]|P\.[1-5]|Q|R|S\.[12]|T|U\.[1-3]|V\.[1-9]|X|Y|Z)$/;

function chiaveDi(m: RegExpMatchArray, valore: string): string | undefined {
  const [, una, due, cifra] = m;
  // Un secondo carattere vale solo se è la lettera ripetuta («DD», «Vv») o una cifra letta due volte («86», «35»)
  if (due && due.toUpperCase() !== una.toUpperCase() && !/\d/.test(una + due)) return undefined;
  if (due && /\d/.test(due) && !cifra && /[A-Za-z]/.test(una)) return chiaveNota(`${una.toUpperCase()}.${due}`);
  const prima = due && /3/.test(una) ? due : una; // «(35.1)» è (S.1)
  // «(0.1)» è (O.1) se c'è un numero (massa rimorchiabile), (D.1) se c'è scritto il costruttore
  const lettera = prima === "0" ? (/[A-Za-z]{3}/.test(valore) ? "D" : "O") : (LETTERA[prima] ?? prima.toUpperCase());
  return chiaveNota(cifra ? `${lettera}.${cifra}` : lettera);
}
const chiaveNota = (k: string) => (SIGLE.test(k) ? k : undefined);

/** Valori del libretto per sigla: il testo dopo la sigla sulla stessa riga, poi le righe senza sigla che seguono. */
export function campiLibretto(testo: string, soloStessaRiga = false): Map<string, string[]> {
  const campi = new Map<string, string[]>();
  let ultima: string | undefined;
  for (const riga of testo.split(/\r?\n/)) {
    const sigle = [...riga.matchAll(SIGLA)];
    if (!sigle.length) {
      if (ultima && riga.trim() && !soloStessaRiga) campi.get(ultima)!.push(riga.trim());
      continue;
    }
    sigle.forEach((m, i) => {
      const fine = i + 1 < sigle.length ? sigle[i + 1].index : riga.length;
      const valore = riga.slice(m.index! + m[0].length, fine).replace(/^[\s_|:.‘’']+|[\s_|]+$/g, "");
      const chiave = chiaveDi(m, valore);
      ultima = chiave;
      if (!chiave) return;
      if (!campi.has(chiave)) campi.set(chiave, []);
      if (valore) campi.get(chiave)!.push(valore);
    });
  }
  return campi;
}

const primo = (campi: Map<string, string[]>, k: string) => campi.get(k)?.[0];

const numero = (s: string | undefined, min: number, max: number) => {
  const m = s?.replace(/[oO]/g, "0").match(/\d{1,5}(?=[.,]\d{1,2}\b|\b|$)/);
  const n = m ? Number(m[0]) : NaN;
  return n >= min && n <= max ? n : undefined;
};

const maiuscoleIniziali = (s: string) => s.toLowerCase().replace(/(^|[\s'’-])([a-zà-ü])/g, (_, a: string, b: string) => a + b.toUpperCase());

// Ragione sociale del costruttore: la marca sono le parole prima di «AUTO», «S.P.A.», «AG»… o del codice del tipo
const FORMA = /^(AUTO|AUTOMOBILES|AUTOMOBILI|S\.?P\.?A\.?|SPA|AG|GMBH|SA|S\.?A\.?S\.?|LTD|INC|CO|NV|BV|SRL|S\.?R\.?L\.?)$/;
function marcaDa(d1: string) {
  const parole: string[] = [];
  for (const w of d1.toUpperCase().split(/\s+/)) {
    if (!w || FORMA.test(w) || quasiUguali(w, "AUTO") || /\d/.test(w)) break;
    parole.push(w);
  }
  return parole.length ? parole.join(" ") : undefined;
}

export function alimentazioneDa(s: string | undefined): string | undefined {
  const t = s?.toUpperCase() ?? "";
  const elettrico = /ELETT|ELECT/.test(t);
  if (elettrico && /BENZ|GASOL|DIESEL/.test(t)) return "Ibrida";
  if (/GPL|LPG/.test(t)) return "GPL";
  if (/METAN|CNG/.test(t)) return "Metano";
  if (/GASOL|DIESEL/.test(t)) return "Diesel";
  if (/BENZ/.test(t)) return "Benzina";
  if (elettrico) return "Elettrica";
  return undefined;
}

const VIN_RE = /^[A-HJ-NPR-Z0-9]{17}$/;
const TARGA_RE = /^[A-Z]{2}\d{3}[A-Z]{2}$/;

// Targa nel formato di oggi (AA000AA): lettere e cifre scambiate al loro posto, e un carattere letto in più
const IN_CIFRA: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", Z: "2", S: "5", B: "8", G: "6", T: "7" };
const IN_LETTERA: Record<string, string> = { "0": "D", "1": "L", "2": "Z", "5": "S", "8": "B", "6": "G", "7": "T", "4": "A" };
function aPosto(t: string) {
  return [...t].map((ch, i) => (i >= 2 && i <= 4 ? (IN_CIFRA[ch] ?? ch) : (IN_LETTERA[ch] ?? ch))).join("");
}
export function targaDa(grezza: string): string {
  if (TARGA_RE.test(grezza)) return grezza;
  if (grezza.length === 7 && TARGA_RE.test(aPosto(grezza))) return aPosto(grezza);
  if (grezza.length === 8) {
    for (let i = 0; i < 8; i++) {
      const t = grezza.slice(0, i) + grezza.slice(i + 1);
      if (TARGA_RE.test(t)) return t;
    }
  }
  return grezza; // targhe vecchie (RM123456), moto, rimorchi: come letta
}

// Prime tre lettere del telaio (costruttore): quelle dei marchi più comuni in Italia. Lette male («2FA» per ZFA,
// o con un carattere in più) si correggono solo se così diventano il codice di un costruttore conosciuto.
const COSTRUTTORI = new Set(
  "ZFA ZAR ZLA ZCF ZFF ZAM ZHW ZDM WVW WV1 WV2 WAU WBA WBS WBY WDB WDD WDC WME WMW W0L W0V WF0 WP0 VF1 VF3 VF7 VF8 VSS VR3 VNK UU1 TMB TMA TSM KNA KNE KMH U5Y SJN SAL SAJ SCC YV1 YS3 JTD JTE JTN JMZ JHM JMB JN1 JSA NMT MAL LSV".split(" "),
);
const SCAMBI: Record<string, string[]> = { "2": ["Z"], "5": ["S"], "8": ["B"], "0": ["D", "O"], "1": ["I", "L"], "6": ["G"], "7": ["T"], V: ["W", "Y"], W: ["V"] };
export function telaioDa(grezzo: string): string | undefined {
  const prove = grezzo.length === 18 ? [...Array(18).keys()].map((i) => grezzo.slice(0, i) + grezzo.slice(i + 1)) : [grezzo];
  for (const t of prove) {
    if (t.length !== 17) continue;
    if (COSTRUTTORI.has(t.slice(0, 3)) && VIN_RE.test(t)) return t;
    for (let i = 0; i < 3; i++) {
      for (const alt of SCAMBI[t[i]] ?? []) {
        const c = t.slice(0, i) + alt + t.slice(i + 1);
        if (COSTRUTTORI.has(c.slice(0, 3)) && VIN_RE.test(c)) return c;
      }
    }
  }
  return VIN_RE.test(grezzo) ? grezzo : undefined;
}

/** Tipo, variante e versione come nel gestionale: maiuscole, con uno zero dove è uscita una O davanti a una cifra. */
function codiceTipo(x: string): string | undefined {
  const t = x.toUpperCase().replace(/[^A-Z0-9 /.-]/g, " ").replace(/\bO(?=0\d)/g, "").replace(/\bO(?=\d)/g, "0").replace(/\s+/g, " ").replace(/^[ .-]+|[ .-]+$/g, "");
  return /\d/.test(t) && t.length >= 2 && t.length <= 32 ? t : undefined;
}

// Codici dove un carattere sbagliato non si nota a occhio: valgono solo se due letture sono uguali
const CODICI: (keyof LetturaLibretto)[] = ["telaio", "codiceMotore", "tipoVariante"];

/**
 * Più letture della stessa foto (sfondo pulito in modi diversi): per ogni campo vale il valore letto più volte.
 * Un codice letto una volta sola, o un dato letto in modi diversi a parità, resta incerto: lo conferma l'operatore.
 */
export function concorda(letture: LetturaLibretto[]): LetturaLibretto {
  const out: Record<string, unknown> = {};
  const incerti: (keyof LetturaLibretto)[] = [];
  for (const k of new Set(letture.flatMap((l) => Object.keys(l) as (keyof LetturaLibretto)[]))) {
    const n = new Map<unknown, number>();
    for (const l of letture) if (l[k] !== undefined) n.set(l[k], (n.get(l[k]) ?? 0) + 1);
    const voti = [...n].sort((a, b) => b[1] - a[1]);
    out[k] = voti[0][0];
    if (letture.length > 1 && ((CODICI.includes(k) && voti[0][1] < 2) || voti[1]?.[1] === voti[0][1])) incerti.push(k);
  }
  if (out.telaio) delete out.telaioIncerto;
  if (incerti.includes("telaio")) {
    out.telaioIncerto = out.telaio;
    delete out.telaio;
  }
  const veri = incerti.filter((k) => k !== "telaio" && k !== "telaioIncerto");
  return { ...(out as LetturaLibretto), ...(veri.length ? { incerti: veri } : {}) };
}

/** Due fotografie dello stesso libretto (i due lati): il primo valore letto vince, ma uno sicuro batte uno incerto. */
export function unisciLibretto(...letture: (LetturaLibretto | undefined)[]): LetturaLibretto | undefined {
  const piene = letture.filter((x): x is LetturaLibretto => !!x);
  if (!piene.length) return undefined;
  const out: Record<string, unknown> = {};
  const incerti = new Set<keyof LetturaLibretto>();
  for (const l of piene)
    for (const k of Object.keys(l) as (keyof LetturaLibretto)[]) {
      if (k === "incerti") continue;
      const dubbio = !!l.incerti?.includes(k);
      if (out[k] !== undefined && !(incerti.has(k) && !dubbio)) continue;
      out[k] = l[k];
      if (dubbio) incerti.add(k);
      else incerti.delete(k);
    }
  return { ...(out as LetturaLibretto), ...(incerti.size ? { incerti: [...incerti] } : {}) };
}

const PRINCIPALI = ["telaio", "codiceMotore", "cilindrataCc", "potenzaKw", "alimentazione", "tipoVariante"] as const;
/** I dati principali sono usciti uguali almeno due volte: inutile leggere ancora. */
export const letturaSicura = (letture: LetturaLibretto[]) =>
  PRINCIPALI.every((k) => letture.some((l, i) => l[k] !== undefined && letture.some((x, j) => j > i && x[k] === l[k])));

export function leggiLibretto(testo: string): LetturaLibretto {
  const campi = campiLibretto(testo);
  const out: LetturaLibretto = {};

  // (A) compare due volte sul libretto: vale la prima con la forma di una targa (una riga sporca non vince)
  const targhe = (campi.get("A") ?? []).map((x) => x.toUpperCase().replace(/[^A-Z0-9]/g, "")).filter((t) => t.length >= 5 && t.length <= 8).map(targaDa);
  const targa = targhe.find((t) => TARGA_RE.test(t)) ?? targhe.find((t) => /\d.*\d/.test(t)); // targhe vecchie: almeno due cifre
  if (targa) out.targa = targa;

  // Nel telaio non esistono I, O e Q: lette così sono 1 e 0
  const pulito = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O|Q/g, "0").replace(/I/g, "1");
  const grezzo = primo(campi, "E");
  const telaio = grezzo && pulito(grezzo);
  // Sporcizia dopo il telaio («ZFA18800000123456 ARA»): vale la parte che da sola fa 17 caratteri
  const parti = (grezzo ?? "").split(/\s+/).map(pulito);
  const giusto = parti.map((_, i) => parti.slice(0, i + 1).join("")).find((x) => x.length === 17 && telaioDa(x));
  const t = telaio ? telaioDa(giusto ?? telaio) : telaioNelTesto(testo, true);
  if (t) out.telaio = t;
  else if (telaio && telaio.length >= 15) out.telaioIncerto = telaio;

  const riga = campiLibretto(testo, true); // dove la riga sotto non c'entra: numeri, (D.2), (D.3)
  const d1 = campi.get("D.1") ?? [];
  const marca = d1[0] ? marcaDa(d1[0]) : undefined;
  if (marca) out.marca = maiuscoleIniziali(marca);
  // Nei libretti vecchi (D.1) contiene tutto: «FIAT AUTO SPA 188BXG1A 14 FIAT PUNTO», anche su due righe
  const parole = (d1[0] ?? "").split(/\s+/);
  const inizio = parole.findIndex((w) => /\d/.test(w));
  const dopo = inizio < 0 ? -1 : parole.findIndex((w, i) => i > inizio && !/\d/.test(w));
  const codici = inizio < 0 ? [] : parole.slice(inizio, dopo < 0 ? undefined : dopo);
  const d2 = codiceTipo(primo(riga, "D.2") ?? "");
  const tipo = d2 ?? codiceTipo(codici.join(" "));
  if (tipo) out.tipoVariante = tipo;
  // Denominazione commerciale: in (D.3) o, nei libretti vecchi, in fondo a (D.1)
  const commerciale = primo(riga, "D.3") ?? [...(dopo < 0 ? [] : parole.slice(dopo)), d1[1] ?? ""].join(" ").trim();
  if (commerciale) {
    const [prima = "", ...altre] = commerciale.split(/\s+/);
    const senzaMarca = marca && commerciale.toUpperCase().startsWith(marca) ? commerciale.slice(marca.length) : marca && quasiUguali(prima.toUpperCase(), marca) ? altre.join(" ") : commerciale;
    const modello = senzaMarca.replace(/[^A-Za-z0-9 .-]/g, " ").replace(/\s+/g, " ").trim();
    if (modello.length > 1) out.modello = maiuscoleIniziali(modello);
  }

  // Codice motore: la prima parola con lettere e cifre dopo (P.5), senza la sporcizia davanti («/188A7000»)
  const motore = primo(riga, "P.5")
    ?.toUpperCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Z0-9]/g, ""))
    .find((w) => w.length >= 3 && /\d|^[A-Z]{3,5}$/.test(w));
  if (motore && motore.length <= 12) out.codiceMotore = motore;

  // Sotto i 400 cc solo moto e ciclomotori (categoria L): su un'auto è una cifra persa («242» per 1242)
  const moto = /^L/i.test(primo(riga, "J") ?? "");
  out.cilindrataCc = numero(primo(riga, "P.1"), moto ? 40 : 400, 10000);
  out.potenzaKw = numero(primo(riga, "P.2"), 1, 1500);
  out.alimentazione = alimentazioneDa(primo(riga, "P.3"));
  out.massaKg = numero(primo(riga, "G"), 300, 5000);

  const b = primo(campi, "B")?.match(/(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4})/);
  if (b && Number(b[2]) >= 1 && Number(b[2]) <= 12 && Number(b[1]) >= 1 && Number(b[1]) <= 31) {
    out.primaImmatricolazione = `${b[3]}-${b[2].padStart(2, "0")}-${b[1].padStart(2, "0")}`;
  }

  for (const k of Object.keys(out) as (keyof LetturaLibretto)[]) if (out[k] === undefined) delete out[k];
  return out;
}

/** Due codici uguali o diversi per un solo carattere (letto in più, in meno o sbagliato). */
export function quasiUguali(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const resto = (x: string, y: string) => x === y;
  return resto(a.slice(i + 1), b.slice(i + 1)) || resto(a.slice(i + 1), b.slice(i)) || resto(a.slice(i), b.slice(i + 1));
}

/** Confronto della targa letta sul libretto con quella del veicolo. */
export function confrontoTarga(letta: string | undefined, targa: string): "uguale" | "quasi" | "diversa" | "nessuna" {
  if (!letta || !targa) return "nessuna";
  if (letta === targa) return "uguale";
  return quasiUguali(letta, targa) ? "quasi" : "diversa";
}

/** Confronto del telaio letto sul libretto con quello del veicolo. */
export function confrontoTelaio(l: Pick<LetturaLibretto, "telaio" | "telaioIncerto">, vin: string): "uguale" | "quasi" | "diverso" | "nessuno" {
  const letto = l.telaio ?? l.telaioIncerto;
  if (!letto || !vin) return "nessuno";
  if (letto === vin) return "uguale";
  return quasiUguali(letto, vin) ? "quasi" : "diverso";
}

/** Targa nel formato di oggi trovata in un testo qualsiasi (foto della targa, certificato di proprietà). */
// Solo parole intere, da sole o attaccate fino a tre («GA 771 ZK»): un pezzo di «CERTIFICATO» non è una targa
export function targaNelTesto(testo: string): string | undefined {
  for (const riga of testo.toUpperCase().split(/\r?\n/)) {
    const parole = riga.split(/[^A-Z0-9]+/).filter(Boolean);
    for (let i = 0; i < parole.length; i++) {
      for (let n = 1; n <= 3 && i + n <= parole.length; n++) {
        const pezzo = parole.slice(i, i + n).join("");
        if (pezzo.length < 7 || pezzo.length > 8) continue;
        const targa = targaDa(pezzo);
        if (TARGA_RE.test(targa)) return targa;
      }
    }
  }
  return undefined;
}

/** Telaio di 17 caratteri trovato in un testo qualsiasi (certificato di proprietà). */
export function telaioNelTesto(testo: string, soloNoti = false): string | undefined {
  for (const w of testo.toUpperCase().split(/[^A-Z0-9]+/)) {
    if (w.length < 17 || w.length > 18) continue;
    const t = telaioDa(w.replace(/O|Q/g, "0").replace(/I/g, "1"));
    if (t && (!soloNoti || COSTRUTTORI.has(t.slice(0, 3)))) return t;
  }
  return undefined;
}
