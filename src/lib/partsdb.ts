import { platformById } from "./catalog";

/** Nome leggibile di un modello per le compatibilità. */
export const platformLabel = (id: string) => platformById(id)?.label ?? id;
