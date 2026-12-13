import { copertina } from "@/lib/copertina";

export function GET() {
  return copertina({ sopra: "News e normative", titolo: "Normative autodemolizioni: RENTRI, FIR digitale, MUD e radiazione" });
}
