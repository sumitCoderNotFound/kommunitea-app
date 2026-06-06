import { create } from "zustand";
import { authApi } from "../api/services";
import { clearTokens, getAccess, setForceLogoutHandler } from "../api/client";
import type { User } from "../types";

interface AuthState {
  user: User | null;
  loading: boolean;       // true while checking stored session on launch
  initialized: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  bootstrap: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

export const useAuth = create<AuthState>((set, get) => ({
  user: null,
  loading: true,
  initialized: false,

  // Called once on app launch: if we have a stored token, load the user.
  bootstrap: async () => {
    // Wire the client's forced-logout (expired session) back to this store.
    setForceLogoutHandler(() => set({ user: null }));
    try {
      const token = await getAccess();
      if (token) {
        const user = await authApi.me();
        set({ user });
      }
    } catch {
      await clearTokens();
      set({ user: null });
    } finally {
      set({ loading: false, initialized: true });
    }
  },

  login: async (email, password) => {
    await authApi.login(email, password);
    const user = await authApi.me();
    set({ user });
  },

  register: async (fullName, email, password) => {
    await authApi.register({ fullName, email, password });
    // Backend returns the user but not tokens on register, so log in right after.
    await authApi.login(email, password);
    const user = await authApi.me();
    set({ user });
  },

  logout: async () => {
    await clearTokens();
    set({ user: null });
  },

  refreshUser: async () => {
    try {
      const user = await authApi.me();
      set({ user });
    } catch {
      /* ignore */
    }
  },
}));
