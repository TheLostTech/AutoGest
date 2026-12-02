"use client";

import { Fragment, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";

// Con cacheComponents Next tiene da parte le pagine già viste (React <Activity>) e le ripresenta com'erano.
// Per i moduli da compilare (nuovo pezzo, nuovo ingresso, conta di un ripiano) riporterebbe il lavoro già finito:
// la chiave cambia a ogni apertura nuova (bfcacheId: link, push, replace) e a ogni cambio dei parametri
// dell'indirizzo, così il modulo riparte vuoto. Con Indietro e Avanti del browser resta com'era.
// Va dentro un <Suspense> (legge i parametri dell'indirizzo).
export function NuovaOgniVolta({ children }: { children: ReactNode }) {
  const { bfcacheId } = useRouter();
  const sp = useSearchParams();
  return <Fragment key={`${bfcacheId}?${sp.toString()}`}>{children}</Fragment>;
}
