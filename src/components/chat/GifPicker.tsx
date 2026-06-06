import { useState, useEffect } from "react";
import { Modal, View, Text, TextInput, Image, TouchableOpacity, FlatList, StyleSheet, Pressable, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { giphyApi, type Gif } from "../../api/services";
import { useTheme } from "../../theme";

export default function GifPicker({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (url: string) => void }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState<Gif[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let active = true;
    setLoading(true);
    const t = setTimeout(() => {
      giphyApi.search(q).then((g) => { if (active) setGifs(g); }).catch(() => {}).finally(() => active && setLoading(false));
    }, q ? 350 : 0); // debounce search; trending loads immediately
    return () => { active = false; clearTimeout(t); };
  }, [q, visible]);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <View style={s.searchRow}>
          <View style={s.searchBox}>
            <Ionicons name="search" size={17} color={colors.textMuted} />
            <TextInput style={s.search} value={q} onChangeText={setQ} placeholder="Search GIPHY" placeholderTextColor={colors.textFaint} autoCapitalize="none" />
          </View>
          <Text style={s.giphy}>GIPHY</Text>
        </View>
        {!giphyApi.enabled() ? (
          <Text style={s.note}>Add EXPO_PUBLIC_GIPHY_API_KEY to your .env to enable GIF search.</Text>
        ) : loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 30 }} />
        ) : (
          <FlatList
            data={gifs} keyExtractor={(g) => g.id} numColumns={2}
            columnWrapperStyle={{ gap: 8 }} contentContainerStyle={{ gap: 8, paddingBottom: 20 }}
            renderItem={({ item }) => (
              <TouchableOpacity style={s.gifWrap} onPress={() => onPick(item.full)}>
                <Image source={{ uri: item.preview }} style={s.gif} resizeMode="cover" />
              </TouchableOpacity>
            )}
            ListEmptyComponent={<Text style={s.note}>No GIFs found.</Text>}
          />
        )}
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, height: "65%", backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 16, paddingBottom: 24 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 12 },
  searchRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  searchBox: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9, borderWidth: 1, borderColor: colors.border },
  search: { flex: 1, fontSize: 15, color: colors.text },
  giphy: { fontSize: 11, fontWeight: "900", color: colors.textMuted, letterSpacing: 1 },
  gifWrap: { flex: 1, aspectRatio: 1, borderRadius: 12, overflow: "hidden", backgroundColor: colors.card },
  gif: { width: "100%", height: "100%" },
  note: { color: colors.textMuted, fontSize: 13, textAlign: "center", marginTop: 30, paddingHorizontal: 20, lineHeight: 19 },
});
