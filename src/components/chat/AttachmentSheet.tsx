import { Modal, View, Text, TouchableOpacity, StyleSheet, Pressable } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../../theme";

export type AttachAction = "camera" | "library" | "viewOnce" | "gif" | "doodle" | "document" | "location";

const ITEMS: { key: AttachAction; label: string; icon: any; tint: string }[] = [
  { key: "camera", label: "Camera", icon: "camera", tint: "#7C5CFF" },
  { key: "library", label: "Photo Library", icon: "images", tint: "#0EA5E9" },
  { key: "viewOnce", label: "Send View Once", icon: "timer-outline", tint: "#FF6B81" },
  { key: "gif", label: "GIF", icon: "happy-outline", tint: "#34D399" },
  { key: "doodle", label: "Doodle / Draw", icon: "brush", tint: "#F59E0B" },
  { key: "document", label: "Document", icon: "document-text", tint: "#9D7BFF" },
  { key: "location", label: "Location", icon: "location", tint: "#FF9900" },
];

export default function AttachmentSheet({ visible, onClose, onSelect }: { visible: boolean; onClose: () => void; onSelect: (a: AttachAction) => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={[s.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={s.handle} />
        <Text style={s.title}>Send</Text>
        <View style={s.grid}>
          {ITEMS.map((it) => (
            <TouchableOpacity key={it.key} style={s.item} onPress={() => onSelect(it.key)} activeOpacity={0.8}>
              <View style={[s.iconWrap, { backgroundColor: it.tint + "22" }]}><Ionicons name={it.icon} size={24} color={it.tint} /></View>
              <Text style={s.label}>{it.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text, marginBottom: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  item: { width: `${100 / 4}%`, alignItems: "center", marginBottom: 18 },
  iconWrap: { width: 56, height: 56, borderRadius: 18, alignItems: "center", justifyContent: "center", marginBottom: 7 },
  label: { fontSize: 11, color: colors.text, fontWeight: "600", textAlign: "center" },
});
