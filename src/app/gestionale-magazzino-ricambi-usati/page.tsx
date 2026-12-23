import { MAGAZZINO } from "@/lib/approfondimenti";
import { PaginaApprofondimento, metadatiApprofondimento } from "@/components/sito/PaginaApprofondimento";

export const metadata = metadatiApprofondimento(MAGAZZINO);

export default function Page() {
  return <PaginaApprofondimento a={MAGAZZINO} />;
}
