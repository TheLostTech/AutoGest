import { MAGAZZINO } from "@/lib/approfondimenti";
import { copertina } from "@/lib/copertina";

export function GET() {
  return copertina({ sopra: MAGAZZINO.nome, titolo: MAGAZZINO.titoloSeo });
}
