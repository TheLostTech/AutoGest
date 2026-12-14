"use client";

import { useSyncExternalStore } from "react";
import { eAppNativa } from "./app-nativa";

const niente = () => () => {};
/** true dentro le app di App Store e Google Play. Sul server (e al primo disegno) false. */
export function useAppNativa(): boolean {
  return useSyncExternalStore(niente, () => eAppNativa(navigator.userAgent), () => false);
}
