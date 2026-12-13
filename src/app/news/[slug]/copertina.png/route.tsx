import { ARTICOLI, articolo } from "@/lib/news";
import { copertina } from "@/lib/copertina";

// Copertina di ogni scheda: norma e titolo, generata in fase di build
export function generateStaticParams() {
  return ARTICOLI.map((a) => ({ slug: a.slug }));
}

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const a = articolo((await params).slug);
  if (!a) return new Response("Non trovata", { status: 404 });
  return copertina({ sopra: a.norma, titolo: a.titolo });
}
