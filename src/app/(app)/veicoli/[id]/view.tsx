"use client";

import Link from "next/link";
import { normColore } from "@/lib/colore";
import { PallinoColore, SceltaColore } from "@/components/SceltaColore";
import { useParams } from "next/navigation";
import { useState } from "react";
import { VIN_RE } from "@/lib/services";
import { BadgeCheck, Leaf, Wrench } from "lucide-react";
import { useStore } from "@/lib/store";
import { BonificaBadge, Button, ButtonLink, Empty, Notice, Panel, Plate } from "@/components/ui";
import { attesaClock, bonificaClock } from "@/lib/agenda";
import { RecoveryList } from "@/components/RecoveryList";
import { PraticaPanel } from "@/components/PraticaPanel";
import { DocumentiPratica } from "@/components/DocumentiPratica";
import { PartRow } from "@/components/PartRow";
import { dateIt } from "@/lib/logic";
import { platformById } from "@/lib/catalog";
import { fmtKg, itemKg } from "@/lib/ambiente";
import { useModuli } from "@/lib/use-moduli";
import { Bloccato } from "@/components/ModuloBloccato";
import { DatiRegistroPanel } from "@/components/DatiRegistroPanel";
import type { Vehicle } from "@/lib/types";

export default function SchedaVeicolo() {
  const { id } = useParams<{ id: string }>();
  const v = useStore((s) => s.vehicles.find((x) => x.id === id));
  const parts = useStore((s) => s.parts).filter((p) => p.vehicleId === id);
  const { updateVehicle, setActiveVehicle, segnaBonificata, audit } = useStore();
  const [vin, setVin] = useState("");
  const moduli = useModuli();

  if (!v) return <Empty title={`Veicolo ${id} non trovato`} />;
  const platform = platformById(v.platform);
  const history = audit.filter((e) => e.entityId === v.id).reverse();

  return (
    <div className="mx-auto max-w-6xl">
      {/* Testata a fascia: l'ID interno è il titolo */}
      <header className="-mx-4 -mt-5 mb-6 bg-band px-4 pb-5 pt-5 text-white md:mx-0 md:mt-0 md:rounded-md md:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="code text-[56px] font-bold leading-[0.9] md:text-[76px]" aria-label={`Veicolo ${v.id}`}>{v.id}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Plate plate={v.plate} size="lg" />
              <span className="text-[19px] font-semibold">{v.make} {v.model}</span>
              <span className="text-white/80">{v.version}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <ButtonLink href={`/campo/${v.id}`} onClick={() => setActiveVehicle(v.id)} variant="secondary" size="lg" className="border-white bg-white text-band">
              <Wrench className="size-5" aria-hidden />
              {v.work === "accettato" ? "Avvia smontaggio" : "Apri smontaggio"}
            </ButtonLink>
          </div>
        </div>
      </header>

      {v.verification === "da verificare" && (
        <div className="mb-6">
          <Notice tone="warn">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="min-w-0 flex-1">
                Identificazione da verificare{v.notes ? `: ${v.notes}` : ""}. Senza telaio verificato la pratica non si può prendere in carico e i ricambi non si pubblicano.
              </span>
              <span className="flex flex-wrap items-center gap-2">
                {!v.vin && (
                  <input
                    className="field code h-10 w-[19ch] min-w-0 uppercase tracking-wide"
                    value={vin}
                    maxLength={17}
                    onChange={(e) => setVin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    placeholder="Telaio (17 caratteri)"
                    aria-label="Telaio letto sul veicolo"
                  />
                )}
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={!VIN_RE.test(v.vin || vin)}
                  onClick={() => updateVehicle(v.id, { verification: "verificato", vin: v.vin || vin }, "Identificazione verificata", `Telaio ${v.vin || vin} controllato su libretto e veicolo`)}
                >
                  <BadgeCheck className="size-4" aria-hidden />
                  Confermo dati e telaio
                </Button>
              </span>
            </div>
          </Notice>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
        <div className="space-y-6">
          <Panel title="Identificazione">
            <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-2.5 p-4 text-[15px]">
              <dt className="text-ink-3">Telaio (VIN)</dt>
              <dd className="code text-[18px] font-semibold tracking-wide">{v.vin || "non acquisito"}</dd>
              <dt className="text-ink-3">Anno · alim.</dt>
              <dd>{v.year || "—"} · {v.fuel}</dd>
              <dt className="text-ink-3">Codice motore</dt>
              <dd>
                <CodiceLibretto v={v} campo="codiceMotore" />
              </dd>
              <dt className="text-ink-3">Tipo (D.2)</dt>
              <dd>
                <CodiceLibretto v={v} campo="tipoVariante" />
              </dd>
              {(v.cilindrataCc || v.potenzaKw) && (
                <>
                  <dt className="text-ink-3">Motore</dt>
                  <dd>{[v.cilindrataCc && `${v.cilindrataCc.toLocaleString("it-IT")} cc`, v.potenzaKw && `${v.potenzaKw} kW`].filter(Boolean).join(" · ")}</dd>
                </>
              )}
              {v.primaImmatricolazione && (
                <>
                  <dt className="text-ink-3">Prima immatr.</dt>
                  <dd>{v.primaImmatricolazione.split("-").reverse().join("/")}</dd>
                </>
              )}
              <dt className="text-ink-3">Chilometri</dt>
              <dd className="code text-[18px]">{v.km?.toLocaleString("it-IT") ?? "—"}</dd>
              <dt className="text-ink-3">Peso ingresso</dt>
              <dd className="code text-[18px]">{v.weightKg ? fmtKg(v.weightKg) : "—"}</dd>
              <dt className="text-ink-3">Colore</dt>
              <dd>
                <ColoreVeicolo v={v} />
              </dd>
              <dt className="text-ink-3">Piattaforma</dt>
              <dd>{platform ? `${platform.label} · ${platform.years}` : <span className="text-warn">non determinata</span>}</dd>
              <dt className="text-ink-3">Ingresso</dt>
              <dd>{dateIt(v.intakeAt)} · {v.createdBy}</dd>
              <dt className="text-ink-3">Verifica</dt>
              <dd className={v.verification === "verificato" ? "font-semibold text-ok" : "font-semibold text-warn"}>{v.verification}</dd>
            </dl>
          </Panel>

          {moduli.has("ambiente") && !moduli.has("accettazione") && <DatiRegistroPanel v={v} />}

          <div id="pratica">
            <Bloccato modulo="accettazione" funzione="Pratica, visura e radiazione PRA">
              <PraticaPanel v={v} />
            </Bloccato>
          </div>

          <div id="documenti">
            <Bloccato modulo="accettazione" funzione="Documenti della pratica">
              <DocumentiPratica v={v} />
            </Bloccato>
          </div>

          <Panel title="Storico veicolo">
            <ul className="divide-y divide-hair-soft text-[15px]">
              {history.slice(0, 8).map((e) => (
                <li key={e.id} className="px-4 py-2.5">
                  <span className="font-semibold">{e.action}</span>
                  {e.detail && <span className="text-ink-2"> · {e.detail}</span>}
                  <span className="block text-sm text-ink-3">{dateIt(e.at, true)} · {e.user}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-6">
          <div id="bonifica">
          <Panel
            title="Bonifica"
            action={
              v.bonifica &&
              moduli.has("ambiente") && (
                <Link href={`/veicoli/${v.id}/bonifica`} className="text-sm font-semibold text-band">
                  {v.bonifica.semplice ? "Registra i materiali" : "Dettaglio"}
                </Link>
              )
            }
          >
            {v.bonifica ? (
              <dl className="grid grid-cols-[130px_1fr] gap-x-4 gap-y-2.5 p-4 text-[15px]">
                <dt className="text-ink-3">Eseguita</dt>
                <dd>{dateIt(v.bonifica.at, true)} · {v.bonifica.by}</dd>
                {attesaClock(v) && (
                  <>
                    <dt className="text-ink-3">Smontaggio</dt>
                    <dd>
                      <BonificaBadge clock={attesaClock(v)!} />
                      <span className="mt-1 block text-sm text-ink-2">da avviare entro il {dateIt(attesaClock(v)!.due)}: 11 mesi dall&apos;ingresso</span>
                    </dd>
                  </>
                )}
                {v.bonifica.semplice ? (
                  <>
                    <dt className="text-ink-3">Materiali</dt>
                    <dd className="text-ink-2">non registrati (bonifica segnata senza il modulo Ambiente)</dd>
                  </>
                ) : (
                  <>
                    <dt className="text-ink-3">Rimossi</dt>
                    <dd className="code text-[18px]">{fmtKg(v.bonifica.items.reduce((a, i) => a + itemKg(i), 0))}</dd>
                    <dt className="text-ink-3">Carcassa</dt>
                    <dd className="code text-[18px]">{fmtKg(v.bonifica.residualKg)} <span className="font-sans text-sm text-ink-3">· EER 16 01 06</span></dd>
                  </>
                )}
              </dl>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 p-4">
                {(() => {
                  const c = bonificaClock(v)!;
                  return (
                    <div className="w-full">
                      <BonificaBadge clock={c} className="text-[15px]" />
                      <p className="mt-1 text-sm text-ink-2">
                        {c.parked[0].toUpperCase() + c.parked.slice(1)} · obiettivo interno 7 giorni ({dateIt(c.due)}) · per legge entro 10 giorni lavorativi ({dateIt(c.legalDue)})
                      </p>
                    </div>
                  );
                })()}
                <p className="text-[15px] text-ink-2">Da fare prima dello smontaggio: liquidi, batteria, airbag, catalizzatore, pneumatici.</p>
                {moduli.has("ambiente") ? (
                  <ButtonLink href={`/veicoli/${v.id}/bonifica`} size="sm"><Leaf className="size-4" aria-hidden /> Registra bonifica</ButtonLink>
                ) : (
                  <Button size="sm" onClick={() => segnaBonificata(v.id, new Date().toISOString())}><Leaf className="size-4" aria-hidden /> Bonificato oggi</Button>
                )}
              </div>
            )}
            {!moduli.has("ambiente") && (
              <div className="px-4 pb-4">
                <Bloccato modulo="ambiente" funzione="Materiali tolti e registro rifiuti">{null}</Bloccato>
              </div>
            )}
          </Panel>
          </div>

          <Panel title="Analisi recupero vs scorte">
            <RecoveryList vehicle={v} addHref={v.work === "smontato" ? undefined : (t) => `/campo/${v.id}/nuovo?tipo=${t}`} />
          </Panel>
          <Panel title={`Ricambi originati · ${parts.length}`}>
            {parts.length === 0 ? (
              <Empty title="Nessun ricambio ancora catalogato">Avvia lo smontaggio per catalogare i pezzi dal telefono.</Empty>
            ) : (
              <ul className="divide-y divide-hair-soft">
                {parts.map((p) => (
                  <li key={p.id}>
                    <PartRow part={p} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

// Colore della carrozzeria: non è sul libretto né sul Documento Unico, si guarda il veicolo. Lo ereditano i pezzi verniciati
// (porte, cofani, paraurti…): scheda, etichetta, ricerca e annunci. Correggerlo qui aggiorna anche gli annunci.
function ColoreVeicolo({ v }: { v: Vehicle }) {
  const { updateVehicle } = useStore();
  const [modifica, setModifica] = useState(false);
  const [valore, setValore] = useState(v.color ?? "");
  const nuovo = normColore(valore);
  if (!modifica)
    return (
      <span className="flex flex-wrap items-center gap-x-3">
        {v.color ? <PallinoColore nome={v.color} /> : <span className="text-ink-3">non indicato</span>}
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-band"
          onClick={() => {
            setValore(v.color ?? "");
            setModifica(true);
          }}
        >
          {v.color ? "Correggi" : "Indica"}
        </button>
      </span>
    );
  return (
    <span className="block space-y-2">
      <SceltaColore value={valore} onChange={setValore} />
      <span className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          disabled={!nuovo || nuovo === normColore(v.color)}
          onClick={() => {
            updateVehicle(v.id, { color: nuovo }, "Colore registrato", v.color ? `${v.color} → ${nuovo}` : nuovo);
            setModifica(false);
          }}
        >
          Salva
        </Button>
        <button type="button" className="min-h-10 px-1 text-sm font-semibold text-ink-3" onClick={() => setModifica(false)}>
          Annulla
        </button>
      </span>
    </span>
  );
}

// Codici del libretto che servono a vendere i pezzi: si scrivono qui se non sono arrivati dall'ingresso o dalla foto del libretto.
// Li ereditano tutti i pezzi del veicolo (scheda, etichetta, ricerca): chi cerca «188A7000» trova i ricambi di tutti i motori uguali.
const CODICI_LIBRETTO = {
  // (P.5) codice motore: solo lettere e cifre
  codiceMotore: { nome: "Codice motore", segnaposto: "P.5 del libretto", max: 12, larghezza: "w-[14ch]", pulisci: (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, "") },
  // (D.2) tipo, variante e versione: tra le parti ci sono spazi o barre («169 AXA1A 04B», «1K/AXX/CAXCA»)
  tipoVariante: { nome: "Tipo (D.2)", segnaposto: "D.2 del libretto", max: 32, larghezza: "w-[22ch]", pulisci: (x: string) => x.toUpperCase().replace(/[^A-Z0-9 /.-]/g, "").replace(/\s+/g, " ") },
} as const;

function CodiceLibretto({ v, campo }: { v: Vehicle; campo: keyof typeof CODICI_LIBRETTO }) {
  const { updateVehicle } = useStore();
  const c = CODICI_LIBRETTO[campo];
  const attuale = v[campo] ?? "";
  const [modifica, setModifica] = useState(false);
  const [valore, setValore] = useState(attuale);
  const nuovo = valore.trim();
  if (!modifica)
    return (
      <span className="flex flex-wrap items-center gap-x-3">
        <span className={attuale ? "code text-[18px] font-semibold tracking-wide" : "text-ink-3"}>{attuale || "non inserito"}</span>
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-band"
          onClick={() => {
            setValore(attuale);
            setModifica(true);
          }}
        >
          {attuale ? "Correggi" : "Inserisci"}
        </button>
      </span>
    );
  return (
    <span className="flex flex-wrap items-center gap-2">
      <input
        className={`field code h-10 ${c.larghezza} min-w-0 max-w-full uppercase tracking-wide`}
        value={valore}
        maxLength={c.max}
        onChange={(e) => setValore(c.pulisci(e.target.value))}
        placeholder={c.segnaposto}
        aria-label={c.nome}
        autoFocus
      />
      <Button
        size="sm"
        disabled={nuovo.length < 3 || nuovo === attuale}
        onClick={() => {
          updateVehicle(v.id, { [campo]: nuovo }, `${c.nome} registrato`, attuale ? `${attuale} → ${nuovo}` : nuovo);
          setModifica(false);
        }}
      >
        Salva
      </Button>
      <button type="button" className="min-h-10 px-1 text-sm font-semibold text-ink-3" onClick={() => setModifica(false)}>
        Annulla
      </button>
    </span>
  );
}
