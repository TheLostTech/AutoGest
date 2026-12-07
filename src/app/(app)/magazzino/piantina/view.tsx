"use client";

// Editor della piantina: il demolitore disegna il suo magazzino a quadretti (circa 1 m) con scaffali e file in cortile.
// Niente trascinamento: si tocca un elemento per sceglierlo, poi un quadretto vuoto per spostarlo lì (va bene anche col telefono).
import Link from "next/link";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, Layers, Minus, Plus, RotateCw, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { typeById } from "@/lib/catalog";
import { corsiaId, isPila, locToString } from "@/lib/warehouse";
import {
  LETTERE,
  MAX_LATO,
  TIPI_FILA,
  fuoriPiantina,
  lato,
  nuovoId,
  pezziSenzaPosto,
  pezziSu,
  piantinaDi,
  postoLibero,
  problemi,
  prossimaFila,
  prossimoScaffale,
  spiegaSenzaPosto,
  staQui,
  type ElFila,
  type ElScaffale,
  type Elemento,
  type Piantina,
} from "@/lib/piantina";
import { PiantinaDisegno } from "@/components/PiantinaDisegno";
import { Button, Field, Notice, PageTitle, Panel } from "@/components/ui";

export default function Page() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}

function Passo({ label, value, onChange, min, max, hint }: { label: string; value: number; onChange: (n: number) => void; min: number; max: number; hint?: string }) {
  return (
    <div>
      <span className="mb-1.5 block text-sm font-semibold text-ink">{label}</span>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" className="size-11 !px-0" aria-label={`${label}: uno in meno`} disabled={value <= min} onClick={() => onChange(value - 1)}>
          <Minus className="size-4" aria-hidden />
        </Button>
        <span className="code w-10 text-center text-[22px] font-bold" aria-live="polite">{value}</span>
        <Button variant="secondary" size="sm" className="size-11 !px-0" aria-label={`${label}: uno in più`} disabled={value >= max} onClick={() => onChange(value + 1)}>
          <Plus className="size-4" aria-hidden />
        </Button>
      </div>
      {hint && <span className="mt-1 block text-sm text-ink-3">{hint}</span>}
    </div>
  );
}

function Editor() {
  const sp = useSearchParams();
  const warehouses = useStore((s) => s.warehouses);
  const parts = useStore((s) => s.parts);
  const savePiantina = useStore((s) => s.savePiantina);
  const w = warehouses.find((x) => x.id === sp.get("mag")) ?? warehouses[0];
  const salvata = useMemo(() => piantinaDi(w, parts), [w, parts]);
  // La bozza riparte quando si cambia magazzino; dopo il salvataggio la piantina salvata è uguale alla bozza
  return <Bozza key={w.id} wId={w.id} iniziale={salvata} automatica={!w.piantina} onSalva={(p) => savePiantina(w.id, p)} />;
}

function Bozza({ wId, iniziale, automatica, onSalva }: { wId: string; iniziale: Piantina; automatica: boolean; onSalva: (p: Piantina) => { ok: true } | { ok: false; error: string } }) {
  const warehouses = useStore((s) => s.warehouses);
  const parts = useStore((s) => s.parts);
  const w = warehouses.find((x) => x.id === wId)!;
  const [p, setP] = useState<Piantina>(iniziale);
  const [selId, setSelId] = useState<string | undefined>();
  const [esito, setEsito] = useState<{ tone: "ok" | "danger"; text: string } | null>(null);
  const sel = p.elementi.find((e) => e.id === selId);
  const cambiata = JSON.stringify(p) !== JSON.stringify(iniziale);
  const errori = problemi(p);
  const senza = pezziSenzaPosto(w.id, iniziale, p, parts);
  const fuori = fuoriPiantina(w.id, p, parts);

  const cambia = (np: Piantina) => {
    setP(np);
    setEsito(null);
  };
  const aggiorna = (patch: Partial<ElScaffale> | Partial<ElFila>) => {
    if (!sel) return;
    cambia({ ...p, elementi: p.elementi.map((e) => (e.id === sel.id ? ({ ...e, ...patch } as Elemento) : e)) });
  };
  // Elemento nuovo: dove c'è posto; se la piantina è piena si allunga di due righe
  const aggiungi = (el: Elemento, vicino?: Elemento) => {
    let base = p;
    let dove: { x: number; y: number } | undefined;
    if (vicino) {
      const v = lato(vicino);
      const accanto = vicino.ruotato ? { x: vicino.x, y: vicino.y + v.h } : { x: vicino.x + v.w, y: vicino.y };
      if (staQui(base, { ...el, ...accanto })) dove = accanto;
    }
    dove ??= postoLibero(base, el);
    if (!dove && base.altezza + 2 <= MAX_LATO) {
      base = { ...base, altezza: base.altezza + 2 };
      dove = postoLibero(base, el);
    }
    if (!dove) {
      setEsito({ tone: "danger", text: "Non c'è più posto nella piantina: allargala." });
      return;
    }
    cambia({ ...base, elementi: [...base.elementi, { ...el, ...dove }] });
    setSelId(el.id);
  };
  const ultimaCorsia = [...p.elementi].reverse().find((e): e is ElScaffale => e.tipo === "scaffale")?.corsia ?? corsiaId(1);
  const nuovoScaffale = (taglia: ElScaffale["taglia"]): ElScaffale => ({
    tipo: "scaffale",
    id: nuovoId("s"),
    x: 0,
    y: 0,
    taglia,
    corsia: ultimaCorsia,
    scaffale: prossimoScaffale(p, ultimaCorsia, w),
    ripiani: taglia === "grande" ? 3 : 5,
    colonne: taglia === "grande" ? 0 : 3,
  });
  const nuovaFila = (): ElFila => ({ tipo: "fila", id: nuovoId("f"), x: 0, y: 0, codice: prossimaFila(p), nome: "", pile: 4, tipi: [] });
  const sposta = (dx: number, dy: number) => sel && staQui(p, { ...sel, x: sel.x + dx, y: sel.y + dy }) && aggiorna({ x: sel.x + dx, y: sel.y + dy });
  const suSel = sel ? pezziSu(w.id, sel, parts).length : 0;

  function salva() {
    const r = onSalva(p);
    setEsito(r.ok ? { tone: "ok", text: "Piantina salvata. Le posizioni dei pezzi non cambiano." } : { tone: "danger", text: r.error });
  }

  return (
    <div className="mx-auto max-w-7xl">
      <Link href={`/magazzino?mag=${encodeURIComponent(w.id)}`} className="mb-3 inline-flex min-h-10 items-center gap-1.5 text-[15px] font-semibold text-band">
        <ArrowLeft className="size-4" aria-hidden /> Mappa del magazzino
      </Link>
      <PageTitle
        title={`Piantina · ${w.name}`}
        sub="Disegna il magazzino com'è: ogni quadretto è circa un metro. Aggiungi gli scaffali e le file del cortile, poi tocca un elemento per cambiarlo e un quadretto vuoto per spostarlo lì."
        actions={
          <>
            <Button variant="quiet" disabled={!cambiata} onClick={() => { cambia(iniziale); setSelId(undefined); }}>Annulla le modifiche</Button>
            <Button disabled={(!cambiata && !automatica) || errori.length > 0 || senza.length > 0} onClick={salva}>Salva piantina</Button>
          </>
        }
      />

      <div className="mb-4 space-y-2">
        {automatica && !cambiata && <Notice>Questa piantina l&apos;ha disegnata il gestionale dalle corsie e dagli scaffali che ci sono già. Sistemala come è davvero il magazzino e salvala.</Notice>}
        {esito && <Notice tone={esito.tone}>{esito.text}</Notice>}
        {errori.length > 0 && <Notice tone="warn">{errori[0]}{errori.length > 1 ? ` (e altri ${errori.length - 1})` : ""}</Notice>}
        {senza.length > 0 && <Notice tone="warn">{spiegaSenzaPosto(senza)}</Notice>}
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => aggiungi(nuovoScaffale("grande"))}><Plus className="size-4" aria-hidden /> Scaffale grande</Button>
        <Button variant="secondary" onClick={() => aggiungi(nuovoScaffale("piccolo"))}><Plus className="size-4" aria-hidden /> Scaffale piccolo</Button>
        <Button variant="secondary" onClick={() => aggiungi(nuovaFila())}><Layers className="size-4" aria-hidden /> Fila in cortile</Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-3">
          <PiantinaDisegno
            piantina={p}
            conteggio={(el) => pezziSu(w.id, el, parts).length}
            scelto={selId}
            onScegli={(el) => setSelId(el.id === selId ? undefined : el.id)}
            onQuadretto={(x, y) => {
              if (sel && staQui(p, { ...sel, x, y })) aggiorna({ x, y });
              else setSelId(undefined);
            }}
          />
          <div className="flex flex-wrap items-end gap-6">
            <Passo label="Larghezza (quadretti)" value={p.larghezza} min={4} max={MAX_LATO} onChange={(n) => cambia({ ...p, larghezza: n })} />
            <Passo label="Profondità (quadretti)" value={p.altezza} min={4} max={MAX_LATO} onChange={(n) => cambia({ ...p, altezza: n })} />
            <p className="pb-2 text-sm text-ink-3">Scaffale grande = 3 quadretti (pallet), piccolo = 2, una pila = 1.</p>
          </div>
          {fuori.length > 0 && (
            <Panel title={`Fuori piantina · ${fuori.length === 1 ? "1 pezzo" : `${fuori.length} pezzi`}`}>
              <p className="px-4 pt-3 text-sm text-ink-2">La loro posizione non è su nessuno scaffale o fila della piantina. Restano dove sono: aggiungi lo scaffale che manca o sposta il pezzo.</p>
              <ul className="flex flex-wrap gap-2 p-4">
                {fuori.slice(0, 40).map((x) => (
                  <li key={x.id}>
                    <Link href={`/ricambi/${x.id}`} className="code inline-flex min-h-9 items-center rounded border border-hair px-2 text-[14px] font-bold text-band hover:underline">
                      {x.id} · {locToString(x.location)}
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </div>

        <Panel title={sel ? (sel.tipo === "scaffale" ? `Scaffale ${sel.corsia}-${sel.scaffale}` : `Fila ${sel.codice}`) : "Elemento"}>
          {!sel ? (
            <p className="px-4 py-8 text-center text-ink-2">Tocca uno scaffale o una fila sulla piantina per cambiarlo.</p>
          ) : (
            <div className="space-y-5 p-4">
              <div>
                <span className="mb-1.5 block text-sm font-semibold text-ink">Posizione</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      [ArrowLeft, -1, 0, "a sinistra"],
                      [ArrowUp, 0, -1, "in su"],
                      [ArrowDown, 0, 1, "in giù"],
                      [ArrowRight, 1, 0, "a destra"],
                    ] as const
                  ).map(([Icon, dx, dy, dir]) => (
                    <Button key={dir} variant="secondary" size="sm" className="size-11 !px-0" aria-label={`Sposta ${dir}`} disabled={!staQui(p, { ...sel, x: sel.x + dx, y: sel.y + dy })} onClick={() => sposta(dx, dy)}>
                      <Icon className="size-4" aria-hidden />
                    </Button>
                  ))}
                  <Button variant="secondary" size="sm" className="min-h-11" disabled={!staQui(p, { ...sel, ruotato: !sel.ruotato })} onClick={() => aggiorna({ ruotato: !sel.ruotato })}>
                    <RotateCw className="size-4" aria-hidden /> Ruota
                  </Button>
                </div>
              </div>

              {sel.tipo === "scaffale" ? (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Corsia">
                      <input
                        className="field code text-[18px] font-bold uppercase"
                        value={sel.corsia}
                        maxLength={6}
                        onChange={(e) => aggiorna({ corsia: e.target.value.toUpperCase().replace(/\s/g, "") })}
                        onBlur={() => /^\d+$/.test(sel.corsia) && aggiorna({ corsia: corsiaId(Number(sel.corsia)) })}
                      />
                    </Field>
                    <Field label="Numero scaffale">
                      <input
                        className="field code text-[18px] font-bold uppercase"
                        value={sel.scaffale}
                        maxLength={6}
                        onChange={(e) => aggiorna({ scaffale: e.target.value.toUpperCase().replace(/\s/g, "") })}
                        onBlur={() => /^\d+$/.test(sel.scaffale) && aggiorna({ scaffale: String(Number(sel.scaffale)) })}
                      />
                    </Field>
                  </div>
                  <div>
                    <span className="mb-1.5 block text-sm font-semibold text-ink">Misura</span>
                    <div className="flex gap-2" role="radiogroup" aria-label="Misura dello scaffale">
                      {(["grande", "piccolo"] as const).map((t) => (
                        <button
                          key={t}
                          type="button"
                          role="radio"
                          aria-checked={sel.taglia === t}
                          disabled={sel.taglia !== t && !staQui(p, { ...sel, taglia: t })}
                          onClick={() => aggiorna({ taglia: t })}
                          className={`min-h-11 flex-1 rounded-md border px-3 text-[15px] disabled:text-ink-3 ${sel.taglia === t ? "border-band bg-band-tint font-semibold text-band-deep ring-2 ring-band" : "border-hair bg-label hover:border-ink-3"}`}
                        >
                          {t === "grande" ? "Grande (pallet)" : "Piccolo"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <Passo label="Ripiani" value={sel.ripiani} min={1} max={LETTERE.length} onChange={(n) => aggiorna({ ripiani: n })} hint={`${LETTERE[0]}–${LETTERE[sel.ripiani - 1]}, A in basso`} />
                    <Passo label="Colonne" value={sel.colonne} min={0} max={12} onChange={(n) => aggiorna({ colonne: n })} hint={sel.colonne ? `Contenitori 1–${sel.colonne}` : "Ripiano intero"} />
                  </div>
                  <AnteprimaScaffale el={sel} />
                </>
              ) : (
                <>
                  <div className="grid grid-cols-[110px_1fr] gap-3">
                    <Field label="Codice">
                      <input className="field code text-[18px] font-bold uppercase" value={sel.codice} maxLength={4} onChange={(e) => aggiorna({ codice: e.target.value.toUpperCase().replace(/\s/g, "") })} />
                    </Field>
                    <Field label="Nome">
                      <input className="field" value={sel.nome} maxLength={24} placeholder="Es. Porte" onChange={(e) => aggiorna({ nome: e.target.value })} />
                    </Field>
                  </div>
                  <Passo label="Pile affiancate" value={sel.pile} min={1} max={30} onChange={(n) => aggiorna({ pile: n })} hint={`Codici ${w.id}/${sel.codice}-1 … ${w.id}/${sel.codice}-${sel.pile}`} />
                  <div>
                    <span className="mb-1.5 block text-sm font-semibold text-ink">Cosa ci va</span>
                    <div className="flex flex-wrap gap-1.5">
                      {TIPI_FILA.map((t) => {
                        const on = !!sel.tipi?.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            aria-pressed={on}
                            onClick={() => aggiorna({ tipi: on ? sel.tipi!.filter((x) => x !== t) : [...(sel.tipi ?? []), t] })}
                            className={`min-h-10 rounded-full border px-3 text-[15px] ${on ? "border-band bg-band-tint font-semibold text-band-deep" : "border-hair bg-label hover:border-ink-3"}`}
                          >
                            {typeById(t).name}
                          </button>
                        );
                      })}
                    </div>
                    <span className="mt-1 block text-sm text-ink-3">Con «Prima posizione libera» questi pezzi vanno nella pila più bassa della fila.</span>
                  </div>
                  <p className="text-sm text-ink-2">Il pezzo nuovo si appoggia in cima alla pila: il gestionale tiene l&apos;ordine di arrivo e dice «3° dall&apos;alto».</p>
                </>
              )}

              <div className="flex flex-wrap gap-2 border-t border-hair-soft pt-4">
                {sel.tipo === "scaffale" && (
                  <Button variant="secondary" size="sm" onClick={() => aggiungi({ ...sel, id: nuovoId("s"), scaffale: prossimoScaffale(p, sel.corsia, w) }, sel)}>
                    <Copy className="size-4" aria-hidden /> Copia accanto
                  </Button>
                )}
                <Button
                  variant="danger"
                  size="sm"
                  disabled={suSel > 0}
                  onClick={() => {
                    cambia({ ...p, elementi: p.elementi.filter((e) => e.id !== sel.id) });
                    setSelId(undefined);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden /> Togli
                </Button>
              </div>
              {suSel > 0 && <p className="-mt-3 text-sm text-ink-3">{suSel === 1 ? "C'è 1 pezzo sopra" : `Ci sono ${suSel} pezzi sopra`}: per toglierlo sposta prima i pezzi.</p>}
              {suSel > 0 && (
                <ul className="flex flex-wrap gap-1.5">
                  {pezziSu(w.id, sel, parts).slice(0, 30).map((x) => (
                    <li key={x.id}>
                      <Link href={`/ricambi/${x.id}`} className="code text-[13px] font-bold text-band hover:underline">
                        {x.id} {isPila(x.location!) ? `pila ${x.location!.scaffale}` : `${x.location!.ripiano}${x.location!.contenitore ? `-${x.location!.contenitore}` : ""}`}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

// Lo scaffale visto di fronte: ripiani dall'alto (l'ultima lettera) al basso (A), colonne numerate
function AnteprimaScaffale({ el }: { el: ElScaffale }) {
  const rip = LETTERE.slice(0, el.ripiani).split("").reverse();
  const col = Math.max(1, el.colonne);
  return (
    <div aria-hidden className="space-y-1">
      {rip.map((r) => (
        <div key={r} className="grid grid-cols-[26px_1fr] gap-1.5">
          <span className="code grid place-items-center rounded bg-ink text-[14px] font-bold text-white">{r}</span>
          <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${col}, minmax(0,1fr))` }}>
            {Array.from({ length: col }, (_, i) => (
              <span key={i} className="code grid h-7 place-items-center rounded border border-hair-soft bg-carton text-[11px] font-semibold text-ink-3">
                {el.colonne ? `${r}-${i + 1}` : r}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
