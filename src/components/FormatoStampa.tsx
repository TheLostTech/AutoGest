"use client";

import type { ReactNode } from "react";
import { datiFormato, FORMATI, scegliFormato, useFormatoEtichetta } from "@/lib/formato-etichetta";

// Misura della pagina per la stampante di questo computer
export function PaginaEtichetta() {
  const formato = useFormatoEtichetta();
  return <style>{`@page { size: ${datiFormato(formato).pagina}; margin: 0; }`}</style>;
}

// Una pagina di stampa. Sul rotolo l'etichetta esce girata di 90°, lunga nel verso del rotolo (vedi .foglio-rotolo)
export function FoglioEtichetta({ children, className = "" }: { children: ReactNode; className?: string }) {
  const rotolo = useFormatoEtichetta() === "rotolo62";
  return (
    <div className={`${rotolo ? "foglio-rotolo" : ""} ${className}`}>
      <div>{children}</div>
    </div>
  );
}

export function SceltaFormato({ className = "" }: { className?: string }) {
  const formato = useFormatoEtichetta();
  return (
    <fieldset className={className}>
      <legend className="mb-1.5 text-sm font-semibold text-ink">Stampante di questo computer</legend>
      <div className="flex flex-wrap gap-2">
        {FORMATI.map((f) => (
          <label key={f.id} className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border-2 bg-label px-3 font-semibold text-ink ${formato === f.id ? "border-band" : "border-hair"}`}>
            <input type="radio" name="formato-etichetta" className="size-4 accent-[var(--band)]" checked={formato === f.id} onChange={() => scegliFormato(f.id)} />
            {f.nome}
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-ink-2">{datiFormato(formato).aiuto}</p>
    </fieldset>
  );
}
