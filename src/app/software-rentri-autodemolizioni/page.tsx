import { RENTRI } from "@/lib/approfondimenti";
import { PaginaApprofondimento, metadatiApprofondimento } from "@/components/sito/PaginaApprofondimento";

export const metadata = metadatiApprofondimento(RENTRI);

export default function Page() {
  return <PaginaApprofondimento a={RENTRI} />;
}
