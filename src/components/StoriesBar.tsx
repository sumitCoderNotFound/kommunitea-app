import { useState } from "react";
import {
  View, Text, Image, TouchableOpacity, ScrollView, StyleSheet, Modal, Alert, ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { storiesApi, type StoryVisibility } from "../api/services";
import { useTheme, radius } from "../theme";
import StoryViewer from "./StoryViewer";
import type { Story } from "../types";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

const VIS_OPTIONS: { key: StoryVisibility; label: string; icon: any; desc: string }[] = [
  { key: "public", label: "Public", icon: "globe-outline", desc: "Everyone can see" },
  { key: "followers", label: "Followers only", icon: "people-outline", desc: "Only your followers" },
  { key: "community", label: "Community only", icon: "school-outline", desc: "Your community members" },
  { key: "private", label: "Private", icon: "lock-closed-outline", desc: "Only you" },
];

export default function StoriesBar() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const qc = useQueryClient();
  const [viewing, setViewing] = useState<{ stories: Story[]; index: number } | null>(null);
  const [pendingImage, setPendingImage] = useState<{ uri: string; name: string; type: string } | null>(null);

  const { data } = useQuery({ queryKey: ["stories"], queryFn: () => storiesApi.list() });
  const stories = data?.results ?? [];

  // Group stories by author (one bubble per author).
  const groups: { authorId: string; authorName: string; avatarUrl?: string; items: Story[] }[] = [];
  for (const s of stories) {
    let g = groups.find((x) => x.authorId === s.author.id);
    if (!g) { g = { authorId: s.author.id, authorName: s.author.fullName, avatarUrl: s.author.avatarUrl, items: [] }; groups.push(g); }
    g.items.push(s);
  }

  const addStory = useMutation({
    mutationFn: ({ image, visibility }: { image: { uri: string; name: string; type: string }; visibility: StoryVisibility }) =>
      storiesApi.create({ image, visibility }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["stories"] }); setPendingImage(null); },
    onError: (e) => { Alert.alert("Could not add story", e instanceof Error ? e.message : ""); setPendingImage(null); },
  });

  const pickStory = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo access to add a story."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      // Ask for visibility before uploading.
      setPendingImage({ uri: a.uri, name: a.fileName ?? `story_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" });
    }
  };

  return (
    <View style={styles.wrap}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <TouchableOpacity style={styles.item} onPress={pickStory} disabled={addStory.isPending}>
          <View style={[styles.ring, styles.addRing]}>
            {addStory.isPending ? <ActivityIndicator color={colors.primary} /> : <Text style={styles.addPlus}>+</Text>}
          </View>
          <Text style={styles.label}>Your story</Text>
        </TouchableOpacity>

        {groups.map((g) => (
          <TouchableOpacity key={g.authorId} style={styles.item} onPress={() => setViewing({ stories: g.items, index: 0 })}>
            <View style={styles.ring}>
              {g.avatarUrl ? (
                <Image source={{ uri: g.avatarUrl }} style={styles.avatar} />
              ) : (
                <View style={[styles.avatar, styles.avatarFallback]}>
                  <Text style={styles.avatarText}>{initials(g.authorName)}</Text>
                </View>
              )}
            </View>
            <Text style={styles.label} numberOfLines={1}>{g.authorName.split(" ")[0]}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Full-screen viewer */}
      {viewing ? (
        <StoryViewer stories={viewing.stories} startIndex={viewing.index} onClose={() => { setViewing(null); qc.invalidateQueries({ queryKey: ["stories"] }); }} />
      ) : null}

      {/* Visibility chooser before posting */}
      <Modal visible={!!pendingImage} transparent animationType="slide" onRequestClose={() => setPendingImage(null)}>
        <View style={styles.sheetOverlay}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Who can see this story?</Text>
            {VIS_OPTIONS.map((o) => (
              <TouchableOpacity
                key={o.key}
                style={styles.visRow}
                onPress={() => pendingImage && addStory.mutate({ image: pendingImage, visibility: o.key })}
                disabled={addStory.isPending}
              >
                <View style={styles.visIcon}><Ionicons name={o.icon} size={20} color={colors.primary} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.visLabel}>{o.label}</Text>
                  <Text style={styles.visDesc}>{o.desc}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.cancel} onPress={() => setPendingImage(null)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const RING = 66;
const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  wrap: { backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border },
  scroll: { paddingHorizontal: 12, paddingVertical: 10, gap: 14 },
  item: { alignItems: "center", width: 70 },
  ring: { width: RING, height: RING, borderRadius: RING / 2, borderWidth: 2, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  addRing: { borderStyle: "dashed" },
  addPlus: { fontSize: 28, color: colors.primary, fontWeight: "700", marginTop: -2 },
  avatar: { width: RING - 8, height: RING - 8, borderRadius: (RING - 8) / 2 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  label: { fontSize: 11, color: colors.text, marginTop: 4, maxWidth: 68 },
  sheetOverlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "flex-end" },
  sheet: { backgroundColor: colors.bgElevated, borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30 },
  sheetTitle: { fontSize: 17, fontWeight: "800", color: colors.text, marginBottom: 14 },
  visRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border },
  visIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" },
  visLabel: { fontSize: 15, fontWeight: "700", color: colors.text },
  visDesc: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  cancel: { marginTop: 16, alignItems: "center", paddingVertical: 12 },
  cancelText: { color: colors.textMuted, fontWeight: "700", fontSize: 15 },
});
