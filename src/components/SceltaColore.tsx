"use client";

// Scelta del colore del veicolo con un tocco: i colori più comuni come pastiglie, oppure scritto a mano («Blu notte»).
import { useState } from "react";
import { Check } from "lucide-react";
import { COLORI, hexColore, normColore } from "@/lib/colore";

export function PallinoColore({ nome, className = "" }: { nome?: string; className?: string }) {
  const hex = hexColore(nome);
  if (!nome) return null;
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span
        className="inline-block size-3.5 shrink-0 rounded-full border border-ink/25"
        style={{ background: hex ?? "repeating-linear-gradient(45deg, var(--carton) 0 3px, var(--hair) 3px 6px)" }}
        aria-hidden
      />
      {nome}
    </span>
  );
}

export function SceltaColore({ value, onChange, id }: { value: string; onChange: (c: string) => void; id?: string }) {
  const noto = !value || !!hexColore(value);
  const [altro, setAltro] = useState(!noto);
  return (
    <div id={id}>
      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Colore">
        {COLORI.map((c) => {
          const scelto = !altro && value.toLowerCase() === c.nome.toLowerCase();
          return (
            <button
              key={c.nome}
              type="button"
              role="radio"
              aria-checked={scelto}
              onClick={() => {
                setAltro(false);
                onChange(scelto ? "" : c.nome);
              }}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-[15px] ${scelto ? "border-band bg-band-tint font-semibold text-band-deep ring-2 ring-band" : "border-hair bg-label hover:border-ink-3"}`}
            >
              <span className="grid size-4 place-items-center rounded-full border border-ink/25" style={{ background: c.hex }} aria-hidden>
                {scelto && <Check className={`size-3 ${["Bianco", "Argento", "Beige", "Giallo"].includes(c.nome) ? "text-ink" : "text-white"}`} strokeWidth={3} />}
              </span>
              {c.nome}
            </button>
          );
        })}
        <button
          type="button"
          role="radio"
          aria-checked={altro}
          onClick={() => {
            setAltro(true);
            if (hexColore(value)) onChange("");
          }}
          className={`inline-flex min-h-10 items-center rounded-full border px-3 text-[15px] ${altro ? "border-band bg-band-tint font-semibold text-band-deep ring-2 ring-band" : "border-hair bg-label hover:border-ink-3"}`}
        >
          Altro…
        </button>
      </div>
      {altro && (
        <input
          className="field mt-2"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => onChange(normColore(value) ?? "")}
          placeholder="Es. Blu notte, Bianco perla"
          aria-label="Colore scritto a mano"
          maxLength={30}
          autoFocus
        />
      )}
    </div>
  );
}
