"use client";

import { Fragment } from "react";
import { originLabel } from "@/lib/warehouse";
import { Barcode, partPath, Qr, usePublicBase } from "./codes";
import { typeById, CONDITIONS } from "@/lib/catalog";
import { locToString } from "@/lib/warehouse";
import type { Part, Vehicle } from "@/lib/types";
import { colorePezzo } from "@/lib/colore";
import { Logo } from "./Logo";

// Firma del sistema: la scheda ricambio È l'etichetta che verrà stampata e applicata al pezzo.
// alta: sul rotolo da 62 mm c'è posto per 8 mm in più, usati per la descrizione su due righe e un QR più grande.
export function PartLabel({ part, vehicle, size = "md", alta = false, className = "" }: { part: Part; vehicle?: Vehicle; size?: "md" | "print"; alta?: boolean; className?: string }) {
  const t = typeById(part.typeId);
  const print = size === "print";
  const { base } = usePublicBase();
  const colore = colorePezzo(part, vehicle);
  // Codici per la compatibilità e per vendere: P.5 e D.2 del libretto (dal veicolo) su una riga, OE del pezzo sotto
  type Codice = { sigla: string; valore: string };
  const libretto: Codice[] = [];
  if (vehicle?.codiceMotore) libretto.push({ sigla: "P.5", valore: vehicle.codiceMotore });
  if (vehicle?.tipoVariante) libretto.push({ sigla: "D.2", valore: vehicle.tipoVariante });
  const righe: { primo: Codice; accanto?: Codice }[] = [];
  if (libretto.length) righe.push({ primo: libretto[0], accanto: libretto[1] });
  if (part.oem) righe.push({ primo: { sigla: "OE", valore: part.oem } });
  return (
    <article
      className={`label-sheet relative flex flex-col overflow-hidden ${print ? `${alta ? "h-[58mm]" : "h-[50mm]"} w-[100mm] rounded-none shadow-none` : "w-full"} ${className}`}
      aria-label={`Etichetta ricambio ${part.id}`}
    >
      <div className={`flex items-center justify-between bg-band text-white ${print ? "px-[3mm] py-[1mm]" : "px-4 py-1.5"}`}>
        {/* Il nome del programma ben visibile, con il logo dell'app (in stampa termica grigio e giallo escono bianchi) */}
        <Logo className={print ? "text-[17pt]" : "text-[20px]"} />
        <span className={`code font-semibold uppercase tracking-[0.12em] ${print ? "text-[9pt]" : "text-[13px]"}`}>{t.category}</span>
      </div>
      <div className={`flex min-h-0 flex-1 gap-3 ${print ? "px-[3mm] pt-[1.5mm]" : "px-4 pt-3"}`}>
        <div className="flex min-w-0 flex-1 flex-col">
          <div className={`code font-bold leading-[0.9] tracking-tight text-ink ${print ? "text-[26pt]" : "text-[clamp(44px,12vw,68px)]"}`}>{part.id}</div>
          <div className={`mt-1 shrink-0 font-semibold leading-tight text-ink ${print ? `${alta ? "line-clamp-2" : "truncate"} text-[11pt]` : "line-clamp-2 text-[17px]"}`}>{part.description}</div>
          {/* In stampa tutto nero: la stampante termica non fa i grigi e le scritte chiare uscivano sottili */}
          <dl className={`mt-auto grid grid-cols-[auto_1fr] gap-x-2 ${print ? "text-[9pt] leading-[1.2] text-ink" : "mt-2 text-[13px] leading-snug text-ink-2"}`}>
            <dt className={`font-semibold ${print ? "text-ink" : "text-ink-3"}`}>Da</dt>
            <dd className="code truncate font-semibold text-ink">
              {!part.vehicleId && part.pastDossier ? [part.pastDossier.model, part.pastDossier.plate].filter(Boolean).join(" · ") || "veicolo della pratica" : originLabel(part)}
              {vehicle && <span className={`font-medium ${print ? "text-ink" : "text-ink-2"}`}> · {vehicle.make} {vehicle.model} · {vehicle.plate}</span>}
            </dd>
            <dt className={`font-semibold ${print ? "text-ink" : "text-ink-3"}`}>Pratica</dt>
            <dd className="code truncate">{vehicle ? vehicle.dossier.number || "da registrare" : part.pastDossier ? part.pastDossier.number : part.legacyCode ? `vecchio codice ${part.legacyCode}` : "—"}</dd>
            <dt className={`font-semibold ${print ? "text-ink" : "text-ink-3"}`}>Stato</dt>
            <dd className={`truncate ${print ? "font-semibold" : ""}`}>
              {part.condition} · {CONDITIONS[part.condition].label}
              {part.side ? ` · ${part.side}` : ""}
              {/* Colore dei pezzi verniciati (porte, cofani, paraurti): in fondo allo stato, per non togliere spazio ai codici */}
              {colore && <b className="font-bold text-ink"> · {colore}</b>}
            </dd>
            {righe.map(({ primo, accanto }) => (
              <Fragment key={primo.sigla}>
                <dt className={`code font-bold ${print ? "text-ink" : "text-ink-3"}`}>{primo.sigla}</dt>
                <dd className="code truncate font-bold tracking-wide text-ink">
                  {primo.valore}
                  {accanto && (
                    <>
                      <span className={`ml-[1.2em] ${print ? "" : "text-ink-3"}`}>{accanto.sigla}</span> {accanto.valore}
                    </>
                  )}
                </dd>
              </Fragment>
            ))}
          </dl>
        </div>
        <div className="flex shrink-0 flex-col items-center">
          <Qr value={base + partPath(part.id)} size={print ? (alta ? 104 : 82) : 112} />
          {part.location ? (
            <span className={`code mt-0.5 font-bold text-ink ${print ? "text-[9pt]" : "text-[18px]"}`}>{locToString(part.location)}</span>
          ) : (
            <span className={`mt-0.5 font-semibold ${print ? "text-[8pt] text-ink" : "text-[12px] text-ink-3"}`}>posizione da assegnare</span>
          )}
        </div>
      </div>
      <div className={print ? "px-[3mm] pb-[1.5mm] pt-[1mm]" : "px-4 pb-3 pt-2"}>
        <Barcode value={part.id} height={print ? 16 : 34} className={print ? "h-[16px] w-full" : "h-[22px] w-full md:h-[30px]"} />
      </div>
    </article>
  );
}
