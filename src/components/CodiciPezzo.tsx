"use client";

// Codici del pezzo: quelli del libretto del veicolo d'origine (il codice motore in evidenza) e il codice che l'operatore
// legge sul pezzo. Prima qui c'era un «codice OE atteso» preso da un catalogo ricambi simulato: era inventato e non
// si usa più (un catalogo vero, a licenza, è da scegliere).
import Link from "next/link";
import { useState } from "react";
import { CircleAlert } from "lucide-react";
import { useStore } from "@/lib/store";
import { codiciLibretto } from "@/lib/codici-libretto";
import { platformLabel } from "@/lib/partsdb";
import type { Part, Vehicle } from "@/lib/types";
import { Button, Field, Panel } from "./ui";

/** Riquadro con i codici dal libretto; senza codice motore dice dove prenderlo. */
export function CodiciLibretto({ v }: { v: Vehicle }) {
  const codici = codiciLibretto(v);
  const motore = codici.find((c) => c.sigla === "P.5");
  const altri = codici.filter((c) => c !== motore);
  return (
    <div className="rounded-md border border-hair bg-label p-4">
      <p className="text-[15px]">Codice motore dal libretto <span className="code text-ink-3">(P.5)</span></p>
      {motore ? (
        <p className="code text-[26px] font-bold leading-tight">{motore.valore}</p>
      ) : (
        <p className="mt-1 flex items-start gap-2 text-[15px] text-ink-2">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <span>
            Non c&apos;è ancora: si legge dalla foto del libretto al passo 1 della{" "}
            <Link href={`/veicoli/${v.id}#passo-1`} className="font-semibold text-band underline-offset-2 hover:underline">
              pratica
            </Link>
            .
          </span>
        </p>
      )}
      {altri.length > 0 && (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[15px]">
          {altri.map((c) => (
            <div key={c.sigla} className="contents">
              <dt className="text-ink-3">
                {c.nome} <span className="code">({c.sigla})</span>
              </dt>
              <dd className="code font-semibold">{c.valore}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-[13px] text-ink-3">Fonte: libretto del veicolo {v.plate}</p>
    </div>
  );
}

/** Pannello della scheda del pezzo. */
export function CodiciPezzo({ part, vehicle }: { part: Part; vehicle?: Vehicle }) {
  const s = useStore();
  const [modifica, setModifica] = useState(false);
  const [code, setCode] = useState(part.oem ?? "");

  return (
    <Panel title="Codici del pezzo">
      <div className="space-y-4 p-4">
        {vehicle ? (
          <CodiciLibretto v={vehicle} />
        ) : (
          <p className="text-sm text-ink-2">Il veicolo d&apos;origine non è nel gestionale: i codici del libretto non ci sono.</p>
        )}

        <dl className="grid grid-cols-[150px_1fr] gap-x-4 gap-y-2 text-[15px]">
          <dt className="text-ink-3">Codice letto sul pezzo</dt>
          <dd className="code text-[18px] font-semibold">
            {part.oem ?? "—"}{" "}
            {part.oem && <span className={`font-sans text-sm font-semibold ${part.oemVerified ? "text-ok" : "text-ink-3"}`}>{part.oemVerified ? "verificato" : "dall'etichetta del pezzo"}</span>}
          </dd>
          {part.manufacturer && (
            <>
              <dt className="text-ink-3">Costruttore</dt>
              <dd className="font-semibold">{part.manufacturer}</dd>
            </>
          )}
          {part.legacyCode && (
            <>
              <dt className="text-ink-3">Codice precedente</dt>
              <dd className="code text-[17px]">{part.legacyCode} <span className="font-sans text-sm text-ink-3">dal magazzino migrato</span></dd>
            </>
          )}
        </dl>

        {part.compat?.verified && (
          <div>
            <p className="text-sm font-semibold text-ok">Montabile su {part.compat.platforms.length} {part.compat.platforms.length === 1 ? "modello" : "modelli"} · {part.compat.source}</p>
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {part.compat.platforms.map((pl) => (
                <li key={pl} className="rounded border border-hair bg-carton px-2 py-1 text-sm font-medium">{platformLabel(pl)}</li>
              ))}
            </ul>
          </div>
        )}

        {modifica ? (
          <div className="space-y-3">
            <Field label="Codice letto sul pezzo" hint="Dall'etichetta o dalla punzonatura del componente. Vuoto se non si legge">
              <input className="field code text-[18px] font-bold uppercase" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  const nuovo = code.trim() || undefined;
                  if (nuovo !== part.oem) s.updatePart(part.id, { oem: nuovo, oemVerified: false, compat: undefined }, "Codice del pezzo", nuovo ? `letto sul pezzo: ${nuovo}` : "codice tolto");
                  setModifica(false);
                }}
              >
                Salva il codice
              </Button>
              <Button variant="quiet" onClick={() => { setCode(part.oem ?? ""); setModifica(false); }}>Annulla</Button>
            </div>
          </div>
        ) : (
          <Button variant="secondary" onClick={() => setModifica(true)}>
            {part.oem ? "Correggi il codice letto sul pezzo" : "Scrivi il codice letto sul pezzo"}
          </Button>
        )}
      </div>
    </Panel>
  );
}
