"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

// La testata delle pagine pubbliche resta in cima: scorrendo verso il basso scivola via e lascia tutto lo schermo al
// testo, appena si risale torna. In cima alla pagina c'è sempre; con la tastiera (un link della barra a fuoco) pure.
const SOGLIA = 6; // px di scorrimento nella stessa direzione prima di cambiare, contro i tremolii del trackpad

export function BarraScorrevole({ className, children }: { className: string; children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const [nascosta, setNascosta] = useState(false);
  useEffect(() => {
    let ultima = Math.max(0, window.scrollY);
    let inAttesa = false;
    const aggiorna = () => {
      inAttesa = false;
      const y = Math.max(0, window.scrollY); // il rimbalzo di Safari dà valori negativi
      const altezza = ref.current?.offsetHeight ?? 72;
      if (y <= altezza) setNascosta(false);
      else if (y - ultima > SOGLIA) setNascosta(true);
      else if (ultima - y > SOGLIA) setNascosta(false);
      else return; // movimento troppo piccolo: non sposta il punto di riferimento
      ultima = y;
    };
    const suScroll = () => {
      if (inAttesa) return;
      inAttesa = true;
      requestAnimationFrame(aggiorna);
    };
    window.addEventListener("scroll", suScroll, { passive: true });
    return () => window.removeEventListener("scroll", suScroll);
  }, []);
  return (
    <header ref={ref} className={`barra-scorrevole ${className}`} data-nascosta={nascosta || undefined}>
      {children}
    </header>
  );
}
