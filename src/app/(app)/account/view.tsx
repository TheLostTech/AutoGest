"use client";

// «Il mio account»: chi sei e «Elimina account» (App Store 5.1.1(v), Google Play). Per tutti i ruoli.
// Regole e testi legali: lib/accesso/elimina-account.ts, condizioni (12 mesi di conservazione dell'archivio).
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { fetchAzienda } from "@/lib/accesso/azienda-client";
import { CONFERMA_ELIMINA, type PianoEliminazione } from "@/lib/accesso/elimina-account";
import { PRODUTTORE } from "@/lib/config";
import { Button, Field, Notice, PageTitle, Panel } from "@/components/ui";

type Dati = { nome: string; email: string | null; piano: PianoEliminazione; conservaFino: string };

const giorno = (iso: string) => new Date(iso).toLocaleDateString("it-IT", { day: "numeric", month: "long", year: "numeric" });

export default function IlMioAccount() {
  const [dati, setDati] = useState<Dati | null>(null);
  const [errore, setErrore] = useState("");
  const [aperto, setAperto] = useState(false);
  const [scritto, setScritto] = useState("");
  const [password, setPassword] = useState("");
  const [attesa, setAttesa] = useState(false);

  useEffect(() => {
    void fetchAzienda("/api/account")
      .then(async (r) => {
        const j = await r.json().catch(() => null);
        if (!r.ok) throw new Error(j?.error ?? "Non riesco a leggere il tuo account.");
        setDati(j as Dati);
      })
      .catch((e: Error) => setErrore(e.message));
  }, []);

  async function elimina(ev: React.FormEvent) {
    ev.preventDefault();
    setAttesa(true);
    setErrore("");
    try {
      const r = await fetchAzienda("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ conferma: scritto, password }) });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? "Non sono riuscito a eliminare l'account.");
      window.location.assign("/accesso?eliminato=1");
    } catch (e) {
      setErrore((e as Error).message);
      setAttesa(false);
    }
  }

  const piano = dati?.piano;
  const chiudi = piano && "chiudi" in piano ? piano.chiudi : [];

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Il mio account" />
      {errore && (
        <div className="mb-4">
          <Notice tone="danger">{errore}</Notice>
        </div>
      )}
      {!dati && !errore && (
        <p className="flex items-center gap-2 text-ink-2">
          <Loader2 className="size-4 animate-spin" aria-hidden /> Carico il tuo account…
        </p>
      )}
      {dati && (
        <div className="grid gap-6">
          <Panel title="Chi sei">
            <dl className="grid gap-3 p-4 text-[16px] sm:grid-cols-[10rem_1fr]">
              <dt className="text-ink-2">Nome</dt>
              <dd className="font-semibold">{dati.nome}</dd>
              {dati.email && (
                <>
                  <dt className="text-ink-2">Email</dt>
                  <dd className="font-semibold break-all">{dati.email}</dd>
                </>
              )}
            </dl>
          </Panel>

          <Panel title="Elimina account">
            <div className="grid gap-4 p-4 text-[16px] leading-[1.6] text-ink-2">
              {"negato" in dati.piano ? (
                <Notice tone="warn">{dati.piano.negato}</Notice>
              ) : (
                <>
                  <p>
                    Eliminando l&apos;account togliamo subito il tuo accesso, la password, il PIN e i tuoi dati personali di accesso. Le operazioni che hai fatto
                    restano nei registri dell&apos;azienda, perché li deve tenere per legge.
                  </p>
                  {chiudi.length > 0 ? (
                    <Notice tone="danger">
                      Sei l&apos;ultimo titolare di {chiudi.map((a) => `«${a.nome}»`).join(", ")}: eliminando l&apos;account chiudi anche l&apos;azienda. Nessuno potrà
                      più entrare, l&apos;abbonamento si annulla subito e il negozio online si chiude. L&apos;archivio (veicoli, registro rifiuti, formulari, documenti)
                      lo conserviamo fino al {giorno(dati.conservaFino)}: in quel periodo puoi chiederne una copia scrivendo a {PRODUTTORE.pec}. Poi
                      lo cancelliamo.
                    </Notice>
                  ) : (
                    <p>L&apos;azienda continua a lavorare con gli altri accessi.</p>
                  )}
                  {!aperto ? (
                    <div>
                      <Button variant="danger" onClick={() => setAperto(true)}>
                        Elimina account
                      </Button>
                    </div>
                  ) : (
                    <form onSubmit={elimina} className="grid gap-3">
                      <Field label={`Per confermare scrivi ${CONFERMA_ELIMINA}`} hint="Non si può annullare.">
                        <input
                          value={scritto}
                          onChange={(e) => setScritto(e.target.value)}
                          autoComplete="off"
                          autoCapitalize="characters"
                          className="h-12 w-full rounded-md border border-hair bg-white px-3 text-[17px]"
                        />
                      </Field>
                      <Field label="La tua password">
                        <input
                          type="password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                          className="h-12 w-full rounded-md border border-hair bg-white px-3 text-[17px]"
                        />
                      </Field>
                      <div className="flex flex-wrap gap-2">
                        <Button type="submit" variant="danger" disabled={attesa || !password || scritto.trim().toUpperCase() !== CONFERMA_ELIMINA}>
                          {attesa && <Loader2 className="size-4 animate-spin" aria-hidden />}
                          {chiudi.length > 0 ? "Elimina account e chiudi l'azienda" : "Elimina definitivamente"}
                        </Button>
                        <Button type="button" variant="quiet" onClick={() => { setAperto(false); setScritto(""); setPassword(""); }} disabled={attesa}>
                          Annulla
                        </Button>
                      </div>
                    </form>
                  )}
                </>
              )}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
