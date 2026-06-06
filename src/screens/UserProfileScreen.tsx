import { useState } from "react";
import { View, Text, ScrollView, Image, TouchableOpacity, StyleSheet, ActivityIndicator, Share, Dimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useMutation } from "@tanstack/react-query";
import { profilesApi, postsApi, messagesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { useAppNav } from "../navigation/navHelpers";
import FollowButton from "../components/FollowButton";
import { useTheme, radius } from "../theme";
import type { User, Post } from "../types";

const ROLE_LABEL: Record<string, string> = {
  student: "Student", graduate: "Graduate", professional: "Professional",
  job_seeker: "Job Seeker", recruiter: "Recruiter", creator: "Creator", newcomer: "New to UK",
};
const W = Dimensions.get("window").width;
const initials = (n: string) => n.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

export default function UserProfileScreen({ route, navigation }: any) {
  const { userId } = route.params;
  const { colors } = useTheme();
  const s = makeStyles(colors);
  const me = useAuth((st) => st.user);
  const nav = useAppNav();
  const [tab, setTab] = useState<"posts" | "reshares" | "media" | "tagged">("posts");

  const profileQ = useQuery({ queryKey: ["profile", userId], queryFn: () => profilesApi.getById(userId) });
  const user = profileQ.data as User | undefined;

  const followState = user?.isFollowing ? "following" : (user as any)?.hasRequested ? "requested" : "none";
  const isMe = me?.id === userId;
  const locked = !!user?.isPrivate && !user?.isFollowing && !isMe;

  const postsQ = useQuery({
    queryKey: ["user-posts", userId], enabled: !!user && !locked,
    queryFn: async () => (await postsApi.list({ author: userId })).results ?? [],
  });
  const resharesQ = useQuery({
    queryKey: ["user-reshares", userId], enabled: !!user && !locked && tab === "reshares",
    queryFn: () => postsApi.reshares(userId),
  });

  const startChat = useMutation({
    mutationFn: () => messagesApi.start(userId),
    onSuccess: (c: any) => nav.openChat(c.id ?? c, user?.fullName ?? "Chat"),
  });

  const shareProfile = () => Share.share({ message: `Check out ${user?.fullName} on Kommunitea: kommunitea://user/${userId}` });

  if (profileQ.isLoading || !user) return <View style={s.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  const posts = postsQ.data ?? [];
  const media = posts.filter((p) => p.imageUrl);
  const reshares = resharesQ.data ?? [];

  const renderPostThumb = (p: Post) => (
    <TouchableOpacity key={p.id} style={s.gridItem} onPress={() => nav.openPost(p.id)}>
      {p.imageUrl ? <Image source={{ uri: p.imageUrl }} style={s.gridImg} /> :
        <View style={s.gridText}><Text style={s.gridTextBody} numberOfLines={4}>{p.body}</Text></View>}
    </TouchableOpacity>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }}>
      {/* cover */}
      {user.coverImageUrl ? <Image source={{ uri: user.coverImageUrl }} style={s.cover} /> :
        <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} style={s.cover} />}

      <View style={s.headerRow}>
        {user.avatarUrl ? <Image source={{ uri: user.avatarUrl }} style={s.avatar} /> :
          <View style={[s.avatar, s.avatarFallback]}><Text style={s.avatarText}>{initials(user.fullName)}</Text></View>}
        <View style={s.statsRow}>
          <Stat n={(user as any).postsCount ?? 0} label="Posts" colors={colors} />
          <Stat n={user.followersCount} label="Followers" onPress={() => nav.openConnections(userId, "followers")} colors={colors} />
          <Stat n={user.followingCount} label="Following" onPress={() => nav.openConnections(userId, "following")} colors={colors} />
        </View>
      </View>

      <View style={s.body}>
        <View style={s.nameRow}>
          <Text style={s.name}>{user.fullName}</Text>
          {user.isVerified ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} /> : null}
        </View>
        {user.userType ? <View style={s.badge}><Text style={s.badgeText}>{ROLE_LABEL[user.userType] ?? user.userType}</Text></View> : null}
        {user.bio ? <Text style={s.bio}>{user.bio}</Text> : null}
        {(user.university || user.company || user.city) ? (
          <View style={s.metaRow}>
            {user.university || user.company ? <Text style={s.meta}><Ionicons name="briefcase-outline" size={13} color={colors.textMuted} /> {user.university || user.company}</Text> : null}
            {user.city ? <Text style={s.meta}><Ionicons name="location-outline" size={13} color={colors.textMuted} /> {user.city}</Text> : null}
          </View>
        ) : null}

        {/* actions */}
        {!isMe ? (
          <View style={s.actions}>
            <FollowButton userId={userId} isPrivate={user.isPrivate} initial={followState as any} style={{ flex: 1 }} />
            <TouchableOpacity style={s.secondaryBtn} onPress={() => startChat.mutate()}>
              <Text style={s.secondaryText}>Message</Text>
            </TouchableOpacity>
            <TouchableOpacity style={s.iconBtn} onPress={shareProfile}><Ionicons name="share-outline" size={20} color={colors.text} /></TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity style={[s.secondaryBtn, { marginTop: 14 }]} onPress={() => navigation.goBack()}>
            <Text style={s.secondaryText}>This is you</Text>
          </TouchableOpacity>
        )}
      </View>

      {locked ? (
        <View style={s.private}>
          <Ionicons name="lock-closed" size={34} color={colors.textMuted} />
          <Text style={s.privateTitle}>This account is private</Text>
          <Text style={s.privateSub}>Follow this user to see their posts and activity.</Text>
        </View>
      ) : (
        <>
          <View style={s.tabs}>
            {(["posts", "reshares", "media", "tagged"] as const).map((t) => (
              <TouchableOpacity key={t} style={[s.tab, tab === t && s.tabOn]} onPress={() => setTab(t)}>
                <Ionicons
                  name={t === "posts" ? "grid-outline" : t === "reshares" ? "repeat-outline" : t === "media" ? "images-outline" : "pricetag-outline"}
                  size={20} color={tab === t ? colors.primary : colors.textMuted}
                />
              </TouchableOpacity>
            ))}
          </View>

          <View style={s.grid}>
            {tab === "posts" && (postsQ.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} /> :
              posts.length ? posts.map(renderPostThumb) : <Empty text="No posts yet" colors={colors} />)}
            {tab === "reshares" && (resharesQ.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} /> :
              reshares.length ? reshares.map(renderPostThumb) : <Empty text="No reshares yet" colors={colors} />)}
            {tab === "media" && (media.length ? media.map(renderPostThumb) : <Empty text="No media yet" colors={colors} />)}
            {tab === "tagged" && <Empty text="No tagged posts yet" colors={colors} />}
          </View>
        </>
      )}
    </ScrollView>
  );
}

function Stat({ n, label, onPress, colors }: any) {
  const s = makeStyles(colors);
  return (
    <TouchableOpacity style={s.stat} onPress={onPress} disabled={!onPress} activeOpacity={onPress ? 0.6 : 1}>
      <Text style={s.statNum}>{n}</Text><Text style={s.statLabel}>{label}</Text>
    </TouchableOpacity>
  );
}
function Empty({ text, colors }: any) {
  const s = makeStyles(colors);
  return <View style={s.empty}><Text style={s.emptyText}>{text}</Text></View>;
}

const makeStyles = (colors: any) => StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  cover: { width: "100%", height: 140 },
  headerRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 18, marginTop: -36 },
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: colors.bg },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 30 },
  statsRow: { flexDirection: "row", gap: 22, paddingBottom: 6 },
  stat: { alignItems: "center" },
  statNum: { fontSize: 17, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 12, color: colors.textMuted },
  body: { paddingHorizontal: 18, marginTop: 12 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  name: { fontSize: 20, fontWeight: "800", color: colors.text },
  badge: { alignSelf: "flex-start", backgroundColor: colors.primary + "22", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginTop: 6 },
  badgeText: { color: colors.primary, fontWeight: "700", fontSize: 11 },
  bio: { fontSize: 14, color: colors.text, marginTop: 10, lineHeight: 20 },
  metaRow: { flexDirection: "row", gap: 14, marginTop: 8, flexWrap: "wrap" },
  meta: { fontSize: 13, color: colors.textMuted },
  actions: { flexDirection: "row", gap: 8, marginTop: 14, alignItems: "center" },
  secondaryBtn: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: 9, alignItems: "center" },
  secondaryText: { color: colors.text, fontWeight: "800", fontSize: 14 },
  iconBtn: { width: 42, height: 40, borderRadius: radius.md, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  private: { alignItems: "center", padding: 40, gap: 8, marginTop: 10 },
  privateTitle: { fontSize: 16, fontWeight: "800", color: colors.text },
  privateSub: { fontSize: 13, color: colors.textMuted, textAlign: "center" },
  tabs: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, marginTop: 18 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabOn: { borderBottomColor: colors.primary },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridItem: { width: W / 3, height: W / 3, padding: 1 },
  gridImg: { width: "100%", height: "100%" },
  gridText: { flex: 1, backgroundColor: colors.card, padding: 8, justifyContent: "center" },
  gridTextBody: { fontSize: 11, color: colors.textMuted },
  empty: { width: "100%", alignItems: "center", paddingVertical: 40 },
  emptyText: { color: colors.textMuted, fontSize: 14 },
});
