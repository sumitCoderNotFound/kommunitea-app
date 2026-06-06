import { createContext, useContext, useState, useRef, useCallback } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme";

type ToastType = "success" | "error" | "info";
type ToastCtx = { showToast: (message: string, type?: ToastType) => void };

const Ctx = createContext<ToastCtx>({ showToast: () => {} });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<{ message: string; type: ToastType } | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(20)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string, type: ToastType = "success") => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setToast({ message, type });
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.spring(translateY, { toValue: 0, useNativeDriver: true, friction: 8 }),
    ]).start();
    hideTimer.current = setTimeout(() => {
      Animated.parallel([
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }),
        Animated.timing(translateY, { toValue: 20, duration: 200, useNativeDriver: true }),
      ]).start(() => setToast(null));
    }, 2200);
  }, [opacity, translateY]);

  const icon = toast?.type === "error" ? "alert-circle" : toast?.type === "info" ? "information-circle" : "checkmark-circle";
  const tint = toast?.type === "error" ? colors.danger : toast?.type === "info" ? colors.primary : colors.success;

  return (
    <Ctx.Provider value={{ showToast }}>
      {children}
      {toast ? (
        <Animated.View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 90, opacity, transform: [{ translateY }] }]}>
          <View style={[styles.toast, { backgroundColor: colors.bgElevated, borderColor: colors.border }]}>
            <Ionicons name={icon as any} size={18} color={tint} />
            <Text style={[styles.text, { color: colors.text }]} numberOfLines={2}>{toast.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </Ctx.Provider>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", paddingHorizontal: 24 },
  toast: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 14, borderWidth: 1, maxWidth: "100%", shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  text: { fontSize: 14, fontWeight: "600", flexShrink: 1 },
});
