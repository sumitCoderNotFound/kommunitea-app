import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking, Image, Platform, Alert } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../store/auth";
import { schedulerApi, jobsApi, streakApi, notificationsApi, profilesApi, communitiesApi, type Overview, type Job, type Community } from "../api/services";
import { useTheme, radius } from "../theme";
import { touchStreak } from "../lib/streak";
import StoriesBar from "./StoriesBar";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
function initials(name?: string) {
  if (!name) return "?";
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}
function strength(user: ReturnType<typeof useAuth.getState>["user"]): number {
  if (!user) return 0;
  const checks = [!!user.avatarUrl, !!user.bio, !!user.university, (user.skills?.length ?? 0) > 0, (user.followingCount ?? 0) > 0, !!user.city];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}
function missingItems(user: ReturnType<typeof useAuth.getState>["user"]): string[] {
  if (!user) return [];
  const m: string[] = [];
  if (!user.avatarUrl) m.push("photo");
  if ((user.skills?.length ?? 0) === 0) m.push("skills");
  if (!user.university && !user.company) m.push("university");
  if (!user.bio) m.push("bio");
  if (!user.city) m.push("city");
  return m;
}

interface Insight { icon: any; tint: string; text: string; }
const DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"];

export default function HomeHeader() {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();
  const user = useAuth((s) => s.user);
  const firstName = user?.fullName?.split(" ")[0] ?? "there";
  const pct = strength(user);

  const overviewQ = useQuery({ queryKey: ["scheduler-overview"], queryFn: () => schedulerApi.overview() });
  const jobsQ = useQuery({ queryKey: ["jobs"], queryFn: () => jobsApi.list() });
  const streakQ = useQuery({ queryKey: ["streak"], queryFn: () => streakApi.get() });
  const unreadQ = useQuery({ queryKey: ["unread-count"], queryFn: () => notificationsApi.unreadCount() });
  const nearbyQ = useQuery({ queryKey: ["active-nearby"], queryFn: () => profilesApi.activeNearby(), refetchInterval: 30000 });
  const suggestedQ = useQuery({ queryKey: ["community-suggestions"], queryFn: () => communitiesApi.suggestions() });
  const qc = useQueryClient();

  // Jobs -> Plan: one tap Save / Apply creates a tracked application.
  const saveJob = useMutation({
    mutationFn: ({ j, status }: { j: Job; status: "saved" | "applied" }) =>
      schedulerApi.createApplication({ company: j.company, roleTitle: j.title, jobLink: j.applyUrl, source: "Referrals", status }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["applications"] });
      qc.invalidateQueries({ queryKey: ["scheduler-goals"] });
      if (v.status === "applied") touchStreak(qc, "job_saved");
    },
    onError: () => Alert.alert("Could not add", "Please try again."),
  });

  const joinMut = useMutation({
    mutationFn: (id: number) => communitiesApi.join(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["community-suggestions"] });
      qc.invalidateQueries({ queryKey: ["my-communities"] });
    },
  });

  const ov = overviewQ.data as Overview | undefined;
  const jobs = (jobsQ.data ?? []).slice(0, 5);
  const streak = streakQ.data;
  const current = streak?.currentStreak ?? 0;
  const longest = streak?.longestStreak ?? 0;
  const unread = unreadQ.data ?? 0;
  const nearby = nearbyQ.data;
  const suggested = (suggestedQ.data ?? []) as Community[];
  const missing = missingItems(user);

  const insights: Insight[] = [];
  if (ov) {
    if (ov.greetingStats.tasksRemaining > 0)
      insights.push({ icon: "flame", tint: colors.danger, text: `${ov.greetingStats.tasksRemaining} task${ov.greetingStats.tasksRemaining > 1 ? "s" : ""} to tackle` });
    if (ov.greetingStats.interviewsToday > 0)
      insights.push({ icon: "videocam", tint: colors.primary, text: `${ov.greetingStats.interviewsToday} interview${ov.greetingStats.interviewsToday > 1 ? "s" : ""} today` });
    if (ov.greetingStats.opportunitiesExpiring > 0)
      insights.push({ icon: "alarm", tint: colors.warning, text: `${ov.greetingStats.opportunitiesExpiring} closing soon` });
  }
  insights.push({ icon: "trending-up", tint: colors.accent, text: `Profile strength ${pct}%` });

  const weekDots = streak?.weekActivity ?? Array.from({ length: 7 }, () => false);

  return (
    <View>
      {/* Premium custom header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>{greeting().toUpperCase()}</Text>
          <Text style={styles.greet}>{firstName} 👋</Text>
          <Text style={styles.sub}>{user?.city || user?.university || "Welcome to your tribe"}</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity style={styles.bellBtn} onPress={() => navigation.navigate("ExploreTab")} activeOpacity={0.8}>
            <Ionicons name="search" size={20} color={colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.bellBtn} onPress={() => navigation.navigate("Notifications")} activeOpacity={0.8}>
            <Ionicons name="notifications-outline" size={21} color={colors.text} />
            {unread > 0 ? <View style={styles.bellDot}><Text style={styles.bellDotText}>{unread > 9 ? "9+" : unread}</Text></View> : null}
          </TouchableOpacity>
          <TouchableOpacity onPress={() => navigation.navigate("ProfileTab")} activeOpacity={0.8}>
            {user?.avatarUrl ? (
              <Image source={{ uri: user.avatarUrl }} style={styles.headerAvatar} />
            ) : (
              <View style={[styles.headerAvatar, styles.headerAvatarFallback]}><Text style={styles.headerAvatarText}>{initials(user?.fullName)}</Text></View>
            )}
            <View style={styles.headerOnline} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Stories */}
      <StoriesBar />

      {/* Active from your university/city */}
      {nearby && nearby.count > 0 ? (
        <TouchableOpacity activeOpacity={0.9} style={[styles.nearbyCard, styles.shadow]} onPress={() => navigation.navigate("ExploreTab")}>
          <View style={styles.nearbyAvatars}>
            {nearby.users.slice(0, 3).map((u, i) => (
              <View key={u.id} style={[styles.nearbyAvatar, { left: i * 18, zIndex: 3 - i }]}>
                {u.avatarUrl ? (
                  <Image source={{ uri: u.avatarUrl }} style={styles.nearbyAvatarImg} />
                ) : (
                  <View style={[styles.nearbyAvatarImg, styles.nearbyAvatarFallback]}><Text style={styles.nearbyAvatarText}>{initials(u.fullName)}</Text></View>
                )}
                <View style={styles.nearbyOnline} />
              </View>
            ))}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.nearbyText}>
              <Text style={styles.nearbyBold}>{nearby.count} {nearby.count === 1 ? "person" : "people"}</Text>
              {nearby.scope === "university" && nearby.where ? ` from ${nearby.where}` : nearby.scope === "city" && nearby.where ? ` in ${nearby.where}` : ""} active now
            </Text>
            <Text style={styles.nearbySub}>Tap to connect with your network</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </TouchableOpacity>
      ) : null}

      {/* AI Insights */}
      <View style={styles.aiHead}>
        <Ionicons name="sparkles" size={14} color={colors.accent} />
        <Text style={styles.aiHeadText}>AI INSIGHTS</Text>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.insightRow}>
        {insights.map((ins, i) => (
          <View key={i} style={[styles.insightCard, styles.shadow]}>
            <View style={[styles.insightIcon, { backgroundColor: ins.tint + "26" }]}>
              <Ionicons name={ins.icon} size={18} color={ins.tint} />
            </View>
            <Text style={styles.insightText} numberOfLines={2}>{ins.text}</Text>
          </View>
        ))}
      </ScrollView>

      {/* Complete profile - gradient card */}
      {pct < 100 ? (
        <TouchableOpacity activeOpacity={0.9} onPress={() => navigation.navigate("ProfileTab", { screen: "EditProfile" })} style={[styles.completeWrap, styles.shadow]}>
          <LinearGradient colors={[colors.primary, colors.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.completeCard}>
            <View style={styles.completeTop}>
              <View style={{ flex: 1 }}>
                <Text style={styles.completeTitle}>Complete your profile</Text>
                <Text style={styles.completeSub}>
                  {missing.length ? `Add ${missing.slice(0, 3).join(", ")} to get better matches` : "Unlock your full potential in the tribe"}
                </Text>
              </View>
              <View style={styles.completePctWrap}>
                <Text style={styles.completePct}>{pct}%</Text>
              </View>
            </View>
            <View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${pct}%` }]} /></View>
          </LinearGradient>
        </TouchableOpacity>
      ) : null}

      {/* Daily streak card (Duolingo-style) */}
      <View style={[styles.streakCard, styles.shadow]}>
        <View style={styles.streakLeft}>
          <LinearGradient colors={["#FFB024", "#F5860B"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.flameWrap}>
            <Ionicons name="flame" size={26} color="#fff" />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <Text style={styles.streakBig}>{current > 0 ? `${current} Day Streak` : "Start your streak today"}</Text>
            <Text style={styles.streakSub}>{current > 0 ? "Keep your career momentum alive" : "Do something on Kommunitea to begin"}</Text>
          </View>
          {longest > 0 ? (
            <View style={styles.bestPill}><Text style={styles.bestPillText}>Best {longest}</Text></View>
          ) : null}
        </View>
        <View style={styles.weekRow}>
          {weekDots.map((on, i) => (
            <View key={i} style={styles.weekCol}>
              <View style={[styles.weekDot, on && styles.weekDotOn]}>
                {on ? <Ionicons name="flame" size={12} color="#fff" /> : null}
              </View>
              <Text style={[styles.weekLabel, on && styles.weekLabelOn]}>{DAY_LABELS[i]}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Hot referrals */}
      {jobs.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Hot Referrals</Text>
            <TouchableOpacity><Text style={styles.seeAll}>See all</Text></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 12 }}>
            {jobs.map((j: Job) => (
              <TouchableOpacity key={j.id} style={[styles.referralCard, styles.shadow]} onPress={() => j.applyUrl && Linking.openURL(j.applyUrl)}>
                <View style={styles.referralTop}>
                  <View style={styles.companyBadge}><Text style={styles.companyInitial}>{j.company?.[0]?.toUpperCase() ?? "?"}</Text></View>
                  {j.visaSponsorship ? <View style={styles.visaBadge}><Text style={styles.visaText}>VISA</Text></View> : null}
                </View>
                <Text style={styles.referralCompany}>{j.company}</Text>
                <Text style={styles.referralTitle} numberOfLines={2}>{j.title}</Text>
                <Text style={styles.referralLoc}>{j.location}</Text>
                <View style={styles.jobActions}>
                  <TouchableOpacity style={styles.jobApply} onPress={() => { saveJob.mutate({ j, status: "applied" }); if (j.applyUrl) Linking.openURL(j.applyUrl); }}>
                    <Text style={styles.jobApplyText}>Apply</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.jobSave} onPress={() => saveJob.mutate({ j, status: "saved" })}>
                    <Ionicons name="bookmark-outline" size={15} color={colors.primary} />
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Communities For You */}
      {suggested.length ? (
        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <Text style={styles.sectionTitle}>Communities For You</Text>
            <TouchableOpacity onPress={() => navigation.navigate("ExploreTab")}><Text style={styles.seeAll}>See all</Text></TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingHorizontal: 14 }}>
            {suggested.slice(0, 6).map((c) => (
              <View key={c.id} style={[styles.commCard, styles.shadow]}>
                <View style={styles.commIcon}><Ionicons name="people" size={20} color={colors.primary} /></View>
                <Text style={styles.commName} numberOfLines={1}>{c.name}</Text>
                <Text style={styles.commMeta}>{c.membersCount} members</Text>
                <TouchableOpacity
                  style={[styles.commJoin, c.isMember && styles.commJoined]}
                  onPress={() => !c.isMember && joinMut.mutate(c.id)}
                  disabled={c.isMember || joinMut.isPending}
                >
                  <Text style={[styles.commJoinText, c.isMember && styles.commJoinedText]}>{c.isMember ? "Joined" : "Join"}</Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        </View>
      ) : null}

      {/* Feed heading */}
      <Text style={styles.feedHeading}>Community Feed</Text>
    </View>
  );
}

const makeStyles = (colors: any, mode: string) => StyleSheet.create({
  shadow: mode === "dark"
    ? { shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 }
    : { shadowColor: "#5B6072", shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  header: { flexDirection: "row", alignItems: "flex-start", paddingHorizontal: 18, paddingBottom: 10 },
  eyebrow: { fontSize: 11, fontWeight: "800", color: colors.primary, letterSpacing: 1.5 },
  greet: { fontSize: 26, fontWeight: "800", color: colors.text, marginTop: 3, letterSpacing: -0.5 },
  sub: { fontSize: 13, color: colors.textMuted, marginTop: 3 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  bellBtn: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  bellDot: { position: "absolute", top: -3, right: -3, minWidth: 18, height: 18, borderRadius: 9, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 2, borderColor: colors.bg },
  bellDotText: { color: "#fff", fontSize: 9, fontWeight: "800" },
  headerAvatar: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: colors.primary },
  headerAvatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  headerAvatarText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  headerOnline: { position: "absolute", right: 1, bottom: 1, width: 12, height: 12, borderRadius: 6, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.bg },
  aiHead: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 18, marginTop: 18, marginBottom: 10 },
  nearbyCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, marginHorizontal: 14, marginTop: 14 },
  nearbyAvatars: { width: 72, height: 40, justifyContent: "center" },
  nearbyAvatar: { position: "absolute", width: 36, height: 36 },
  nearbyAvatarImg: { width: 36, height: 36, borderRadius: 18, borderWidth: 2, borderColor: colors.card },
  nearbyAvatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  nearbyAvatarText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  nearbyOnline: { position: "absolute", right: 1, bottom: 1, width: 10, height: 10, borderRadius: 5, backgroundColor: colors.success, borderWidth: 2, borderColor: colors.card },
  nearbyText: { fontSize: 13.5, color: colors.text, fontWeight: "600", lineHeight: 19 },
  nearbyBold: { fontWeight: "800", color: colors.text },
  nearbySub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  commCard: { width: 150, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, alignItems: "flex-start" },
  commIcon: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  commName: { fontSize: 14, fontWeight: "800", color: colors.text },
  commMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2, marginBottom: 12 },
  commJoin: { alignSelf: "stretch", backgroundColor: colors.primary, paddingVertical: 8, borderRadius: 999, alignItems: "center" },
  commJoined: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.border },
  commJoinText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  commJoinedText: { color: colors.textMuted },
  aiHeadText: { fontSize: 11, fontWeight: "800", color: colors.accent, letterSpacing: 1.2 },
  insightRow: { paddingHorizontal: 14, gap: 10 },
  insightCard: { width: 205, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.border, flexDirection: "row", alignItems: "center", gap: 11 },
  insightIcon: { width: 40, height: 40, borderRadius: 13, alignItems: "center", justifyContent: "center" },
  insightText: { flex: 1, fontSize: 13, color: colors.text, fontWeight: "700", lineHeight: 18 },
  completeWrap: { marginHorizontal: 14, marginTop: 18, borderRadius: radius.xl, overflow: "hidden" },
  completeCard: { padding: 18, borderRadius: radius.xl },
  completeTop: { flexDirection: "row", alignItems: "center" },
  completeTitle: { fontSize: 16, fontWeight: "800", color: "#fff" },
  completeSub: { fontSize: 12.5, color: "rgba(255,255,255,0.82)", marginTop: 3 },
  completePctWrap: { width: 52, height: 52, borderRadius: 26, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  completePct: { fontSize: 16, fontWeight: "800", color: "#fff" },
  progressTrack: { height: 8, backgroundColor: "rgba(255,255,255,0.22)", borderRadius: 999, overflow: "hidden", marginTop: 14 },
  progressFill: { height: 8, backgroundColor: "#fff", borderRadius: 999 },
  streakCard: { backgroundColor: colors.card, borderRadius: radius.xl, padding: 16, marginHorizontal: 14, marginTop: 14, borderWidth: 1, borderColor: mode === "dark" ? "#F59E0B44" : "#F5C97A" },
  streakLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  flameWrap: { width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center" },
  streakBig: { fontSize: 18, fontWeight: "800", color: colors.text },
  streakSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  bestPill: { backgroundColor: colors.warning + "22", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  bestPillText: { fontSize: 11, fontWeight: "800", color: colors.warning },
  weekRow: { flexDirection: "row", justifyContent: "space-between", marginTop: 16 },
  weekCol: { alignItems: "center", flex: 1, gap: 5 },
  weekDot: { width: 30, height: 30, borderRadius: 10, backgroundColor: colors.cardAlt, alignItems: "center", justifyContent: "center" },
  weekDotOn: { backgroundColor: colors.warning },
  weekLabel: { fontSize: 10, fontWeight: "700", color: colors.textFaint },
  weekLabelOn: { color: colors.warning },
  section: { marginTop: 22 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, marginBottom: 12 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  seeAll: { fontSize: 13, color: colors.primary, fontWeight: "700" },
  referralCard: { width: 185, backgroundColor: colors.card, borderRadius: radius.lg, padding: 14, borderWidth: 1, borderColor: colors.border },
  referralTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  companyBadge: { width: 42, height: 42, borderRadius: 13, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  companyInitial: { color: "#fff", fontWeight: "800", fontSize: 18 },
  visaBadge: { backgroundColor: colors.success + "22", paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  visaText: { fontSize: 9, fontWeight: "800", color: colors.success, letterSpacing: 0.5 },
  referralCompany: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  referralTitle: { fontSize: 14, color: colors.text, fontWeight: "700", marginTop: 2, lineHeight: 19 },
  referralLoc: { fontSize: 12, color: colors.textFaint, marginTop: 6 },
  jobActions: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 10 },
  jobApply: { flex: 1, backgroundColor: colors.primary, borderRadius: 999, paddingVertical: 8, alignItems: "center" },
  jobApplyText: { color: "#fff", fontWeight: "800", fontSize: 12 },
  jobSave: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  feedHeading: { fontSize: 17, fontWeight: "800", color: colors.text, paddingHorizontal: 18, marginTop: 24, marginBottom: 6 },
});