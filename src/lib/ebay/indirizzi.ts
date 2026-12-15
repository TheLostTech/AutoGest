// Indirizzi di eBay per ambiente (vero eBay.it o Sandbox di prova) e chiavi dell'applicazione eBay di Piazzale.
// Le chiavi sono una sola serie per tutte le aziende, nelle variabili del server: il demolitore collega solo
// il suo account venditore (OAuth). Senza chiavi complete il ponte resta Simulato. Modulo puro.

export type AmbienteEbay = "sandbox" | "produzione";

export interface IndirizziEbay { api: string; media: string; consenso: string; token: string; trading: string; vista: string }

const PRODUZIONE: IndirizziEbay = {
  api: "https://api.ebay.com",
  media: "https://apim.ebay.com/commerce/media/v1_beta",
  consenso: "https://auth.ebay.com/oauth2/authorize",
  token: "https://api.ebay.com/identity/v1/oauth2/token",
  trading: "https://api.ebay.com/ws/api.dll",
  vista: "https://www.ebay.it/itm/",
};

const SANDBOX: IndirizziEbay = {
  api: "https://api.sandbox.ebay.com",
  media: "https://apim.sandbox.ebay.com/commerce/media/v1_beta",
  consenso: "https://auth.sandbox.ebay.com/oauth2/authorize",
  token: "https://api.sandbox.ebay.com/identity/v1/oauth2/token",
  trading: "https://api.sandbox.ebay.com/ws/api.dll",
  vista: "https://www.sandbox.ebay.it/itm/",
};

export function indirizziEbay(a: AmbienteEbay): IndirizziEbay {
  return a === "produzione" ? PRODUZIONE : SANDBOX;
}

export interface ChiaviEbay { ambiente: AmbienteEbay; appId: string; certId: string; ruName: string }

/** EBAY_AMBIENTE (produzione o sandbox), EBAY_APP_ID, EBAY_CERT_ID, EBAY_RU_NAME: tutte piene, altrimenti undefined. */
export function chiaviDalServer(env: Record<string, string | undefined>): ChiaviEbay | undefined {
  const v = (k: string) => env[k]?.trim() ?? "";
  const ambiente = v("EBAY_AMBIENTE").toLowerCase();
  if (ambiente !== "produzione" && ambiente !== "sandbox") return undefined;
  const appId = v("EBAY_APP_ID");
  const certId = v("EBAY_CERT_ID");
  const ruName = v("EBAY_RU_NAME");
  if (!appId || !certId || !ruName) return undefined;
  return { ambiente, appId, certId, ruName };
}
