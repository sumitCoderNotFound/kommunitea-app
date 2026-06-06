import { useState, useCallback } from "react";
import {
  View, Text, FlatList, Image, TouchableOpacity, StyleSheet, ActivityIndicator, TextInput, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { messagesApi, type Conversation } from "../api/services";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useTheme, radius } from "../theme";
import StoriesBar from "../components/StoriesBar";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
function timeAgo(iso?: string): string {
  if (!iso) return "";
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

const TABS = [
  { key: "primary", label: "Primary" },
  { key: "requests", label: "Requests" },
  { key: "community", label: "Communities" },
  { key: "group", label: "Groups" },
] as const;
type TabKey = typeof TABS[number]["key"];

export default function ChatListScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const navigation = useNavigation<any>();
  const qc = useQueryClient();
  const [tab, setTab] = useState<TabKey>("primary");
  const [search, setSearch] = useState("");

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["conversations", tab],
    queryFn: () => messagesApi.conversations(
      tab === "requests" ? { requests: true } : { kind: tab }
    ),
    staleTime: 15_000,
  });

  // Badge counts (request count + total unread). Light-weight; refreshed on focus + after actions.
  const countsQ = useQuery({ queryKey: ["message-counts"], queryFn: () => messagesApi.counts() });

  // Refresh when the screen regains focus instead of polling every few seconds.
  useFocusEffect(
    useCallback(() => {
      qc.invalidateQueries({ queryKey: ["conversations"] });
      qc.invalidateQueries({ queryKey: ["message-counts"] });
    }, [qc])
  );

  const refreshAfterRequest = () => {
    qc.invalidateQueries({ queryKey: ["conversations"] });
    qc.invalidateQueries({ queryKey: ["message-counts"] });
    qc.invalidateQueries({ queryKey: ["unread-count"] });
    qc.invalidateQueries({ queryKey: ["notifications"] });
  };

  const openAI = useMutation({
    mutationFn: () => messagesApi.aiAssistant(),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["conversations"] }); openThread(c); },
    onError: (e) => Alert.alert("Could not open AI Assistant", e instanceof Error ? e.message : "Please try again."),
  });

  const acceptReq = useMutation({
    mutationFn: (id: string) => messagesApi.accept(id),
    onSuccess: refreshAfterRequest,
    onError: () => Alert.alert("Could not accept", "Please try again."),
  });
  const declineReq = useMutation({
    mutationFn: (id: string) => messagesApi.decline(id),
    onSuccess: refreshAfterRequest,
    onError: () => Alert.alert("Could not decline", "Please try again."),
  });
  const requestCount = countsQ.data?.requestCount ?? 0;

  const openThread = (c: Conversation) =>
    navigation.navigate("ChatThread", { conversationId: c.id, title: c.displayTitle ?? c.otherUser?.fullName ?? "Chat" });

  const all = data ?? [];
  const convos = search.trim()
    ? all.filter((c) => (c.displayTitle ?? c.otherUser?.fullName ?? "").toLowerCase().includes(search.trim().toLowerCase()))
    : all;

  const groupIcon = (c: Conversation) =>
    c.kind === "community" ? "school" : c.kind === "broadcast" ? "megaphone" : c.kind === "ai" ? "sparkles" : "people";

  return (
    <View style={styles.container}>
      {/* Search */}
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder="Search messages"
            placeholderTextColor={colors.textFaint}
          />
        </View>
        <TouchableOpacity style={styles.composeBtn} onPress={() => navigation.navigate("NewMessage")}>
          <Ionicons name="create-outline" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {/* Stories row */}
      <StoriesBar />

      {/* AI assistant quick card */}
      <TouchableOpacity style={styles.aiCard} onPress={() => openAI.mutate()}>
        <View style={styles.aiIcon}><Ionicons name="sparkles" size={20} color="#fff" /></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.aiTitle}>AI Career Assistant</Text>
          <Text style={styles.aiSub}>Ask about CVs, interviews, jobs and visas</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
      </TouchableOpacity>

      {/* Tabs */}
      <View style={styles.tabsBar}>
        {TABS.map((t) => {
          const showBadge = t.key === "requests" && requestCount > 0;
          return (
            <TouchableOpacity key={t.key} style={[styles.tab, tab === t.key && styles.tabActive]} onPress={() => setTab(t.key)}>
              <Text style={[styles.tabText, tab === t.key && styles.tabTextActive]}>{t.label}</Text>
              {showBadge ? (
                <View style={styles.tabBadge}><Text style={styles.tabBadgeText}>{requestCount > 99 ? "99+" : requestCount}</Text></View>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>
      ) : (
        <FlatList
          data={convos}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
          refreshing={isFetching}
          onRefresh={() => qc.invalidateQueries({ queryKey: ["conversations"] })}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="chatbubbles-outline" size={42} color={colors.textFaint} />
              <Text style={styles.empty}>
                {tab === "requests" ? "No message requests." :
                 tab === "community" ? "No community chats yet." :
                 tab === "group" ? "No group chats yet. Tap the compose button to start one." :
                 "No conversations yet."}
              </Text>
            </View>
          }
          renderItem={({ item }: { item: Conversation }) => {
            const name = item.displayTitle ?? item.otherUser?.fullName ?? "Conversation";
            const isDirect = item.kind === "direct";
            const online = item.otherUser?.isOnline;
            const unread = item.unreadCount > 0;
            return (
              <TouchableOpacity style={styles.row} onPress={() => openThread(item)}>
                <View style={styles.avatarWrap}>
                  {isDirect && item.otherUser?.avatarUrl ? (
                    <Image source={{ uri: item.otherUser.avatarUrl }} style={styles.avatar} />
                  ) : isDirect ? (
                    <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{initials(name)}</Text></View>
                  ) : (
                    <View style={[styles.avatar, styles.groupAvatar]}><Ionicons name={groupIcon(item) as any} size={22} color={colors.primary} /></View>
                  )}
                  {isDirect && online ? <View style={styles.onlineDot} /> : null}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.rowTop}>
                    <Text style={[styles.name, unread && styles.nameUnread]} numberOfLines={1}>{name}</Text>
                    <Text style={styles.time}>{timeAgo(item.lastMessage?.createdAt ?? item.updatedAt)}</Text>
                  </View>
                  {!isDirect && item.participantCount ? (
                    <Text style={styles.groupMeta}>{item.participantCount} members</Text>
                  ) : item.otherUser?.university ? (
                    <Text style={styles.groupMeta} numberOfLines={1}>{item.otherUser.university}</Text>
                  ) : null}
                  <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
                    {item.lastMessage?.isAi ? "AI: " : ""}{item.lastMessage?.body ?? "Say hello"}
                  </Text>
                  {tab === "requests" ? (
                    <View style={styles.reqActions}>
                      <TouchableOpacity style={styles.acceptBtn} onPress={() => acceptReq.mutate(item.id)} disabled={acceptReq.isPending}>
                        <Text style={styles.acceptText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.declineBtn} onPress={() => declineReq.mutate(item.id)} disabled={declineReq.isPending}>
                        <Text style={styles.declineText}>Decline</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={styles.viewBtn} onPress={() => openThread(item)}>
                        <Text style={styles.viewText}>View</Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
                {unread ? <View style={styles.unreadBadge}><Text style={styles.unreadText}>{item.unreadCount}</Text></View> : null}
              </TouchableOpacity>
            );
          }}
        />
      )}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 10 },
  searchBox: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: colors.border },
  search: { flex: 1, fontSize: 15, color: colors.text },
  composeBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  aiCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.borderGlow, padding: 12, margin: 12, marginBottom: 4 },
  aiIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  aiTitle: { fontSize: 15, fontWeight: "800", color: colors.text },
  aiSub: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  tabsBar: { flexDirection: "row", gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  tab: { flexDirection: "row", alignItems: "center", paddingHorizontal: 14, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tabActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  tabTextActive: { color: "#fff" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, minHeight: 240, gap: 10 },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: "center", lineHeight: 20 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  avatarWrap: { marginRight: 12 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 17 },
  groupAvatar: { backgroundColor: colors.primary + "22", alignItems: "center", justifyContent: "center" },
  onlineDot: { position: "absolute", right: 0, bottom: 0, width: 14, height: 14, borderRadius: 7, backgroundColor: colors.success, borderWidth: 2.5, borderColor: colors.card },
  rowTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  name: { fontSize: 15, fontWeight: "700", color: colors.text, flex: 1 },
  nameUnread: { fontWeight: "800" },
  time: { fontSize: 11, color: colors.textMuted, marginLeft: 8 },
  groupMeta: { fontSize: 12, color: colors.textFaint, marginTop: 1 },
  preview: { fontSize: 13, color: colors.textMuted, marginTop: 2 },
  previewUnread: { color: colors.text, fontWeight: "600" },
  acceptBtn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  acceptText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  reqActions: { flexDirection: "row", gap: 8, marginTop: 8, flexWrap: "wrap" },
  declineBtn: { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  declineText: { color: colors.textMuted, fontWeight: "700", fontSize: 12 },
  viewBtn: { borderWidth: 1, borderColor: colors.primary, paddingHorizontal: 16, paddingVertical: 6, borderRadius: 999 },
  viewText: { color: colors.primary, fontWeight: "700", fontSize: 12 },
  tabBadge: { minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 5, marginLeft: 6 },
  tabBadgeText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  unreadBadge: { minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", paddingHorizontal: 6, marginLeft: 8 },
  unreadText: { color: "#fff", fontSize: 11, fontWeight: "800" },
});
