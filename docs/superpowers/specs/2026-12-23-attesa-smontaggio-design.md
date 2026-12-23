# Attesa dello smontaggio con conto alla rovescia — disegno breve

Data: 23/12/2026 · Approvato da Alessandro il 23/12/2026

## Perché
Il primo cliente tiene la macchina bonificata intera finché non c'è posto nello smontaggio. Per legge c'è un
tempo massimo: Alessandro l'ha fissato a **11 mesi**. Il gestionale deve dire quanto manca a ogni macchina e
avvisare prima che scada, senza riempire l'Agenda di macchine che nessuno toccherà per mesi.

## Obiettivi
- Ogni veicolo bonificato e non ancora in smontaggio (`work === "accettato"` con `bonifica`) è «in attesa» e ha
  una scadenza: **11 mesi dall'ingresso in piazzale** (`intakeAt`).
- Elenco veicoli e scheda del veicolo mostrano «In attesa · mancano N giorni», con colore che cambia avvicinandosi
  alla scadenza e rosso a scadenza passata (stesso badge della bonifica).
- Agenda: niente più «Avvia lo smontaggio» subito dopo la bonifica; la voce compare **30 giorni prima** della
  scadenza, con la data limite come scadenza. Il conto si ferma quando parte lo smontaggio.

## Non obiettivi
- Nessuno stato nuovo da impostare a mano, nessuna posizione/fila del parcheggio.
- Nessuna durata nelle impostazioni dell'azienda (Alessandro: 11 mesi fissi per tutti).
- Nessun blocco: a scadenza passata il veicolo resta usabile, l'avviso diventa rosso.

## Approcci considerati
1. **Conto automatico su ogni veicolo bonificato e non avviato** — scelto: il tempo di legge passa comunque, non
   dipende da un clic; nessun dato nuovo da salvare né migrare.
2. Stato nuovo «in attesa» da mettere a mano — scartato: un passo in più che si può dimenticare, e la scadenza
   correrebbe lo stesso.
3. Durata configurabile per azienda — scartato da Alessandro.

## Decisioni
- Data di partenza: ingresso (`intakeAt`). Proposta di Claude, la più prudente (la bonifica arriva sempre dopo);
  il cliente non l'ha ancora confermata. Cambiarla è una riga.
- 11 mesi di calendario: stesso giorno del mese, 11 mesi dopo, fine giornata (se il giorno non esiste, ultimo
  del mese).
- Livelli (scelta di Claude): ok oltre 60 giorni, attenzione da 60 a 31, «vicina» (rosso) negli ultimi 30 giorni
  e scaduta oltre la data.

## Lasciato a chi costruisce
Testi esatti e posizione del badge, nel rispetto di DESIGN.md e dello stile della bonifica.
