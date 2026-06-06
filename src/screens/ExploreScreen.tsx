import { useState, useEffect } from "react";
import {
  View, Text, TextInput, Image, TouchableOpacity, StyleSheet, ActivityIndicator, ScrollView, Pressable, Alert, Modal,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesApi, messagesApi, communitiesApi, postsApi, type Community, type ActiveNearby } from "../api/services";
import { useNavigation } from "@react-navigation/native";
import { useAuth } from "../store/auth";
import { useTheme, radius } from "../theme";
import { touchStreak } from "../lib/streak";
import { useToast } from "../components/Toast";
import type { User, Post, Paginated, PostCategory } from "../types";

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
const CAT_LABEL: Record<string, string> = {
  jobs: "Jobs", internships: "Internships", accommodation: "Housing", visa_psw: "Visa",
  university_life: "University", events: "Events", tech: "Tech", collaboration: "Collab", success_stories: "Success",
};
const FILTERS = [
  { label: "All", q: "" }, { label: "Universities", q: "university" }, { label: "Technology", q: "tech" },
  { label: "Jobs", q: "job" }, { label: "Startups", q: "startup" }, { label: "Housing", q: "housing" }, { label: "Events", q: "event" },
];
const CIRCLE_COLORS = ["#7C5CFF", "#0EA5E9", "#F59E0B", "#34D399", "#FF6B81"];

export default function ExploreScreen() {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const { showToast } = useToast();
  const navigation = useNavigation<any>();
  const me = useAuth((s) => s.user);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  // Debounce: search 350ms after the user stops typing (no need to press enter).
  useEffect(() => {
    const t = setTimeout(() => setSubmitted(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);
  const [activeFilter, setActiveFilter] = useState("All");
  const [fabOpen, setFabOpen] = useState(false);
  const [commModal, setCommModal] = useState(false);

  const peopleQ = useQuery({ queryKey: ["profiles", submitted], queryFn: () => profilesApi.list(submitted ? { search: submitted } : {}) });
  const myCommQ = useQuery({ queryKey: ["my-communities"], queryFn: () => communitiesApi.list({ mine: true }) });
  const suggestQ = useQuery({ queryKey: ["community-suggestions"], queryFn: () => communitiesApi.suggestions() });
  const nearbyQ = useQuery({ queryKey: ["active-nearby"], queryFn: () => profilesApi.activeNearby() });
  const postsQ = useQuery({ queryKey: ["posts"], queryFn: () => postsApi.list() });

  const follow = useMutation({
    mutationFn: ({ id, isFollowing }: { id: string; isFollowing?: boolean }) => isFollowing ? profilesApi.unfollow(id) : profilesApi.follow(id),
    onSuccess: (_d, v) => { qc.invalidateQueries({ queryKey: ["profiles"] }); if (!v.isFollowing) touchStreak(qc, "follow_created"); },
  });
  const joinComm = useMutation({
    mutationFn: (id: number) => communitiesApi.join(id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["community-suggestions"] }); qc.invalidateQueries({ queryKey: ["my-communities"] }); touchStreak(qc, "community_joined"); showToast("Joined community"); },
  });
  const createComm = useMutation({
    mutationFn: (payload: { name: string; description?: string; category?: string }) => communitiesApi.create(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["my-communities"] });
      qc.invalidateQueries({ queryKey: ["community-suggestions"] });
      setCommModal(false);
      showToast("Community created");
    },
    onError: (e) => Alert.alert("Could not create", e instanceof Error ? e.message : "Please try again."),
  });
  const startChat = useMutation({
    mutationFn: (userId: string) => messagesApi.start(userId),
    onSuccess: (c) => { qc.invalidateQueries({ queryKey: ["conversations"] }); navigation.navigate("ChatTab", { screen: "ChatThread", params: { conversationId: c.id, title: c.otherUser?.fullName ?? "Chat" } }); },
    onError: (e) => Alert.alert("Could not open chat", e instanceof Error ? e.message : "Please try again."),
  });

  const people = (peopleQ.data?.results ?? []).filter((u) => u.id !== me?.id);
  const myComms = (myCommQ.data ?? []) as Community[];
  const suggested = (suggestQ.data ?? []) as Community[];
  const nearby = nearbyQ.data as ActiveNearby | undefined;
  const posts = ((postsQ.data as Paginated<Post>)?.results ?? []);
  const searching = submitted.length > 0;

  // circles = joined communities (fallback mock labels)
  const circles = myComms.length
    ? myComms.slice(0, 4).map((c, i) => ({ name: c.name, color: CIRCLE_COLORS[i % CIRCLE_COLORS.length], online: true }))
    : [{ name: "Northumbria", color: CIRCLE_COLORS[0], online: true }, { name: "Tech NCL", color: CIRCLE_COLORS[1], online: true }, { name: "Jobs UK", color: CIRCLE_COLORS[2], online: false }];

  const onFilter = (f: typeof FILTERS[number]) => { setActiveFilter(f.label); setQuery(f.q); setSubmitted(f.q); };

  const PersonCard = ({ item, horizontal }: { item: User; horizontal?: boolean }) => {
    const following = (item as any).isFollowing;
    return (
      <View style={[horizontal ? styles.personCardH : styles.personCard, styles.shadow]}>
        <View style={horizontal ? { alignItems: "center" } : { flexDirection: "row", alignItems: "center", flex: 1 }}>
          {item.avatarUrl ? <Image source={{ uri: item.avatarUrl }} style={styles.avatar} /> : <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{initials(item.fullName)}</Text></View>}
          <View style={horizontal ? { alignItems: "center", marginTop: 8 } : { flex: 1, marginLeft: 12 }}>
            <Text style={styles.personName} numberOfLines={1}>{item.fullName}</Text>
            <Text style={styles.personMeta} numberOfLines={1}>{item.course || item.company || "Member"}</Text>
            {item.university ? <Text style={styles.personSub} numberOfLines={1}>{item.university}</Text> : null}
          </View>
        </View>
        {item.skills?.length && !horizontal ? (
          <View style={styles.skillRow}>{item.skills.slice(0, 2).map((s) => <View key={s} style={styles.skillPill}><Text style={styles.skillText}>{s}</Text></View>)}</View>
        ) : null}
        <View style={horizontal ? styles.personBtnsH : styles.personBtns}>
          <TouchableOpacity style={[styles.followBtn, following && styles.followingBtn]} onPress={() => follow.mutate({ id: item.id, isFollowing: following })}>
            <Text style={[styles.followText, following && styles.followingText]}>{following ? "Following" : "Follow"}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.msgBtn} onPress={() => startChat.mutate(item.id)}><Ionicons name="chatbubble-outline" size={15} color={colors.primary} /></TouchableOpacity>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 130 }}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Text style={styles.title}>Find your tribe</Text>
          <Text style={styles.subtitle}>Connect with students, professionals and communities</Text>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              style={styles.search} value={query} onChangeText={setQuery}
              placeholder="Search people, universities, skills..." placeholderTextColor={colors.textFaint}
              autoCapitalize="none" returnKeyType="search"
              onSubmitEditing={() => { setActiveFilter(""); setSubmitted(query.trim()); }}
            />
            {query.length > 0 ? <TouchableOpacity onPress={() => { setQuery(""); setSubmitted(""); setActiveFilter("All"); }}><Ionicons name="close-circle" size={18} color={colors.textMuted} /></TouchableOpacity> : null}
          </View>
        </View>

        {/* Active Circles */}
        {!searching ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.circleRow}>
            <View style={styles.circleItem}>
              <View style={styles.circleAddRing}><Ionicons name="add" size={26} color={colors.primary} /></View>
              <Text style={styles.circleLabel}>Your Circle</Text>
            </View>
            {circles.map((c, i) => (
              <TouchableOpacity key={i} style={styles.circleItem}>
                <View style={[styles.circleRing, { borderColor: c.online ? c.color : colors.border }]}>
                  <View style={[styles.circleInner, { backgroundColor: c.color + "33" }]}><Ionicons name="people" size={22} color={c.color} /></View>
                  {c.online ? <View style={[styles.circleDot, { backgroundColor: colors.success }]} /> : null}
                </View>
                <Text style={styles.circleLabel} numberOfLines={1}>{c.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {/* Category chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
          {FILTERS.map((f) => {
            const active = activeFilter === f.label;
            return active ? (
              <TouchableOpacity key={f.label} onPress={() => onFilter(f)}>
                <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.chipActive}><Text style={styles.chipTextActive}>{f.label}</Text></LinearGradient>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity key={f.label} style={styles.chip} onPress={() => onFilter(f)}><Text style={styles.chipText}>{f.label}</Text></TouchableOpacity>
            );
          })}
        </ScrollView>

        {searching ? (
          /* SEARCH RESULTS */
          <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
            <Text style={styles.sectionTitle}>Results for "{submitted}"</Text>
            {peopleQ.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 20 }} /> :
              people.length === 0 ? <Text style={styles.empty}>No members found. Try a different search.</Text> :
              people.map((u) => <View key={u.id} style={{ marginTop: 10 }}><PersonCard item={u} /></View>)}
          </View>
        ) : (
          <>
            {/* Your Communities */}
            {myComms.length ? (
              <Section title="Your Communities" onSeeAll={() => {}} colors={colors} styles={styles}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                  {myComms.map((c) => (
                    <View key={c.id} style={[styles.myCommCard, styles.shadow]}>
                      <View style={styles.myCommIcon}><Ionicons name="people" size={18} color={colors.primary} /></View>
                      <Text style={styles.myCommName} numberOfLines={1}>{c.name}</Text>
                      <View style={styles.myCommMetaRow}>
                        <View style={styles.activeDot} />
                        <Text style={styles.myCommMeta}>{c.membersCount} members</Text>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              </Section>
            ) : null}

            {/* People to Follow */}
            <Section title="People to follow" colors={colors} styles={styles}>
              {peopleQ.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginLeft: 16 }} /> : (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                  {people.slice(0, 8).map((u) => <PersonCard key={u.id} item={u} horizontal />)}
                </ScrollView>
              )}
            </Section>

            {/* Trending Now */}
            {suggested.length ? (
              <Section title="Trending now" colors={colors} styles={styles}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
                  {suggested.slice(0, 6).map((c, i) => (
                    <View key={c.id} style={[styles.trendCard, styles.shadow]}>
                      <View style={styles.trendTop}>
                        <View style={styles.trendBadge}><Text style={styles.trendBadgeText}>{c.category || "Community"}</Text></View>
                        <View style={styles.trendActivity}><Ionicons name="flame" size={11} color={colors.warning} /><Text style={styles.trendActivityText}>{70 + ((i * 7) % 28)}%</Text></View>
                      </View>
                      <Text style={styles.trendName} numberOfLines={1}>{c.name}</Text>
                      <Text style={styles.trendDesc} numberOfLines={2}>{c.description || "An active community on Kommunitea."}</Text>
                      <Text style={styles.trendMembers}>{c.membersCount} members</Text>
                      <TouchableOpacity style={[styles.joinBtn, c.isMember && styles.joinedBtn]} onPress={() => !c.isMember && joinComm.mutate(c.id)} disabled={c.isMember}>
                        <Text style={[styles.joinText, c.isMember && styles.joinedText]}>{c.isMember ? "Joined" : "Join Tribe"}</Text>
                      </TouchableOpacity>
                    </View>
                  ))}
                </ScrollView>
              </Section>
            ) : null}

            {/* Popular Discussions */}
            {posts.length ? (
              <Section title="Popular discussions" colors={colors} styles={styles}>
                <View style={{ paddingHorizontal: 16, gap: 10 }}>
                  {posts.slice(0, 4).map((p) => (
                    <TouchableOpacity key={p.id} style={[styles.discCard, styles.shadow]} onPress={() => navigation.navigate("FeedTab", { screen: "PostDetail", params: { id: p.id } })}>
                      <View style={styles.discTop}>
                        <View style={styles.discBadge}><Text style={styles.discBadgeText}>{CAT_LABEL[p.category] ?? "Discussion"}</Text></View>
                        <Text style={styles.discTime}>{timeAgo(p.createdAt)}</Text>
                      </View>
                      <Text style={styles.discTitle} numberOfLines={2}>{p.body}</Text>
                      <View style={styles.discFoot}>
                        {p.author.avatarUrl ? <Image source={{ uri: p.author.avatarUrl }} style={styles.discAvatar} /> : <View style={[styles.discAvatar, styles.avatarFallback]}><Text style={styles.discAvatarText}>{initials(p.author.fullName)}</Text></View>}
                        <Text style={styles.discBy}>{p.author.fullName.split(" ")[0]}</Text>
                        <View style={{ flex: 1 }} />
                        <Ionicons name="chatbubble-outline" size={14} color={colors.textMuted} />
                        <Text style={styles.discComments}>{p.commentsCount}</Text>
                      </View>
                    </TouchableOpacity>
                  ))}
                </View>
              </Section>
            ) : null}

            {/* From your university */}
            {nearby && nearby.users.length ? (
              <Section title={nearby.where ? `From ${nearby.where}` : "From your university"} colors={colors} styles={styles}>
                <View style={{ paddingHorizontal: 16, gap: 10 }}>
                  {nearby.users.slice(0, 4).map((u) => <PersonCard key={u.id} item={u as unknown as User} />)}
                </View>
              </Section>
            ) : null}
          </>
        )}
      </ScrollView>

      {/* FAB menu */}
      {fabOpen ? <Pressable style={styles.backdrop} onPress={() => setFabOpen(false)} /> : null}
      {fabOpen ? (
        <View style={[styles.fabMenu, { bottom: insets.bottom + 150 }]}>
          {[
            { icon: "people-outline", label: "Create community", action: () => setCommModal(true) },
            { icon: "chatbubbles-outline", label: "Start discussion", action: () => navigation.navigate("FeedTab", { screen: "CreatePost" }) },
          ].map((a) => (
            <TouchableOpacity key={a.label} style={styles.fabAction} onPress={() => { setFabOpen(false); a.action(); }} activeOpacity={0.85}>
              <Text style={styles.fabActionLabel}>{a.label}</Text>
              <View style={styles.fabActionIcon}><Ionicons name={a.icon as any} size={20} color="#fff" /></View>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
      <TouchableOpacity style={[styles.fab, { bottom: insets.bottom + 96 }]} activeOpacity={0.85} onPress={() => setFabOpen((v) => !v)}>
        <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} style={styles.fabGrad}><Ionicons name={fabOpen ? "close" : "add"} size={30} color="#fff" /></LinearGradient>
      </TouchableOpacity>
      <CreateCommunityModal visible={commModal} onClose={() => setCommModal(false)} colors={colors} saving={createComm.isPending}
        onCreate={(p: { name: string; description?: string; category?: string }) => createComm.mutate(p)} />
    </View>
  );
}

function CreateCommunityModal({ visible, onClose, colors, onCreate, saving }: any) {
  const s = ccStyles(colors);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [category, setCategory] = useState("university");
  const CATS = [
    { key: "university", label: "University" }, { key: "housing", label: "Housing" },
    { key: "jobs", label: "Jobs" }, { key: "technology", label: "Technology" },
    { key: "events", label: "Events" }, { key: "other", label: "Other" },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <Text style={s.title}>Create community</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} placeholder="Community name *" placeholderTextColor={colors.textFaint} />
        <TextInput style={[s.input, s.textarea]} value={desc} onChangeText={setDesc} placeholder="What's it about?" placeholderTextColor={colors.textFaint} multiline />
        <Text style={s.lbl}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {CATS.map((c) => (
            <TouchableOpacity key={c.key} onPress={() => setCategory(c.key)} style={[s.chip, category === c.key && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Text style={[s.chipText, category === c.key && { color: "#fff" }]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity style={[s.btn, (!name.trim() || saving) && { opacity: 0.5 }]} disabled={!name.trim() || saving} onPress={() => onCreate({ name: name.trim(), description: desc.trim(), category })}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Create</Text>}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const ccStyles = (colors: any) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  title: { fontSize: 18, fontWeight: "800", color: colors.text, marginBottom: 14 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, marginBottom: 10 },
  textarea: { minHeight: 70, textAlignVertical: "top" },
  lbl: { fontSize: 12, fontWeight: "800", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 6, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  btn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center", marginTop: 18 },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});

function Section({ title, onSeeAll, colors, styles, children }: any) {
  return (
    <View style={{ marginTop: 22 }}>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {onSeeAll ? <TouchableOpacity onPress={onSeeAll}><Text style={styles.seeAll}>View all</Text></TouchableOpacity> : null}
      </View>
      {children}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"], mode: string) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  shadow: mode === "dark" ? { shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 } : { shadowColor: "#5B6072", shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  header: { paddingHorizontal: 18, paddingBottom: 6 },
  title: { fontSize: 26, fontWeight: "800", color: colors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 13, color: colors.textMuted, marginTop: 4 },
  searchBox: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: colors.card, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 11, borderWidth: 1, borderColor: colors.border, marginTop: 14 },
  search: { flex: 1, fontSize: 15, color: colors.text },
  circleRow: { paddingHorizontal: 14, paddingTop: 16, gap: 14 },
  circleItem: { alignItems: "center", width: 68 },
  circleAddRing: { width: 60, height: 60, borderRadius: 30, borderWidth: 2, borderStyle: "dashed", borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  circleRing: { width: 60, height: 60, borderRadius: 30, borderWidth: 2.5, alignItems: "center", justifyContent: "center" },
  circleInner: { width: 50, height: 50, borderRadius: 25, alignItems: "center", justifyContent: "center" },
  circleDot: { position: "absolute", right: 2, bottom: 2, width: 13, height: 13, borderRadius: 6.5, borderWidth: 2, borderColor: colors.bg },
  circleLabel: { fontSize: 11, color: colors.text, marginTop: 6, fontWeight: "600" },
  chipRow: { paddingHorizontal: 14, paddingTop: 16, gap: 8 },
  chip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipActive: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999 },
  chipText: { fontSize: 13, color: colors.textMuted, fontWeight: "700" },
  chipTextActive: { fontSize: 13, color: "#fff", fontWeight: "700" },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  seeAll: { fontSize: 13, color: colors.primary, fontWeight: "700" },
  hRow: { paddingHorizontal: 16, gap: 12 },
  myCommCard: { width: 150, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
  myCommIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  myCommName: { fontSize: 14, fontWeight: "800", color: colors.text },
  myCommMetaRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  activeDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: colors.success },
  myCommMeta: { fontSize: 12, color: colors.textMuted },
  personCard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
  personCardH: { width: 170, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, alignItems: "center" },
  avatar: { width: 54, height: 54, borderRadius: 27 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 18 },
  personName: { fontSize: 15, fontWeight: "700", color: colors.text, textAlign: "center" },
  personMeta: { fontSize: 12.5, color: colors.textMuted, marginTop: 1 },
  personSub: { fontSize: 11.5, color: colors.textFaint, marginTop: 1 },
  skillRow: { flexDirection: "row", gap: 6, marginTop: 10, flexWrap: "wrap" },
  skillPill: { backgroundColor: colors.glass, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  skillText: { fontSize: 10, color: colors.textMuted, fontWeight: "600" },
  personBtns: { flexDirection: "row", gap: 8, marginTop: 12, alignItems: "center" },
  personBtnsH: { flexDirection: "row", gap: 8, marginTop: 12, alignItems: "center", justifyContent: "center" },
  followBtn: { flex: 1, backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 9, borderRadius: 999, alignItems: "center" },
  followingBtn: { backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  followText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  followingText: { color: colors.textMuted },
  msgBtn: { width: 38, height: 38, borderRadius: 19, borderWidth: 1, borderColor: colors.primary, alignItems: "center", justifyContent: "center" },
  trendCard: { width: 250, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16 },
  trendTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  trendBadge: { backgroundColor: colors.primary + "22", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  trendBadgeText: { fontSize: 10, fontWeight: "800", color: colors.primary, textTransform: "capitalize" },
  trendActivity: { flexDirection: "row", alignItems: "center", gap: 3 },
  trendActivityText: { fontSize: 11, fontWeight: "800", color: colors.warning },
  trendName: { fontSize: 16, fontWeight: "800", color: colors.text },
  trendDesc: { fontSize: 12.5, color: colors.textMuted, marginTop: 5, lineHeight: 18, minHeight: 36 },
  trendMembers: { fontSize: 12, color: colors.textFaint, marginTop: 8, marginBottom: 12 },
  joinBtn: { backgroundColor: colors.primary, paddingVertical: 11, borderRadius: 999, alignItems: "center" },
  joinedBtn: { backgroundColor: "transparent", borderWidth: 1, borderColor: colors.border },
  joinText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  joinedText: { color: colors.textMuted },
  discCard: { backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
  discTop: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  discBadge: { backgroundColor: colors.accent + "1A", paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999 },
  discBadgeText: { fontSize: 10, fontWeight: "800", color: colors.accent },
  discTime: { fontSize: 11, color: colors.textFaint },
  discTitle: { fontSize: 14.5, fontWeight: "700", color: colors.text, lineHeight: 20 },
  discFoot: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 12 },
  discAvatar: { width: 24, height: 24, borderRadius: 12 },
  discAvatarText: { color: "#fff", fontWeight: "700", fontSize: 9 },
  discBy: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  discComments: { fontSize: 12, color: colors.textMuted, marginLeft: 3 },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: "center", paddingVertical: 24 },
  backdrop: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  fabMenu: { position: "absolute", right: 20, alignItems: "flex-end", gap: 12 },
  fabAction: { flexDirection: "row", alignItems: "center", gap: 12 },
  fabActionLabel: { color: "#fff", fontWeight: "700", fontSize: 14, backgroundColor: "rgba(0,0,0,0.55)", paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, overflow: "hidden" },
  fabActionIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  fab: { position: "absolute", right: 20, width: 58, height: 58, borderRadius: 29, overflow: "hidden", shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  fabGrad: { flex: 1, alignItems: "center", justifyContent: "center" },
});
