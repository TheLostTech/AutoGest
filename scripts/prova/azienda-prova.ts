// Azienda con dati di esempio, SOLO per le prove automatiche e per provare in locale: il gestionale non la crea mai.
// Password e PIN si generano a caso e restano in DATI_DIR/credenziali-prova.json (permessi 0600).
// Da riga di comando, su una cartella nuova:  DATI_DIR=/tmp/dati-prova node --import ./scripts/alias-ts.mjs scripts/prova/azienda-prova.ts
import { randomBytes, randomInt } from "node:crypto";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { AuthContext } from "better-auth";
import { creaStatoAzienda } from "@/lib/archivio-azienda";
import { sceltaDeposito } from "@/lib/deposito";
import { creaAzienda, creaMembro } from "@/lib/piattaforma/crea";
import { DEFAULT_LISTINI } from "@/lib/pricing";
import { DATA_DIR } from "@/lib/server-data";
import type { Role } from "@/lib/types";
import { WAREHOUSES } from "@/lib/warehouse";
import { buildSeed } from "./dati-esempio";

const UTENTI: { nome: string; ruoli: Role[]; conPin?: boolean; email?: string }[] = [
  { nome: "Giulia", ruoli: ["accettazione"], conPin: true },
  { nome: "Marco", ruoli: ["smontatore"], conPin: true },
  { nome: "Luca", ruoli: ["smontatore", "accettazione"], conPin: true },
  { nome: "Paolo", ruoli: ["magazziniere"], conPin: true },
  { nome: "Sara", ruoli: ["responsabile"], email: "sara@prova.invalid", conPin: true },
  { nome: "Anna", ruoli: ["vendite"], conPin: true },
  { nome: "Laura", ruoli: ["consulente"], email: "laura@prova.invalid" },
];

export type Credenziali = Record<string, { email?: string; password?: string; pin?: string }>;

export async function creaAziendaProva(c: AuthContext): Promise<{ id: string; credenziali: Credenziali }> {
  // Mai sul database online: solo su una cartella dati locale e senza altre aziende
  if (sceltaDeposito(process.env) !== "disco") throw new Error("Azienda di prova: solo su una cartella dati locale");
  if ((await c.adapter.findMany({ model: "organization", limit: 1 })).length) throw new Error("Azienda di prova: la cartella dati ha già un'azienda, usane una nuova");
  const credenziali: Credenziali = {};
  for (const u of UTENTI)
    credenziali[u.nome] = {
      ...(u.email ? { email: u.email, password: randomBytes(18).toString("base64url") } : {}),
      ...(u.conPin ? { pin: String(randomInt(0, 10000)).padStart(4, "0") } : {}),
    };
  await writeFile(path.join(DATA_DIR, "credenziali-prova.json"), JSON.stringify(credenziali, null, 2), { mode: 0o600 });
  const { id } = await creaAzienda(c, "Autodemolizione di prova", "prova");
  for (const u of UTENTI) await creaMembro(c, id, { nome: u.nome, ruoli: u.ruoli, ...credenziali[u.nome] });
  await creaStatoAzienda(id, { ...buildSeed(), listini: DEFAULT_LISTINI, warehouses: WAREHOUSES });
  return { id, credenziali };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.env.DATI_DIR) throw new Error("Serve DATI_DIR: una cartella nuova, mai quella dei dati veri");
  const { avviaPiattaforma } = await import("@/lib/accesso/avvio");
  const { auth } = await import("@/lib/auth/server");
  if (!(await avviaPiattaforma())) process.exit(1);
  await creaAziendaProva((await auth.$context) as unknown as AuthContext);
  console.log(`Azienda di prova pronta: accessi in ${path.join(DATA_DIR, "credenziali-prova.json")}`);
  process.exit(0);
}
