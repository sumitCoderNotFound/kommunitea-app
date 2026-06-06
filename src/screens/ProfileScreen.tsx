import { useState } from "react";
import {
  View, Text, Image, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import AddProjectModal from "../components/AddProjectModal";
import { touchStreak } from "../lib/streak";
import { useAuth } from "../store/auth";
import {
  postsApi, profilesApi, communitiesApi, projectsApi, streakApi,
  type CareerAnalytics, type Achievement, type Community, type Project, type Streak,
} from "../api/services";
import { useTheme, radius } from "../theme";

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
const ROLE_LABEL: Record<string, string> = {
  student: "Student", graduate: "Graduate", professional: "Professional", recruiter: "Recruiter",
};
const CATEGORY_BANNER: Record<string, [string, string]> = {
  university: ["#5B6CFF", "#8B5CF6"], technology: ["#0EA5E9", "#6366F1"],
  startups: ["#F59E0B", "#EF4444"], default: ["#7C5CFF", "#B16CFF"],
};

type Tab = "posts" | "media" | "communities" | "projects";

export default function ProfileScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const user = useAuth((s) => s.user);
  const refreshUser = useAuth((s) => s.refreshUser);
  const navigation = useNavigation<any>();
  const qc = useQueryClient();
  const [tab, setTab] = useState<Tab>("posts");
  const [projectModal, setProjectModal] = useState(false);

  const myPostsQ = useQuery({ queryKey: ["my-posts"], queryFn: () => postsApi.list({ mine: true }), enabled: !!user });
  const analyticsQ = useQuery({ queryKey: ["analytics"], queryFn: () => profilesApi.analytics(), enabled: !!user });
  const achQ = useQuery({ queryKey: ["achievements"], queryFn: () => profilesApi.achievements(), enabled: !!user });
  const commQ = useQuery({ queryKey: ["my-communities"], queryFn: () => communitiesApi.list({ mine: true }), enabled: !!user });
  const projQ = useQuery({ queryKey: ["my-projects"], queryFn: () => projectsApi.list(), enabled: !!user });
  const streakQ = useQuery({ queryKey: ["streak"], queryFn: () => streakApi.get(), enabled: !!user });

  const uploadCover = useMutation({
    mutationFn: (image: { uri: string; name: string; type: string }) => profilesApi.uploadCover(image),
    onSuccess: async () => { await refreshUser(); },
    onError: (e) => Alert.alert("Could not upload cover", e instanceof Error ? e.message : ""),
  });

  if (!user) return null;

  const myPosts = myPostsQ.data?.results ?? [];
  const analytics = analyticsQ.data;
  const achievements = achQ.data?.achievements ?? [];
  const communities = (commQ.data ?? []) as Community[];
  const projects = (projQ.data ?? []) as Project[];
  const streak = streakQ.data;
  const role = user.userType ? ROLE_LABEL[user.userType] : null;
  const roleSub = [user.course, user.university].filter(Boolean).join(" · ") || [user.jobTitle, user.company].filter(Boolean).join(" · ");
  const mediaPosts = myPosts.filter((p) => p.imageUrl);

  const completion = (() => {
    const checks = [!!user.avatarUrl, !!user.bio, !!user.university || !!user.company, (user.skills?.length ?? 0) > 0, (user.followingCount ?? 0) > 0, !!user.coverImageUrl];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  })();

  const pickCover = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo access to set a cover."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [3, 1] });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      uploadCover.mutate({ uri: a.uri, name: a.fileName ?? `cover_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" });
    }
  };

  const refreshAll = () => {
    qc.invalidateQueries({ queryKey: ["my-posts"] });
    qc.invalidateQueries({ queryKey: ["analytics"] });
    qc.invalidateQueries({ queryKey: ["achievements"] });
    qc.invalidateQueries({ queryKey: ["my-communities"] });
    qc.invalidateQueries({ queryKey: ["my-projects"] });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 110 }}>
      {/* Cover banner */}
      <TouchableOpacity activeOpacity={0.9} onPress={pickCover} style={styles.cover}>
        {user.coverImageUrl ? (
          <Image source={{ uri: user.coverImageUrl }} style={styles.coverImg} />
        ) : (
          <LinearGradient colors={CATEGORY_BANNER.default} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.coverImg} />
        )}
        <View style={styles.coverEdit}>
          {uploadCover.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="camera" size={16} color="#fff" />}
        </View>
      </TouchableOpacity>

      {/* Header: avatar + name + badges */}
      <View style={styles.headerRow}>
        <View style={styles.avatarWrap}>
          {user.avatarUrl ? (
            <Image source={{ uri: user.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{initials(user.fullName)}</Text></View>
          )}
          <View style={styles.onlineDot} />
        </View>
        <View style={styles.headerBtns}>
          <TouchableOpacity style={styles.editBtn} onPress={() => navigation.navigate("EditProfile")}>
            <Ionicons name="create-outline" size={16} color="#fff" />
            <Text style={styles.editText}>Edit</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={() => navigation.navigate("Settings")}>
            <Ionicons name="settings-outline" size={19} color={colors.text} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.identity}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{user.fullName}</Text>
          {user.isVerified ? <Ionicons name="checkmark-circle" size={18} color={colors.primary} style={{ marginLeft: 5 }} /> : null}
        </View>
        <View style={styles.badgeRow}>
          {role ? <View style={styles.roleBadge}><Text style={styles.roleText}>{role}</Text></View> : null}
          {user.city ? (
            <View style={styles.locRow}><Ionicons name="location-outline" size={13} color={colors.textMuted} /><Text style={styles.loc}>{user.city}</Text></View>
          ) : null}
        </View>
        {roleSub ? <Text style={styles.roleSub}>{roleSub}</Text> : null}
        {user.bio ? <Text style={styles.bio}>{user.bio}</Text> : null}
      </View>

      {/* Social stats */}
      <View style={styles.statsRow}>
        <TouchableOpacity style={styles.stat} onPress={() => navigation.navigate("Connections", { userId: user.id, tab: "followers" })}>
          <Text style={styles.statNum}>{user.followersCount}</Text><Text style={styles.statLabel}>Followers</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.stat} onPress={() => navigation.navigate("Connections", { userId: user.id, tab: "following" })}>
          <Text style={styles.statNum}>{user.followingCount}</Text><Text style={styles.statLabel}>Following</Text>
        </TouchableOpacity>
        <View style={styles.stat}><Text style={styles.statNum}>{user.skills?.length ?? 0}</Text><Text style={styles.statLabel}>Skills</Text></View>
        <View style={styles.stat}><Text style={styles.statNum}>{communities.length}</Text><Text style={styles.statLabel}>Communities</Text></View>
        <View style={styles.stat}><Text style={styles.statNum}>{projects.length}</Text><Text style={styles.statLabel}>Projects</Text></View>
      </View>

      {/* Completion + streak side by side */}
      <View style={styles.dualRow}>
        <View style={[styles.miniCard, { flex: 1 }]}>
          <Text style={styles.miniLabel}>Profile</Text>
          <Text style={styles.miniBig}>{completion}%</Text>
          <View style={styles.miniTrack}><View style={[styles.miniFill, { width: `${completion}%` }]} /></View>
        </View>
        <View style={[styles.miniCard, styles.streakMini, { flex: 1 }]}>
          <View style={styles.flameRow}>
            <Ionicons name="flame" size={18} color="#F59E0B" />
            <Text style={styles.miniLabelOrange}>Streak</Text>
          </View>
          <Text style={styles.miniBig}>{streak?.currentStreak ?? 0} days</Text>
          <Text style={styles.miniSub}>Longest {streak?.longestStreak ?? 0}</Text>
        </View>
      </View>

      {/* Career analytics */}
      {analytics ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Career Analytics</Text>
          <View style={styles.analyticsGrid}>
            <Analytic colors={colors} icon="paper-plane" label="Applications" value={analytics.applications} />
            <Analytic colors={colors} icon="videocam" label="Interviews" value={analytics.interviews} />
            <Analytic colors={colors} icon="git-network" label="Referrals" value={analytics.referrals} />
            <Analytic colors={colors} icon="trophy" label="Career Score" value={analytics.careerScore} accent />
          </View>
        </View>
      ) : null}

      {/* Achievements */}
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <Text style={styles.sectionTitle}>Achievements</Text>
          <Text style={styles.sectionMeta}>{achQ.data?.earnedCount ?? 0}/{achQ.data?.total ?? 0}</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
          {achievements.map((a: Achievement) => (
            <View key={a.key} style={[styles.badge, !a.earned && styles.badgeLocked]}>
              <View style={[styles.badgeIcon, a.earned ? styles.badgeIconOn : styles.badgeIconOff]}>
                <Ionicons name={a.icon as any} size={24} color={a.earned ? "#fff" : colors.textFaint} />
              </View>
              <Text style={[styles.badgeTitle, !a.earned && { color: colors.textMuted }]} numberOfLines={1}>{a.title}</Text>
              <Text style={styles.badgeDesc} numberOfLines={2}>{a.desc}</Text>
              {!a.earned ? (
                <View style={styles.badgeTrack}><View style={[styles.badgeFill, { width: `${Math.round((a.progress / a.target) * 100)}%` }]} /></View>
              ) : (
                <View style={styles.earnedTag}><Ionicons name="checkmark" size={11} color="#fff" /><Text style={styles.earnedText}>Earned</Text></View>
              )}
            </View>
          ))}
        </ScrollView>
      </View>

      {/* Skills */}
      {user.skills?.length ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Skills</Text>
          <View style={styles.chips}>
            {user.skills.map((s) => <View key={s} style={styles.chip}><Text style={styles.chipText}>{s}</Text></View>)}
          </View>
        </View>
      ) : null}

      {/* Activity tabs */}
      <View style={styles.section}>
        <View style={styles.tabsBar}>
          {(["posts", "media", "communities", "projects"] as Tab[]).map((t) => (
            <TouchableOpacity key={t} style={[styles.tabBtn, tab === t && styles.tabBtnActive]} onPress={() => setTab(t)}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>{t[0].toUpperCase() + t.slice(1)}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {tab === "posts" ? (
          myPosts.length === 0 ? <Empty colors={colors} icon="document-text-outline" text="No posts yet. Share something from Home." /> :
          myPosts.map((p) => (
            <TouchableOpacity key={p.id} style={styles.postCard} onPress={() => navigation.navigate("FeedTab", { screen: "PostDetail", params: { id: p.id } })}>
              <Text style={styles.postBody} numberOfLines={3}>{p.body}</Text>
              <View style={styles.postMeta}>
                <Ionicons name="heart-outline" size={14} color={colors.textMuted} /><Text style={styles.postMetaText}>{p.likesCount}</Text>
                <Ionicons name="chatbubble-outline" size={13} color={colors.textMuted} style={{ marginLeft: 10 }} /><Text style={styles.postMetaText}>{p.commentsCount}</Text>
              </View>
            </TouchableOpacity>
          ))
        ) : null}

        {tab === "media" ? (
          mediaPosts.length === 0 ? <Empty colors={colors} icon="images-outline" text="No media posts yet." /> :
          <View style={styles.mediaGrid}>
            {mediaPosts.map((p) => (
              <TouchableOpacity key={p.id} onPress={() => navigation.navigate("FeedTab", { screen: "PostDetail", params: { id: p.id } })}>
                <Image source={{ uri: p.imageUrl }} style={styles.mediaThumb} />
              </TouchableOpacity>
            ))}
          </View>
        ) : null}

        {tab === "communities" ? (
          communities.length === 0 ? <Empty colors={colors} icon="people-outline" text="You haven't joined any communities. Explore them in Tribe." /> :
          communities.map((c) => (
            <View key={c.id} style={styles.listCard}>
              <View style={styles.commIcon}><Ionicons name="people" size={18} color={colors.primary} /></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.listTitle}>{c.name}</Text>
                <Text style={styles.listSub}>{c.membersCount} members · {c.category}</Text>
              </View>
            </View>
          ))
        ) : null}

        {tab === "projects" ? (
          <>
            {projects.length === 0 ? <Empty colors={colors} icon="rocket-outline" text="Showcase your work. Add your first project." /> :
              projects.map((p) => (
                <View key={p.id} style={styles.listCard}>
                  {p.coverImageUrl ? (
                    <Image source={{ uri: p.coverImageUrl }} style={styles.projCover} />
                  ) : (
                    <View style={styles.commIcon}><Ionicons name="rocket" size={18} color={colors.primary} /></View>
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.listTitle}>{p.title}</Text>
                    {p.tagline ? <Text style={styles.listSub} numberOfLines={1}>{p.tagline}</Text> :
                      p.description ? <Text style={styles.listSub} numberOfLines={2}>{p.description}</Text> : null}
                    <View style={styles.projMeta}>
                      {p.status ? <View style={styles.projBadge}><Text style={styles.projBadgeText}>{p.status.replace(/_/g, " ")}</Text></View> : null}
                      {p.lookingForCollaborators ? <View style={[styles.projBadge, styles.projHiring]}><Text style={[styles.projBadgeText, { color: colors.success }]}>Hiring</Text></View> : null}
                      {(p.techStack ?? []).slice(0, 2).map((t) => <Text key={t} style={styles.projTech}>{t}</Text>)}
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => projectsApi.remove(p.id).then(refreshAll)}>
                    <Ionicons name="close" size={18} color={colors.textFaint} />
                  </TouchableOpacity>
                </View>
              ))}
            <TouchableOpacity style={styles.addProject} onPress={() => setProjectModal(true)}>
              <Ionicons name="add" size={18} color={colors.primary} />
              <Text style={styles.addProjectText}>Add project</Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
      <AddProjectModal visible={projectModal} onClose={() => setProjectModal(false)} onSaved={() => { setProjectModal(false); touchStreak(qc, "project_added"); refreshAll(); }} />
    </ScrollView>
  );
}

function Analytic({ colors, icon, label, value, accent }: { colors: any; icon: any; label: string; value: number; accent?: boolean }) {
  const styles = makeStyles(colors);
  return (
    <View style={[styles.analyticCard, accent && { borderColor: colors.borderGlow }]}>
      <Ionicons name={icon} size={18} color={accent ? colors.accent : colors.primary} />
      <Text style={[styles.analyticVal, accent && { color: colors.accent }]}>{value}</Text>
      <Text style={styles.analyticLabel}>{label}</Text>
    </View>
  );
}

function Empty({ colors, icon, text }: { colors: any; icon: any; text: string }) {
  const styles = makeStyles(colors);
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={36} color={colors.textFaint} />
      <Text style={styles.emptyText}>{text}</Text>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  cover: { height: 150, backgroundColor: colors.cardAlt },
  coverImg: { width: "100%", height: "100%" },
  coverEdit: { position: "absolute", right: 14, bottom: 14, width: 34, height: 34, borderRadius: 17, backgroundColor: "rgba(0,0,0,0.45)", alignItems: "center", justifyContent: "center" },
  headerRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 16, marginTop: -42 },
  avatarWrap: {},
  avatar: { width: 88, height: 88, borderRadius: 44, borderWidth: 4, borderColor: colors.bg },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 30 },
  onlineDot: { position: "absolute", right: 6, bottom: 6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.success, borderWidth: 3, borderColor: colors.bg },
  headerBtns: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 6 },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  editText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  iconBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", backgroundColor: colors.card },
  identity: { paddingHorizontal: 16, marginTop: 10 },
  nameRow: { flexDirection: "row", alignItems: "center" },
  name: { fontSize: 22, fontWeight: "800", color: colors.text },
  badgeRow: { flexDirection: "row", alignItems: "center", gap: 10, marginTop: 6 },
  roleBadge: { backgroundColor: colors.primary + "1A", paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  roleText: { color: colors.primary, fontWeight: "800", fontSize: 11, letterSpacing: 0.4, textTransform: "uppercase" },
  locRow: { flexDirection: "row", alignItems: "center", gap: 3 },
  loc: { color: colors.textMuted, fontSize: 13 },
  roleSub: { color: colors.textMuted, fontSize: 13, marginTop: 6, fontWeight: "600" },
  bio: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 8 },
  statsRow: { flexDirection: "row", marginTop: 16, marginHorizontal: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingVertical: 14 },
  stat: { flex: 1, alignItems: "center" },
  statNum: { fontSize: 17, fontWeight: "800", color: colors.text },
  statLabel: { fontSize: 10, color: colors.textMuted, marginTop: 2 },
  dualRow: { flexDirection: "row", gap: 10, paddingHorizontal: 12, marginTop: 12 },
  miniCard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
  streakMini: { borderColor: "#F59E0B44" },
  miniLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "700" },
  miniLabelOrange: { fontSize: 12, color: "#F59E0B", fontWeight: "800" },
  flameRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  miniBig: { fontSize: 20, fontWeight: "800", color: colors.text, marginTop: 6 },
  miniSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  miniTrack: { height: 6, backgroundColor: colors.cardAlt, borderRadius: 999, overflow: "hidden", marginTop: 10 },
  miniFill: { height: 6, backgroundColor: colors.primary, borderRadius: 999 },
  section: { marginTop: 22 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, marginBottom: 12 },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: colors.text, paddingHorizontal: 16, marginBottom: 12 },
  sectionMeta: { fontSize: 13, color: colors.primary, fontWeight: "700", paddingRight: 0 },
  analyticsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, paddingHorizontal: 12 },
  analyticCard: { width: "47%", backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6 },
  analyticVal: { fontSize: 22, fontWeight: "800", color: colors.text },
  analyticLabel: { fontSize: 12, color: colors.textMuted },
  badge: { width: 130, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, alignItems: "center" },
  badgeLocked: { opacity: 0.85 },
  badgeIcon: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center", marginBottom: 8 },
  badgeIconOn: { backgroundColor: colors.primary },
  badgeIconOff: { backgroundColor: colors.cardAlt },
  badgeTitle: { fontSize: 13, fontWeight: "800", color: colors.text, textAlign: "center" },
  badgeDesc: { fontSize: 11, color: colors.textMuted, textAlign: "center", marginTop: 3, minHeight: 28 },
  badgeTrack: { height: 5, width: "100%", backgroundColor: colors.cardAlt, borderRadius: 999, overflow: "hidden", marginTop: 8 },
  badgeFill: { height: 5, backgroundColor: colors.primary, borderRadius: 999 },
  earnedTag: { flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: colors.success, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginTop: 8 },
  earnedText: { color: "#fff", fontSize: 10, fontWeight: "800" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, paddingHorizontal: 16 },
  chip: { backgroundColor: colors.primary + "1A", paddingHorizontal: 13, paddingVertical: 7, borderRadius: 999 },
  chipText: { fontSize: 13, color: colors.text, fontWeight: "600" },
  tabsBar: { flexDirection: "row", gap: 8, paddingHorizontal: 12, marginBottom: 14 },
  tabBtn: { flex: 1, paddingVertical: 9, borderRadius: 999, alignItems: "center", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  tabBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  tabText: { fontSize: 12, fontWeight: "700", color: colors.textMuted },
  tabTextActive: { color: "#fff" },
  postCard: { backgroundColor: colors.card, borderRadius: radius.md, padding: 14, marginBottom: 8, marginHorizontal: 12, borderWidth: 1, borderColor: colors.border },
  postBody: { fontSize: 14, color: colors.text, lineHeight: 20 },
  postMeta: { flexDirection: "row", alignItems: "center", marginTop: 10 },
  postMetaText: { fontSize: 12, color: colors.textMuted, marginLeft: 4 },
  mediaGrid: { flexDirection: "row", flexWrap: "wrap", gap: 4, paddingHorizontal: 12 },
  mediaThumb: { width: 112, height: 112, borderRadius: 8, backgroundColor: colors.cardAlt },
  listCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.md, padding: 13, marginBottom: 8, marginHorizontal: 12, borderWidth: 1, borderColor: colors.border },
  commIcon: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" },
  listTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  listSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  addProject: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginHorizontal: 12, paddingVertical: 13, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, borderStyle: "dashed" },
  addProjectText: { color: colors.primary, fontWeight: "700", fontSize: 14 },
  projCover: { width: 44, height: 44, borderRadius: 10 },
  projMeta: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6, flexWrap: "wrap" },
  projBadge: { backgroundColor: colors.cardAlt, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  projHiring: { backgroundColor: colors.success + "22" },
  projBadgeText: { fontSize: 10, fontWeight: "700", color: colors.textMuted, textTransform: "capitalize" },
  projTech: { fontSize: 10, color: colors.textFaint, fontWeight: "600" },
  empty: { alignItems: "center", gap: 10, paddingVertical: 30, paddingHorizontal: 30 },
  emptyText: { color: colors.textMuted, fontSize: 14, textAlign: "center", lineHeight: 20 },
});
