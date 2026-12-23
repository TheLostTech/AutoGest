# Attesa dello smontaggio — piano di lavoro

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** conto alla rovescia di 11 mesi dall'ingresso per i veicoli bonificati e non ancora in smontaggio, visibile in elenco, scheda, Campo e Agenda.

**Architecture:** una funzione pura `attesaStato` in `periodo.ts` accanto a `bonificaStato`; `attesaClock(v)` in `agenda.ts` decide a quali veicoli si applica; le viste riusano `BonificaBadge`.

**Tech Stack:** Next.js (App Router), TypeScript, test con `node --test` (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-23-attesa-smontaggio-design.md`

## Global Constraints
- 11 mesi di calendario da `intakeAt`, fine giornata; giorno inesistente → ultimo del mese.
- Livelli: `ok` oltre 60 giorni, `attenzione` 31–60, `vicina` 0–30, `scaduta` dopo la data.
- Agenda: «Avvia lo smontaggio» solo negli ultimi 30 giorni (o dopo), con `due` = scadenza.
- Testi in italiano semplice, nessun blocco a scadenza passata.

## Review Focus
- Ingresso il 31 del mese → scadenza ultimo giorno del mese (31/3 → 28/2 o 29/2).
- Ingresso a fine giornata (23:30 ora italiana) → si conta il giorno italiano, non UTC.
- Veicolo non bonificato o già in smontaggio/smontato → nessun conto, nessuna voce.
- Il giorno della scadenza → `left = 0`, ancora `vicina` con «scade oggi».
- Veicoli vecchi già oltre la scadenza → `scaduta` e voce in Agenda in ritardo.

---

### Task 1: `attesaStato` e test
**Files:** Modify `src/lib/periodo.ts` (dopo `bonificaStato`) · Test `src/lib/attesa.test.ts`

**Produces:** `ATTESA_SMONTAGGIO_MESI = 11`, `ATTESA_AVVISO_GIORNI = 30`, `type AttesaLevel = "ok" | "attenzione" | "vicina" | "scaduta"`, `interface AttesaStato { days: number; left: number; level: AttesaLevel; label: string; due: string }`, `scadenzaAttesa(intakeIso: string): string`, `attesaStato(intakeIso: string, now?: Date): AttesaStato`.

- [ ] Test: ingresso 16/11/2026 → scadenza 16/10/2027 23:59; il 18/11/2026 `left` 332, `ok`, label «In attesa · mancano 332 giorni».
- [ ] Test: 31/3/2027 → 29/2/2028; 31/1/2026 → 31/12/2026.
- [ ] Test livelli: 61 → ok, 60 → attenzione, 30 → vicina, 0 → vicina con «scade oggi», −3 → scaduta «Attesa scaduta da 3 giorni».
- [ ] Test: ingresso «2026-11-30T23:30:00+01:00» conta come 30/11.
- [ ] Implementa, `npm test` verde, commit.

### Task 2: Agenda
**Files:** Modify `src/lib/agenda.ts:157-166` · Test `src/lib/attesa.test.ts`

**Consumes:** `attesaStato`. **Produces:** `attesaClock(v: Vehicle, now?: Date): AttesaStato | null` (solo `work === "accettato"` con `bonifica`).

- [ ] Test con `buildAgenda`: veicolo bonificato con 100 giorni rimasti → nessuna voce `smonta-…`; con 20 giorni → voce con `due` = scadenza; non bonificato → nessuna voce `smonta-…`; `in smontaggio` → `attesaClock` null.
- [ ] Implementa, `npm test` verde, commit.

### Task 3: Viste
**Files:** `src/components/ui.tsx` (`BonificaBadge` accetta anche `"vicina"`), `src/app/(app)/veicoli/view.tsx` (badge sotto quello della bonifica, entrambi i formati), `src/app/(app)/veicoli/[id]/view.tsx` (nel riquadro bonifica completata: badge + «Smontaggio da avviare entro <data>, 11 mesi dall'ingresso»), `src/app/(app)/campo/[id]/view.tsx` (badge accanto a «Smontaggio: non avviato»).

- [ ] `npx tsc --noEmit` e `npm run lint` senza errori nuovi; prova nel browser su dati separati; commit.
