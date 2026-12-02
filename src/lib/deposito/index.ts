import { indirizzoDatabase, pool } from "../db/pool";
import { depositoDisco } from "./disco";
import { creaDepositoSupabase } from "./supabase";
import type { Deposito } from "./tipi";

/**
 * Con le tre variabili di Supabase si usa Supabase, senza nessuna si usa il disco; una parte sola è un errore.
 * Il database è DATABASE_URL oppure POSTGRES_URL (quella che mette il collegamento Supabase–Vercel).
 */
export function sceltaDeposito(env: Record<string, string | undefined>): "disco" | "supabase" {
  const presenti = [env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, indirizzoDatabase(env)].filter((x) => !!x).length;
  if (presenti === 0) return "disco";
  if (presenti === 3) return "supabase";
  throw new Error("Configurazione Supabase incompleta: servono SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY e DATABASE_URL (o POSTGRES_URL)");
}

// Un solo deposito per processo, sulla globalThis: le route di Next possono avere ognuna la propria copia del modulo.
const g = globalThis as typeof globalThis & { __deposito?: Deposito };

export function deposito(): Deposito {
  if (g.__deposito) return g.__deposito;
  if (sceltaDeposito(process.env) === "supabase") {
    return (g.__deposito = creaDepositoSupabase({
      pool: pool(),
      url: process.env.SUPABASE_URL!,
      chiave: process.env.SUPABASE_SERVICE_ROLE_KEY!,
    }));
  }
  return (g.__deposito = depositoDisco());
}
