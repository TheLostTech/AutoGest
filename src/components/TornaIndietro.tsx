"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

// Pagine da stampare (fuori dal menu del gestionale): un tasto per tornare, anche nell'app Android, dove la
// freccia del telefono non è sempre a portata. Se la pagina è stata aperta da sola, va alla pagina indicata.
export function TornaIndietro({ dove, etichetta = "Indietro" }: { dove: string; etichetta?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(dove))}
      className="inline-flex min-h-11 items-center gap-2 rounded-md border border-hair bg-label px-4 font-semibold text-ink hover:border-ink-3"
    >
      <ArrowLeft className="size-5" aria-hidden /> {etichetta}
    </button>
  );
}
