"use client";

import { useEffect, useState } from "react";
import { ChevronDown, ExternalLink, FileKey, Loader2, Lock } from "lucide-react";
import { useStore } from "@/lib/store";
import { ACCESSO, completo, MODO, SERVIZI, type Campo, type Servizio, type StatoServizio } from "@/lib/collegamenti";
import type { StatoPonte } from "@/lib/ebay/contratto";
import { testoErroreCollegamento } from "@/lib/ebay/codici";
import { Button, Notice, PageTitle, Panel } from "@/components/ui";
import { fetchAzienda } from "@/lib/accesso/azienda-client";
import { Bloccato } from "@/components/ModuloBloccato";
import { useModuli } from "@/lib/use-moduli";
import { MODULI } from "@/lib/moduli";

type Stati = Record<string, StatoServizio>;

const GRUPPI: { id: Servizio["gruppo"]; titolo: string; sub: string }[] = [
  { id: "legge", titolo: "Obbligatori per legge", sub: "Si pagano comunque, con o senza gestionale. Per entrare serve lo SPID del titolare." },
  { id: "consumo", titolo: "A consumo, con registrazione normale", sub: "Account con email e partita IVA: si paga quello che si usa." },
];

// Servizio non ancora collegato: i dati si salvano, il collegamento si attiva su richiesta
function OnDemand() {
  return <span className="rounded border border-dashed border-warn px-2 py-0.5 text-[12px] font-semibold text-warn">On demand</span>;
}

export default function Collegamenti() {
  const role = useStore((s) => s.role);
  const [stati, setStati] = useState<Stati | null>(null);
  const [errore, setErrore] = useState("");
  // Di ritorno da eBay (?ebay=ok|errore) si apre la voce eBay. La lista compare solo dopo il caricamento, quindi
  // leggere l'indirizzo qui non cambia il primo disegno fatto dal server.
  const [aperto, setAperto] = useState<string | null>(() => (typeof window !== "undefined" && new URLSearchParams(window.location.search).has("ebay") ? "ebay" : null));

  useEffect(() => {
    fetchAzienda("/api/collegamenti", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then((d: Stati) => setStati(d))
      .catch(() => setErrore("Non riesco a leggere i collegamenti dal server dell'azienda."));
  }, []);

  if (role !== "responsabile") {
    return (
      <div className="mx-auto max-w-4xl">
        <PageTitle title="Collegamenti" />
        <Notice tone="warn">Le credenziali dei servizi esterni le gestisce solo il responsabile.</Notice>
      </div>
    );
  }

  const conDati = SERVIZI.filter((s) => s.campi.length);
  const pronti = stati ? conDati.filter((s) => completo(s, stati[s.id])).length : 0;

  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle
        title="Collegamenti"
        sub="Inserisci credenziali e chiavi dei servizi esterni. Restano cifrate sul server dell'azienda: dopo il salvataggio password e chiavi non si rivedono, si possono solo sostituire."
      />
      <div className="mb-6 space-y-3">
        <Notice tone="info">
          Oggi sono collegati la <b>visura PRA di Openapi</b> ed <b>eBay</b>. I servizi segnati <b>On demand</b> non sono ancora collegati: puoi già salvare i dati, il collegamento lo attiviamo su richiesta.
        </Notice>
        {stati && (
          <p className="code text-[13px] font-semibold uppercase tracking-[0.12em] text-ink-3">
            {pronti} di {conDati.length} servizi con i dati completi
          </p>
        )}
      </div>

      {errore && <Notice tone="danger">{errore}</Notice>}
      {!stati && !errore && (
        <p className="flex items-center gap-2 text-ink-2">
          <Loader2 className="size-5 animate-spin" aria-hidden /> Carico i collegamenti…
        </p>
      )}

      {stati &&
        GRUPPI.map((g) => (
          <section key={g.id} className="mb-8">
            <h2 className="text-[20px] font-bold text-ink">{g.titolo}</h2>
            <p className="mb-3 text-[15px] text-ink-2">{g.sub}</p>
            <Panel>
              <ul className="divide-y divide-hair-soft">
                {SERVIZI.filter((s) => s.gruppo === g.id).map((s) => (
                  <ServizioRiga
                    key={s.id}
                    s={s}
                    st={stati[s.id]}
                    open={aperto === s.id}
                    onToggle={() => setAperto(aperto === s.id ? null : s.id)}
                    onSaved={(st) => setStati((cur) => {
                      const next = { ...cur };
                      if (st) next[s.id] = st;
                      else delete next[s.id];
                      return next;
                    })}
                  />
                ))}
              </ul>
            </Panel>
          </section>
        ))}

      <p className="max-w-[70ch] text-[13px] text-ink-3">
        Lo SPID non si salva: è personale e ogni accesso lo fa il titolare. PIN e codici OTP della firma digitale si inseriscono a ogni firma. Costi e fonti in docs/INTEGRAZIONI.md.
      </p>
    </div>
  );
}

function Stato({ s, st }: { s: Servizio; st?: StatoServizio }) {
  const [txt, cls] = s.id === "ebay"
    ? ["Con l'account eBay", "bg-hair-soft text-ink-2"]
    : !s.campi.length
    ? ["Solo dal portale", "bg-hair-soft text-ink-2"]
    : completo(s, st)
      ? ["Dati completi", "bg-ok-bg text-ok"]
      : st
        ? ["Da completare", "bg-warn-bg text-warn"]
        : ["Da configurare", "border border-dashed border-hair text-ink-2"];
  return <span className={`inline-flex h-7 shrink-0 items-center rounded-full px-2.5 text-[13px] font-semibold ${cls}`}>{txt}</span>;
}

function ServizioRiga({ s, st, open, onToggle, onSaved }: { s: Servizio; st?: StatoServizio; open: boolean; onToggle: () => void; onSaved: (st: StatoServizio | null) => void }) {
  const moduli = useModuli();
  // Servizio di un modulo non attivo: si vede a cosa serve, ma la scheda resta chiusa
  if (!moduli.has(s.modulo))
    return (
      <li className="px-4 py-3.5">
        <span className="flex flex-wrap items-center gap-2 font-semibold text-ink-3">
          {s.nome} {!s.attivo && <OnDemand />}
        </span>
        <span className="mb-2 block text-[14px] text-ink-3">{s.uso}</span>
        <Bloccato modulo={s.modulo} funzione={`Serve al modulo ${MODULI[s.modulo].nome}`}>{null}</Bloccato>
      </li>
    );
  return (
    <li>
      <button onClick={onToggle} aria-expanded={open} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-carton/60">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{s.nome}</span>
          <span className="block text-[14px] text-ink-2">{s.uso}</span>
          <span className="mt-1.5 flex flex-wrap gap-1.5 text-[12px] font-semibold">
            <span className="rounded bg-band-tint px-2 py-0.5 text-band-deep">{ACCESSO[s.accesso].label}</span>
            <span className="rounded bg-carton px-2 py-0.5 text-ink-2">{MODO[s.modo]}</span>
            {!s.attivo && <OnDemand />}
          </span>
        </span>
        <Stato s={s} st={st} />
        <ChevronDown className={`mt-1 size-5 shrink-0 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div className="space-y-4 border-t border-hair-soft bg-carton/40 px-4 py-4">
          <dl className="grid gap-x-4 gap-y-1 text-[14px] sm:grid-cols-[110px_1fr]">
            <dt className="font-semibold text-ink-3">Costo</dt>
            <dd className="text-ink">{s.costo}</dd>
            <dt className="font-semibold text-ink-3">Accesso</dt>
            <dd className="text-ink">{ACCESSO[s.accesso].spiega}</dd>
          </dl>
          {!s.attivo && (
            <Notice tone="warn">
              <b>On demand:</b> {s.nome} non è ancora collegato al gestionale. Puoi salvare i dati fin da ora; il collegamento lo attiviamo su richiesta.
            </Notice>
          )}
          <p className="max-w-[70ch] text-[14px] text-ink-2">{s.nota}</p>
          {s.link && (
            <a href={s.link.href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-band underline-offset-2 hover:underline">
              {s.link.label} <ExternalLink className="size-4" aria-hidden />
            </a>
          )}
          {s.campi.length > 0 ? (
            <Modulo key={st?.aggiornato ?? "nuovo"} s={s} st={st} onSaved={onSaved} />
          ) : s.id === "ebay" ? null : (
            <p className="text-[14px] font-semibold text-ink-2">Niente da salvare qui: si usa dal portale.</p>
          )}
          {s.id === "ebay" && <EbayCollegamento aggiornato={st?.aggiornato} />}
        </div>
      )}
    </li>
  );
}

// ── eBay: collegamento del conto venditore (eBay vero o di prova), politiche e magazzino ──
interface OpzioneEbay { id: string; nome: string; ritiro?: boolean }
interface PoliticheEbay {
  opzioni: { pagamento: OpzioneEbay[]; reso: OpzioneEbay[]; spedizione: OpzioneEbay[]; magazzini: OpzioneEbay[] };
  scelte: Partial<Record<RuoloEbay, { id: string; nome: string }>>;
  magazzino?: { id: string; nome: string };
}
type RuoloEbay = "pagamento" | "reso" | "corriere" | "voluminoso" | "ritiro";
const RUOLI_EBAY: { key: RuoloEbay | "magazzino"; label: string; lista: keyof PoliticheEbay["opzioni"] }[] = [
  { key: "corriere", label: "Spedizione con corriere", lista: "spedizione" },
  { key: "voluminoso", label: "Spedizione voluminosa (motori, porte…)", lista: "spedizione" },
  { key: "ritiro", label: "Solo ritiro in sede", lista: "spedizione" },
  { key: "pagamento", label: "Pagamento", lista: "pagamento" },
  { key: "reso", label: "Reso", lista: "reso" },
  { key: "magazzino", label: "Magazzino", lista: "magazzini" },
];

const scelteDa = (d: PoliticheEbay): Record<string, string> => ({
  ...Object.fromEntries(Object.entries(d.scelte).map(([k, v]) => [k, v?.id ?? ""])),
  magazzino: d.magazzino?.id ?? "",
});

function leggiEsitoEbay():{ tone: "ok" | "danger"; text: string } | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  if (q.get("ebay") === "ok") return { tone: "ok", text: "Conto eBay collegato. «Esaurito» è attivo e le politiche sono pronte." };
  // Solo codici fissi dall'indirizzo, mai testo libero: il dettaglio arriva da /api/ebay/stato (errore)
  if (q.get("ebay") === "errore") return { tone: "danger", text: testoErroreCollegamento(q.get("codice")) };
  return null;
}

function EbayCollegamento({ aggiornato }: { aggiornato?: string }) {
  const [stato, setStato] = useState<StatoPonte | null>(null);
  const [esito, setEsito] = useState(leggiEsitoEbay);
  const [pol, setPol] = useState<PoliticheEbay | null>(null);
  const [polErrore, setPolErrore] = useState("");
  const [scelte, setScelte] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [sede, setSede] = useState({ citta: "", cap: "", provincia: "" });

  useEffect(() => {
    // Toglie ?ebay=… dall'indirizzo: ricaricando la pagina il messaggio non torna
    if (new URLSearchParams(window.location.search).has("ebay")) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  useEffect(() => {
    let vivo = true;
    fetchAzienda("/api/ebay/stato", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error())))
      .then(async (s: StatoPonte) => {
        if (!vivo) return;
        setStato(s);
        if (s.modo === "Simulato" || !s.collegato) return;
        const r = await fetchAzienda("/api/ebay/politiche", { cache: "no-store" });
        const d = await r.json();
        if (!vivo) return;
        if (!r.ok) return setPolErrore(d.error || "Non riesco a leggere le politiche da eBay.");
        setPol(d as PoliticheEbay);
        setScelte(scelteDa(d as PoliticheEbay));
      })
      .catch(() => vivo && setStato({ modo: "Simulato", collegato: false, errore: "Non riesco a leggere lo stato di eBay dal server." }));
    return () => {
      vivo = false;
    };
  }, [aggiornato]);

  const mostra = (d: PoliticheEbay) => {
    setPol(d);
    setPolErrore("");
    setScelte(scelteDa(d));
  };

  const salvaScelte = async () => {
    setBusy(true);
    setEsito(null);
    try {
      const r = await fetchAzienda("/api/ebay/politiche", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(scelte) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      mostra(d as PoliticheEbay);
      setEsito({ tone: "ok", text: "Scelte salvate: i prossimi annunci useranno queste politiche." });
    } catch (e) {
      setEsito({ tone: "danger", text: e instanceof Error && e.message ? e.message : "Salvataggio non riuscito." });
    } finally {
      setBusy(false);
    }
  };

  const scollega = async () => {
    if (!confirm("Scollegare il conto eBay? Gli annunci già su eBay restano dove sono.")) return;
    setBusy(true);
    const r = await fetchAzienda("/api/ebay/collega", { method: "DELETE" });
    setBusy(false);
    if (!r.ok) return setEsito({ tone: "danger", text: "Non riesco a scollegare il conto." });
    setStato((s) => (s ? { ...s, collegato: false, esauritoAttivo: undefined } : s));
    setPol(null);
    setEsito({ tone: "ok", text: "Conto eBay scollegato." });
  };

  const salvaSede = async () => {
    setBusy(true);
    setEsito(null);
    try {
      const r = await fetchAzienda("/api/ebay/magazzino", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sede) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      mostra(d as PoliticheEbay);
      setEsito({ tone: "ok", text: "Sede salvata su eBay: è il magazzino da cui partono gli annunci." });
    } catch (e) {
      setEsito({ tone: "danger", text: e instanceof Error && e.message ? e.message : "Salvataggio non riuscito." });
    } finally {
      setBusy(false);
    }
  };

  const vero = stato?.modo === "Produzione";
  const attivo = vero || stato?.modo === "Sandbox"; // con un conto eBay dietro (vero o di prova)
  const collegato = attivo && !!stato?.collegato; // il ponte simulato risponde sempre "collegato"
  const mancanoRegole = !!pol && (!pol.opzioni.pagamento.length || !pol.opzioni.reso.length || !pol.opzioni.spedizione.length);
  return (
    <div className="space-y-3 border-t border-hair-soft pt-4">
      <h3 className="text-[17px] font-bold text-ink">Conto eBay</h3>
      {esito && <Notice tone={esito.tone}>{esito.text}</Notice>}
      {!stato ? (
        <p className="flex items-center gap-2 text-[14px] text-ink-2">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Controllo il collegamento…
        </p>
      ) : !attivo ? (
        <p className="max-w-[70ch] text-[14px] text-ink-2">
          eBay non è ancora attivo su questo server: gli annunci vanno su un eBay finto e non c’è un conto da collegare.
        </p>
      ) : (
        <dl className="grid gap-x-4 gap-y-1 text-[14px] sm:grid-cols-[110px_1fr]">
          <dt className="font-semibold text-ink-3">Stato</dt>
          <dd className={stato.collegato ? "font-semibold text-ok" : "font-semibold text-warn"}>{stato.collegato ? (vero ? "Collegato" : "Collegato (eBay di prova)") : "Non collegato"}</dd>
          {stato.collegato && (
            <>
              <dt className="font-semibold text-ink-3">Esaurito</dt>
              <dd className={stato.esauritoAttivo ? "text-ink" : "font-semibold text-warn"}>
                {stato.esauritoAttivo ? "Attivo: a zero pezzi l'annuncio resta su eBay, nascosto, e torna in vendita da solo." : "Non attivo: tocca «Collega account eBay» per attivarlo."}
              </dd>
            </>
          )}
        </dl>
      )}
      {stato?.errore && <Notice tone="danger">{stato.errore}</Notice>}
      {/* Un form GET verso il server, che rimanda alla pagina di consenso di eBay */}
      <form action="/api/ebay/collega" method="get" className="flex flex-wrap items-center gap-2">
        <Button type="submit" variant={collegato ? "secondary" : "primary"} disabled={!attivo || busy}>
          <ExternalLink className="size-5" aria-hidden /> {collegato ? "Ricollega account eBay" : "Collega account eBay"}
        </Button>
        {collegato && (
          <Button type="button" variant="danger" disabled={busy} onClick={() => void scollega()}>
            Scollega
          </Button>
        )}
      </form>
      {attivo && !collegato && (
        <p className="max-w-[70ch] text-[13px] text-ink-3">
          Serve un account venditore {vero ? "eBay" : "di prova di eBay"}. Su eBay il gestionale attiva «esaurito»: a zero pezzi l’annuncio resta nascosto e torna in vendita da solo.
        </p>
      )}

      {collegato && (
        <div className="space-y-3">
          <h4 className="text-[15px] font-bold text-ink">Politiche e magazzino</h4>
          {polErrore && <Notice tone="danger">{polErrore}</Notice>}
          {!pol && !polErrore && (
            <p className="flex items-center gap-2 text-[14px] text-ink-2">
              <Loader2 className="size-4 animate-spin" aria-hidden /> Leggo le politiche da eBay…
            </p>
          )}
          {pol && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                {RUOLI_EBAY.map((r) => {
                  const id = `ebay-${r.key}`;
                  const lista = pol.opzioni[r.lista];
                  return (
                    <div key={r.key}>
                      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">{r.label}</label>
                      <select id={id} className="field" value={scelte[r.key] ?? ""} onChange={(e) => setScelte((x) => ({ ...x, [r.key]: e.target.value }))}>
                        <option value="">{lista.length ? "Scegli…" : "Nessuna su eBay"}</option>
                        {lista.map((o) => (
                          <option key={o.id} value={o.id}>{o.nome}{o.ritiro ? " · ritiro" : ""}</option>
                        ))}
                      </select>
                    </div>
                  );
                })}
              </div>
              {vero ? (
                mancanoRegole && (
                  <Notice tone="warn">
                    Su eBay mancano le regole di vendita (pagamento, spedizione, reso). Creale su eBay, poi tocca «Ricollega account eBay».
                  </Notice>
                )
              ) : (
                <p className="max-w-[70ch] text-[13px] text-ink-3">
                  Se il conto di prova non ne aveva, il gestionale ha creato «Corriere», «Corriere voluminoso», «Solo ritiro in sede», un reso di 14 giorni e il magazzino «Sede», con costi e indirizzo di esempio: cambiali su eBay.
                </p>
              )}
              {pol.opzioni.magazzini.length === 0 && (
                <div className="space-y-3 rounded-lg border border-hair-soft bg-white p-3">
                  <h5 className="text-[15px] font-bold text-ink">Indirizzo della sede per eBay</h5>
                  <p className="max-w-[70ch] text-[13px] text-ink-3">eBay vuole sapere da dove partono i pezzi. Lo scrivi una volta sola.</p>
                  <div className="grid gap-3 sm:grid-cols-[1fr_110px_90px]">
                    <div>
                      <label htmlFor="ebay-citta" className="mb-1.5 block text-sm font-semibold text-ink">Città</label>
                      <input id="ebay-citta" className="field" autoComplete="address-level2" maxLength={60} value={sede.citta} onChange={(e) => setSede((x) => ({ ...x, citta: e.target.value }))} />
                    </div>
                    <div>
                      <label htmlFor="ebay-cap" className="mb-1.5 block text-sm font-semibold text-ink">CAP</label>
                      <input id="ebay-cap" className="field" inputMode="numeric" autoComplete="postal-code" maxLength={5} value={sede.cap} onChange={(e) => setSede((x) => ({ ...x, cap: e.target.value }))} />
                    </div>
                    <div>
                      <label htmlFor="ebay-provincia" className="mb-1.5 block text-sm font-semibold text-ink">Provincia</label>
                      <input id="ebay-provincia" className="field uppercase" maxLength={2} placeholder="BA" value={sede.provincia} onChange={(e) => setSede((x) => ({ ...x, provincia: e.target.value }))} />
                    </div>
                  </div>
                  <Button type="button" variant="secondary" disabled={busy} onClick={() => void salvaSede()}>
                    Salva la sede
                  </Button>
                </div>
              )}
              <Button type="button" disabled={busy} onClick={() => void salvaScelte()}>
                {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null} Salva scelte
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

const toBase64 = async (f: File) => {
  const b = new Uint8Array(await f.arrayBuffer());
  let s = "";
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s);
};

function Modulo({ s, st, onSaved }: { s: Servizio; st?: StatoServizio; onSaved: (st: StatoServizio | null) => void }) {
  const [valori, setValori] = useState<Record<string, string | string[]>>(st?.valori ?? {});
  const [segreti, setSegreti] = useState<Record<string, string>>({});
  const [file, setFile] = useState<Record<string, { nome: string; dati: string }>>({});
  const [togli, setTogli] = useState<string[]>([]);
  const [msg, setMsg] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const salva = async () => {
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetchAzienda("/api/collegamenti", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: s.id, valori, segreti, file, togli }),
      });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      onSaved(d as StatoServizio);
    } catch (e) {
      setMsg({ tone: "danger", text: e instanceof Error && e.message ? e.message : "Salvataggio non riuscito." });
      setBusy(false);
    }
  };

  const scollega = async () => {
    if (!confirm(`Cancellare tutti i dati salvati di ${s.nome}?`)) return;
    setBusy(true);
    const r = await fetchAzienda(`/api/collegamenti?id=${encodeURIComponent(s.id)}`, { method: "DELETE" });
    if (r.ok) onSaved(null);
    else {
      setMsg({ tone: "danger", text: "Non riesco a cancellare i dati." });
      setBusy(false);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void salva();
      }}
      className="space-y-4"
    >
      {st?.aggiornato && <Notice tone="ok">Salvato il {new Date(st.aggiornato).toLocaleString("it-IT", { dateStyle: "short", timeStyle: "short" })}.</Notice>}
      <div className="grid gap-4 sm:grid-cols-2">
        {s.campi.map((c) => (
          <CampoInput
            key={c.key}
            c={c}
            opzioniModulo={s.opzioniModulo}
            opzioniOnDemand={s.opzioniOnDemand}
            valore={valori[c.key]}
            salvato={c.tipo === "segreto" ? !!st?.segreti[c.key] && !togli.includes(c.key) : undefined}
            fileSalvato={c.tipo === "file" && !togli.includes(c.key) ? st?.file[c.key] : undefined}
            nuovoFile={file[c.key]?.nome}
            segreto={segreti[c.key] ?? ""}
            onValore={(v) => setValori((x) => ({ ...x, [c.key]: v }))}
            onSegreto={(v) => setSegreti((x) => ({ ...x, [c.key]: v }))}
            onFile={async (f) => {
              setMsg(null);
              if (f.size > 64 * 1024) return setMsg({ tone: "danger", text: "Il file è troppo grande: un certificato pesa pochi KB." });
              const dati = await toBase64(f);
              setFile((x) => ({ ...x, [c.key]: { nome: f.name, dati } }));
              setTogli((t) => t.filter((k) => k !== c.key));
            }}
            onTogli={() => {
              setTogli((t) => [...t, c.key]);
              setSegreti((x) => ({ ...x, [c.key]: "" }));
              setFile((x) => {
                const rest = { ...x };
                delete rest[c.key];
                return rest;
              });
            }}
          />
        ))}
      </div>
      {msg && <Notice tone={msg.tone}>{msg.text}</Notice>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? <Loader2 className="size-5 animate-spin" aria-hidden /> : null} Salva
        </Button>
        {st && (
          <Button type="button" variant="danger" disabled={busy} onClick={() => void scollega()}>
            Cancella i dati
          </Button>
        )}
      </div>
    </form>
  );
}

function CampoInput(p: {
  c: Campo;
  opzioniModulo?: Servizio["opzioniModulo"];
  opzioniOnDemand?: string[];
  valore?: string | string[];
  salvato?: boolean;
  fileSalvato?: { nome: string; byte: number };
  nuovoFile?: string;
  segreto: string;
  onValore: (v: string | string[]) => void;
  onSegreto: (v: string) => void;
  onFile: (f: File) => void;
  onTogli: () => void;
}) {
  const { c } = p;
  const moduli = useModuli();
  // Opzione di un servizio condiviso che appartiene a un modulo spento (es. Visura PRA di Openapi)
  const spenta = (o: string) => !!p.opzioniModulo?.[o] && !moduli.has(p.opzioniModulo[o]);
  const id = `campo-${c.key}`;
  const label = (
    <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
      {c.label}
      {c.facoltativo && <span className="font-normal text-ink-3"> · facoltativo</span>}
    </label>
  );
  const hint = c.hint && <span className="mt-1 block text-sm text-ink-3">{c.hint}</span>;

  if (c.tipo === "multipla") {
    const sel = Array.isArray(p.valore) ? p.valore : [];
    return (
      <fieldset className="sm:col-span-2">
        <legend className="mb-1.5 text-sm font-semibold text-ink">{c.label}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {c.opzioni!.map((o) => (
            <label key={o} className={`flex min-h-11 items-center gap-3 rounded-md border border-hair bg-label px-3 ${spenta(o) ? "text-ink-3" : ""}`}>
              <input
                type="checkbox"
                className="size-5 accent-[var(--band)]"
                checked={sel.includes(o) && !spenta(o)}
                disabled={spenta(o)}
                onChange={(e) => p.onValore(e.target.checked ? [...sel, o] : sel.filter((x) => x !== o))}
              />
              <span className="text-[15px]">{o}</span>
              {p.opzioniOnDemand?.includes(o) && !spenta(o) && (
                <span className="ml-auto">
                  <OnDemand />
                </span>
              )}
              {spenta(o) && (
                <span className="ml-auto flex items-center gap-1 text-[13px] font-semibold">
                  <Lock className="size-4" aria-hidden /> {MODULI[p.opzioniModulo![o]].nome}
                </span>
              )}
            </label>
          ))}
        </div>
      </fieldset>
    );
  }

  if (c.tipo === "scelta") {
    return (
      <div>
        {label}
        <select id={id} className="field" value={typeof p.valore === "string" ? p.valore : ""} onChange={(e) => p.onValore(e.target.value)}>
          <option value="">Scegli…</option>
          {c.opzioni!.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
        {hint}
      </div>
    );
  }

  if (c.tipo === "segreto") {
    return (
      <div>
        {label}
        <input
          id={id}
          type="password"
          autoComplete="new-password"
          className="field"
          value={p.segreto}
          placeholder={p.salvato ? "•••••••• salvata" : ""}
          onChange={(e) => p.onSegreto(e.target.value)}
        />
        {p.salvato ? (
          <span className="mt-1 flex items-center gap-2 text-sm text-ink-3">
            Salvata. Scrivi solo per sostituirla.
            <button type="button" onClick={p.onTogli} className="font-semibold text-danger underline">Togli</button>
          </span>
        ) : (
          hint
        )}
      </div>
    );
  }

  if (c.tipo === "file") {
    const nome = p.nuovoFile ?? p.fileSalvato?.nome;
    return (
      <div>
        {label}
        <input
          id={id}
          type="file"
          accept={c.accept}
          className="field py-2 file:mr-3 file:rounded file:border-0 file:bg-band-tint file:px-3 file:py-1 file:font-semibold file:text-band-deep"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) p.onFile(f);
          }}
        />
        {nome ? (
          <span className="mt-1 flex items-center gap-2 text-sm text-ink-2">
            <FileKey className="size-4" aria-hidden /> {nome} {p.nuovoFile ? "(da salvare)" : `· ${Math.ceil((p.fileSalvato?.byte ?? 0) / 1024)} KB, salvato`}
            {!p.nuovoFile && <button type="button" onClick={p.onTogli} className="font-semibold text-danger underline">Togli</button>}
          </span>
        ) : (
          hint
        )}
      </div>
    );
  }

  return (
    <div>
      {label}
      <input id={id} className="field" value={typeof p.valore === "string" ? p.valore : ""} placeholder={c.placeholder} onChange={(e) => p.onValore(e.target.value)} autoComplete="off" />
      {hint}
    </div>
  );
}
