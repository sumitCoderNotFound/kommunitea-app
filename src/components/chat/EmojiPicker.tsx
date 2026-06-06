import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet, Pressable } from "react-native";
import { useTheme } from "../../theme";

const GROUPS: { label: string; emojis: string[] }[] = [
  { label: "Smileys", emojis: "😀 😁 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😎 🤩 🥳 😴 🤔 😅 😭 😤 😡 🥲 😬 🙃 🤗".split(" ") },
  { label: "Gestures", emojis: "👍 👎 👏 🙌 🙏 👌 ✌️ 🤞 🤝 💪 👋 🤙 🫶 ✊ 🤟 👀".split(" ") },
  { label: "Hearts", emojis: "❤️ 🧡 💛 💚 💙 💜 🖤 🤍 💖 💗 💓 💞 💕 💔 ❣️ 💯".split(" ") },
  { label: "Work", emojis: "🔥 ⭐ ✨ 🎉 🚀 💡 📈 🏆 🎯 📚 💼 🎓 ✅ ⏰ 📌 🌟".split(" ") },
];

export default function EmojiPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (e: string) => void }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <Text style={s.title}>Emoji</Text>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          {GROUPS.map((g) => (
            <View key={g.label} style={{ marginBottom: 14 }}>
              <Text style={s.group}>{g.label}</Text>
              <View style={s.grid}>
                {g.emojis.map((e, i) => (
                  <TouchableOpacity key={g.label + i} style={s.cell} onPress={() => onPick(e)}>
                    <Text style={s.emoji}>{e}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, height: "55%", backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, paddingBottom: 30 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 12 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text, marginBottom: 10 },
  group: { fontSize: 12, fontWeight: "700", color: colors.textMuted, marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 8}%`, aspectRatio: 1, alignItems: "center", justifyContent: "center" },
  emoji: { fontSize: 26 },
});
