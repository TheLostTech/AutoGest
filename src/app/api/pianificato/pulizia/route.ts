// Giro giornaliero della pulizia delle aziende chiuse da 12 mesi (lib/accesso/pulizia-chiuse-server.ts). Lo chiama
// Vercel (vercel.json) con "Authorization: Bearer <CRON_SECRET>": senza il segreto giusto 401. Risponde solo conteggi.
import { connection } from "next/server";
import { segretoValido } from "@/lib/avvisi-prova";
import { cancellaAziendeChiuse } from "@/lib/accesso/pulizia-chiuse-server";
import { deposito } from "@/lib/deposito";
import { contesto } from "@/lib/piattaforma/server";

const NO_STORE = { "Cache-Control": "no-store" };

export async function GET(req: Request) {
  await connection();
  if (!segretoValido(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return Response.json({ error: "Non autorizzato." }, { status: 401, headers: NO_STORE });
  }
  // Versioni precedenti degli archivi: se lo sfoltimento non riesce si riprova domani, le copie in più non fanno danni
  await deposito().sfoltisciStorico?.().catch((e) => console.error("Storico non sfoltito", e instanceof Error ? e.message : "errore"));
  try {
    return Response.json(await cancellaAziendeChiuse(await contesto(), Date.now()), { headers: NO_STORE });
  } catch (e) {
    console.error("Pulizia aziende chiuse: giro non riuscito", e instanceof Error ? e.message : "errore");
    return Response.json({ error: "Giro non riuscito." }, { status: 500, headers: NO_STORE });
  }
}
