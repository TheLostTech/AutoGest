"use client";

import Link from "next/link";
import { ChevronDown, Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useStore } from "@/lib/store";
import { recoveryList, type RecoveryRow, type StockLevel } from "@/lib/logic";
import type { Vehicle } from "@/lib/types";
import { LevelChip } from "./ui";

const FILTERS: { key: "utili" | "tutti"; label: string }[] = [
  { key: "utili", label: "Da recuperare" },
  { key: "tutti", label: "Tutti" },
];

const LEVELS: StockLevel[] = ["manca", "sotto soglia", "sufficiente", "eccesso"];
// Colore pieno del livello, per barre e pallini (il chip resta quello di ui.tsx)
const DOT: Record<StockLevel, string> = { manca: "bg-danger", "sotto soglia": "bg-[#e3a008]", sufficiente: "bg-ok", eccesso: "bg-ink-3/40" };
const PLURALE: Record<StockLevel, [string, string]> = {
  manca: ["manca", "mancano"],
  "sotto soglia": ["sotto soglia", "sotto soglia"],
  sufficiente: ["sufficiente", "sufficienti"],
  eccesso: ["in eccesso", "in eccesso"],
};
const useful = (l: StockLevel) => l === "manca" || l === "sotto soglia";

type Conta = Record<StockLevel, number>;
function conta(rows: RecoveryRow[]): Conta {
  const c: Conta = { manca: 0, "sotto soglia": 0, sufficiente: 0, eccesso: 0 };
  for (const r of rows) c[r.level]++;
  return c;
}

// Barra a segmenti: quante tipologie per livello, a colpo d'occhio
function Barra({ c, className = "" }: { c: Conta; className?: string }) {
  const tot = LEVELS.reduce((s, l) => s + c[l], 0);
  if (!tot) return null;
  return (
    <span className={`flex overflow-hidden rounded-full bg-hair-soft ${className}`} aria-hidden>
      {LEVELS.map((l) => c[l] > 0 && <span key={l} className={DOT[l]} style={{ width: `${(c[l] / tot) * 100}%` }} />)}
    </span>
  );
}

// Confronto con le scorte reali: cosa manca, cosa è sotto soglia, cosa basta già. Raggruppato per categoria.
export function RecoveryList({ vehicle, addHref }: { vehicle: Vehicle; addHref?: (typeId: string) => string }) {
  const { parts, vehicles, rules } = useStore();
  const rows = useMemo(() => recoveryList(vehicle, parts, vehicles, rules), [vehicle, parts, vehicles, rules]);
  const [filter, setFilter] = useState<"utili" | "tutti">("utili");
  const unknown = vehicle.platform === "sconosciuta" || !vehicle.platform;
  const totale = useMemo(() => conta(rows), [rows]);

  // Categorie ordinate per urgenza: prima quelle con più pezzi che mancano
  const gruppi = useMemo(() => {
    const per = new Map<string, RecoveryRow[]>();
    for (const r of rows) per.set(r.category, [...(per.get(r.category) ?? []), r]);
    return [...per.entries()]
      .map(([nome, tutte]) => ({ nome, tutte, c: conta(tutte), mostrate: filter === "utili" ? tutte.filter((r) => useful(r.level)) : tutte }))
      .filter((g) => g.mostrate.length > 0)
      .sort((a, b) => b.c.manca - a.c.manca || b.c["sotto soglia"] - a.c["sotto soglia"] || a.nome.localeCompare(b.nome));
  }, [rows, filter]);

  // All'inizio tutte chiuse: si vede il quadro per categoria e si apre quella che interessa
  const [aperte, setAperte] = useState<Set<string>>(new Set());
  const aperteOra = aperte;
  const tutteAperte = gruppi.length > 0 && gruppi.every((g) => aperteOra.has(g.nome));
  const apri = (nome: string) => {
    const s = new Set(aperteOra);
    if (s.has(nome)) s.delete(nome);
    else s.add(nome);
    setAperte(s);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hair-soft px-4 py-3">
        <div className="flex rounded-md border border-hair p-0.5" role="tablist">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={`min-h-10 rounded px-4 text-[15px] font-semibold ${filter === f.key ? "bg-band text-white" : "text-ink-2"}`}
            >
              {f.label}
              <span className="code ml-1.5 opacity-80">{f.key === "utili" ? totale.manca + totale["sotto soglia"] : rows.length}</span>
            </button>
          ))}
        </div>
        {gruppi.length > 1 && (
          <button type="button" className="min-h-10 text-sm font-semibold text-band" onClick={() => setAperte(tutteAperte ? new Set() : new Set(gruppi.map((g) => g.nome)))}>
            {tutteAperte ? "Chiudi tutte" : "Apri tutte"}
          </button>
        )}
      </div>

      {/* Riepilogo: una barra per tutte le tipologie e la legenda con i numeri */}
      <div className="border-b border-hair-soft px-4 py-3">
        <Barra c={totale} className="h-2.5" />
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-ink-2">
          {LEVELS.map((l) => (
            <span key={l} className="inline-flex items-center gap-1.5">
              <span className={`size-2.5 rounded-full ${DOT[l]}`} aria-hidden />
              <b className="code text-ink">{totale[l]}</b> {PLURALE[l][totale[l] === 1 ? 0 : 1]}
            </span>
          ))}
        </div>
        <p className="mt-1 text-[13px] text-ink-3">Scorte compatibili (stesso modello o intercambiabili verificati)</p>
      </div>

      {unknown && <p className="bg-warn-bg px-4 py-2 text-sm font-semibold text-warn">Piattaforma non determinata: il confronto scorte non è affidabile finché il veicolo non è verificato.</p>}

      <ul className="divide-y divide-hair">
        {gruppi.map((g) => {
          const open = aperteOra.has(g.nome);
          return (
            <li key={g.nome}>
              <button
                type="button"
                aria-expanded={open}
                onClick={() => apri(g.nome)}
                className="grid w-full grid-cols-[1fr_auto] items-center gap-3 px-4 py-3 text-left hover:bg-label/60"
              >
                <span className="min-w-0">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[17px] font-bold text-ink">{g.nome}</span>
                    <span className="code text-[14px] text-ink-3">{g.mostrate.length}</span>
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] font-semibold">
                    {g.c.manca > 0 && <span className="text-danger">{g.c.manca} {PLURALE.manca[g.c.manca === 1 ? 0 : 1]}</span>}
                    {g.c["sotto soglia"] > 0 && <span className="text-warn">{g.c["sotto soglia"]} sotto soglia</span>}
                    {g.c.manca + g.c["sotto soglia"] === 0 && <span className="text-ok">scorte coperte</span>}
                    <Barra c={g.c} className="h-1.5 w-24" />
                  </span>
                </span>
                <ChevronDown className={`size-5 text-ink-3 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {open && (
                <ul className="divide-y divide-hair-soft border-t border-hair-soft bg-label/30">
                  {g.mostrate.map((r) => (
                    <li key={r.typeId} className="grid grid-cols-[auto_1fr_auto] items-center gap-3 py-2.5 pl-4 pr-3">
                      <span className={`size-2.5 rounded-full ${DOT[r.level]}`} title={r.level} aria-hidden />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-[16px] font-semibold text-ink">{r.name}</span>
                          {filter === "tutti" && <LevelChip level={r.level} />}
                        </div>
                        <div className="mt-0.5 flex flex-wrap gap-x-3 text-[13px] text-ink-2">
                          <span>
                            In scorta <b className="code text-[15px] text-ink">{r.disponibili + r.bozze}</b>
                            <span className="text-ink-3"> / soglia {r.min}–{r.max}</span>
                          </span>
                          {r.riservati > 0 && <span>{r.riservati} riservati</span>}
                          {r.invendibili > 0 && <span>{r.invendibili} {r.invendibili === 1 ? "invendibile" : "invendibili"} (non contati)</span>}
                          {r.daAltriModelli > 0 && <span>{r.daAltriModelli} da modelli compatibili</span>}
                          {r.daQuestoVeicolo > 0 && <span className="font-semibold text-band">{r.daQuestoVeicolo} già da questo veicolo</span>}
                        </div>
                      </div>
                      {addHref && (
                        <Link href={addHref(r.typeId)} className="grid size-11 place-items-center rounded-md border border-hair bg-white text-band hover:border-band" aria-label={`Cataloga ${r.name}`}>
                          <Plus className="size-5" strokeWidth={2.4} />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
        {gruppi.length === 0 && <li className="px-4 py-8 text-center text-ink-2">Le scorte coprono già tutte le tipologie per questa piattaforma.</li>}
      </ul>
      <p className="border-t border-hair-soft px-4 py-3 text-[13px] text-ink-3">
        Il suggerimento non sostituisce il giudizio dello smontatore su stato fisico e convenienza del recupero.
      </p>
    </div>
  );
}

export function useVehicle(id: string) {
  return useStore((s) => s.vehicles.find((v) => v.id === id));
}
