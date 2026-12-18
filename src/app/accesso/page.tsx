import type { Metadata } from "next";
import { BRAND } from "@/lib/config";
import { AccessoView } from "./view";
import { percorsoDaSicuro } from "@/lib/accesso/percorsi";

export const metadata: Metadata = { title: `Accedi · ${BRAND.azienda}` };
// Il percorso di ritorno arriva dall'indirizzo: la pagina non si prepara in anticipo.
export const instant = false;

export default async function AccessoPage({ searchParams }: { searchParams: Promise<{ da?: string | string[]}> }) {
  const { da } = await searchParams;
  const ritorno = percorsoDaSicuro(Array.isArray(da) ? da[0] : da);
  return <AccessoView da={ritorno} />;
}
