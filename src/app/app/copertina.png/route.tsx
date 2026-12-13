import { copertina } from "@/lib/copertina";

export function GET() {
  return copertina({ sopra: "App per Android", titolo: "L'app per autodemolizioni: etichette, foto e scaffali dal telefono" });
}
