// Un telefono finto: lo store e la sincronizzazione veri del gestionale, con memoria del browser finta e rete che cade.
// Lo lancia src/lib/sync-telefoni.test.ts, uno per processo. Argomenti: indirizzo del server, nome, seme, secondi.
const [, , server, nome, semeTxt, secondi] = process.argv;
let seme = Number(semeTxt);
const caso = (n) => (seme = (seme * 1103515245 + 12345) % 2147483648) % n;
const dormi = (ms) => new Promise((r) => setTimeout(r, ms));

const mem = new Map();
globalThis.localStorage = {
  getItem: (k) => mem.get(k) ?? null,
  setItem: (k, v) => void mem.set(k, String(v)),
  removeItem: (k) => void mem.delete(k),
  key: (i) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
globalThis.window = globalThis;
globalThis.addEventListener = () => {};
globalThis.location = { pathname: "/", search: "", assign() {}, replace() {} };
globalThis.document = { addEventListener() {}, visibilityState: "visible" };
const vera = globalThis.fetch;
let disturbi = true;
globalThis.fetch = async (u, i = {}) => {
  const c = disturbi ? caso(10) : 9;
  if (c < 2) throw new TypeError("rete assente");
  await dormi(disturbi ? caso(250) : 0);
  if (disturbi && String(u).startsWith("/api/foto") && c < 5) return new Response("{}", { status: 500 });
  const r = await vera(server + u, { method: i.method, headers: i.headers, body: i.body });
  const testo = await r.text();
  await dormi(disturbi ? caso(400) : 0);
  if (disturbi && c === 2) throw new TypeError("risposta persa");
  return new Response(testo, { status: r.status });
};

const { STORE_SCHEMA } = await import("../../src/lib/schema.ts");
const { useStore, abilitaSalvataggioLocale } = await import("../../src/lib/store.ts");
const sync = await import("../../src/lib/sync.ts");
useStore.persist.setOptions({ name: `${STORE_SCHEMA}:prova` });
useStore.getState().setSessione({ nome, dispositivo: nome }, ["responsabile"]);
abilitaSalvataggioLocale(true);
sync.avviaVuotoPrimaDelSync(true);
await useStore.persist.rehydrate();
await sync.startSync();

const S = () => useStore.getState();
const fatto = { targhe: [], pezzi: [], foto: [] };
const fine = Date.now() + Number(secondi) * 1000;
let n = 0;
while (Date.now() < fine) {
  await dormi(60 + caso(500));
  const a = caso(5);
  n += 1;
  if (a <= 1) {
    const targa = `${nome}${n}`;
    S().addVehicle({ plate: targa, vin: `VIN${targa}`, make: "Fiat", model: "Panda", version: "", platform: "", year: 2010, fuel: "benzina", dossier: { number: "", kind: "", status: "in corso" }, verification: "da verificare", work: "accettato", weightKg: 1000 });
    fatto.targhe.push(targa);
  } else if (a === 2 && S().vehicles.length) {
    const v = S().vehicles[caso(S().vehicles.length)];
    const d = `pezzo ${nome}${n} di ${v.plate}`;
    S().addPart({ vehicleId: v.id, typeId: "alternatore", description: d, condition: "B", status: "bozza", oemVerified: false, photos: [`data:image/jpeg;base64,${nome}${n}P`] });
    fatto.pezzi.push(d);
  } else if (S().vehicles.length) {
    // Una foto in più su un veicolo qualsiasi, anche creato da un altro telefono
    const v = S().vehicles[caso(S().vehicles.length)];
    const f = `${nome}${n}F`;
    S().updateVehicle(v.id, { fotoDocumenti: [...(v.fotoDocumenti ?? []), { cosa: f, url: `data:image/jpeg;base64,${f}` }] }, "Foto aggiunta");
    fatto.foto.push(`${v.plate}|${f}`);
  }
}
disturbi = false;
for (let i = 0; i < 45 && mem.has(`${STORE_SCHEMA}:prova:in-sospeso`); i++) await dormi(1000);
await dormi(3500);
process.stdout.write(JSON.stringify({ ...fatto, rimasto: mem.get(`${STORE_SCHEMA}:prova:in-sospeso`)?.slice(0, 400) ?? null, visti: S().vehicles.length }));
process.exit(0);
