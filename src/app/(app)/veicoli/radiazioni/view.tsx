"use client";

import Link from "next/link";
import { useState } from "react";
import { CircleAlert, Download, ExternalLink, FileText, Printer, Undo2, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button, ButtonLink, Empty, Notice, PageTitle, Panel, Plate } from "@/components/ui";
import { ScadenzaRadiazione } from "@/components/ScadenzaRadiazione";
import { CaricaPdf } from "@/components/PraticaPanel";
import { dateIt } from "@/lib/logic";
import {
  costiCumulativa,
  GRUPPI,
  elencoCsv,
  elencoDaRadiare,
  giorniAllaScadenza,
  motivoEscluso,
  piuUrgenti,
  preparaRichiesta,
  registraRadiazione,
  richieste,
  scadenzaRadiazione,
  togliDallaRichiesta,
  VEICOLI_PER_RICHIESTA,
  type Richiesta,
  type RigaRadiazione,
} from "@/lib/radiazioni";
import type { Vehicle } from "@/lib/types";

// Applicativo del registro RVFU sul Portale del Trasporto: istanza cumulativa, pagamento pagoPA, ricevute del PRA
const PORTALE_RVFU = "https://www.ilportaledeltrasporto.it/web/ptr/";
import { scaricaTesto } from "@/lib/scarica";

const eur = (n: number) => n.toLocaleString("it-IT", { style: "currency", currency: "EUR" });
const nome = (v: Vehicle) => `${v.make} ${v.model}`;

// Giorno locale AAAA-MM-GG per i campi data; a mezzogiorno quando si salva, così il fuso non sposta la data
const giorno = (d: Date | string) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
};
const daGiorno = (g: string) => new Date(`${g}T12:00:00`).toISOString();

const scaricaCsv = (r: Pick<Richiesta, "id" | "veicoli">) => scaricaTesto(`radiazione-cumulativa-${r.id}.csv`, elencoCsv(r.veicoli));

export default function Radiazioni() {
  const { vehicles, role, updateVehicles } = useStore();
  const canEdit = role === "accettazione" || role === "responsabile";
  const righe = elencoDaRadiare(vehicles);
  const tutte = richieste(vehicles);
  const aperte = tutte.filter((r) => r.stato === "da registrare");
  const fatte = tutte.filter((r) => r.stato === "registrata");
  const [scelti, setScelti] = useState<Set<string>>(new Set());
  const [errore, setErrore] = useState("");
  const [fatta, setFatta] = useState<string>();

  // Dopo un cambio (da un altro dispositivo, o la richiesta appena fatta) restano scelti solo i veicoli ancora in elenco
  const sel = righe.filter((r) => scelti.has(r.v.id) && !motivoEscluso(r.v)).map((r) => r.v.id);
  const scadute = righe.filter((r) => r.livello === "scaduta").length;
  const vicine = righe.filter((r) => r.livello === "oggi" || r.livello === "vicina").length;
  const costi = costiCumulativa(sel.length);
  // Una richiesta per tipo di veicolo e formato di targa (circolare 15356 par. 5.3): i gruppi in ordine di urgenza
  const gruppi = [...new Set(righe.map((r) => r.gruppo))];
  const misti = new Set(righe.filter((r) => scelti.has(r.v.id)).map((r) => r.gruppo)).size > 1;

  const scegli = (ids: string[]) => setScelti(new Set(ids));
  const cambia = (id: string, on: boolean) =>
    setScelti((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const prepara = () => {
    setErrore("");
    const r = preparaRichiesta(vehicles, sel);
    if (!r.ok) return setErrore(r.error);
    updateVehicles(r.value.modifiche, "Messo nella richiesta di radiazione cumulativa", () => `${r.value.id} · ${r.value.modifiche.length} veicoli`);
    setScelti(new Set());
    setFatta(r.value.id);
  };

  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle
        title="Radiazioni"
        sub="Veicoli presi in carico e non ancora radiati, con la scadenza dei 30 giorni dal certificato di rottamazione. Scegli quelli da radiare e prepara un'unica richiesta cumulativa per il portale: si paga un bollo solo per tutta la richiesta."
      />

      <div className="mb-6 space-y-3">
        {scadute > 0 && (
          <Notice tone="danger">
            <span className="flex items-start gap-2">
              <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
              {scadute === 1 ? "1 veicolo ha superato i 30 giorni" : `${scadute} veicoli hanno superato i 30 giorni`}: mettili subito in una richiesta.
            </span>
          </Notice>
        )}
        {vicine > 0 && (
          <Notice tone="warn">
            {vicine === 1 ? "1 veicolo scade" : `${vicine} veicoli scadono`} entro 7 giorni.
          </Notice>
        )}
        {fatta && (
          <Notice tone="ok">
            Richiesta {fatta} preparata. Presentala oggi sul portale seguendo l&apos;elenco; quando arrivano le ricevute del PRA, registrale qui sotto.
          </Notice>
        )}
      </div>

      {aperte.length > 0 && (
        <div className="mb-6 space-y-4">
          {aperte.map((r) => (
            <RichiestaAperta key={r.id} r={r} canEdit={canEdit} />
          ))}
        </div>
      )}

      {righe.length === 0 ? (
        <Panel title="Da radiare · 0">
          <Empty title="Nessun veicolo da radiare">I veicoli compaiono qui dopo la presa in carico, con la loro scadenza.</Empty>
        </Panel>
      ) : (
        <div className="space-y-4">
          {gruppi.map((g) => {
            const rows = righe.filter((r) => r.gruppo === g);
            // Un veicolo che non può ancora entrare in richiesta (es. fermo senza attestazione) non si sceglie
            const sceglibili = rows.filter((r) => !motivoEscluso(r.v));
            const tutti = sceglibili.length > 0 && sceglibili.every((r) => scelti.has(r.v.id));
            return (
              <Panel
                key={g}
                title={gruppi.length === 1 ? `Da radiare · ${rows.length}` : `${GRUPPI[g]} · ${rows.length}`}
                action={
                  canEdit && (
                    <span className="flex flex-wrap justify-end gap-1">
                      {sceglibili.length > VEICOLI_PER_RICHIESTA && (
                        <Button size="sm" variant="quiet" onClick={() => scegli(piuUrgenti(rows))}>
                          I {VEICOLI_PER_RICHIESTA} più urgenti
                        </Button>
                      )}
                      <Button size="sm" variant="quiet" disabled={sceglibili.length === 0} onClick={() => scegli(tutti ? [] : sceglibili.map((r) => r.v.id))}>
                        {tutti ? "Togli tutti" : "Scegli tutti"}
                      </Button>
                    </span>
                  )
                }
              >
                <ul className="divide-y divide-hair-soft">
                  {rows.map((r) => (
                    <li key={r.v.id}>
                      <Riga r={r} canEdit={canEdit} scelto={scelti.has(r.v.id)} onChange={(on) => cambia(r.v.id, on)} />
                    </li>
                  ))}
                </ul>
              </Panel>
            );
          })}
          {gruppi.length > 1 && (
            <p className="text-sm text-ink-3">Auto con targa di formato diverso, moto e rimorchi vanno in richieste separate: ognuna paga il suo bollo.</p>
          )}
        </div>
      )}

      {canEdit && sel.length > 0 && (
        <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 mt-3 rounded-md border border-band bg-label px-4 py-3 shadow-lg md:bottom-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 text-sm">
              <p className="text-[17px] font-bold text-ink">
                {sel.length} {sel.length === 1 ? "veicolo scelto" : "veicoli scelti"}
              </p>
              <p className="text-ink-2">
                Bollo {eur(costi.bollo)} + emolumenti {eur(costi.emolumenti)} = <b className="code text-ink">{eur(costi.cumulativa)}</b>
                {costi.risparmio > 0 && <> · risparmi {eur(costi.risparmio)} rispetto a {sel.length} richieste singole</>}
              </p>
              {misti && <p className="font-semibold text-danger">Hai scelto veicoli di tipo o targa diversi: fai una richiesta per ciascun gruppo.</p>}
              {errore && <p className="font-semibold text-danger" role="alert">{errore}</p>}
            </div>
            <span className="flex gap-2">
              <Button variant="secondary" onClick={() => scegli([])} aria-label="Togli la scelta">
                <X className="size-5" aria-hidden />
              </Button>
              <Button onClick={prepara} disabled={misti}>
                Prepara la richiesta cumulativa
              </Button>
            </span>
          </div>
        </div>
      )}

      {fatte.length > 0 && (
        <Panel title={`Richieste registrate · ${fatte.length}`} className="mt-6">
          <ul className="divide-y divide-hair-soft">
            {fatte.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-3">
                <span className="min-w-0">
                  <span className="code text-[18px] font-bold">{r.id}</span>
                  <span className="ml-2 text-ink-2">
                    {r.veicoli.length} {r.veicoli.length === 1 ? "veicolo radiato" : "veicoli radiati"} il {r.completataAt ? dateIt(r.completataAt) : "—"} · estremi <span className="code text-ink">{r.estremi}</span>
                  </span>
                </span>
                <Link href={`/radiazione/${r.id}`} target="_blank" className="inline-flex min-h-10 items-center gap-1.5 text-[15px] font-semibold text-band">
                  <FileText className="size-4" aria-hidden /> Elenco
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}

    </div>
  );
}

function Riga({ r: { v, scadenza, giorni }, canEdit, scelto, onChange }: { r: RigaRadiazione; canEdit: boolean; scelto: boolean; onChange: (on: boolean) => void }) {
  const bloccata = motivoEscluso(v);
  return (
    <label className={`grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-3 px-4 py-3 ${canEdit && !bloccata ? "cursor-pointer hover:bg-carton" : ""}`}>
      {canEdit ? (
        <input type="checkbox" className="mt-1 size-6 shrink-0 accent-band" disabled={!!bloccata} checked={scelto && !bloccata} onChange={(e) => onChange(e.target.checked)} aria-label={`Scegli ${v.id} ${v.plate}`} />
      ) : (
        <span />
      )}
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Link href={`/veicoli/${v.id}#pratica`} className="code text-[20px] font-bold leading-none text-ink hover:text-band">
            {v.id}
          </Link>
          <Plate plate={v.plate} size="sm" />
          <span className="font-semibold">{nome(v)}</span>
          <span className="sm:ml-auto">
            <ScadenzaRadiazione scadenza={scadenza} giorni={giorni} />
          </span>
        </span>
        <span className="mt-1 block text-sm text-ink-2">
          CRD <span className="code text-ink">{v.dossier.number || "—"}</span> · presa in carico il {dateIt(v.presaInCarico!.at)}
        </span>
        {v.radiazione?.stato === "da integrare" && <span className="block text-sm font-semibold text-warn">Da integrare: {v.radiazione.integrazione?.nota}</span>}
        {bloccata && (
          <Link href={`/veicoli/${v.id}#pratica`} className="block text-sm font-semibold text-warn underline-offset-2 hover:underline">
            {bloccata[0].toUpperCase() + bloccata.slice(1)}
          </Link>
        )}
      </span>
    </label>
  );
}

// Richiesta preparata e non ancora registrata: elenco da presentare sul portale, poi l'esito per tutti i veicoli
function RichiestaAperta({ r, canEdit }: { r: Richiesta; canEdit: boolean }) {
  const { vehicles, updateVehicles } = useStore();
  const [esito, setEsito] = useState(false);
  const aperti = r.veicoli.filter((v) => v.radiazione?.stato === "richiesta");
  const costi = costiCumulativa(aperti.length);

  const togli = (v: Vehicle) => {
    const m = togliDallaRichiesta(v);
    if (m) updateVehicles([m], "Tolto dalla richiesta di radiazione cumulativa", () => r.id);
  };
  const annulla = () => {
    if (!window.confirm(`Annullare la richiesta ${r.id}? I ${aperti.length} veicoli tornano tra quelli da radiare.`)) return;
    updateVehicles(aperti.map(togliDallaRichiesta).filter((m) => !!m), "Richiesta di radiazione cumulativa annullata", () => r.id);
  };

  return (
    <Panel
      title={
        <>
          Richiesta <span className="text-ink">{r.id}</span> · {aperti.length} veicoli
        </>
      }
      action={<span className="text-sm text-ink-2">preparata il {dateIt(r.at)}</span>}
    >
      <div className="space-y-3 p-4">
        <ol className="list-inside list-decimal space-y-1 text-[15px] text-ink-2">
          <li>Sul Portale del Trasporto (registro RVFU) fai un&apos;unica istanza cumulativa con questi veicoli, già presi in carico: segui l&apos;elenco con targhe e numeri dei certificati. Presentala in giornata.</li>
          <li>
            Sempre sul portale paga una volta sola con pagoPA, {eur(costi.cumulativa)} (bollo {eur(costi.bollo)} + {eur(costi.emolumenti)} di emolumenti), e invia i fascicoli entro le 16:00 del secondo giorno lavorativo. Scarica la ricevuta del pagamento.
          </li>
          <li>Quando il PRA emette le ricevute, registra data ed estremi: tutti i veicoli passano a radiati in un colpo solo.</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <a href={PORTALE_RVFU} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 rounded-md bg-band px-3 text-sm font-semibold text-white hover:bg-band-deep">
            <ExternalLink className="size-4" aria-hidden /> Apri il Portale del Trasporto
          </a>
          <ButtonLink href={`/radiazione/${r.id}`} target="_blank" size="sm" variant="secondary">
            <Printer className="size-4" aria-hidden /> Elenco da stampare
          </ButtonLink>
          <Button size="sm" variant="secondary" onClick={() => scaricaCsv({ id: r.id, veicoli: aperti })}>
            <Download className="size-4" aria-hidden /> File Excel
          </Button>
          {canEdit && !esito && (
            <Button size="sm" onClick={() => setEsito(true)}>
              Registra la radiazione
            </Button>
          )}
        </div>
      </div>

      {esito && canEdit ? (
        <EsitoRichiesta r={r} aperti={aperti} vehicles={vehicles} onChiudi={() => setEsito(false)} />
      ) : (
        <ul className="divide-y divide-hair-soft border-t border-hair-soft">
          {aperti.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5">
              <Link href={`/veicoli/${v.id}#pratica`} className="code text-[17px] font-bold text-ink hover:text-band">
                {v.id}
              </Link>
              <Plate plate={v.plate} size="sm" />
              <span className="min-w-0 flex-1 truncate text-[15px]">
                {nome(v)} · <span className="code text-ink-2">{v.dossier.number}</span>
              </span>
              <ScadenzaRadiazione scadenza={scadenzaRadiazione(v)!} giorni={giorniAllaScadenza(v)!} />
              {canEdit && (
                <Button size="sm" variant="quiet" onClick={() => togli(v)} aria-label={`Togli ${v.id} dalla richiesta`}>
                  <Undo2 className="size-4" aria-hidden /> Togli
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {canEdit && !esito && (
        <p className="border-t border-hair-soft px-4 py-2.5 text-[13px] text-ink-3">
          Non l&apos;hai ancora presentata?{" "}
          <button type="button" onClick={annulla} className="font-semibold text-danger underline-offset-2 hover:underline">
            Annulla la richiesta
          </button>
        </p>
      )}
    </Panel>
  );
}

function EsitoRichiesta({ r, aperti, vehicles, onChiudi }: { r: Richiesta; aperti: Vehicle[]; vehicles: Vehicle[]; onChiudi: () => void }) {
  const { updateVehicles } = useStore();
  const oggi = giorno(new Date());
  const [data, setData] = useState(oggi);
  const [estremi, setEstremi] = useState("");
  const [pdf, setPdf] = useState<string>();
  const [pagamento, setPagamento] = useState<string>();
  const [no, setNo] = useState<Set<string>>(new Set());
  const [ricevute, setRicevute] = useState<Record<string, string>>({});
  const [nota, setNota] = useState("");
  const [errore, setErrore] = useState("");
  const radiati = aperti.length - no.size;

  const registra = () => {
    setErrore("");
    const e = registraRadiazione(vehicles, r.id, { data: data ? daGiorno(data) : "", estremi, ricevuta: pdf, pagamento, ricevute, nonRadiati: [...no], nota });
    if (!e.ok) return setErrore(e.error);
    const fatti = e.value.filter((m) => m.patch.radiazione?.stato === "completata");
    const altri = e.value.filter((m) => m.patch.radiazione?.stato !== "completata");
    updateVehicles(fatti, "Radiazione completata", (id) => {
      const propria = ricevute[id]?.trim();
      return `richiesta cumulativa ${r.id} · ${propria ? `ricevuta del PRA n. ${propria} · ` : ""}istanza ${estremi.trim()}${pdf ? "" : " (PDF non allegato)"}`;
    });
    if (altri.length) updateVehicles(altri, "Non radiato nella richiesta cumulativa", () => `${r.id}${nota.trim() ? ` · il PRA chiede: ${nota.trim()}` : " · torna tra i da radiare"}`);
    onChiudi();
  };

  return (
    <div className="space-y-3 border-t border-hair-soft p-4">
      <p className="text-sm text-ink-2">
        Il PRA emette una <b className="text-ink">ricevuta di avvenuta radiazione</b> per ogni veicolo: la trovi sul{" "}
        <a href={PORTALE_RVFU} target="_blank" rel="noreferrer" className="font-semibold text-band underline-offset-2 hover:underline">
          Portale del Trasporto
        </a>
        . Scrivi gli estremi dell&apos;istanza cumulativa (valgono per tutti), la data, e allega il PDF delle ricevute e quello del pagamento pagoPA. Il numero della ricevuta di ogni veicolo è facoltativo. Togli la spunta ai veicoli che il PRA non ha radiato: tornano tra quelli da radiare.
      </p>
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <input className="field h-11" value={estremi} onChange={(e) => setEstremi(e.target.value)} placeholder="Estremi dell'istanza cumulativa" aria-label="Estremi dell'istanza cumulativa" />
        <input type="date" className="field h-11" value={data} min={giorno(r.at)} max={oggi} onChange={(e) => setData(e.target.value)} aria-label="Data della radiazione" />
      </div>
      {pdf ? (
        <a className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-band underline-offset-2 hover:underline" href={pdf} target="_blank" rel="noreferrer">
          <FileText className="size-4" aria-hidden /> PDF delle ricevute allegato
        </a>
      ) : (
        <CaricaPdf label="Allega il PDF delle ricevute" onCaricato={setPdf} />
      )}
      {pagamento ? (
        <a className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-band underline-offset-2 hover:underline" href={pagamento} target="_blank" rel="noreferrer">
          <FileText className="size-4" aria-hidden /> Ricevuta del pagamento allegata
        </a>
      ) : (
        <CaricaPdf label="Allega la ricevuta del pagamento pagoPA (facoltativo)" onCaricato={setPagamento} />
      )}
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Radiati · {radiati} su {aperti.length}</legend>
        <ul className="divide-y divide-hair-soft">
          {aperti.map((v) => (
            <li key={v.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1">
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 text-[15px]">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-band"
                  aria-label={`${v.plate} radiato`}
                  checked={!no.has(v.id)}
                  onChange={(e) =>
                    setNo((s) => {
                      const n = new Set(s);
                      if (e.target.checked) n.delete(v.id);
                      else n.add(v.id);
                      return n;
                    })
                  }
                />
                <span className="code font-semibold">{v.plate}</span>
                <span className="truncate text-ink-2">
                  {v.id} · {nome(v)}
                </span>
              </label>
              {!no.has(v.id) && (
                <input
                  className="field code h-10 w-full sm:w-48"
                  value={ricevute[v.id] ?? ""}
                  onChange={(e) => setRicevute((x) => ({ ...x, [v.id]: e.target.value }))}
                  placeholder="N. ricevuta (facoltativo)"
                  aria-label={`Numero della ricevuta di ${v.plate}`}
                />
              )}
            </li>
          ))}
        </ul>
      </fieldset>
      {no.size > 0 && (
        <label className="block">
          <span className="mb-1 block text-sm font-semibold">Cosa chiede il PRA per {no.size === 1 ? "il veicolo non radiato" : "i veicoli non radiati"} (se lo sai)</span>
          <textarea className="field min-h-16 w-full py-2" value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Es. manca il certificato di proprietà" />
        </label>
      )}
      {errore && (
        <p className="text-sm font-semibold text-danger" role="alert">
          {errore}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={registra} disabled={!estremi.trim() || !data || radiati === 0}>
          Segna {radiati === 1 ? "1 veicolo come radiato" : `${radiati} veicoli come radiati`}
        </Button>
        <Button variant="secondary" onClick={onChiudi}>
          Annulla
        </Button>
      </div>
    </div>
  );
}
