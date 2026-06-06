import { useCallback, useState } from "react";
import { View, Text, FlatList, StyleSheet, ActivityIndicator, RefreshControl, TouchableOpacity, Pressable, Alert } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { touchStreak } from "../lib/streak";
import { postsApi, storiesApi } from "../api/services";
import PostCard from "../components/PostCard";
import HomeHeader from "../components/HomeHeader";
import { FeedSkeleton } from "../components/Skeleton";
import { useTheme, radius } from "../theme";
import type { Post, Paginated } from "../types";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { FeedStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<FeedStackParamList, "Feed">;

export default function FeedScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const [fabOpen, setFabOpen] = useState(false);

  const addStory = useMutation({
    mutationFn: (image: { uri: string; name: string; type: string }) => storiesApi.create({ image, visibility: "public" }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["stories"] }),
    onError: (e) => Alert.alert("Could not add story", e instanceof Error ? e.message : ""),
  });

  const pickStory = async () => {
    setFabOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo access to add a story."); return; }
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      addStory.mutate({ uri: a.uri, name: a.fileName ?? `story_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" });
    }
  };

  const goPlan = () => { setFabOpen(false); (navigation as any).getParent()?.navigate("SchedulerTab"); };

  const { data, isLoading, isError, error, refetch, isRefetching } = useQuery({
    queryKey: ["posts"],
    queryFn: () => postsApi.list(),
  });

  const likeMutation = useMutation({
    mutationFn: (id: string) => postsApi.toggleLike(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["posts"] }); touchStreak(qc, "like_created"); },
  });

  const renderItem = useCallback(
    ({ item }: { item: Post }) => (
      <PostCard
        post={item}
        onPress={() => navigation.navigate("PostDetail", { id: item.id })}
        onLike={() => likeMutation.mutate(item.id)}
        onAuthorPress={() => (navigation as any).navigate("UserProfile", { userId: item.author.id })}
      />
    ),
    [navigation, likeMutation]
  );

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: 12 }}>
        <FeedSkeleton />
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>
          {error instanceof Error ? error.message : "Could not load the feed."}
        </Text>
        <TouchableOpacity style={styles.retry} onPress={() => refetch()}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const posts = (data as Paginated<Post>)?.results ?? [];

  return (
    <View style={styles.container}>
      <FlatList
        data={posts}
        keyExtractor={(p) => p.id}
        renderItem={renderItem}
        contentContainerStyle={{ paddingBottom: 96 }}
        ListHeaderComponent={<HomeHeader />}
        refreshControl={
          <RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={colors.primary} />
        }
        ListEmptyComponent={
          <View style={styles.center}>
            <Text style={styles.empty}>No posts yet. Be the first to share something.</Text>
          </View>
        }
      />
      {fabOpen ? (
        <Pressable style={styles.backdrop} onPress={() => setFabOpen(false)} />
      ) : null}

      {fabOpen ? (
        <View style={[styles.fabMenu, { bottom: insets.bottom + 150 }]}>
          {[
            { icon: "create-outline", label: "Post", onPress: () => { setFabOpen(false); navigation.navigate("CreatePost"); } },
            { icon: "camera-outline", label: "Story", onPress: pickStory },
            { icon: "checkbox-outline", label: "Task", onPress: goPlan },
            { icon: "calendar-outline", label: "Event", onPress: goPlan },
          ].map((a) => (
            <TouchableOpacity key={a.label} style={styles.fabAction} onPress={a.onPress} activeOpacity={0.85}>
              <Text style={styles.fabActionLabel}>{a.label}</Text>
              <View style={styles.fabActionIcon}><Ionicons name={a.icon as any} size={20} color="#fff" /></View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      <TouchableOpacity
        style={[styles.fab, { bottom: insets.bottom + 88 }, fabOpen && styles.fabOpen]}
        onPress={() => setFabOpen((v) => !v)}
        activeOpacity={0.85}
      >
        <Ionicons name={fabOpen ? "close" : "add"} size={30} color="#fff" />
      </TouchableOpacity>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, minHeight: 300 },
  errorText: { color: colors.danger, fontSize: 15, textAlign: "center", marginBottom: 14 },
  empty: { color: colors.textMuted, fontSize: 15, textAlign: "center" },
  retry: { backgroundColor: colors.primary, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.md },
  retryText: { color: "#fff", fontWeight: "700" },
  fab: {
    position: "absolute", right: 20,
    width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primary,
    alignItems: "center", justifyContent: "center",
    shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10,
  },
  fabOpen: { backgroundColor: colors.primaryDark },
  fabText: { color: "#fff", fontSize: 30, fontWeight: "700", marginTop: -2 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  fabMenu: { position: "absolute", right: 20, alignItems: "flex-end", gap: 12 },
  fabAction: { flexDirection: "row", alignItems: "center", gap: 12 },
  fabActionLabel: { color: "#fff", fontWeight: "700", fontSize: 14, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: "hidden" },
  fabActionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", shadowColor: colors.primary, shadowOpacity: 0.4, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8 },
});
