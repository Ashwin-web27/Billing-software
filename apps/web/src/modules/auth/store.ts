import { create } from "zustand";

import type { Session } from "./types";

const storageKey = "billing.auth.session";

function readSession(): Session | null {
  try {
    const value = localStorage.getItem(storageKey);
    return value ? (JSON.parse(value) as Session) : null;
  } catch {
    return null;
  }
}

interface AuthState {
  session: Session | null;
  setSession: (session: Session) => void;
  setActiveCompany: (accessToken: string, company: Session["activeCompany"]) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: readSession(),
  setSession: (session) => {
    localStorage.setItem(storageKey, JSON.stringify(session));
    set({ session });
  },
  setActiveCompany: (accessToken, activeCompany) =>
    set((state) => {
      if (!state.session) return state;
      const session = { ...state.session, accessToken, activeCompany };
      localStorage.setItem(storageKey, JSON.stringify(session));
      return { session };
    }),
  clearSession: () => {
    localStorage.removeItem(storageKey);
    set({ session: null });
  },
}));
