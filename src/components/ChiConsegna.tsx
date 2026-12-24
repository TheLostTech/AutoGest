"use client";

// Passo 1 della pratica: si fotografano tutti i documenti ricevuti (acquisizione.ts) e la pratica si compila da sola:
// chi consegna e il suo documento, il proprietario se è un altro, i dati del libretto con il codice motore (P.5),
// le spunte dei documenti ritirati. La lettura si fa sul telefono (lettore-documenti.ts).
// Alla fine c'è una sola verifica: chi fa le pratiche controlla tutto (i campi incerti sono in giallo), corregge e salva.
// Targa e telaio diversi da quelli del veicolo si segnalano e non si cambiano da soli.
// Le foto restano nella pratica al posto delle fotocopie e diventano gli allegati dove servono (le vede solo l'ufficio).
import { useEffect, useRef, useState } from "react";
import { Camera, Check, CircleAlert, Loader2, RotateCcw, ScanLine, Trash2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { ATTESTAZIONE, cfNorm, cfOk, CONFERENTI, DOCUMENTI, docsFor } from "@/lib/pratica";
import {
  cfDiAltraPersona,
  cfValido,
  documentoInRiga,
  documentoScaduto,
  FONTI,
  giornoIt,
  TIPI_DOCUMENTO,
  unisciLetture,
  type Fonte,
  type Proposte,
} from "@/lib/documenti-identita";
import { conSpunte, documentiDaFoto, FOTO, fotoInfo, SEZIONI, fotoValida } from "@/lib/acquisizione";
import type { LetturaFoto } from "@/lib/lettore-documenti";
import { confrontoTarga, confrontoTelaio, unisciLibretto, type LetturaLibretto } from "@/lib/libretto";
import { VIN_RE } from "@/lib/services";
import { fotoDocumentoLeggera } from "@/lib/foto-documento";
import { FotocameraCornice } from "./FotocameraCornice";
import { fetchAzienda } from "@/lib/accesso/azienda-client";
import type { ConferenteTipo, CosaFoto, DocumentoIdentita, FotoDocumento, TipoDocumento, Vehicle } from "@/lib/types";
import { Button } from "./ui";

type Campo =
  | "nome" | "cf" | "docTipo" | "numero" | "scadenza" | "rilasciatoDa" | "intestatario" // chi consegna
  | "pNome" | "pCf" | "pDocTipo" | "pNumero" | "pScadenza" | "pRilasciatoDa" // proprietario
  | "motore" | "tipoVariante" | "cilindrata" | "potenza" | "alimentazione" | "massa" | "immatricolazione" | "telaio"; // libretto
const CAMPO_LIBRETTO: Partial<Record<keyof LetturaLibretto, Campo>> = { codiceMotore: "motore", tipoVariante: "tipoVariante", cilindrataCc: "cilindrata", potenzaKw: "potenza", alimentazione: "alimentazione", massaKg: "massa", primaImmatricolazione: "immatricolazione" };
type Letture = Partial<Record<CosaFoto, LetturaFoto>>;
type Foto = { cosa: CosaFoto; at: string; url?: string; anteprima: string; dati?: string; lettura?: "in corso" | "fatta" | "errore"; messaggio?: string; avviso?: boolean };

const ALIMENTAZIONI = ["Benzina", "Diesel", "GPL", "Metano", "Ibrida", "Elettrica"];
// Fonti controllate (codice a barre, cifre di controllo della MRZ): il resto è da guardare bene
const SICURE: Fonte[] = ["barre", "mrz"];
const soloCifre = (x: string) => x.replace(/\D/g, "");
const codice = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, "");
const PULISCI: Partial<Record<Campo, (x: string) => string>> = { motore: codice, tipoVariante: (x) => x.toUpperCase().replace(/[^A-Z0-9 /.-]/g, ""), telaio: codice, cilindrata: soloCifre, potenza: soloCifre, massa: soloCifre };
const norm = (s: string) => s.replace(/\s+/g, " ").trim().toUpperCase();
const daFoto = (f: FotoDocumento): Foto => ({ ...f, anteprima: f.url });

function iniziali(v: Vehicle): Record<Campo, string> {
  const c = v.conferente;
  const p = v.proprietario;
  return {
    nome: c?.nome ?? "",
    cf: c?.cf ?? "",
    docTipo: c?.doc?.tipo ?? "",
    // Pratiche di prima: il documento era una riga scritta a mano, resta nel numero da sistemare
    numero: c?.doc?.numero ?? (c?.documento && !c.doc ? c.documento : ""),
    scadenza: c?.doc?.scadenza ?? "",
    rilasciatoDa: c?.doc?.rilasciatoDa ?? "",
    intestatario: c?.doc?.intestatario ?? "",
    pNome: p?.nome ?? "",
    pCf: p?.cf ?? "",
    pDocTipo: p?.doc?.tipo ?? "",
    pNumero: p?.doc?.numero ?? "",
    pScadenza: p?.doc?.scadenza ?? "",
    pRilasciatoDa: p?.doc?.rilasciatoDa ?? "",
    motore: v.codiceMotore ?? "",
    tipoVariante: v.tipoVariante ?? "",
    cilindrata: v.cilindrataCc ? String(v.cilindrataCc) : "",
    potenza: v.potenzaKw ? String(v.potenzaKw) : "",
    alimentazione: v.fuel ?? "",
    massa: v.massaLibretto ? String(v.massaLibretto) : "",
    immatricolazione: v.primaImmatricolazione ?? "",
    // Telaio dal libretto solo se il veicolo non ne ha uno valido: un telaio diverso non si sovrascrive mai da solo
    telaio: VIN_RE.test(v.vin) ? "" : v.vin,
  };
}

function documentoDa(tipo: string, numero: string, scadenza: string, rilasciatoDa: string, intestatario?: string): DocumentoIdentita | undefined {
  if (!tipo || !numero.trim()) return undefined;
  return {
    tipo: tipo as TipoDocumento,
    numero: numero.trim().toUpperCase(),
    ...(scadenza ? { scadenza } : {}),
    ...(rilasciatoDa.trim() ? { rilasciatoDa: rilasciatoDa.trim() } : {}),
    ...(intestatario?.trim() ? { intestatario: intestatario.trim() } : {}),
  };
}

async function caricaFoto(dati: string) {
  const r = await fetchAzienda("/api/allegati", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data: dati }) });
  const d = (await r.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!r.ok || !d.url) throw new Error(d.error || `Errore ${r.status}`);
  return d.url;
}

export function ChiConsegna({ v }: { v: Vehicle }) {
  const { updateVehicle, vehicles } = useStore();
  const c = v.conferente;
  const [tipo, setTipo] = useState<ConferenteTipo>(c?.tipo ?? "privato");
  const [campi, setCampi] = useState(() => iniziali(v));
  const [letti, setLetti] = useState<Partial<Record<Campo, Fonte>>>({});
  const [diversi, setDiversi] = useState<Partial<Record<Campo, { valore: string; fonte: Fonte }>>>({});
  const [letture, setLetture] = useState<Letture>({});
  const [altro, setAltro] = useState(!!v.proprietario);
  const [aperto, setAperto] = useState(() => !!v.fotoDocumenti?.length);
  const [foto, setFoto] = useState<Foto[]>(() => (v.fotoDocumenti ?? []).filter((f) => fotoValida(f.url)).map(daFoto));
  const [tolte, setTolte] = useState<string[]>([]);
  const [salvo, setSalvo] = useState(false);
  const [errore, setErrore] = useState("");
  const vinValido = VIN_RE.test(v.vin);

  // La lettura finisce qualche secondo dopo lo scatto: le proposte si applicano ai valori di quel momento
  const stato = useRef({ campi, letti, tipo, altro, foto, letture });
  useEffect(() => {
    stato.current = { campi, letti, tipo, altro, foto, letture };
  });

  // Il lettore del testo occupa memoria: si chiude quando si lascia la pratica
  useEffect(
    () => () => {
      void import("@/lib/lettore-documenti").then((m) => m.chiudiLettore());
    },
    [],
  );

  // Proposte nei campi: un campo vuoto (o riempito da una lettura) prende il valore letto;
  // se qualcuno ha scritto qualcosa di diverso, il valore letto compare sotto con «Usa questo».
  const applica = (l: Letture, conProprietario = stato.current.altro) => {
    const { campi: ora, letti: giaLetti, tipo: t } = stato.current;
    const privato = t === "privato";
    const consegna: Proposte = unisciLetture([l.cf, l.fronte, l.retro].filter((x): x is LetturaFoto => !!x));
    const prop: Proposte = unisciLetture([l["prop-fronte"], l["prop-retro"]].filter((x): x is LetturaFoto => !!x));
    const lib = unisciLibretto(l.libretto?.libretto, l["libretto-retro"]?.libretto);
    // Codice fiscale dell'intestatario dal certificato di proprietà, se non è quello di chi consegna
    const cfCdp = l.proprieta?.proprieta?.cf;
    const cfConsegna = consegna.cf?.valore ?? cfNorm(ora.cf);
    const dalLibretto = (x: string | number | undefined) => (x === undefined || x === "" ? undefined : { valore: String(x), fonte: "libretto" as const });
    const voci: [Campo, { valore: string; fonte: Fonte } | undefined][] = [
      [privato ? "nome" : "intestatario", consegna.nome],
      ["cf", privato ? consegna.cf : undefined],
      ["docTipo", consegna.tipo],
      ["numero", consegna.numero],
      ["scadenza", consegna.scadenza],
      ["rilasciatoDa", consegna.rilasciatoDa],
      ...(conProprietario
        ? ([
            ["pNome", prop.nome],
            ["pCf", prop.cf ?? (cfCdp && cfCdp !== cfConsegna ? { valore: cfCdp, fonte: "testo" } : undefined)],
            ["pDocTipo", prop.tipo],
            ["pNumero", prop.numero],
            ["pScadenza", prop.scadenza],
            ["pRilasciatoDa", prop.rilasciatoDa],
          ] as [Campo, { valore: string; fonte: Fonte } | undefined][])
        : []),
      ["motore", dalLibretto(lib?.codiceMotore)],
      ["tipoVariante", dalLibretto(lib?.tipoVariante)],
      ["cilindrata", dalLibretto(lib?.cilindrataCc)],
      ["potenza", dalLibretto(lib?.potenzaKw)],
      ["alimentazione", dalLibretto(lib?.alimentazione)],
      ["massa", dalLibretto(lib?.massaKg)],
      ["immatricolazione", dalLibretto(lib?.primaImmatricolazione)],
      ["telaio", vinValido ? undefined : dalLibretto(lib?.telaio)],
    ];
    const nuovi = { ...ora };
    const nuoviLetti = { ...giaLetti };
    const nuoviDiversi: typeof diversi = {};
    // Letti in modi diversi: non entrano da soli, si propongono sotto il campo con «Usa questo»
    const inDubbio = new Set((lib?.incerti ?? []).map((k) => CAMPO_LIBRETTO[k]));
    for (const [k, prop] of voci) {
      if (!prop) continue;
      if (inDubbio.has(k)) {
        if (norm(ora[k]) !== norm(prop.valore)) nuoviDiversi[k] = prop;
      } else if (!ora[k].trim() || giaLetti[k]) {
        nuovi[k] = prop.valore;
        nuoviLetti[k] = prop.fonte;
      } else if (norm(ora[k]) !== norm(prop.valore)) nuoviDiversi[k] = prop;
    }
    // Telaio letto in modi diversi: non entra da solo, si propone con «Usa questo» da confrontare con il libretto
    const incerto = lib?.telaioIncerto;
    if (!vinValido && !lib?.telaio && incerto && VIN_RE.test(incerto) && norm(nuovi.telaio) !== incerto) nuoviDiversi.telaio = { valore: incerto, fonte: "libretto" };
    setCampi(nuovi);
    setLetti(nuoviLetti);
    setDiversi(nuoviDiversi);
  };

  const scatta = async (cosa: CosaFoto, file: File) => {
    setErrore("");
    let anteprima: string;
    try {
      // Sul server va la versione leggera (bianco e nero, ≤ 1280 px, ≤ 150 KB); la lettura dei dati usa l'originale qui sotto
      anteprima = await fotoDocumentoLeggera(file);
    } catch {
      setErrore("La foto non si apre: rifalla.");
      return;
    }
    const at = new Date().toISOString();
    // Foto rifatta: quella già nella pratica si toglie dal server al salvataggio
    const vecchia = stato.current.foto.find((f) => f.cosa === cosa)?.url;
    if (fotoValida(vecchia)) setTolte((t) => [...t, vecchia]);
    setFoto((prev) => [...prev.filter((f) => f.cosa !== cosa), { cosa, at, anteprima, dati: anteprima, lettura: "in corso", messaggio: "Lettura…" }]);
    const aggiorna = (patch: Partial<Foto>) => setFoto((prev) => prev.map((f) => (f.cosa === cosa && f.at === at ? { ...f, ...patch } : f)));
    try {
      const { leggiFoto } = await import("@/lib/lettore-documenti");
      const l = await leggiFoto(file, cosa, (m) => aggiorna({ messaggio: m }));
      const tutte = { ...stato.current.letture, [cosa]: l };
      stato.current.letture = tutte;
      setLetture(tutte);
      applica(tutte);
      const r = riassunto(cosa, l, v);
      aggiorna({ lettura: "fatta", messaggio: r.testo, avviso: r.avviso });
    } catch (e) {
      // Il motivo vero serve per capire cosa non va sul telefono (lettore non scaricato, memoria, foto…)
      const motivo = (e as Error)?.message?.slice(0, 120);
      aggiorna({ lettura: "errore", messaggio: `Non riesco a leggerla: scrivi i dati a mano (la foto resta)${motivo ? ` · ${motivo}` : ""}` });
    }
  };

  const togli = (cosa: CosaFoto) => {
    const f = foto.find((x) => x.cosa === cosa);
    if (fotoValida(f?.url)) setTolte((t) => [...t, f.url!]);
    const resto = { ...letture };
    delete resto[cosa];
    setLetture(resto);
    setFoto((prev) => prev.filter((x) => x.cosa !== cosa));
  };

  const scrivi = (k: Campo, x: string) => {
    setCampi((c) => ({ ...c, [k]: PULISCI[k]?.(x) ?? x }));
    // Scritto a mano: è dell'operatore, non più una lettura
    setLetti((l) => {
      const n = { ...l };
      delete n[k];
      return n;
    });
    setDiversi((d) => {
      const n = { ...d };
      delete n[k];
      return n;
    });
  };
  const usa = (k: Campo) => {
    const d = diversi[k];
    if (!d) return;
    setCampi((c) => ({ ...c, [k]: d.valore }));
    setLetti((l) => ({ ...l, [k]: d.fonte }));
    setDiversi((x) => {
      const n = { ...x };
      delete n[k];
      return n;
    });
  };
  const proprietarioAltro = (si: boolean) => {
    setAltro(si);
    if (si) applica(letture, true);
  };

  const { nome, cf } = campi;
  const cfN = cfNorm(cf);
  const doc = documentoDa(campi.docTipo, campi.numero, campi.scadenza, campi.rilasciatoDa, tipo !== "privato" ? campi.intestatario : undefined);
  const documento = doc ? documentoInRiga(doc) : campi.numero.trim() || undefined;
  const pDoc = documentoDa(campi.pDocTipo, campi.pNumero, campi.pScadenza, campi.pRilasciatoDa);
  const proprietario = altro && campi.pNome.trim() ? { nome: campi.pNome.trim(), ...(campi.pCf ? { cf: cfNorm(campi.pCf) } : {}), ...(pDoc ? { doc: pDoc, documento: documentoInRiga(pDoc) } : {}) } : undefined;

  // Dati del libretto da scrivere sul veicolo: solo quelli diversi da quelli che ha già
  const patchVeicolo: Partial<Vehicle> = {};
  const num = (x: string) => (x ? Number(x) : undefined);
  if (campi.motore && campi.motore !== (v.codiceMotore ?? "")) patchVeicolo.codiceMotore = campi.motore;
  if (campi.tipoVariante.trim() && campi.tipoVariante.trim() !== (v.tipoVariante ?? "")) patchVeicolo.tipoVariante = campi.tipoVariante.trim();
  if (num(campi.cilindrata) && num(campi.cilindrata) !== v.cilindrataCc) patchVeicolo.cilindrataCc = num(campi.cilindrata);
  if (num(campi.potenza) && num(campi.potenza) !== v.potenzaKw) patchVeicolo.potenzaKw = num(campi.potenza);
  if (campi.alimentazione && campi.alimentazione !== v.fuel) patchVeicolo.fuel = campi.alimentazione;
  if (num(campi.massa) && num(campi.massa) !== v.massaLibretto) patchVeicolo.massaLibretto = num(campi.massa);
  if (campi.immatricolazione && campi.immatricolazione !== (v.primaImmatricolazione ?? "")) patchVeicolo.primaImmatricolazione = campi.immatricolazione;
  const telaioDoppio = campi.telaio && !vinValido ? vehicles.find((x) => x.id !== v.id && x.vin === campi.telaio) : undefined;
  if (!vinValido && VIN_RE.test(campi.telaio) && campi.telaio !== v.vin && !telaioDoppio) patchVeicolo.vin = campi.telaio;

  // Documenti ritirati che le foto spuntano da sole (l'attestazione vale solo con un fermo, ma la foto basta)
  const servono = [...docsFor({ ...v, conferente: { tipo, nome } }).map((d) => d.key), ATTESTAZIONE.key];
  const spunte = documentiDaFoto(foto, servono).filter((k) => !v.documenti?.includes(k));
  const nomeSpunta = (k: string) => (k === ATTESTAZIONE.key ? ATTESTAZIONE.label : DOCUMENTI.find((d) => d.key === k)?.label ?? k).replace(/\s*\(.*\)$/, "");

  const nuove = foto.filter((f) => f.dati);
  const modificato =
    tipo !== c?.tipo ||
    JSON.stringify(campi) !== JSON.stringify(iniziali(v)) ||
    altro !== !!v.proprietario ||
    nuove.length > 0 ||
    tolte.length > 0 ||
    spunte.length > 0;
  const leggendo = foto.some((f) => f.lettura === "in corso");
  const incerti = (Object.keys(letti) as Campo[]).filter((k) => campi[k].trim() && !SICURE.includes(letti[k]!));
  const altraPersona = tipo === "privato" && cfValido(cfN) && cfDiAltraPersona(cfN, unisciLetture([letture.cf, letture.fronte, letture.retro].filter((x): x is LetturaFoto => !!x)).nascita);
  const controlloCf = tipo === "privato" && /^[A-Z0-9]{16}$/.test(cfN) && !cfValido(cfN);
  const cfCdp = letture.proprieta?.proprieta?.cf;
  const suggerisciProprietario = !altro && !!cfCdp && cfValido(cfN) && cfCdp !== cfN;
  const pCfErrato = altro && !!campi.pCf && !cfOk(campi.pCf);
  // Codice fiscale già letto dal documento d'identità (o già scritto): la tessera sanitaria non si chiede più
  const cfDocumento = [letture.fronte, letture.retro].some((l) => (l?.cf ?? l?.testo?.cf) === cfN);
  const cfGiaPresente = tipo === "privato" && cfValido(cfN) ? (cfDocumento ? "Non serve: il codice fiscale è già stato letto dal documento" : "Non serve: il codice fiscale c'è già") : undefined;
  const controlli = controlliVeicolo(v, letture);
  const bloccato = !nome.trim() || !cfOk(cf) || leggendo || salvo || !!telaioDoppio || pCfErrato || (altro && !campi.pNome.trim());

  const salva = async () => {
    setErrore("");
    setSalvo(true);
    try {
      // Le foto nuove vanno sul server solo adesso: niente copie orfane se la pratica non si salva.
      const salvate: FotoDocumento[] = [];
      for (const f of foto) {
        if (f.url) salvate.push({ cosa: f.cosa, url: f.url, at: f.at });
        else if (f.dati) {
          const url = await caricaFoto(f.dati);
          salvate.push({ cosa: f.cosa, url, at: f.at });
          setFoto((prev) => prev.map((x) => (x === f ? { ...x, url, dati: undefined } : x)));
        }
      }
      const dettagli = [
        `${tipo} · ${nome.trim()}`,
        proprietario && `proprietario ${proprietario.nome}`,
        salvate.length && `${salvate.length} foto dei documenti`,
        spunte.length && `${spunte.length} documenti spuntati dalle foto`,
        patchVeicolo.codiceMotore && `codice motore ${patchVeicolo.codiceMotore}`,
      ];
      updateVehicle(
        v.id,
        {
          ...patchVeicolo,
          conferente: { tipo, nome: nome.trim(), cf: cfN, ...(documento ? { documento } : {}), ...(doc ? { doc } : {}) },
          proprietario,
          fotoDocumenti: salvate.length ? salvate : undefined,
          ...(spunte.length ? { documenti: conSpunte(v.documenti, spunte) } : {}),
        },
        "Documenti ricevuti e verificati",
        dettagli.filter(Boolean).join(" · "),
      );
      // Foto rifatte o tolte: via anche dal server
      for (const url of tolte) if (fotoValida(url)) void fetchAzienda(url, { method: "DELETE" }).catch(() => undefined);
    } catch (e) {
      setErrore(`Foto non salvate: ${(e as Error).message}. Riprova o togli la foto.`);
    } finally {
      setSalvo(false);
    }
  };

  // Sotto il campo: da dove viene il valore letto, o il valore diverso trovato sul documento
  const riga = (k: Campo) => {
    const d = diversi[k];
    if (d)
      return (
        <span className="flex flex-wrap items-center gap-x-2 text-[13px] text-warn">
          {d.fonte === "libretto" ? "Sul libretto" : "Sul documento"}:{" "}
          <b className="code">{k.toLowerCase().includes("scadenza") || k === "immatricolazione" ? giornoIt(d.valore) : k.toLowerCase().includes("doctipo") ? TIPI_DOCUMENTO.find((t) => t.value === d.valore)?.label : d.valore}</b>
          <button type="button" className="min-h-9 font-semibold text-band underline-offset-2 hover:underline" onClick={() => usa(k)}>
            Usa questo
          </button>
        </span>
      );
    const f = letti[k];
    if (!f || !campi[k].trim()) return null;
    return SICURE.includes(f) ? (
      <span className="flex items-center gap-1 text-[13px] text-ok">
        <Check className="size-3.5" aria-hidden /> Letto {FONTI[f]}
      </span>
    ) : (
      <span className="text-[13px] font-medium text-warn">Letto {FONTI[f]}</span>
    );
  };
  const evid = (k: Campo) => (letti[k] && campi[k].trim() && !SICURE.includes(letti[k]!) ? " bg-warn-bg ring-2 ring-warn" : "");
  const etichetta = "text-[13px] font-semibold text-ink-2";
  const input = (k: Campo, props: React.ComponentProps<"input"> = {}) => (
    <input {...props} className={`field h-11 min-w-0${props.className ? ` ${props.className}` : ""}${evid(k)}`} value={campi[k]} onChange={(e) => scrivi(k, e.target.value)} />
  );
  const campo = (k: Campo, label: string, el: React.ReactNode, nota?: React.ReactNode) => (
    <label className="grid content-start gap-1">
      <span className={etichetta}>{label}</span>
      {el}
      {nota}
      {riga(k)}
    </label>
  );
  const sceltaDocumento = (k: "docTipo" | "pDocTipo") => (
    <select className={`field h-11${evid(k)}`} value={campi[k]} onChange={(e) => scrivi(k, e.target.value)}>
      <option value="">Scegli il documento</option>
      {TIPI_DOCUMENTO.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
    </select>
  );
  const scaduto = (s: string) =>
    documentoScaduto(s) && (
      <span className="flex items-start gap-2 text-sm font-medium text-danger">
        <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Il documento è scaduto il {giornoIt(s)}: chiedi un documento valido.
      </span>
    );
  const riquadro = "grid gap-2 rounded-md border border-hair-soft p-2.5";
  const mostraLibretto = !!letture.libretto || !!letture["libretto-retro"] || foto.some((f) => f.cosa === "libretto" || f.cosa === "libretto-retro") || !!v.codiceMotore;

  return (
    <div className="space-y-3">
      {!aperto ? (
        <Button variant="secondary" className="w-full justify-start sm:w-auto" onClick={() => setAperto(true)}>
          <ScanLine className="size-5" aria-hidden /> Acquisisci documenti
        </Button>
      ) : (
        <div className="space-y-3 rounded-md border border-hair bg-carton p-3">
          <div className="flex items-start justify-between gap-2">
            <p className="text-sm text-ink-2">Fotografa tutti i documenti che ricevi, uno per foto e ben dritti. La pratica si compila da sola: alla fine controlli tutto e salvi.</p>
            <button type="button" className="inline-flex size-10 shrink-0 items-center justify-center rounded text-ink-3 hover:bg-label" aria-label="Chiudi Acquisisci documenti" onClick={() => setAperto(false)}>
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {SEZIONI.map((sez) => (
            <section key={sez.key} className="space-y-1.5">
              {sez.key === "proprietario" ? (
                <label className="flex min-h-10 items-center gap-2.5 text-sm font-semibold">
                  <input type="checkbox" className="size-5 shrink-0 accent-band" checked={altro} onChange={(e) => proprietarioAltro(e.target.checked)} />
                  Il proprietario è un&apos;altra persona
                </label>
              ) : (
                <h3 className="text-[13px] font-semibold uppercase tracking-wide text-ink-3">{sez.label}</h3>
              )}
              {(sez.key !== "proprietario" || altro) && (
                <ul className="grid gap-2">
                  {FOTO.filter((s) => s.sezione === sez.key).map((s) => (
                    <SlotFoto key={s.cosa} slot={s} nonServe={s.cosa === "cf" ? cfGiaPresente : undefined} foto={foto.find((f) => f.cosa === s.cosa)} onFoto={(file) => void scatta(s.cosa, file)} onTogli={() => togli(s.cosa)} />
                  ))}
                </ul>
              )}
              {sez.key === "proprietario" && suggerisciProprietario && (
                <p className="flex items-start gap-1.5 text-sm text-warn">
                  <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> Nel certificato di proprietà c&apos;è un altro codice fiscale ({cfCdp}): il proprietario è un&apos;altra persona?
                </p>
              )}
            </section>
          ))}
          <p className="text-[13px] text-ink-3">
            {"La lettura si fa su questo dispositivo: nessuna foto va a servizi esterni. Le foto restano nella pratica al posto delle fotocopie e le vede solo l'ufficio."}
          </p>
        </div>
      )}

      <div className="grid gap-2">
        <select className="field h-11" value={tipo} onChange={(e) => setTipo(e.target.value as ConferenteTipo)} aria-label="Tipo di conferente">
          {CONFERENTI.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}
        </select>
        <div className="grid gap-1">
          {input("nome", { placeholder: "Nome e cognome o ragione sociale", "aria-label": "Nome di chi consegna" })}
          {riga("nome")}
        </div>
        <div className="grid gap-1">
          {input("cf", { placeholder: "Codice fiscale o partita IVA", "aria-label": "Codice fiscale o partita IVA", className: "code uppercase" })}
          {cf && !cfOk(cf) && <span className="text-sm font-medium text-danger">16 caratteri per il codice fiscale, 11 cifre per la partita IVA</span>}
          {controlloCf && <span className="text-sm font-medium text-warn">L&apos;ultima lettera non torna con le altre: ricontrolla il codice fiscale.</span>}
          {riga("cf")}
        </div>

        <fieldset className={riquadro}>
          <legend className="px-1 text-sm font-semibold">Documento d&apos;identità di chi consegna</legend>
          {tipo !== "privato" && campo("intestatario", "Nome di chi consegna per la ditta", input("intestatario", { placeholder: "Nome e cognome sul documento" }))}
          {campo("docTipo", "Tipo", sceltaDocumento("docTipo"))}
          {campo("numero", "Numero", input("numero", { placeholder: "Es. CA12345BD", autoComplete: "off", className: "code uppercase" }))}
          {campo("scadenza", "Scadenza", input("scadenza", { type: "date" }))}
          {campo("rilasciatoDa", "Rilasciato da", input("rilasciatoDa", { placeholder: "Es. Comune di Roma" }))}
          {scaduto(campi.scadenza)}
          {campi.numero.trim() && !campi.docTipo && <span className="text-sm text-ink-3">Scegli il tipo di documento.</span>}
        </fieldset>
        {altraPersona && (
          <span className="flex items-start gap-2 rounded-md bg-warn-bg px-3 py-2 text-sm text-warn">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> La data di nascita nel codice fiscale non è quella del documento: controlla che siano della stessa persona.
          </span>
        )}

        {altro && (
          <fieldset className={riquadro}>
            <legend className="px-1 text-sm font-semibold">Proprietario</legend>
            {campo("pNome", "Nome e cognome o ragione sociale", input("pNome", { "aria-label": "Nome del proprietario" }))}
            {campo("pCf", "Codice fiscale o partita IVA", input("pCf", { className: "code uppercase" }), pCfErrato && <span className="text-sm font-medium text-danger">16 caratteri per il codice fiscale, 11 cifre per la partita IVA</span>)}
            {campo("pDocTipo", "Documento", sceltaDocumento("pDocTipo"))}
            {campo("pNumero", "Numero", input("pNumero", { autoComplete: "off", className: "code uppercase" }))}
            {campo("pScadenza", "Scadenza", input("pScadenza", { type: "date" }))}
            {campo("pRilasciatoDa", "Rilasciato da", input("pRilasciatoDa", { placeholder: "Es. Comune di Roma" }))}
            {scaduto(campi.pScadenza)}
          </fieldset>
        )}

        {mostraLibretto && (
          <fieldset className={riquadro}>
            <legend className="px-1 text-sm font-semibold">Dati del libretto</legend>
            {campo(
              "motore",
              "Codice motore (P.5)",
              input("motore", { maxLength: 12, placeholder: "Es. 188A7000", autoComplete: "off", className: "code uppercase tracking-wide" }),
              <span className="text-[13px] text-ink-3">Lo ereditano tutti i pezzi: si cerca e va sulle etichette e negli annunci.</span>,
            )}
            {campo(
              "tipoVariante",
              "Tipo, variante, versione (D.2)",
              input("tipoVariante", { maxLength: 32, placeholder: "Es. 188BXA1A 01B", autoComplete: "off", className: "code uppercase" }),
              <span className="text-[13px] text-ink-3">Nei libretti vecchi è in D.1, dopo il nome del costruttore.</span>,
            )}
            {!vinValido &&
              campo(
                "telaio",
                "Telaio (E)",
                input("telaio", { maxLength: 17, autoComplete: "off", className: "code uppercase tracking-wide" }),
                <>
                  {campi.telaio && !VIN_RE.test(campi.telaio) && <span className="text-sm text-danger">Il telaio ha 17 caratteri, senza I, O, Q.</span>}
                  {telaioDoppio && <span className="text-sm font-medium text-danger">Telaio già registrato su {telaioDoppio.id} ({telaioDoppio.plate}).</span>}
                </>,
              )}
            <div className="grid grid-cols-2 gap-2">
              {campo("cilindrata", "Cilindrata cc (P.1)", input("cilindrata", { inputMode: "numeric", className: "code" }))}
              {campo("potenza", "Potenza kW (P.2)", input("potenza", { inputMode: "numeric", className: "code" }))}
            </div>
            {campo(
              "alimentazione",
              "Alimentazione (P.3)",
              <select className={`field h-11${evid("alimentazione")}`} value={campi.alimentazione} onChange={(e) => scrivi("alimentazione", e.target.value)}>
                {!ALIMENTAZIONI.includes(campi.alimentazione) && <option value={campi.alimentazione}>{campi.alimentazione || "Scegli"}</option>}
                {ALIMENTAZIONI.map((a) => <option key={a}>{a}</option>)}
              </select>,
            )}
            {campo("massa", "Massa in ordine di marcia kg (G)", input("massa", { inputMode: "numeric", className: "code" }))}
            {campo("immatricolazione", "Prima immatricolazione (B)", input("immatricolazione", { type: "date" }))}
          </fieldset>
        )}

        {/* Verifica finale: un solo controllo di tutto quello che si è letto, poi si salva */}
        {modificato && (
          <div className="grid gap-2 rounded-md border-2 border-band/30 bg-band-tint/40 p-3">
            <p className="text-sm font-semibold">Verifica e salva</p>
            {incerti.length > 0 && (
              <p className="flex items-start gap-1.5 text-sm text-warn">
                <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
                {incerti.length === 1 ? "1 campo letto dal testo è in giallo" : `${incerti.length} campi letti dal testo sono in giallo`}: guardali bene prima di salvare.
              </p>
            )}
            {controlli.length > 0 && (
              <ul className="grid gap-1">
                {controlli.map((r) => (
                  <li key={r.testo} className={`flex items-start gap-1.5 text-sm font-medium ${r.tono === "ok" ? "text-ok" : r.tono === "warn" ? "text-warn" : "text-danger"}`}>
                    {r.tono === "ok" ? <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> : <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />}
                    {r.testo}
                  </li>
                ))}
              </ul>
            )}
            {spunte.length > 0 && (
              <p className="text-sm text-ink-2">
                <b>Documenti ritirati che si spuntano dalle foto:</b> {spunte.map(nomeSpunta).join(" · ")}
              </p>
            )}
            {nuove.length > 0 && (
              <p className="text-sm text-ink-2">
                {`${nuove.length === 1 ? "1 foto nuova diventa" : `${nuove.length} foto nuove diventano`} allegati della pratica (presa in carico e fascicolo della radiazione).`}
              </p>
            )}
            <Button className="justify-self-start" disabled={bloccato} onClick={() => void salva()}>
              {salvo ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Check className="size-5" aria-hidden />}
              Controllato: salva tutto
            </Button>
            {leggendo && <span className="text-sm text-ink-3">Aspetta la fine della lettura delle foto.</span>}
            {altro && !campi.pNome.trim() && <span className="text-sm text-ink-3">Scrivi il nome del proprietario, o togli la spunta «Il proprietario è un&apos;altra persona».</span>}
            {errore && <span className="text-sm font-medium text-danger">{errore}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

// Messaggio sotto la foto appena letta: cosa ha trovato, e se una targa non torna con il veicolo
function riassunto(cosa: CosaFoto, l: LetturaFoto, v: Vehicle): { testo: string; avviso?: boolean } {
  const niente = { testo: "Niente di leggibile: rifai la foto più da vicino o scrivi a mano" };
  if (cosa === "delega" || cosa === "denuncia" || cosa === "attestazione") return { testo: "Da salvare come allegato" };
  if (cosa === "targa-ant" || cosa === "targa-post") {
    if (!l.targa) return { testo: "Targa non letta: va bene lo stesso, la foto resta" };
    const t = confrontoTarga(l.targa, v.plate);
    return t === "uguale" ? { testo: `Targa ${l.targa}: è quella del veicolo` } : { testo: `Letta ${l.targa}, il veicolo è ${v.plate}: controlla`, avviso: true };
  }
  if (cosa === "proprieta") {
    const p = l.proprieta ?? {};
    const letti = [p.cf && "codice fiscale dell'intestatario", p.targa && "targa", p.telaio && "telaio"].filter(Boolean);
    return letti.length ? { testo: `Letto: ${letti.join(", ")}` } : { testo: "Da salvare come allegato" };
  }
  if (cosa === "libretto" || cosa === "libretto-retro") {
    const b = l.libretto ?? {};
    const voci: [string, keyof LetturaLibretto][] = [
      ["telaio", "telaio"],
      ["codice motore", "codiceMotore"],
      ["tipo", "tipoVariante"],
      ["cilindrata", "cilindrataCc"],
      ["potenza", "potenzaKw"],
      ["alimentazione", "alimentazione"],
    ];
    const daConfermare = (k: keyof LetturaLibretto) => !!b.incerti?.includes(k) || (k === "telaio" && VIN_RE.test(b.telaioIncerto ?? ""));
    const letti = voci.filter(([, k]) => b[k] !== undefined && !daConfermare(k)).map(([n]) => n);
    const dubbi = voci.filter(([, k]) => daConfermare(k)).map(([n]) => n);
    // L'altro lato (intestatario, note) non ha questi dati: si salva e basta
    if (!letti.length && !dubbi.length) return cosa === "libretto" ? niente : { testo: "Da salvare come allegato" };
    const mancano = voci.filter(([, k]) => b[k] === undefined && !daConfermare(k)).map(([n]) => n);
    const frasi = [letti.length && `Letto: ${letti.join(", ")}`, dubbi.length && `Da confermare sotto: ${dubbi.join(", ")}`, mancano.length && `Non letto, rifai la foto o scrivi a mano: ${mancano.join(", ")}`];
    return { testo: frasi.filter(Boolean).join(". "), avviso: cosa === "libretto" && (dubbi.length > 0 || mancano.length > 0) };
  }
  const trovati = [
    (l.cf || l.testo?.cf) && "codice fiscale",
    l.mrz && (l.mrz.controlliOk ? "fascia MRZ" : "fascia MRZ (da controllare)"),
    l.testo?.rilasciatoDa && (l.testo.rilasciatoDa.startsWith("Comune") ? "comune" : "ufficio"),
    !l.mrz && l.testo?.scadenza && "scadenza",
    !l.mrz && l.testo?.numero && "numero",
  ].filter(Boolean);
  if (trovati.length) return { testo: `Letto: ${trovati.join(", ")}` };
  return cosa === "cf" ? { testo: "Codice a barre non trovato: rifai la foto più da vicino o scrivi a mano" } : niente;
}

// Targa e telaio letti (libretto, certificato di proprietà, targhe) confrontati con il veicolo: si avvisa, niente si cambia da solo
function controlliVeicolo(v: Vehicle, l: Letture): { tono: "ok" | "warn" | "danger"; testo: string }[] {
  const out: { tono: "ok" | "warn" | "danger"; testo: string }[] = [];
  const lib = unisciLibretto(l.libretto?.libretto, l["libretto-retro"]?.libretto);
  const cdp = l.proprieta?.proprieta;
  const targhe: [string, string | undefined][] = [
    ["sul libretto", lib?.targa],
    ["sul certificato di proprietà", cdp?.targa],
    ["sulla targa anteriore", l["targa-ant"]?.targa],
    ["sulla targa posteriore", l["targa-post"]?.targa],
  ];
  const lette = targhe.filter(([, t]) => t);
  const giuste = lette.filter(([, t]) => confrontoTarga(t, v.plate) === "uguale");
  const storte = lette.filter(([, t]) => confrontoTarga(t, v.plate) !== "uguale");
  if (giuste.length) out.push({ tono: "ok", testo: `Targa uguale a quella del veicolo (${giuste.map(([d]) => d.replace(/^sul(la)? /, "")).join(", ")})` });
  for (const [dove, t] of storte) {
    const quasi = confrontoTarga(t, v.plate) === "quasi";
    out.push({ tono: quasi ? "warn" : "danger", testo: quasi ? `${dove[0].toUpperCase()}${dove.slice(1)} la targa sembra ${t}, il veicolo è ${v.plate}: un carattere letto male? Controlla.` : `${dove[0].toUpperCase()}${dove.slice(1)} la targa è ${t}, il veicolo è ${v.plate}: è il documento giusto?` });
  }
  const telai: [string, LetturaLibretto | undefined][] = [
    ["sul libretto", lib],
    ["sul certificato di proprietà", cdp?.telaio ? { telaio: cdp.telaio } : undefined],
  ];
  for (const [dove, t] of telai) {
    const esito = t ? confrontoTelaio(t, v.vin) : "nessuno";
    if (esito === "uguale" || esito === "quasi") out.push({ tono: "ok", testo: `Telaio ${dove} uguale a quello del veicolo${esito === "quasi" ? " (un carattere letto male nella foto)" : ""}` });
    else if (esito === "diverso") out.push({ tono: "danger", testo: `Telaio ${dove}: ${t!.telaio ?? t!.telaioIncerto}, sul veicolo ${v.vin}. Controlla: il gestionale non lo cambia da solo.` });
  }
  const marcaModello = [lib?.marca, lib?.modello].filter(Boolean).join(" ");
  const sulVeicolo = `${v.make} ${v.model}`.toUpperCase();
  if (marcaModello && !(lib?.marca && sulVeicolo.includes(lib.marca.toUpperCase()) && (!lib.modello || sulVeicolo.includes(lib.modello.toUpperCase().split(" ")[0])))) {
    out.push({ tono: "warn", testo: `Sul libretto: ${marcaModello} (sul veicolo: ${v.make} ${v.model})` });
  }
  return out;
}

function SlotFoto({ slot, foto, nonServe, onFoto, onTogli }: { slot: (typeof FOTO)[number]; foto?: Foto; nonServe?: string; onFoto: (f: File) => void; onTogli: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  // Prima la fotocamera con la cornice del documento; la fotocamera del telefono resta come ripiego
  const [cornice, setCornice] = useState(false);
  const apri = () => setCornice(true);
  return (
    <li className="flex min-h-14 items-center gap-3 rounded-md border border-hair bg-label p-2">
      {cornice && (
        <FotocameraCornice
          cosa={slot.cosa}
          titolo={slot.label}
          onChiudi={() => setCornice(false)}
          onScatto={(f) => {
            setCornice(false);
            onFoto(f);
          }}
          onRipiego={() => {
            setCornice(false);
            input.current?.click();
          }}
        />
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        aria-label={`Foto: ${slot.label}`}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) onFoto(f);
        }}
      />
      {foto ? (
        <>
          <a href={foto.url ?? foto.anteprima} target="_blank" rel="noreferrer" className="shrink-0 self-start" aria-label={`Apri la foto: ${slot.label}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={foto.anteprima} alt="" className="h-14 w-20 rounded border border-hair object-cover" />
          </a>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight">{slot.label}</p>
            <p className={`mt-0.5 flex items-start gap-1.5 text-[13px] leading-tight ${foto.lettura === "errore" ? "text-danger" : foto.avviso ? "font-medium text-warn" : "text-ink-3"}`}>
              {foto.lettura === "in corso" && <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />}
              {foto.messaggio ?? (foto.url ? "Nella pratica" : "Da salvare")}
            </p>
            <div className="mt-1 flex flex-wrap gap-x-4">
              <button type="button" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-band" aria-label={`Rifai la foto: ${slot.label}`} onClick={apri}>
                <RotateCcw className="size-4" aria-hidden /> Rifai
              </button>
              <button type="button" className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-ink-3" aria-label={`Togli la foto: ${slot.label}`} onClick={onTogli}>
                <Trash2 className="size-4" aria-hidden /> Togli
              </button>
            </div>
          </div>
        </>
      ) : (
        <button type="button" className="flex min-h-11 flex-1 items-center gap-3 text-left" onClick={apri}>
          <span className={`grid h-11 w-14 shrink-0 place-items-center rounded bg-band-tint ${nonServe ? "text-ok" : "text-band"}`}>
            {nonServe ? <Check className="size-5" aria-hidden /> : <Camera className="size-5" aria-hidden />}
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-tight">{slot.label}</span>
            <span className={`block text-[13px] leading-tight ${nonServe ? "text-ok" : "text-ink-3"}`}>{nonServe ?? slot.aiuto}</span>
          </span>
        </button>
      )}
    </li>
  );
}

/** Foto dei documenti già nella pratica, da aprire: tutte, o solo quelle che servono a un passo. */
export function FotoDocumenti({ foto, titolo, solo }: { foto?: FotoDocumento[]; titolo?: string; solo?: CosaFoto[] }) {
  const scelte = (foto ?? []).filter((f) => !solo || solo.includes(f.cosa));
  if (!scelte.length) return null;
  return (
    <div className="space-y-1">
      {titolo && <p className="text-sm font-semibold">{titolo}</p>}
      <ul className="flex flex-wrap gap-2">
        {FOTO.filter((s) => scelte.some((f) => f.cosa === s.cosa)).map((s) => {
          const f = scelte.find((x) => x.cosa === s.cosa)!;
          return (
            <li key={s.cosa}>
              <a href={f.url} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2 rounded-md border border-hair bg-label py-1 pl-1 pr-3 text-[13px] font-semibold text-band hover:border-ink-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={f.url} alt="" className="h-9 w-12 rounded object-cover" />
                {fotoInfo(f.cosa).label}
              </a>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
