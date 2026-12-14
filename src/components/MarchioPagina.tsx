// Marchio in cima alle pagine fuori dal gestionale (registrazione, accesso, conferma dell'email, pagamento fatto):
// lo stesso Logo del sito, sul blu della testata, con la riga sotto. Con `alSito` il marchio porta alla presentazione:
// solo dove non si arriva dalle app (lì niente presentazione del sito).
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { BRAND } from "@/lib/config";
import { HOME } from "@/components/sito/Sito";

export function MarchioPagina({ alSito = false }: { alSito?: boolean }) {
  const marchio = (
    <span className="inline-flex rounded-lg bg-band px-5 py-3">
      <Logo className="text-[32px]" />
    </span>
  );
  return (
    <div className="mb-6 text-center">
      {alSito ? (
        <Link href={HOME} aria-label={`${BRAND.azienda}, torna alla presentazione del gestionale`} className="inline-flex rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-band">
          {marchio}
        </Link>
      ) : (
        <span role="img" aria-label={BRAND.azienda} className="inline-flex">
          {marchio}
        </span>
      )}
      <p className="mt-2 text-[14px] font-medium text-ink-3">Gestionale per autodemolizioni</p>
    </div>
  );
}
