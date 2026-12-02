"use client";

import { useState } from "react";
import { Trash2 } from "lucide-react";
import { MOTIVI_SCARTO } from "@/lib/scarto";
import { Button } from "@/components/ui";

// Scelta del motivo prima di buttare un pezzo: bottoni per i casi di tutti i giorni, oppure un motivo scritto.
export function MotivoScarto({ onConferma, onAnnulla }: { onConferma: (motivo: string) => void; onAnnulla: () => void }) {
  const [motivo, setMotivo] = useState("");
  return (
    <div className="w-full">
      <p className="text-[17px] font-semibold">Perché lo butti?</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {MOTIVI_SCARTO.map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setMotivo(r)}
            aria-pressed={motivo === r}
            className={`min-h-11 rounded-md border-2 px-3 font-semibold ${motivo === r ? "border-danger bg-danger text-white" : "border-hair bg-label text-ink hover:border-danger"}`}
          >
            {r}
          </button>
        ))}
      </div>
      <input
        className="field mt-2"
        placeholder="Altro motivo (facoltativo)"
        value={MOTIVI_SCARTO.includes(motivo) ? "" : motivo}
        onChange={(e) => setMotivo(e.target.value)}
        aria-label="Altro motivo dello scarto"
      />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="danger" disabled={!motivo.trim()} onClick={() => onConferma(motivo.trim())}>
          <Trash2 className="size-5" aria-hidden /> Butta nei rottami
        </Button>
        <Button variant="quiet" onClick={onAnnulla}>
          Annulla
        </Button>
      </div>
    </div>
  );
}
