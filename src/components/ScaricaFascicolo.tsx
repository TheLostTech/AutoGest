"use client";

// Passo 4: il fascicolo della radiazione in un PDF unico, fatto con gli allegati della pratica, da caricare sul portale.
import { useState } from "react";
import { FileDown, Loader2 } from "lucide-react";
import { pagineFascicolo } from "@/lib/acquisizione";
import type { Vehicle } from "@/lib/types";

export function ScaricaFascicolo({ v }: { v: Vehicle }) {
  const [busy, setBusy] = useState(false);
  const [errore, setErrore] = useState("");
  const pagine = pagineFascicolo(v);
  if (!pagine.length) return null;
  const voci = [...new Set(pagine.map((p) => p.titolo))];

  const scarica = async () => {
    setErrore("");
    setBusy(true);
    try {
      const { creaFascicoloPdf } = await import("@/lib/fascicolo-pdf");
      const pdf = await creaFascicoloPdf(pagine, `Fascicolo ${v.plate} · ${v.dossier.number || v.id}`);
      const url = URL.createObjectURL(pdf);
      const a = document.createElement("a");
      a.href = url;
      a.download = `fascicolo-${v.plate || v.id}.pdf`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch (e) {
      setErrore((e as Error).message || "Il PDF non si è potuto fare");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-1">
      <button type="button" className="inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-band disabled:opacity-60" disabled={busy} onClick={() => void scarica()}>
        {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <FileDown className="size-4" aria-hidden />}
        Scarica il fascicolo in un PDF unico
      </button>
      <p className="text-[13px] text-ink-3">
        Dentro: {voci.join(", ")}. L&apos;istanza unificata si compila sul portale.
      </p>
      {errore && <p className="text-sm text-danger">{errore}</p>}
    </div>
  );
}
