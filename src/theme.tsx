import { createContext, useContext, useState, useCallback, useEffect, useMemo, type ReactNode } from "react";
import * as SecureStore from "expo-secure-store";

export interface Palette {
  primary: string; primaryDark: string; accent: string;
  bg: string; bgElevated: string; card: string; cardAlt: string; glass: string;
  text: string; textMuted: string; textFaint: string;
  border: string; borderGlow: string;
  danger: string; success: string; warning: string; like: string;
  tabBar: string; tabBarBorder: string; gradientFrom: string; gradientTo: string;
}

export const darkColors: Palette = {
  primary: "#7C5CFF", primaryDark: "#6244E5", accent: "#9D7BFF",
  bg: "#070B18", bgElevated: "#0E1424", card: "#121A2E", cardAlt: "#18213A", glass: "rgba(124,92,255,0.07)",
  text: "#F3F5FB", textMuted: "#9AA3BE", textFaint: "#5C6582",
  border: "#1E2740", borderGlow: "rgba(124,92,255,0.35)",
  danger: "#FF6B6B", success: "#34D399", warning: "#F59E0B", like: "#FF6B81",
  tabBar: "#0C1322", tabBarBorder: "#1A2238", gradientFrom: "#7C5CFF", gradientTo: "#B16CFF",
};

export const lightColors: Palette = {
  primary: "#7C5CFF", primaryDark: "#6244E5", accent: "#7C5CFF",
  bg: "#F8F9FC", bgElevated: "#FFFFFF", card: "#FFFFFF", cardAlt: "#F1F2F8", glass: "rgba(124,92,255,0.06)",
  text: "#111827", textMuted: "#6B7280", textFaint: "#9CA3AF",
  border: "#E8E9F0", borderGlow: "rgba(124,92,255,0.30)",
  danger: "#DC2626", success: "#059669", warning: "#D97706", like: "#E11D48",
  tabBar: "#FFFFFF", tabBarBorder: "#ECEDF3", gradientFrom: "#7C5CFF", gradientTo: "#B16CFF",
};

export const radius = { sm: 10, md: 14, lg: 18, xl: 24, pill: 999 };

export type ThemeMode = "light" | "dark";
const STORE_KEY = "kommunitea_theme_mode";

interface ThemeCtx { mode: ThemeMode; colors: Palette; toggle: () => void; setMode: (m: ThemeMode) => void; }
const Ctx = createContext<ThemeCtx>({ mode: "dark", colors: darkColors, toggle: () => {}, setMode: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<ThemeMode>("dark");

  useEffect(() => {
    SecureStore.getItemAsync(STORE_KEY).then((v) => {
      if (v === "light" || v === "dark") setModeState(v);
    }).catch(() => {});
  }, []);

  const setMode = useCallback((m: ThemeMode) => {
    setModeState(m);
    SecureStore.setItemAsync(STORE_KEY, m).catch(() => {});
  }, []);
  const toggle = useCallback(() => setMode(mode === "dark" ? "light" : "dark"), [mode, setMode]);

  const colors = mode === "dark" ? darkColors : lightColors;
  const value = useMemo(() => ({ mode, colors, toggle, setMode }), [mode, colors, toggle, setMode]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useTheme() { return useContext(Ctx); }

// Backward-compat static export (defaults to dark) for any non-component module
// references; components should use useTheme() for live switching.
export const theme = { colors: darkColors, radius };
