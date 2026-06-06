import { useState } from "react";
import {
  View, Text, FlatList, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { notificationsApi, messagesApi, type AppNotification } from "../api/services";
import { useAppNav } from "../navigation/navHelpers";
import { useTheme, radius } from "../theme";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
function verbVisual(verb: AppNotification["verb"], colors: ReturnType<typeof useTheme>['colors']): { name: any; color: string } {
  switch (verb) {
    case "like": return { name: "heart", color: colors.like };
    case "comment": return { name: "chatbubble", color: colors.primary };
    case "follow": return { name: "person-add", color: colors.success };
    case "request": return { name: "person-add-outline", color: colors.accent };
    case "message": return { name: "mail", color: colors.primary };
    case "follow_accepted": return { name: "checkmark-circle", color: colors.success };
    case "story_like": return { name: "heart", color: colors.like };
    case "story_reply": return { name: "chatbubble-ellipses", color: colors.primary };
    case "story_share": return { name: "paper-plane", color: colors.accent };
    case "streak": return { name: "flame", color: "#F59E0B" };
    case "message_reaction": return { name: "heart-circle", color: colors.like };
    case "view_once_opened": return { name: "eye", color: colors.accent };
    default: return { name: "notifications", color: colors.textMuted };
  }
}

const FILTERS = ["All", "Messages", "Communities", "Jobs", "Events", "Referrals"] as const;
type Filter = typeof FILTERS[number];
// Each tab maps to the set of verbs it shows (null = all).
const FILTER_VERBS: Record<Filter, AppNotification["verb"][] | null> = {
  All: null,
  Messages: ["message", "story_reply", "message_reaction", "view_once_opened"],
  Communities: ["follow", "request", "follow_accepted", "story_like", "story_share", "like", "comment"],
  Jobs: [],          // job notifications are generated server-side later
  Events: [],        // event notifications are generated server-side later
  Referrals: [],     // referral notifications are generated server-side later
};

export default function NotificationsScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const qc = useQueryClient();
  const nav = useAppNav();
  const [filter, setFilter] = useState<Filter>("All");
  const [opening, setOpening] = useState(false);

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => notificationsApi.list(),
  });

  const readAll = useMutation({
    mutationFn: () => notificationsApi.readAll(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["unread-count"] });
    },
  });

  const markRead = (id: string) => {
    notificationsApi.markRead(id).finally(() => {
      qc.invalidateQueries({ queryKey: ["notifications"] });
      qc.invalidateQueries({ queryKey: ["unread-count"] });
    });
  };

  const handleNotificationPress = async (n: AppNotification) => {
    if (!n.isRead) markRead(n.id);
    try {
      switch (n.verb) {
        case "message":
        case "message_reaction":
        case "view_once_opened":
        case "story_reply": {
          // Prefer an explicit conversationId; otherwise open/start a DM with the actor.
          if (n.conversationId) { nav.openChat(n.conversationId, n.actor.fullName); return; }
          setOpening(true);
          const convo = await messagesApi.start(n.actor.id);
          nav.openChat(convo.id, convo.otherUser?.fullName ?? n.actor.fullName);
          return;
        }
        case "like":
        case "comment": {
          if (n.postId != null) { nav.openPost(n.postId); return; }
          Alert.alert("Unavailable", "This post is no longer available.");
          return;
        }
        case "follow":
        case "request":
        case "follow_accepted": {
          // open the actor's connections context (closest real screen to a public profile)
          nav.openConnections(n.userId ?? n.actor.id, "followers");
          return;
        }
        case "story_like":
        case "story_share": {
          // no standalone story-by-id viewer; take them to their own profile/stories context
          nav.goToProfile();
          return;
        }
        case "streak": {
          nav.goToPlan();
          return;
        }
        default: {
          // unknown / future types — fail gracefully
          if (n.postId != null) nav.openPost(n.postId);
          return;
        }
      }
    } catch {
      Alert.alert("Could not open", "This item could not be opened. Please try again.");
    } finally {
      setOpening(false);
    }
  };

  const all = data ?? [];
  const verbs = FILTER_VERBS[filter];
  const notifications = verbs === null ? all : all.filter((n) => verbs.includes(n.verb));
  const hasUnread = all.some((n) => !n.isRead);

  if (isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      {/* Filter tabs */}
      <View style={styles.filterBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={FILTERS as unknown as Filter[]}
          keyExtractor={(f) => f}
          contentContainerStyle={{ paddingHorizontal: 12, gap: 8, alignItems: "center" }}
          renderItem={({ item }) => {
            const active = item === filter;
            return (
              <TouchableOpacity style={[styles.filterChip, active && styles.filterChipActive]} onPress={() => setFilter(item)}>
                <Text style={[styles.filterText, active && styles.filterTextActive]}>{item}</Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {hasUnread ? (
        <TouchableOpacity style={styles.readAllBtn} onPress={() => readAll.mutate()}>
          <Ionicons name="checkmark-done" size={15} color={colors.primary} />
          <Text style={styles.readAllText}>Mark all as read</Text>
        </TouchableOpacity>
      ) : null}

      <FlatList
        data={notifications}
        keyExtractor={(n) => n.id}
        contentContainerStyle={{ padding: 12, paddingBottom: 100 }}
        refreshing={isFetching}
        onRefresh={() => qc.invalidateQueries({ queryKey: ["notifications"] })}
        ListEmptyComponent={
          <View style={styles.center}>
            <Ionicons name="notifications-off-outline" size={40} color={colors.textFaint} />
            <Text style={styles.empty}>{filter === "All" ? "No notifications yet." : `No ${filter.toLowerCase()} yet.`}</Text>
          </View>
        }
        renderItem={({ item }: { item: AppNotification }) => {
          const v = verbVisual(item.verb, colors);
          return (
            <TouchableOpacity activeOpacity={0.7} style={[styles.row, !item.isRead && styles.unreadRow]} onPress={() => handleNotificationPress(item)}>
              <View style={styles.avatarWrap}>
                {item.actor.avatarUrl ? (
                  <Image source={{ uri: item.actor.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>{initials(item.actor.fullName)}</Text>
                  </View>
                )}
                <View style={[styles.verbBadge, { backgroundColor: v.color }]}>
                  <Ionicons name={v.name} size={11} color="#fff" />
                </View>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.text}>
                  <Text style={styles.actorName}>{item.actor.fullName}</Text>{" "}
                  {item.text || item.verbDisplay}
                </Text>
                <Text style={styles.time}>{timeAgo(item.createdAt)}</Text>
              </View>
              {!item.isRead ? <View style={styles.dot} /> : <Ionicons name="chevron-forward" size={16} color={colors.textFaint} />}
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, minHeight: 240, gap: 10 },
  empty: { color: colors.textMuted, fontSize: 15 },
  filterBar: { paddingVertical: 10, backgroundColor: colors.bgElevated, borderBottomWidth: 1, borderBottomColor: colors.border },
  filterChip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  filterChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  filterText: { fontSize: 13, color: colors.textMuted, fontWeight: "600" },
  filterTextActive: { color: "#fff" },
  readAllBtn: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 5, padding: 12 },
  readAllText: { color: colors.primary, fontWeight: "700", fontSize: 14 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  unreadRow: { backgroundColor: colors.cardAlt, borderColor: colors.primary },
  avatarWrap: { marginRight: 12 },
  avatar: { width: 46, height: 46, borderRadius: 23 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 15 },
  verbBadge: { position: "absolute", right: -2, bottom: -2, width: 20, height: 20, borderRadius: 10, alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: colors.card },
  text: { fontSize: 14, color: colors.text, lineHeight: 20 },
  actorName: { fontWeight: "700" },
  time: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  dot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, marginLeft: 8 },
});
