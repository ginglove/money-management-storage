"use client";

import { createContext, useContext } from "react";

/** The signed-in user's main currency, provided by the app layout. */
export const CurrencyContext = createContext<string>("VND");

export function useAuthCurrency(): string {
  return useContext(CurrencyContext);
}
