import { create } from "zustand";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";
import axios from "axios";

export interface Session {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
  activeCompany: {
    company_id: string;
    company_name: string;
    gstin: string | null;
    role: string;
    permissions: string[];
  };
  companies: Array<{
    company_id: string;
    company_name: string;
    gstin: string | null;
    role: string;
    permissions: string[];
  }>;
}

interface AuthState {
  session: Session | null;
  loading: boolean;
  setSession: (session: Session) => void;
  setActiveCompany: (accessToken: string, company: Session["activeCompany"]) => void;
  clearSession: () => void;
  loadStoredSession: () => Promise<void>;
}

const storageKey = "billing.auth.session";

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  loading: true,
  setSession: (session) => {
    SecureStore.setItemAsync(storageKey, JSON.stringify(session));
    set({ session, loading: false });
  },
  setActiveCompany: (accessToken, activeCompany) =>
    set((state) => {
      if (!state.session) return state;
      const session = { ...state.session, accessToken, activeCompany };
      SecureStore.setItemAsync(storageKey, JSON.stringify(session));
      return { session };
    }),
  clearSession: () => {
    SecureStore.deleteItemAsync(storageKey);
    set({ session: null, loading: false });
  },
  loadStoredSession: async () => {
    try {
      const val = await SecureStore.getItemAsync(storageKey);
      if (val) {
        const parsed = JSON.parse(val) as Session;
        if (
          parsed &&
          parsed.accessToken &&
          parsed.user &&
          typeof parsed.user.name === "string"
        ) {
          try {
            const BASE_URL = Platform.select({
              android: "http://192.168.1.7:8000",
              default: "http://localhost:8000",
            });
            await axios.get(`${BASE_URL}/company`, {
              headers: { Authorization: `Bearer ${parsed.accessToken}` },
              timeout: 5000,
            });
            set({ session: parsed, loading: false });
          } catch (err: any) {
            if (err.response?.status === 401) {
              await SecureStore.deleteItemAsync(storageKey);
              set({ session: null, loading: false });
            } else {
              set({ session: parsed, loading: false });
            }
          }
        } else {
          // Stored session is incomplete or corrupt; delete to allow fresh sign-in
          await SecureStore.deleteItemAsync(storageKey);
          set({ session: null, loading: false });
        }
      } else {
        set({ loading: false });
      }
    } catch {
      set({ loading: false });
    }
  },
}));

