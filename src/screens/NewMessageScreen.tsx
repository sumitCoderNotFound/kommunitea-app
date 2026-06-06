import { useState } from "react";
import {
  View, Text, TextInput, FlatList, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesApi, messagesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { useTheme, radius } from "../theme";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ChatStackParamList } from "../navigation/RootNavigator";
import type { User } from "../types";

type Props = NativeStackScreenProps<ChatStackParamList, "NewMessage">;

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

type Mode = "browse" | "group" | "community" | "broadcast";
const MODE_META: Record<Exclude<Mode, "browse">, { title: string; kind: "group" | "community" | "broadcast" }> = {
  group: { title: "New Group", kind: "group" },
  community: { title: "New Community Chat", kind: "community" },
  broadcast: { title: "New Broadcast", kind: "broadcast" },
};

export default function NewMessageScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const me = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [mode, setMode] = useState<Mode>("browse");
  const [groupTitle, setGroupTitle] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const { data, isLoading } = useQuery({
    queryKey: ["people", submitted],
    queryFn: () => profilesApi.list(submitted ? { search: submitted } : {}),
  });

  const people = (data?.results ?? []).filter((u) => u.id !== me?.id);

  // Suggested = same university / city / course as me (real, client-side ranking).
  const suggestions = [...people].sort((a, b) => score(b, me) - score(a, me));

  const startDM = useMutation({
    mutationFn: (userId: string) => messagesApi.start(userId),
    onSuccess: (convo) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      navigation.replace("ChatThread", { conversationId: convo.id, title: convo.displayTitle ?? convo.otherUser?.fullName ?? "Chat" });
    },
  });

  const openAI = useMutation({
    mutationFn: () => messagesApi.aiAssistant(),
    onSuccess: (convo) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      navigation.replace("ChatThread", { conversationId: convo.id, title: "AI Career Assistant" });
    },
  });

  const createGroup = useMutation({
    mutationFn: () => messagesApi.createGroup({ title: groupTitle.trim(), participantIds: selected, kind: MODE_META[mode as Exclude<Mode, "browse">].kind }),
    onSuccess: (convo) => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      navigation.replace("ChatThread", { conversationId: convo.id, title: convo.displayTitle ?? groupTitle });
    },
    onError: (e) => Alert.alert("Could not create", e instanceof Error ? e.message : ""),
  });

  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);

  const isGroupMode = mode !== "browse";

  return (
    <View style={styles.container}>
      {/* Quick actions (only in browse mode) */}
      {!isGroupMode ? (
        <View style={styles.actions}>
          <Action colors={colors} icon="people" label="Group" onPress={() => setMode("group")} />
          <Action colors={colors} icon="school" label="Community" onPress={() => setMode("community")} />
          <Action colors={colors} icon="megaphone" label="Broadcast" onPress={() => setMode("broadcast")} />
          <Action colors={colors} icon="sparkles" label="AI Assistant" highlight onPress={() => openAI.mutate()} />
        </View>
      ) : (
        <View style={styles.groupHeader}>
          <View style={styles.groupHeadTop}>
            <Text style={styles.groupTitle}>{MODE_META[mode].title}</Text>
            <TouchableOpacity onPress={() => { setMode("browse"); setSelected([]); setGroupTitle(""); }}>
              <Text style={styles.cancel}>Cancel</Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.groupInput}
            value={groupTitle}
            onChangeText={setGroupTitle}
            placeholder={mode === "broadcast" ? "Broadcast name" : "Group name"}
            placeholderTextColor={colors.textFaint}
          />
          <Text style={styles.selectHint}>Select people{selected.length ? ` · ${selected.length} selected` : ""}</Text>
        </View>
      )}

      {/* Search */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search people..."
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            returnKeyType="search"
            onSubmitEditing={() => setSubmitted(search.trim())}
          />
        </View>
      </View>

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={suggestions}
          keyExtractor={(u) => u.id}
          contentContainerStyle={{ padding: 12, paddingBottom: isGroupMode ? 90 : 30 }}
          ListHeaderComponent={<Text style={styles.listHeading}>{submitted ? "Results" : "Suggested for you"}</Text>}
          renderItem={({ item }: { item: User }) => {
            const why = reason(item, me);
            const on = selected.includes(item.id);
            return (
              <TouchableOpacity
                style={styles.row}
                onPress={() => isGroupMode ? toggle(item.id) : startDM.mutate(item.id)}
              >
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{initials(item.fullName)}</Text></View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.fullName}</Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {[item.course, item.university].filter(Boolean).join(" · ") || "Member"}
                  </Text>
                  {why ? <Text style={styles.why}>{why}</Text> : null}
                </View>
                {isGroupMode ? (
                  <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={24} color={on ? colors.primary : colors.textFaint} />
                ) : (
                  <Ionicons name="chatbubble-outline" size={20} color={colors.primary} />
                )}
              </TouchableOpacity>
            );
          }}
        />
      )}

      {isGroupMode ? (
        <TouchableOpacity
          style={[styles.createBtn, (!groupTitle.trim() || !selected.length || createGroup.isPending) && { opacity: 0.5 }]}
          onPress={() => groupTitle.trim() && selected.length && createGroup.mutate()}
          disabled={!groupTitle.trim() || !selected.length || createGroup.isPending}
        >
          {createGroup.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.createText}>Create {MODE_META[mode].kind}</Text>}
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function score(u: User, me: ReturnType<typeof useAuth.getState>["user"]): number {
  if (!me) return 0;
  let s = 0;
  if (u.university && u.university === me.university) s += 3;
  if (u.city && u.city === me.city) s += 2;
  if (u.course && u.course === me.course) s += 2;
  return s;
}
function reason(u: User, me: ReturnType<typeof useAuth.getState>["user"]): string {
  if (!me) return "";
  if (u.university && u.university === me.university) return "Same university";
  if (u.course && u.course === me.course) return "Same course";
  if (u.city && u.city === me.city) return "Same city";
  return "";
}

function Action({ colors, icon, label, onPress, highlight }: { colors: any; icon: any; label: string; onPress: () => void; highlight?: boolean }) {
  const styles = makeStyles(colors);
  return (
    <TouchableOpacity style={styles.action} onPress={onPress}>
      <View style={[styles.actionIcon, highlight && { backgroundColor: colors.primary }]}>
        <Ionicons name={icon} size={22} color={highlight ? "#fff" : colors.primary} />
      </View>
      <Text style={styles.actionLabel}>{label}</Text>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  actions: { flexDirection: "row", justifyContent: "space-around", paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.bgElevated },
  action: { alignItems: "center", gap: 6 },
  actionIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" },
  actionLabel: { fontSize: 11, color: colors.text, fontWeight: "600" },
  groupHeader: { padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.bgElevated },
  groupHeadTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  groupTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  cancel: { color: colors.textMuted, fontWeight: "700" },
  groupInput: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 11, fontSize: 15, color: colors.text },
  selectHint: { fontSize: 12, color: colors.textMuted, marginTop: 10, fontWeight: "600" },
  searchWrap: { padding: 12 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: colors.border },
  search: { flex: 1, fontSize: 15, color: colors.text },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40 },
  listHeading: { fontSize: 13, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5, marginBottom: 10, marginLeft: 4, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  name: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  why: { fontSize: 11, color: colors.primary, fontWeight: "700", marginTop: 2 },
  createBtn: { position: "absolute", left: 16, right: 16, bottom: 24, backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center" },
  createText: { color: "#fff", fontWeight: "700", fontSize: 16, textTransform: "capitalize" },
});
