"use client";

import { useState } from "react";
import { Wand2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { isPila, layoutOf, locLong, locToString, normLoc, warehouseFor, whById } from "@/lib/warehouse";
import { colonneDi, elementoDi, filaPerTipo, pezziSu, piantinaDi, pila, primaLibera, ripianiDi, type Elemento } from "@/lib/piantina";
import { PiantinaDisegno } from "./PiantinaDisegno";
import { typeById } from "@/lib/catalog";
import type { Location, Part } from "@/lib/types";
import type { Warehouse } from "@/lib/warehouse";
import { Button, Field } from "./ui";

// Ubicazione vuota di un magazzino: la prima prevista, oppure la prima già usata, oppure da scrivere
export function startLocation(mag: string, warehouses: Warehouse[], parts: Part[]): Location {
  const w = whById(mag, warehouses) ?? warehouses[0];
  const lay = layoutOf(w, parts);
  const onFirst = lay.inside.filter((p) => p.location!.corsia === lay.corsie[0] && p.location!.scaffale === lay.scaffali[0]);
  return {
    mag: w.id,
    corsia: lay.corsie[0] ?? "",
    scaffale: lay.scaffali[0] ?? "",
    ripiano: lay.ripiani(onFirst)[0] ?? "",
    contenitore: w.contenitori ? "1" : undefined,
  };
}

export const locComplete = (l: Location) => !!(l.corsia && l.scaffale && (l.ripiano || isPila(l)));

// Magazzino → Corsia → Scaffale → Ripiano → Contenitore.
// Le scelte sono le posizioni previste dal magazzino più quelle già scritte sui ricambi;
// si può sempre scrivere una posizione nuova, come si fa sull'etichetta dello scaffale.
export function LocationPicker({ value, onChange, typeId }: { value: Location; onChange: (l: Location) => void; typeId: string }) {
  const parts = useStore((s) => s.parts);
  const WAREHOUSES = useStore((s) => s.warehouses);
  const w = whById(value.mag, WAREHOUSES) ?? WAREHOUSES[0];
  const t = typeById(typeId);
  const suggested = warehouseFor(t.category, t.shippable, WAREHOUSES);
  const perFila = filaPerTipo(WAREHOUSES, typeId);
  const free = primaLibera(suggested, parts, typeId, WAREHOUSES);
  const lay = layoutOf(w, parts);
  const piantina = piantinaDi(w, parts);
  const qui = elementoDi(piantina, value);
  // Scaffale o fila toccato sulla piantina: sotto compaiono le sue caselle (o le sue pile)
  const [apertoId, setApertoId] = useState<string | undefined>();
  const aperto: Elemento | undefined = piantina.elementi.find((e) => e.id === apertoId) ?? qui;
  const presenti = (l: Location) => parts.filter((p) => p.location && locToString(p.location) === locToString(l) && p.status !== "venduto" && p.status !== "scartato").length;
  const onShelf = lay.inside.filter((p) => p.location!.corsia === value.corsia && p.location!.scaffale === value.scaffale);
  const set = (patch: Partial<Location>) => onChange({ ...value, ...patch });
  // Normalizza quando si esce dal campo: "04" e "4" sono lo stesso scaffale
  const tidy = () => onChange(normLoc(value.mag, value.corsia, value.scaffale, value.ripiano, value.contenitore));
  const inSlot = presenti(value);

  const slot = (label: string, key: "corsia" | "scaffale" | "ripiano" | "contenitore", options: string[]) => (
    <Field label={label}>
      <input
        className="field code text-[18px] font-bold uppercase"
        list={`loc-${key}`}
        value={value[key] ?? ""}
        onChange={(e) => set({ [key]: e.target.value.toUpperCase() || (key === "contenitore" ? undefined : "") })}
        onBlur={tidy}
        onFocus={(e) => e.currentTarget.select()}
        autoComplete="off"
      />
      <datalist id={`loc-${key}`}>
        {options.map((o) => <option key={o} value={o} />)}
      </datalist>
    </Field>
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-band-tint px-3 py-2 text-sm text-band-deep">
        <span>
          {perFila ? (
            <>
              Consigliato per <b>{t.name.toLowerCase()}</b>: fila {perFila.fila.codice}
              {perFila.fila.nome ? ` · ${perFila.fila.nome}` : ""} ({perFila.w.name})
            </>
          ) : (
            <>
              Consigliato per <b>{t.category.toLowerCase()}</b>: {suggested.name} · {suggested.desc}
            </>
          )}
        </span>
        {free && (
          <Button size="sm" variant="secondary" onClick={() => onChange(free)}>
            <Wand2 className="size-4" aria-hidden /> Prima posizione libera
          </Button>
        )}
      </div>
      <Field label="Magazzino">
        <select className="field" value={value.mag} onChange={(e) => { setApertoId(undefined); onChange(startLocation(e.target.value, WAREHOUSES, parts)); }}>
          {WAREHOUSES.map((x) => (
            <option key={x.id} value={x.id}>{x.name} · {x.desc}</option>
          ))}
        </select>
      </Field>
      {piantina.elementi.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-ink">Tocca lo scaffale o la fila sulla piantina</p>
          <PiantinaDisegno
            piantina={piantina}
            cella={30}
            conteggio={(el) => pezziSu(w.id, el, parts).length}
            scelto={aperto?.id}
            onScegli={(el) => setApertoId(el.id)}
            etichetta={`Piantina di ${w.name}`}
          />
          {aperto?.tipo === "scaffale" && (
            <div className="space-y-1" role="group" aria-label={`Caselle dello scaffale ${aperto.corsia}-${aperto.scaffale}`}>
              {ripianiDi(aperto).reverse().map((r) => (
                <div key={r} className="grid grid-cols-[28px_1fr] gap-1.5">
                  <span className="code grid place-items-center rounded bg-ink text-[15px] font-bold text-white">{r}</span>
                  <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(colonneDi(aperto).length, 6)}, minmax(0,1fr))` }}>
                    {colonneDi(aperto).map((c) => {
                      const l: Location = { mag: w.id, corsia: aperto.corsia, scaffale: aperto.scaffale, ripiano: r, contenitore: c };
                      const n = presenti(l);
                      const sel = locToString(l) === locToString(value);
                      return (
                        <button
                          key={c ?? "-"}
                          type="button"
                          aria-pressed={sel}
                          onClick={() => onChange(l)}
                          className={`code min-h-11 rounded border px-1 text-[14px] font-bold ${sel ? "border-band bg-band text-white" : n ? "border-hair bg-band-tint text-band-deep" : "border-hair bg-label text-ink-2 hover:border-ink-3"}`}
                        >
                          {c ? `${r}-${c}` : r}
                          <span className={`block text-[11px] font-semibold ${sel ? "text-white/80" : "text-ink-3"}`}>{n ? `${n} pz` : "vuoto"}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
          {aperto?.tipo === "fila" && (
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6" role="group" aria-label={`Pile della fila ${aperto.codice}`}>
              {Array.from({ length: aperto.pile }, (_, i) => {
                const l: Location = { mag: w.id, corsia: aperto.codice, scaffale: String(i + 1), ripiano: "" };
                const n = pila(w.id, aperto.codice, l.scaffale, parts).length;
                const sel = locToString(l) === locToString(value);
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={sel}
                    onClick={() => onChange(l)}
                    className={`code min-h-12 rounded border px-1 text-[14px] font-bold ${sel ? "border-band bg-band text-white" : "border-hair bg-label text-ink-2 hover:border-ink-3"}`}
                  >
                    Pila {i + 1}
                    <span className={`block text-[11px] font-semibold ${sel ? "text-white/80" : "text-ink-3"}`}>{n ? `${n} pz` : "vuota"}</span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="text-sm text-ink-3">Oppure scrivi la posizione qui sotto.</p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {slot("Corsia", "corsia", lay.corsie)}
        {slot("Scaffale", "scaffale", lay.scaffali)}
        {slot("Ripiano", "ripiano", lay.ripiani(onShelf))}
        {slot("Contenitore", "contenitore", lay.contenitori(onShelf))}
      </div>
      <div>
        <p className="code text-[30px] font-bold leading-none">{locComplete(value) ? locToString(value) : "—"}</p>
        <p className="mt-1 text-sm text-ink-2">
          {locComplete(value) ? (
            <>
              {locLong(value)} ·{" "}
              {isPila(value) ? (inSlot === 0 ? "pila vuota" : `${inSlot === 1 ? "1 pezzo" : `${inSlot} pezzi`} nella pila: questo va in cima`) : inSlot === 0 ? "vuoto" : `${inSlot} pezzi già presenti`}
              {!isPila(value) && w.perSlot > 0 && inSlot >= w.perSlot && <b className="text-warn"> · pieno</b>}
            </>
          ) : (
            "Scrivi corsia, scaffale e ripiano (per una pila: fila e numero, es. F1 e 2)"
          )}
        </p>
      </div>
    </div>
  );
}
