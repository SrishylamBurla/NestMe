"use client";

import { createContext, useContext } from "react";

// Public prerenders have no authenticated account. Never share session data
// across renders or create another store when a page renders in isolation.
const pending = Object.freeze({
  user: null,
  isLoading: true,
  isError: false,
  refetch: async () => undefined,
});

export const AuthSessionContext = createContext(pending);

export function useAuth() {
  return useContext(AuthSessionContext);
}
