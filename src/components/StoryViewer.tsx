import { useState, useEffect, useRef } from "react";
import {
  View, Text, Image, TouchableOpacity, StyleSheet, Modal, Animated,
  TextInput, KeyboardAvoidingView, Platform, Alert, Dimensions, ActivityIndicator, FlatList,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useMutation, useQuery } from "@tanstack/react-query";
import { storiesApi, profilesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { useTheme } from "../theme";
import type { Story, User } from "../types";

const { width } = Dimensions.get("window");
const DURATION = 5000;

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}
function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

interface Props {
  stories: Story[];     // one author's stories
  startIndex: number;
  onClose: () => void;
}

export default function StoryViewer({ stories, startIndex, onClose }: Props) {
  const { colors } = useTheme();
  const me = useAuth((s) => s.user);
  const [index, setIndex] = useState(startIndex);
  const [reply, setReply] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;
  const progressVal = useRef(0);
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  const story = stories[index];
  const isMine = me && story && story.author.id === me.id;
  const [liked, setLiked] = useState(!!story?.isLiked);

  const likeM = useMutation({ mutationFn: (id: string) => storiesApi.like(id) });
  const viewM = useMutation({ mutationFn: (id: string) => storiesApi.view(id) });
  const replyM = useMutation({
    mutationFn: ({ id, body }: { id: string; body: string }) => storiesApi.reply(id, body),
    onSuccess: () => { setReply(""); Alert.alert("Sent", "Your reply was sent as a message."); },
    onError: (e) => Alert.alert("Could not send", e instanceof Error ? e.message : ""),
  });

  // Reset + mark viewed when the story changes
  useEffect(() => {
    if (!story) return;
    setLiked(!!story.isLiked);
    viewM.mutate(story.id);
    progress.setValue(0);
    progressVal.current = 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, story?.id]);

  // Track the current progress value so we can resume after a pause
  useEffect(() => {
    const id = progress.addListener(({ value }) => { progressVal.current = value; });
    return () => progress.removeListener(id);
  }, [progress]);

  // Run / pause the auto-advance timer. Pauses while the user is typing a reply.
  useEffect(() => {
    if (!story || paused) { anim.current?.stop(); return; }
    const remaining = DURATION * (1 - progressVal.current);
    anim.current = Animated.timing(progress, { toValue: 1, duration: Math.max(remaining, 0), useNativeDriver: false });
    anim.current.start(({ finished }) => { if (finished) next(); });
    return () => anim.current?.stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, story?.id, paused]);

  const next = () => {
    if (index < stories.length - 1) setIndex((i) => i + 1);
    else onClose();
  };
  const prev = () => { if (index > 0) setIndex((i) => i - 1); };

  const toggleLike = () => {
    if (isMine || !story) return;
    setLiked((v) => !v);
    likeM.mutate(story.id);
  };

  const canShare = story && story.visibility !== "private";

  if (!story) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.root}>
        {/* progress bars */}
        <View style={styles.progressRow}>
          {stories.map((_, i) => (
            <View key={i} style={styles.progressTrack}>
              <Animated.View
                style={[
                  styles.progressFill,
                  {
                    width: i < index ? "100%" : i > index ? "0%" :
                      progress.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }),
                  },
                ]}
              />
            </View>
          ))}
        </View>

        {/* header */}
        <View style={styles.header}>
          {story.author.avatarUrl ? (
            <Image source={{ uri: story.author.avatarUrl }} style={styles.hAvatar} />
          ) : (
            <View style={[styles.hAvatar, styles.hAvatarFallback]}>
              <Text style={styles.hAvatarText}>{initials(story.author.fullName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.hName}>{story.author.fullName}</Text>
            <Text style={styles.hTime}>{timeAgo(story.createdAt)}{story.visibility && story.visibility !== "public" ? ` · ${story.visibility}` : ""}</Text>
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* image + tap zones */}
        <View style={styles.imageWrap}>
          <Image source={{ uri: story.imageUrl }} style={styles.image} resizeMode="contain" />
          <TouchableOpacity style={styles.zoneLeft} activeOpacity={1} onPress={prev} />
          <TouchableOpacity style={styles.zoneRight} activeOpacity={1} onPress={next} />
        </View>

        {story.caption ? <Text style={styles.caption}>{story.caption}</Text> : null}

        {/* bottom actions */}
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          {isMine ? (
            <View style={styles.ownerBar}>
              <Ionicons name="eye-outline" size={18} color="#fff" />
              <Text style={styles.ownerText}>{story.viewsCount ?? 0} views · {story.likesCount ?? 0} likes</Text>
            </View>
          ) : (
            <View style={styles.actionBar}>
              <TextInput
                style={styles.replyInput}
                value={reply}
                onChangeText={setReply}
                placeholder={`Reply to ${story.author.fullName.split(" ")[0]}...`}
                placeholderTextColor="rgba(255,255,255,0.6)"
                onFocus={() => setPaused(true)}
                onBlur={() => setPaused(false)}
                onSubmitEditing={() => reply.trim() && replyM.mutate({ id: story.id, body: reply.trim() })}
                returnKeyType="send"
              />
              <TouchableOpacity onPress={toggleLike} style={styles.actionIcon}>
                <Ionicons name={liked ? "heart" : "heart-outline"} size={28} color={liked ? "#FF6B81" : "#fff"} />
              </TouchableOpacity>
              {canShare ? (
                <TouchableOpacity onPress={() => setShareOpen(true)} style={styles.actionIcon}>
                  <Ionicons name="paper-plane-outline" size={26} color="#fff" />
                </TouchableOpacity>
              ) : null}
            </View>
          )}
        </KeyboardAvoidingView>

        {shareOpen ? (
          <ShareSheet storyId={story.id} onClose={() => setShareOpen(false)} />
        ) : null}
      </View>
    </Modal>
  );
}

// Sheet to pick people (from who you follow) and share the story to them.
function ShareSheet({ storyId, onClose }: { storyId: string; onClose: () => void }) {
  const me = useAuth((s) => s.user);
  const [selected, setSelected] = useState<string[]>([]);
  const { data, isLoading } = useQuery({
    queryKey: ["share-targets", me?.id],
    queryFn: () => profilesApi.following(me!.id),
    enabled: !!me,
  });
  const shareM = useMutation({
    mutationFn: () => storiesApi.share(storyId, selected),
    onSuccess: (r) => { Alert.alert("Shared", r.detail); onClose(); },
    onError: (e) => Alert.alert("Could not share", e instanceof Error ? e.message : ""),
  });
  const people = data ?? [];
  const toggle = (id: string) => setSelected((s) => s.includes(id) ? s.filter((x) => x !== id) : [...s, id]);

  return (
    <View style={styles.shareOverlay}>
      <View style={styles.shareSheet}>
        <View style={styles.shareHead}>
          <Text style={styles.shareTitle}>Share story</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color="#fff" /></TouchableOpacity>
        </View>
        {isLoading ? (
          <ActivityIndicator color="#fff" style={{ marginVertical: 20 }} />
        ) : people.length === 0 ? (
          <Text style={styles.shareEmpty}>Follow people to share stories with them.</Text>
        ) : (
          <FlatList
            data={people}
            keyExtractor={(u) => u.id}
            style={{ maxHeight: 320 }}
            renderItem={({ item }: { item: User }) => {
              const on = selected.includes(item.id);
              return (
                <TouchableOpacity style={styles.shareRow} onPress={() => toggle(item.id)}>
                  <View style={styles.shareAvatar}><Text style={styles.shareAvatarText}>{initials(item.fullName)}</Text></View>
                  <Text style={styles.shareName}>{item.fullName}</Text>
                  <Ionicons name={on ? "checkmark-circle" : "ellipse-outline"} size={22} color={on ? "#7C5CFF" : "rgba(255,255,255,0.5)"} />
                </TouchableOpacity>
              );
            }}
          />
        )}
        <TouchableOpacity
          style={[styles.shareBtn, (!selected.length || shareM.isPending) && { opacity: 0.5 }]}
          onPress={() => selected.length && shareM.mutate()}
          disabled={!selected.length || shareM.isPending}
        >
          {shareM.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.shareBtnText}>Send to {selected.length || ""}</Text>}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  progressRow: { flexDirection: "row", gap: 4, paddingHorizontal: 10, paddingTop: 52 },
  progressTrack: { flex: 1, height: 3, backgroundColor: "rgba(255,255,255,0.3)", borderRadius: 2, overflow: "hidden" },
  progressFill: { height: 3, backgroundColor: "#fff" },
  header: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  hAvatar: { width: 36, height: 36, borderRadius: 18 },
  hAvatarFallback: { backgroundColor: "#7C5CFF", alignItems: "center", justifyContent: "center" },
  hAvatarText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  hName: { color: "#fff", fontWeight: "700", fontSize: 15 },
  hTime: { color: "rgba(255,255,255,0.7)", fontSize: 12, textTransform: "capitalize" },
  imageWrap: { flex: 1, position: "relative" },
  image: { width: "100%", height: "100%" },
  zoneLeft: { position: "absolute", left: 0, top: 0, bottom: 0, width: width * 0.35 },
  zoneRight: { position: "absolute", right: 0, top: 0, bottom: 0, width: width * 0.65 },
  caption: { color: "#fff", fontSize: 15, textAlign: "center", paddingHorizontal: 20, paddingBottom: 8 },
  actionBar: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 14 },
  replyInput: { flex: 1, borderWidth: 1, borderColor: "rgba(255,255,255,0.4)", borderRadius: 24, paddingHorizontal: 16, paddingVertical: 10, color: "#fff", fontSize: 15 },
  actionIcon: { padding: 4 },
  ownerBar: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 18 },
  ownerText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  shareOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  shareSheet: { backgroundColor: "#16182B", borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 18, paddingBottom: 30 },
  shareHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
  shareTitle: { color: "#fff", fontSize: 17, fontWeight: "800" },
  shareEmpty: { color: "rgba(255,255,255,0.7)", textAlign: "center", paddingVertical: 20 },
  shareRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  shareAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: "#7C5CFF", alignItems: "center", justifyContent: "center" },
  shareAvatarText: { color: "#fff", fontWeight: "700" },
  shareName: { flex: 1, color: "#fff", fontSize: 15, fontWeight: "600" },
  shareBtn: { backgroundColor: "#7C5CFF", borderRadius: 14, paddingVertical: 14, alignItems: "center", marginTop: 14 },
  shareBtnText: { color: "#fff", fontWeight: "700", fontSize: 15 },
});
