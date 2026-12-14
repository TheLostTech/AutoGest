// Il gestionale aperto dentro le app di App Store e Google Play: le app aggiungono «PiazzaleApp/<versione>»
// all'identificativo del browser (android MainActivity, ios Schermo.swift). Lì niente prezzi né pagamenti
// (App Store 3.1.1 e 3.1.3, Google Play «Pagamenti»): l'abbonamento si sceglie e si paga solo dal sito, e l'app non
// invita a farlo altrove. Puro: si prova con i test.
export const MARCA_APP = "PiazzaleApp/";

export const eAppNativa = (userAgent: string | null | undefined) => !!userAgent && userAgent.includes(MARCA_APP);

/** Al posto di prezzi e pulsanti di pagamento, dentro l'app. Neutro: nessun invito a pagare altrove. */
export const ABBONAMENTO_NELL_APP = "Moduli e abbonamento non si gestiscono dall'app.";
