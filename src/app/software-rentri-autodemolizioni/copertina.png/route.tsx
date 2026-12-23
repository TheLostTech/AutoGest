import { RENTRI } from "@/lib/approfondimenti";
import { copertina } from "@/lib/copertina";

export function GET() {
  return copertina({ sopra: RENTRI.nome, titolo: RENTRI.titoloSeo });
}
