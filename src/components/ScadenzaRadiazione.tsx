import { dateIt } from "@/lib/logic";
import { livelloScadenza, testoScadenza } from "@/lib/radiazioni";

// Scadenza dei 30 giorni per la radiazione: rossa se scaduta o di oggi, gialla nell'ultima settimana
export function ScadenzaRadiazione({ scadenza, giorni, className = "" }: { scadenza: string; giorni: number; className?: string }) {
  const livello = livelloScadenza(giorni);
  const tone =
    livello === "scaduta" || livello === "oggi"
      ? "border-danger bg-danger text-white"
      : livello === "vicina"
        ? "border-warn/50 bg-warn-bg text-ink"
        : "border-hair bg-carton text-ink-2";
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-1.5 rounded border px-2 py-0.5 text-[13px] font-semibold ${tone} ${className}`}>
      <span>entro {dateIt(scadenza)}</span>
      <span className="font-normal">· {testoScadenza(giorni)}</span>
    </span>
  );
}
