import { notFound } from "next/navigation";
import { EtichettaStampata } from "../../parti";
import { ETICHETTE_VIDEO } from "../../etichette";

// Solo in sviluppo: una sola etichetta su fondo trasparente, da fotografare con scripts/etichette-video.sh
// per le texture del video dell'apertura (assets-src/blender/video-etichetta.py). In produzione non esiste.
export function generateStaticParams() {
  return Object.keys(ETICHETTE_VIDEO).map((pezzo) => ({ pezzo }));
}

export default async function EtichettaVideo({ params }: { params: Promise<{ pezzo: string }> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const { pezzo } = await params;
  const dati = ETICHETTE_VIDEO[pezzo as keyof typeof ETICHETTE_VIDEO];
  if (!dati) notFound();
  return (
    <>
      <style>{"html,body{background:transparent!important}.label-sheet{box-shadow:none!important}nextjs-portal{display:none!important}"}</style>
      <div className="w-[480px] p-[10px]">
        <EtichettaStampata dati={dati} />
      </div>
    </>
  );
}
