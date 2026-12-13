// «Il mio account»: GET dice chi è la persona e cosa succede eliminando l'account (quali aziende si chiudono);
// DELETE lo elimina (con la parola ELIMINA scritta). Regole in lib/accesso/elimina-account.ts.
// Solo con email e password, mai in assistenza né da un dispositivo condiviso dell'azienda (PIN o password), e con la
// password attuale scritta di nuovo: una sessione lasciata aperta non basta per eliminare un account.
import { accessoDaRichiesta } from "@/lib/accesso/server";
import { confermaValida, fineConservazione, pianoEliminazione } from "@/lib/accesso/elimina-account";
import { aziendeDellUtente, eseguiEliminazione } from "@/lib/accesso/elimina-account-server";
import { contesto, daAltroSito, eSuperadmin, errore, leggiJson, ok } from "@/lib/piattaforma/server";

const SERVE_PASSWORD = "Per eliminare l'account entra con email e password dal tuo telefono o computer, non da un dispositivo condiviso dell'azienda.";

async function preparazione(req: Request) {
  const a = await accessoDaRichiesta(req);
  if (a instanceof Response) return a;
  if (a.assistenza) return errore(403, "In assistenza non si elimina l'account di nessuno.");
  if (a.tipo === "pin" || a.dispositivoCondiviso) return errore(403, SERVE_PASSWORD, "serve-password");
  const c = await contesto();
  const utente = await c.internalAdapter.findUserById(a.utente.id);
  if (!utente) return errore(404, "Account non trovato.");
  const aziende = await aziendeDellUtente(c, a.utente.id);
  const piano = pianoEliminazione({ userId: a.utente.id, superadmin: eSuperadmin((utente as { role?: string | null }).role), aziende });
  return { a, c, utente, piano };
}

export async function GET(req: Request) {
  const p = await preparazione(req);
  if (p instanceof Response) return p;
  const email = p.utente.email.endsWith("@pin.invalid") ? null : p.utente.email;
  const conservaFino = new Date(fineConservazione(new Date().toISOString())).toISOString();
  return ok({ nome: p.utente.name, email, piano: p.piano, conservaFino });
}

export async function DELETE(req: Request) {
  const x = daAltroSito(req, true);
  if (x) return x;
  const corpo = await leggiJson(req);
  if (!corpo || !confermaValida(corpo.conferma)) return errore(400, "Scrivi ELIMINA per confermare.");
  const p = await preparazione(req);
  if (p instanceof Response) return p;
  if ("negato" in p.piano) return errore(403, p.piano.negato);
  // La password attuale: chi ha solo il PIN (senza password) non ha un account da eliminare da qui
  const conti = await p.c.internalAdapter.findAccounts(p.utente.id);
  const hash = conti.find((x) => x.providerId === "credential")?.password;
  const password = typeof corpo.password === "string" ? corpo.password : "";
  if (!hash || !password || !(await p.c.password.verify({ hash, password }))) return errore(403, "Password non corretta.", "password");
  const esito = await eseguiEliminazione(p.c, { id: p.utente.id, nome: p.utente.name }, p.piano, Date.now());
  if ("errore" in esito) return errore(esito.stato, esito.errore);
  return ok(esito);
}
