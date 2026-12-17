import { NextResponse, type NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";
import { percorsoApi, percorsoPubblico } from "./lib/accesso/percorsi";
import { demoPubblica } from "./lib/accesso/demo-pubblica";

// Controllo ottimistico: guarda solo se c'è il cookie di sessione. La decisione vera (azienda, ruoli, scadenze)
// la prende ogni route con accessoDaRichiesta; le API senza cookie rispondono 401 da sole.
export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (percorsoApi(pathname) || percorsoPubblico(pathname)) return NextResponse.next();
  if (getSessionCookie(req)) return NextResponse.next();
  const url = req.nextUrl.clone();
  // Chi apre miopiazzale.it senza accesso vede la presentazione (anche Google), non la pagina di accesso.
  // Dall'app installata sulla schermata Home (start_url /?app=1, vedi app/manifest.ts) si va invece all'accesso.
  // 308 permanente, così Google mette in indice la presentazione e non la radice (con il 307 teneva «/»).
  // no-store: il browser non deve ricordarsi il rimando, perché chi poi accede apre «/» e deve trovare il gestionale.
  if (pathname === "/" && !demoPubblica() && !req.nextUrl.searchParams.has("app")) {
    url.pathname = "/gestionale-autodemolizioni";
    const risposta = NextResponse.redirect(url, 308);
    risposta.headers.set("Cache-Control", "no-store");
    return risposta;
  }
  // Vetrina online: senza sessione si entra (o si rientra) nella demo, senza passare dalla pagina di accesso
  url.pathname = demoPubblica() ? "/demo" : "/accesso";
  url.search = "";
  url.searchParams.set("da", pathname + search);
  return NextResponse.redirect(url);
}

export const config = {
  // Esclusi i file statici, le immagini e i video (public/renders) e le immagini di Next.
  // Escluso anche /api/ebay/: il proxy lascia comunque passare tutto /api, ma da freddo costa secondi e eBay
  // rinuncia se l'indirizzo degli avvisi di cancellazione non risponde in fretta (successo il 17/12/2026).
  matcher: ["/((?!_next/static|_next/image|api/ebay/|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico|wasm|gz|txt|xml|json|js|mjs|css|woff2?|mp4)$).*)"],
};
