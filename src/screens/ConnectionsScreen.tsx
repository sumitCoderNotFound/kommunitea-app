import { useState } from "react";
import {
  View, Text, TextInput, FlatList, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { Skeleton } from "../components/Skeleton";
import { touchStreak } from "../lib/streak";
import { useTheme, radius } from "../theme";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ProfileStackParamList } from "../navigation/RootNavigator";
import type { User } from "../types";

type Props = NativeStackScreenProps<ProfileStackParamList, "Connections">;

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function ConnectionsScreen({ route, navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { userId, tab } = route.params;
  const me = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [submitted, setSubmitted] = useState("");
  // Local follow overrides so unfollow/follow only flips the button — the row
  // stays in the list for the rest of the session (Instagram-style).
  const [localFollow, setLocalFollow] = useState<Record<string, boolean>>({});

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ["connections", tab, userId, submitted],
    queryFn: () => (tab === "followers" ? profilesApi.followers(userId, submitted) : profilesApi.following(userId, submitted)),
  });

  const followMutation = useMutation({
    mutationFn: ({ id, isFollowing }: { id: string; isFollowing: boolean }) =>
      isFollowing ? profilesApi.unfollow(id) : profilesApi.follow(id),
    // NOTE: we intentionally do NOT invalidate ["connections"] here — that would
    // refetch and drop the just-unfollowed user from the list. We refresh the
    // profile counts only; the visible rows stay put until the screen is reopened.
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ["profiles"] });
      qc.invalidateQueries({ queryKey: ["profile"] });
      qc.invalidateQueries({ queryKey: ["analytics"] });
      if (!vars.isFollowing) touchStreak(qc, "follow_created");
    },
  });

  const toggleFollow = (item: User, currentlyFollowing: boolean) => {
    // optimistic flip
    setLocalFollow((prev) => ({ ...prev, [item.id]: !currentlyFollowing }));
    followMutation.mutate(
      { id: item.id, isFollowing: currentlyFollowing },
      {
        onError: () => {
          // revert on failure
          setLocalFollow((prev) => ({ ...prev, [item.id]: currentlyFollowing }));
          Alert.alert("Couldn't update", "Please check your connection and try again.");
        },
      }
    );
  };

  const users = (data ?? []).filter(Boolean);

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <View style={styles.searchBox}>
          <Ionicons name="search" size={18} color={colors.textMuted} />
          <TextInput
            style={styles.search}
            value={search}
            onChangeText={setSearch}
            placeholder={`Search ${tab}`}
            placeholderTextColor={colors.textFaint}
            autoCapitalize="none"
            returnKeyType="search"
            onSubmitEditing={() => setSubmitted(search.trim())}
          />
          {search.length > 0 ? (
            <TouchableOpacity onPress={() => { setSearch(""); setSubmitted(""); }}>
              <Ionicons name="close-circle" size={18} color={colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <View style={{ paddingTop: 8 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <View key={i} style={styles.skelRow}>
              <Skeleton width={48} height={48} round />
              <View style={{ flex: 1, gap: 8 }}>
                <Skeleton width={"50%"} height={13} />
                <Skeleton width={"70%"} height={10} />
              </View>
              <Skeleton width={84} height={32} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(u) => u.id}
          contentContainerStyle={{ padding: 12, paddingBottom: 40 }}
          refreshing={isFetching}
          onRefresh={() => qc.invalidateQueries({ queryKey: ["connections"] })}
          ListEmptyComponent={
            <View style={styles.center}>
              <Ionicons name="people-outline" size={40} color={colors.textFaint} />
              <Text style={styles.empty}>
                {tab === "followers" ? "No followers yet." : "Not following anyone yet."}
              </Text>
            </View>
          }
          renderItem={({ item }: { item: User }) => {
            const serverFollowing = !!(item as any).isFollowing;
            const following = localFollow[item.id] ?? serverFollowing;
            const isMe = item.id === me?.id;
            return (
              <TouchableOpacity style={styles.row} activeOpacity={0.8} onPress={() => (navigation as any).navigate("UserProfile", { userId: item.id })}>
                {item.avatarUrl ? (
                  <Image source={{ uri: item.avatarUrl }} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback]}>
                    <Text style={styles.avatarText}>{initials(item.fullName)}</Text>
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>{item.fullName}</Text>
                  {item.course || item.university ? (
                    <Text style={styles.meta} numberOfLines={1}>
                      {[item.course, item.university].filter(Boolean).join(" · ")}
                    </Text>
                  ) : null}
                </View>
                {!isMe ? (
                  <TouchableOpacity
                    style={[styles.followBtn, following && styles.followingBtn]}
                    onPress={() => toggleFollow(item, following)}
                  >
                    <Text style={[styles.followText, following && styles.followingText]}>
                      {following ? "Following" : "Follow"}
                    </Text>
                  </TouchableOpacity>
                ) : null}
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
  searchWrap: { padding: 12, backgroundColor: colors.bgElevated, borderBottomWidth: 1, borderBottomColor: colors.border },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1, borderColor: colors.border },
  search: { flex: 1, fontSize: 15, color: colors.text },
  skelRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, minHeight: 240, gap: 10 },
  empty: { color: colors.textMuted, fontSize: 15 },
  row: { flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: radius.lg, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  avatar: { width: 48, height: 48, borderRadius: 24, marginRight: 12 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 16 },
  name: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  followBtn: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, marginLeft: 8 },
  followingBtn: { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  followText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  followingText: { color: colors.textMuted },
});
