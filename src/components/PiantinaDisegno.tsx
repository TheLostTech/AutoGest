"use client";

// Disegno della piantina a quadretti: scaffali (blu, più scuri quando sono pieni) e file in cortile (a righe).
// Lo usano l'editor, la mappa delle ubicazioni e la scelta della posizione di un pezzo.
import type { Elemento, Piantina } from "@/lib/piantina";
import { lato } from "@/lib/piantina";

export function PiantinaDisegno({
  piantina,
  conteggio,
  capienza,
  scelto,
  evidenzia,
  onScegli,
  onQuadretto,
  cella = 36,
  etichetta = "Piantina del magazzino",
}: {
  piantina: Piantina;
  conteggio: (el: Elemento) => number;
  capienza?: (el: Elemento) => number;
  scelto?: string;
  evidenzia?: string; // elemento dove si trova il pezzo cercato
  onScegli?: (el: Elemento) => void;
  onQuadretto?: (x: number, y: number) => void; // tocco su un quadretto vuoto (editor: sposta lì)
  cella?: number;
  etichetta?: string;
}) {
  const W = piantina.larghezza * cella;
  const H = piantina.altezza * cella;
  return (
    <div className="overflow-auto rounded border border-hair bg-label" style={{ maxHeight: "70vh" }}>
      <div
        role="group"
        aria-label={etichetta}
        className="relative"
        style={{
          width: W,
          height: H,
          backgroundImage: "linear-gradient(to right, var(--hair-soft) 1px, transparent 1px), linear-gradient(to bottom, var(--hair-soft) 1px, transparent 1px)",
          backgroundSize: `${cella}px ${cella}px`,
        }}
        onClick={(e) => {
          if (!onQuadretto || e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          onQuadretto(Math.floor((e.clientX - r.left) / cella), Math.floor((e.clientY - r.top) / cella));
        }}
      >
        {piantina.elementi.map((el) => {
          const { w, h } = lato(el);
          const n = conteggio(el);
          const cap = Math.max(1, capienza?.(el) ?? n);
          const fill = Math.min(1, n / cap);
          const sel = scelto === el.id;
          const fila = el.tipo === "fila";
          const verticale = h > w;
          const titolo = fila ? el.codice : el.ruotato ? el.scaffale : `${el.corsia}·${el.scaffale}`;
          const sotto = fila ? el.nome : "";
          const scuro = !fila && fill > 0.45;
          return (
            <button
              key={el.id}
              type="button"
              onClick={() => onScegli?.(el)}
              aria-pressed={sel}
              aria-label={`${fila ? `Fila ${el.codice}${el.nome ? ` ${el.nome}` : ""}, ${el.pile} pile` : `Scaffale ${el.corsia}-${el.scaffale}`}: ${n === 1 ? "1 pezzo" : `${n} pezzi`}`}
              className={`absolute flex overflow-hidden rounded-[3px] border text-left leading-none ${verticale ? "flex-col items-center justify-center gap-0.5" : "items-center justify-between gap-1 px-1.5"} ${sel ? "z-10 border-band ring-2 ring-band" : "border-ink/30"} ${evidenzia === el.id ? "ring-4 ring-warn" : ""}`}
              style={{
                left: el.x * cella + 2,
                top: el.y * cella + 2,
                width: w * cella - 4,
                height: h * cella - 4,
                background: fila
                  ? `repeating-linear-gradient(${verticale ? 0 : 90}deg, var(--carton) 0 ${cella - 1}px, var(--ink-3) ${cella - 1}px ${cella}px)`
                  : n
                    ? `color-mix(in oklab, var(--band) ${Math.round(14 + fill * 70)}%, white)`
                    : "var(--carton)",
              }}
            >
              <span className={`code truncate text-[12px] font-bold ${scuro ? "text-white" : "text-ink"}`}>
                {titolo}
                {sotto && !verticale && <span className="font-semibold text-ink-2"> {sotto}</span>}
              </span>
              <span className={`code shrink-0 text-[12px] font-bold ${scuro ? "text-white" : n ? "text-band-deep" : "text-ink-3"}`}>{n || "·"}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
