"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";
import { Printer } from "lucide-react";
import { useStore } from "@/lib/store";
import { PartLabel } from "@/components/PartLabel";
import { QrAddressNote, usePublicBase } from "@/components/codes";
import { FoglioEtichetta, PaginaEtichetta, SceltaFormato } from "@/components/FormatoStampa";
import { useFormatoEtichetta } from "@/lib/formato-etichetta";

export default function StampaEtichetta() {
  const { id } = useParams<{ id: string }>();
  const p = useStore((s) => s.parts.find((x) => x.id === id));
  const v = useStore((s) => s.vehicles.find((x) => x.id === p?.vehicleId));
  const rotolo = useFormatoEtichetta() === "rotolo62";
  // Si stampa da sola, ma solo quando si sa quale indirizzo scrivere nel QR
  const { ready } = usePublicBase();
  useEffect(() => {
    if (!ready) return;
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, [ready]);
  if (!p) return <p className="p-8">Ricambio {id} non trovato.</p>;
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-ground p-6 print:block print:min-h-0 print:bg-white print:p-0">
      <PaginaEtichetta />
      <FoglioEtichetta>
        <PartLabel part={p} vehicle={v} size="print" alta={rotolo} />
      </FoglioEtichetta>
      <div className="no-print max-w-lg text-ink-2">
        <SceltaFormato />
        <QrAddressNote className="mt-2" />
        <button onClick={() => window.print()} className="mt-4 inline-flex min-h-12 items-center gap-2 rounded-md bg-band px-5 font-semibold text-white">
          <Printer className="size-5" aria-hidden /> Stampa di nuovo
        </button>
      </div>
    </div>
  );
}
