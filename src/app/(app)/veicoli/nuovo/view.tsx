"use client";

import { useEffect, useRef, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { NuovaOgniVolta } from "@/components/NuovaOgniVolta";
import { Camera, Keyboard, Loader2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { Button, Field, Notice, PageTitle, Panel, Plate } from "@/components/ui";
import { PLATFORMS } from "@/lib/catalog";
import { pesoDiverso } from "@/lib/stime";
import { compressImage, savePhoto, PLATE_RE, VIN_RE } from "@/lib/services";
import { fetchAzienda } from "@/lib/accesso/azienda-client";
import { daFoto, type LetturaAuto } from "@/lib/lettura-auto";
import { useModuli } from "@/lib/use-moduli";
import { normColore } from "@/lib/colore";
import { SceltaColore } from "@/components/SceltaColore";

// Ogni «Nuovo ingresso» parte da un modulo vuoto: senza, ricompariva il veicolo appena registrato
export default function Page() {
  return (
    <Suspense>
      <NuovaOgniVolta>
        <NuovoVeicolo />
      </NuovaOgniVolta>
    </Suspense>
  );
}

function NuovoVeicolo() {
  const router = useRouter();
  const { vehicles, addVehicle } = useStore();
  const moduli = useModuli();
  const fileRef = useRef<HTMLInputElement>(null);

  const [photo, setPhoto] = useState<string>();
  const [reading, setReading] = useState(false);
  const [gemini, setGemini] = useState(false); // Google Gemini collegato: la foto compila i campi
  const [esito, setEsito] = useState<{ tone: "ok" | "warn"; text: string }>();
  const letto = useRef<LetturaAuto>(undefined);
  const [plate, setPlate] = useState("");
  const [f, setF] = useState({ make: "", model: "", version: "", platform: "", year: "", fuel: "Benzina", vin: "", color: "", km: "", weight: "", massa: "", motore: "", tipo: "", notes: "" });
  const [touched, setTouched] = useState(false);
  // Dopo "Registra ingresso" il veicolo è già nell'elenco mentre si apre la sua scheda: senza questo, per un attimo
  // la pagina lo trovava come doppione di sé stesso e diceva "Veicolo già presente".
  const [registrato, setRegistrato] = useState(false);

  const normPlate = plate.replace(/\s+/g, "").toUpperCase();
  const dup = !registrato && normPlate ? vehicles.find((v) => v.plate === normPlate) : undefined;
  const dupVin = !registrato && f.vin ? vehicles.find((v) => v.vin === f.vin.toUpperCase()) : undefined;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    let vivo = true;
    fetchAzienda("/api/lettura-auto", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((r: { collegato?: boolean } | null) => vivo && setGemini(!!r?.collegato))
      .catch(() => {}); // senza risposta resta la targa scritta a mano
    return () => {
      vivo = false;
    };
  }, []);

  async function onPhoto(file?: File) {
    if (!file) return;
    setReading(true);
    setEsito(undefined);
    try {
      await Promise.all([savePhoto(file, 900).then(setPhoto), gemini ? leggi(file) : undefined]);
    } catch {
      setEsito({ tone: "warn", text: "Foto non riuscita: riprova o scrivi i dati a mano." });
    } finally {
      setReading(false);
      if (fileRef.current) fileRef.current.value = ""; // così si può riscegliere la stessa foto
    }
    document.getElementById("plate")?.focus();
  }

  async function leggi(file: File) {
    let l: LetturaAuto;
    try {
      const data = await compressImage(file, 1600);
      const r = await fetchAzienda("/api/lettura-auto", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ data }) });
      const b = (await r.json().catch(() => ({}))) as LetturaAuto & { error?: string };
      if (!r.ok) return setEsito({ tone: "warn", text: `${b.error ?? "Lettura non riuscita."} Scrivi i dati a mano.` });
      l = b;
    } catch {
      return setEsito({ tone: "warn", text: "Lettura non riuscita: controlla la connessione o scrivi i dati a mano." });
    }
    const prima = letto.current;
    letto.current = l;
    setPlate((x) => daFoto(x, prima?.targa, l.targa));
    setF((x) => ({
      ...x,
      make: daFoto(x.make, prima?.marca, l.marca),
      model: daFoto(x.model, prima?.modello, l.modello),
      platform: daFoto(x.platform, prima?.piattaforma, l.piattaforma),
      color: daFoto(x.color, prima?.colore, l.colore),
    }));
    const auto = [l.marca, l.modello].filter(Boolean).join(" ");
    if (!l.targa && !auto) setEsito({ tone: "warn", text: "Non ho riconosciuto né la targa né l'auto: rifai la foto più da vicino o scrivi i dati a mano." });
    else if (!l.targa) setEsito({ tone: "warn", text: `Letto dalla foto: ${auto}. La targa non si legge bene: scrivila a mano.` });
    else if (!auto) setEsito({ tone: "warn", text: `Letto dalla foto: targa ${l.targa}. Marca e modello non si riconoscono: scrivili a mano.` });
    else setEsito({ tone: "ok", text: `Letto dalla foto: ${l.targa}, ${auto}${l.colore ? `, ${l.colore.toLowerCase()}` : ""}. Controlla prima di registrare.` });
  }

  const plateOk = PLATE_RE.test(normPlate);
  const vinOk = !f.vin || VIN_RE.test(f.vin.toUpperCase());
  const canSave = plateOk && !dup && !dupVin && f.make && f.model && vinOk;

  function save() {
    setTouched(true);
    if (!canSave || registrato) return;
    setRegistrato(true);
    const id = addVehicle({
      plate: normPlate,
      vin: f.vin.toUpperCase(),
      make: f.make,
      model: f.model,
      version: f.version,
      platform: f.platform || "sconosciuta",
      year: Number(f.year) || 0,
      fuel: f.fuel,
      km: f.km ? Number(f.km) : undefined,
      weightKg: f.weight ? Number(f.weight) : undefined,
      massaLibretto: f.massa ? Number(f.massa) : undefined,
      codiceMotore: f.motore.trim().toUpperCase() || undefined,
      tipoVariante: f.tipo.trim() || undefined,
      color: normColore(f.color),
      dossier: { number: "", kind: "Certificato di Rottamazione Digitale", status: "da registrare" },
      verification: "da verificare", // si conferma nella scheda, con il telaio letto sul veicolo e sul libretto
      work: "accettato",
      photo,
      notes: f.notes || undefined,
    });
    router.push(`/veicoli/${id}`);
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Nuovo ingresso veicolo" sub="Il veicolo si identifica una volta sola: tutti i ricambi erediteranno targa, telaio e pratica." />

      <Panel title="1 · Targa">
        <div className="space-y-4 p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Button size="lg" onClick={() => fileRef.current?.click()} disabled={reading}>
              {reading ? <Loader2 className="size-5 animate-spin" aria-hidden /> : <Camera className="size-5" aria-hidden />}
              {reading ? (gemini ? "Leggo la foto…" : "Salvo la foto…") : gemini ? "Fotografa l'auto con la targa" : "Fotografa la targa"}
            </Button>
            <Button size="lg" variant="secondary" onClick={() => document.getElementById("plate")?.focus()}>
              <Keyboard className="size-5" aria-hidden />
              Digita la targa
            </Button>
          </div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onPhoto(e.target.files?.[0])} />

          {photo && (
            <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo} alt="Foto del veicolo" className="aspect-[4/3] w-full rounded border border-hair object-cover" />
              <div>
                <p className="text-ink-2">Foto salvata con il veicolo. {gemini ? "Controlla qui sotto targa, marca, modello e colore." : "Scrivi qui sotto la targa come la leggi."}</p>
              </div>
            </div>
          )}

          <div aria-live="polite">{esito && <Notice tone={esito.tone}>{esito.text}</Notice>}</div>

          <Field label="Targa" error={touched && !plateOk ? "Formato targa non valido (es. AB123CD)" : undefined} hint="Formato italiano AB123CD">
            <input id="plate" className="field code text-[22px] font-bold uppercase tracking-[0.08em]" value={plate} onChange={(e) => { setPlate(e.target.value.toUpperCase()); }} placeholder="AB123CD" maxLength={9} autoComplete="off" />
          </Field>
          {registrato && <Notice tone="ok">Ingresso registrato: apro la scheda del veicolo…</Notice>}
          {dup && (
            <Notice tone="danger">
              Veicolo già presente: <Link className="code font-bold underline" href={`/veicoli/${dup.id}`}>{dup.id}</Link> · {dup.make} {dup.model}, ingresso del {new Date(dup.intakeAt).toLocaleDateString("it-IT")}. Non è possibile registrarlo due volte.
            </Notice>
          )}
        </div>
      </Panel>

      <Panel title="2 · Identificazione" className="mt-5">
        <div className="space-y-4 p-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Marca" error={touched && !f.make ? "Obbligatoria" : undefined}>
              <input className="field" value={f.make} onChange={set("make")} />
            </Field>
            <Field label="Modello" error={touched && !f.model ? "Obbligatorio" : undefined}>
              <input className="field" value={f.model} onChange={set("model")} />
            </Field>
            <Field label="Versione / motorizzazione" hint="Solo se accertata">
              <input className="field" value={f.version} onChange={set("version")} />
            </Field>
            <Field label="Piattaforma per compatibilità" hint="Serve a confrontare le scorte">
              <select className="field" value={f.platform} onChange={set("platform")}>
                <option value="">Non determinata</option>
                {PLATFORMS.map((p) => (
                  <option key={p.id} value={p.id}>{p.label} · {p.years}</option>
                ))}
              </select>
            </Field>
            <Field label="Anno">
              <input className="field code" inputMode="numeric" value={f.year} onChange={set("year")} />
            </Field>
            <Field label="Alimentazione">
              <select className="field" value={f.fuel} onChange={set("fuel")}>
                {["Benzina", "Diesel", "GPL", "Metano", "Ibrida", "Elettrica"].map((x) => <option key={x}>{x}</option>)}
              </select>
            </Field>
            <Field label="Telaio (VIN)" error={!vinOk ? "Il VIN ha 17 caratteri, senza I, O, Q" : dupVin ? `Telaio già registrato su ${dupVin.id}` : undefined}>
              <input className="field code uppercase tracking-wide" value={f.vin} onChange={set("vin")} maxLength={17} />
            </Field>
            <Field label="Codice motore" hint="Campo P.5 del libretto: lo ereditano tutti i pezzi">
              <input className="field code uppercase tracking-wide" value={f.motore} onChange={(e) => setF({ ...f, motore: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "") })} maxLength={12} placeholder="Es. 188A7000" autoComplete="off" />
            </Field>
            <Field label="Tipo, variante, versione" hint="Campo D.2 del libretto: serve per la compatibilità dei pezzi">
              <input className="field code uppercase tracking-wide" value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value.toUpperCase().replace(/[^A-Z0-9 /.-]/g, "").replace(/\s+/g, " ") })} maxLength={32} placeholder="Es. 169 AXA1A 04B" autoComplete="off" />
            </Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-sm font-semibold text-ink">Colore</span>
              <SceltaColore value={f.color} onChange={(color) => setF((x) => ({ ...x, color }))} />
              <span className="mt-1 block text-sm text-ink-3">Lo ereditano porte, cofani, paraurti e gli altri pezzi verniciati: scheda, etichetta, ricerca e annunci.</span>
            </div>
            <Field label="Chilometri">
              <input className="field code" inputMode="numeric" value={f.km} onChange={set("km")} />
            </Field>
            <Field label="Massa da libretto (kg)" hint="Campo G del libretto">
              <input className="field code" inputMode="numeric" value={f.massa} onChange={set("massa")} />
            </Field>
            <Field
              label="Peso alla pesa (kg)"
              hint="Il peso vero, quello che va nel registro rifiuti. Si può inserire anche dopo: intanto la registrazione resta in bozza."
              error={f.weight && f.massa && pesoDiverso(Number(f.weight), Number(f.massa)) ? `Molto diverso dal libretto (${f.massa} kg): controlla` : undefined}
            >
              <input className="field code text-[18px] font-bold" inputMode="numeric" value={f.weight} onChange={(e) => setF({ ...f, weight: e.target.value.replace(/[^0-9]/g, "") })} />
            </Field>
          </div>
        </div>
      </Panel>

      <Panel title="3 · Note e pratica" className="mt-5">
        <div className="grid gap-4 p-4 sm:grid-cols-2">
          <p className="rounded-md bg-carton px-4 py-3 text-[15px] text-ink-2 sm:col-span-2">
            {moduli.has("accettazione")
              ? "La pratica si completa nella scheda del veicolo, dopo il salvataggio: chi consegna e documenti, visura, presa in carico nel RVFU (il numero del certificato lo assegna il registro) e radiazione."
              : moduli.has("ambiente")
                ? "Dopo il salvataggio, nella scheda del veicolo si segna la bonifica e si ricopiano chi ha consegnato e il certificato di rottamazione per il registro rifiuti."
                : "Dopo il salvataggio, nella scheda del veicolo si segna la bonifica e si avvia lo smontaggio."}
          </p>
          <div className="sm:col-span-2">
            <Field label="Note">
              <textarea className="field" value={f.notes} onChange={set("notes")} />
            </Field>
          </div>
        </div>
      </Panel>

      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] z-20 mt-6 flex items-center justify-between gap-3 rounded-md border border-hair bg-label p-2.5 shadow-[0_8px_24px_-12px_rgb(17_20_24/0.35)] md:bottom-4">
        <div className="flex min-w-0 flex-col gap-1 text-[13px] leading-tight sm:flex-row sm:items-center sm:gap-3 sm:text-sm">
          {plateOk && <Plate plate={normPlate} size="sm" />}
          <span className="text-ink-2">Il telaio si conferma dopo, nella scheda del veicolo</span>
        </div>
        <Button onClick={save} disabled={registrato || (touched && !canSave)} className="shrink-0">{registrato ? "Registrato…" : "Registra ingresso"}</Button>
      </div>
    </div>
  );
}
