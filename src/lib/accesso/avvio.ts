// Avvio della piattaforma (chiamato una volta da instrumentation.ts): tabelle e primo super admin.
// Ogni passo si può ripetere senza duplicare nulla. Nessuna azienda nasce da sola: si registra chi la usa.
// Solo server.
import type { AuthContext } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { SEGRETO_DI_PROVA } from "@/lib/auth/segreto";
import { auth } from "@/lib/auth/server";
import { pool } from "@/lib/db/pool";
import { preparaSchema, proteggiTabelle } from "@/lib/db/schema";
import { sceltaDeposito } from "@/lib/deposito";
import { eUltimoAvvio, nuovoAvvio, segnaPiattaformaNonPronta } from "./pronta";

async function superadmin(c: AuthContext) {
  const email = process.env.SUPERADMIN_EMAIL?.trim().toLowerCase();
  if (!email) return;
  const esistenti = await c.adapter.findMany<{ id: string }>({ model: "user", where: [{ field: "role", value: "superadmin" }], limit: 1 });
  if (esistenti.length) return;
  const password = process.env.SUPERADMIN_PASSWORD ?? "";
  if (password.length < 8 || password.length > 128) {
    console.error("[avvio] SUPERADMIN_EMAIL c'è ma SUPERADMIN_PASSWORD manca o non è di almeno 8 caratteri: super admin non creato.");
    return;
  }
  if (await c.internalAdapter.findUserByEmail(email)) {
    console.error("[avvio] l'email di SUPERADMIN_EMAIL è già di un altro utente: super admin non creato.");
    return;
  }
  const nome = process.env.SUPERADMIN_NOME?.trim() || "Amministratore";
  const u = await c.internalAdapter.createUser({ name: nome, email, emailVerified: true, role: "superadmin" } as never, { method: "admin" });
  try {
    await c.internalAdapter.linkAccount({ userId: u.id, providerId: "credential", accountId: u.id, password: await c.password.hash(password) });
  } catch (e) {
    await c.adapter.delete({ model: "user", where: [{ field: "id", value: u.id }] }).catch(() => undefined);
    throw e;
  }
  console.log("[avvio] super admin creato");
}

// Codici del secondo fattore salvati quando il segreto era ancora il valore di prova di Better Auth (prima di segreto.ts):
// si ricifrano con il segreto vero, altrimenti il super admin non potrebbe più entrare. Ogni avvio, senza effetti se già fatto.
async function ricifraDueFattori(c: AuthContext) {
  const segreto = c.secretConfig;
  if (typeof segreto !== "string" || segreto === SEGRETO_DI_PROVA) return;
  const righe = await c.adapter.findMany<{ id: string; secret: string }>({ model: "twoFactor" });
  for (const r of righe) {
    if (typeof r.secret !== "string" || !r.secret) continue;
    const giaBuono = await symmetricDecrypt({ key: segreto, data: r.secret }).then(() => true, () => false);
    if (giaBuono) continue;
    const chiaro = await symmetricDecrypt({ key: SEGRETO_DI_PROVA, data: r.secret }).catch(() => null);
    if (chiaro === null) {
      console.error("[avvio] codice del secondo fattore non leggibile (segreto cambiato?): l'utente dovrà riattivarlo.");
      continue;
    }
    await c.adapter.update({ model: "twoFactor", where: [{ field: "id", value: r.id }], update: { secret: await symmetricEncrypt({ key: segreto, data: chiaro }) } });
    console.log("[avvio] codice del secondo fattore ricifrato con il segreto della cartella dati");
  }
}

/** true se l'avvio è riuscito. Non lancia mai: su errore la piattaforma resta "non pronta" (pronta.ts la riprova). */
export async function avviaPiattaforma(): Promise<boolean> {
  const mio = nuovoAvvio();
  try {
    const { runMigrations } = await getMigrations(auth.options);
    await runMigrations();
    const c = (await auth.$context) as unknown as AuthContext;
    await ricifraDueFattori(c);

    if (sceltaDeposito(process.env) === "supabase") {
      await preparaSchema(pool());
      // Dopo le migrazioni e lo schema: RLS e niente permessi per le chiavi pubbliche su ogni tabella di public
      await proteggiTabelle(pool());
    }
    await superadmin(c);
    segnaPiattaformaNonPronta(false);
    return true;
  } catch (e) {
    // Un avvio appeso che fallisce quando ne è già partito un altro non decide più lo stato: lo decide l'ultimo
    if (eUltimoAvvio(mio)) segnaPiattaformaNonPronta(true);
    console.error("[avvio] avvio della piattaforma non riuscito: le API rispondono 503 e l'avvio si riprova (al massimo ogni 30 secondi).", e);
    return false;
  }
}
