// L'app Android si scarica solo da chi ha registrato la sua azienda: serve l'accesso, e la demo non basta.
// Il file sta in scaricabili/ (non in public/): così nessuno lo prende direttamente dall'indirizzo.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";
import { accessoDaRichiesta } from "@/lib/accesso/server";

const FILE = path.join(process.cwd(), "scaricabili", "piazzale.apk");

function vai(req: Request, dove: string) {
  return Response.redirect(new URL(dove, req.url), 303);
}

export async function GET(req: Request) {
  await connection();
  const a = await accessoDaRichiesta(req);
  // Senza accesso: prima si entra (o ci si registra), poi si torna qui e parte lo scarico
  if (a instanceof Response) return a.status === 401 ? vai(req, "/accesso?da=/app/scarica") : vai(req, "/app#solo-aziende");
  if (a.azienda.demo) return vai(req, "/app#solo-aziende");
  const apk = await readFile(FILE);
  return new Response(new Uint8Array(apk) as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.android.package-archive",
      "Content-Disposition": 'attachment; filename="piazzale.apk"',
      "Content-Length": String(apk.byteLength),
      "Cache-Control": "private, no-store",
    },
  });
}
