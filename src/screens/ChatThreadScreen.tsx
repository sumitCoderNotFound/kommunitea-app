import { useState, useRef, useEffect } from "react";
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Image, Modal, Pressable, Linking,
  KeyboardAvoidingView, Platform, ActivityIndicator, Alert, Keyboard,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useHeaderHeight } from "@react-navigation/elements";
import { LinearGradient } from "expo-linear-gradient";
import * as ImagePicker from "expo-image-picker";
import * as DocumentPicker from "expo-document-picker";
import * as Location from "expo-location";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { messagesApi, type ChatMessage } from "../api/services";
import { isMyMessage } from "../utils/message";
import { touchStreak } from "../lib/streak";
import { useAuth } from "../store/auth";
import { useTheme, radius } from "../theme";
import AttachmentSheet, { type AttachAction } from "../components/chat/AttachmentSheet";
import EmojiPicker from "../components/chat/EmojiPicker";
import GifPicker from "../components/chat/GifPicker";
import DoodleCanvas from "../components/chat/DoodleCanvas";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ChatStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<ChatStackParamList, "ChatThread">;

function clock(iso: string) {
  return new Date(iso).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
const QUICK_REACTIONS = ["❤️", "😂", "👍", "😮", "😢", "🙏"];

export default function ChatThreadScreen({ route }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const [keyboardUp, setKeyboardUp] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardWillShow", () => setKeyboardUp(true));
    const showA = Keyboard.addListener("keyboardDidShow", () => setKeyboardUp(true));
    const hide = Keyboard.addListener("keyboardWillHide", () => setKeyboardUp(false));
    const hideA = Keyboard.addListener("keyboardDidHide", () => setKeyboardUp(false));
    return () => { show.remove(); showA.remove(); hide.remove(); hideA.remove(); };
  }, []);
  const { conversationId } = route.params;
  const me = useAuth((s) => s.user);
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [gifOpen, setGifOpen] = useState(false);
  const [doodleOpen, setDoodleOpen] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);          // full image viewer
  const [reactingId, setReactingId] = useState<string | null>(null);  // message being reacted to
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["messages", conversationId],
    queryFn: () => messagesApi.messages(conversationId),
    refetchInterval: 5000,
  });

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["messages", conversationId] });
    qc.invalidateQueries({ queryKey: ["conversations"] });
    qc.invalidateQueries({ queryKey: ["message-counts"] });
  };
  const sendText = useMutation({ mutationFn: (body: string) => messagesApi.send(conversationId, body), onSuccess: () => { setText(""); invalidate(); touchStreak(qc, "message_sent"); } });
  const sendImageMut = useMutation({ mutationFn: (p: { image: any; viewOnce?: boolean; doodle?: boolean }) => messagesApi.sendImage(conversationId, p.image, { viewOnce: p.viewOnce, doodle: p.doodle }), onSuccess: invalidate, onError: () => Alert.alert("Send failed", "Could not send the image.") });
  const sendGifMut = useMutation({ mutationFn: (url: string) => messagesApi.sendGif(conversationId, url), onSuccess: invalidate });
  const sendDocMut = useMutation({ mutationFn: (f: any) => messagesApi.sendDocument(conversationId, f), onSuccess: invalidate, onError: () => Alert.alert("Send failed", "Could not send the document.") });
  const sendLocMut = useMutation({ mutationFn: (p: { lat: number; lng: number; label: string }) => messagesApi.sendLocation(conversationId, p.lat, p.lng, p.label), onSuccess: invalidate });
  const reactMut = useMutation({ mutationFn: (p: { id: string; emoji: string }) => messagesApi.react(conversationId, p.id, p.emoji), onSuccess: invalidate });
  const openVO = useMutation({ mutationFn: (id: string) => messagesApi.openViewOnce(conversationId, id), onSuccess: (r) => { if (r.imageUrl) setViewer(r.imageUrl); invalidate(); } });

  const messages = data ?? [];
  useEffect(() => { if (messages.length) setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 100); }, [messages.length]);

  const pickImage = async (viewOnce = false) => {
    setAttachOpen(false);
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return Alert.alert("Permission needed", "Allow photo access.");
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8 });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      sendImageMut.mutate({ image: { uri: a.uri, name: a.fileName ?? `img_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" }, viewOnce });
    }
  };
  const takePhoto = async () => {
    setAttachOpen(false);
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return Alert.alert("Permission needed", "Allow camera access.");
    const r = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!r.canceled && r.assets[0]) {
      const a = r.assets[0];
      sendImageMut.mutate({ image: { uri: a.uri, name: a.fileName ?? `cam_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" } });
    }
  };
  const pickDocument = async () => {
    setAttachOpen(false);
    const r = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (!r.canceled && r.assets?.[0]) {
      const a = r.assets[0];
      sendDocMut.mutate({ uri: a.uri, name: a.name ?? "document", type: a.mimeType ?? "application/octet-stream" });
    }
  };
  const shareLocation = async () => {
    setAttachOpen(false);
    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) return Alert.alert("Permission needed", "Allow location access.");
    const pos = await Location.getCurrentPositionAsync({});
    let label = "My location";
    try {
      const geo = await Location.reverseGeocodeAsync({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      if (geo[0]) label = [geo[0].name, geo[0].city].filter(Boolean).join(", ") || label;
    } catch {}
    sendLocMut.mutate({ lat: pos.coords.latitude, lng: pos.coords.longitude, label });
  };
  const onAttach = (a: AttachAction) => {
    if (a === "camera") takePhoto();
    else if (a === "library") pickImage(false);
    else if (a === "viewOnce") pickImage(true);
    else if (a === "document") pickDocument();
    else if (a === "location") shareLocation();
    else if (a === "gif") { setAttachOpen(false); setGifOpen(true); }
    else if (a === "doodle") { setAttachOpen(false); setDoodleOpen(true); }
  };

  if (isLoading) return <View style={styles.center}><ActivityIndicator size="large" color={colors.primary} /></View>;

  const renderBody = (item: ChatMessage, mine: boolean) => {
    const kind = item.kind ?? "text";
    if (kind === "gif" && item.gifUrl) return <Image source={{ uri: item.gifUrl }} style={styles.media} resizeMode="cover" />;
    if (kind === "image" || kind === "doodle") return item.imageUrl
      ? <TouchableOpacity onPress={() => setViewer(item.imageUrl!)}><Image source={{ uri: item.imageUrl }} style={styles.media} resizeMode="cover" /></TouchableOpacity>
      : <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>[image]</Text>;
    if (kind === "view_once") {
      if (item.viewed) return <View style={styles.voRow}><Ionicons name="checkmark-circle-outline" size={16} color={mine ? "#fff" : colors.textMuted} /><Text style={[styles.voText, mine && { color: "rgba(255,255,255,0.85)" }]}>Photo viewed</Text></View>;
      if (mine) return <View style={styles.voRow}><Ionicons name="timer-outline" size={16} color="#fff" /><Text style={[styles.voText, { color: "rgba(255,255,255,0.85)" }]}>Photo · View once</Text></View>;
      return <TouchableOpacity style={styles.voRow} onPress={() => openVO.mutate(item.id)}><Ionicons name="timer-outline" size={16} color={colors.primary} /><Text style={[styles.voText, { color: colors.primary }]}>Tap to view once</Text></TouchableOpacity>;
    }
    if (kind === "document") return (
      <TouchableOpacity style={styles.docRow} onPress={() => item.fileUrl && Linking.openURL(item.fileUrl)}>
        <View style={styles.docIcon}><Ionicons name="document-text" size={20} color={mine ? "#fff" : colors.primary} /></View>
        <Text style={[styles.docName, mine && styles.bubbleTextMine]} numberOfLines={1}>{item.fileName || "Document"}</Text>
      </TouchableOpacity>
    );
    if (kind === "location" && item.lat != null && item.lng != null) return (
      <TouchableOpacity style={styles.docRow} onPress={() => Linking.openURL(`https://maps.google.com/?q=${item.lat},${item.lng}`)}>
        <View style={styles.docIcon}><Ionicons name="location" size={20} color={mine ? "#fff" : colors.primary} /></View>
        <View><Text style={[styles.docName, mine && styles.bubbleTextMine]}>{item.body || "Location"}</Text><Text style={[styles.time, mine && styles.timeMine]}>Open in Maps</Text></View>
      </TouchableOpacity>
    );
    return <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{item.body}</Text>;
  };

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={headerHeight}>
      <FlatList
        ref={listRef}
        data={messages}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ paddingVertical: 12, paddingBottom: 20 }}
        onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
        ListEmptyComponent={<View style={styles.center}><Text style={styles.empty}>No messages yet. Say hello.</Text></View>}
        renderItem={({ item, index }: { item: ChatMessage; index: number }) => {
          const mine = isMyMessage(item, me);
          const isAi = item.isAi;
          const mediaKind = ["image", "gif", "doodle"].includes(item.kind ?? "text");
          // grouping: who "owns" each adjacent message
          const ownerOf = (m?: ChatMessage) => m ? (isMyMessage(m, me) ? "me" : (m.sender?.id ?? "other")) : null;
          const prev = messages[index - 1];
          const next = messages[index + 1];
          const owner = ownerOf(item);
          const isFirstInGroup = ownerOf(prev) !== owner;
          const isLastInGroup = ownerOf(next) !== owner;
          const avatar = item.sender?.avatarUrl;
          const initial = (item.sender?.fullName ?? "?").trim().charAt(0).toUpperCase();
          return (
            <View style={[styles.bubbleRow, mine ? styles.rowMine : styles.rowTheirs, { marginBottom: isLastInGroup ? 14 : 2, marginTop: isFirstInGroup ? 6 : 0 }]}>
              {/* left avatar column for other users — only on the last bubble of a group */}
              {!mine ? (
                isLastInGroup ? (
                  avatar ? <Image source={{ uri: avatar }} style={styles.rowAvatar} />
                    : <View style={[styles.rowAvatar, styles.rowAvatarFallback]}><Text style={styles.rowAvatarText}>{initial}</Text></View>
                ) : <View style={styles.rowAvatarSpacer} />
              ) : null}
              <View style={{ maxWidth: "75%" }}>
                <Pressable onLongPress={() => setReactingId(item.id)} delayLongPress={250}>
                  {mine ? (
                    <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.bubble, styles.bubbleMine, mediaKind && styles.bubbleMedia]}>
                      {renderBody(item, true)}
                      {!mediaKind ? (
                        <View style={styles.metaRow}>
                          <Text style={[styles.time, styles.timeMine]}>{clock(item.createdAt)}</Text>
                          <Ionicons name={item.isRead ? "checkmark-done" : "checkmark"} size={13} color={item.isRead ? "#DCE4FF" : "rgba(255,255,255,0.75)"} style={{ marginLeft: 3 }} />
                        </View>
                      ) : null}
                    </LinearGradient>
                  ) : (
                    <View style={[styles.bubble, styles.bubbleTheirs, isAi && styles.bubbleAi, mediaKind && styles.bubbleMedia]}>
                      {isAi ? <View style={styles.aiTag}><Ionicons name="sparkles" size={11} color={colors.primary} /><Text style={styles.aiTagText}>AI Assistant</Text></View>
                        : (isFirstInGroup && item.sender && !isMyMessage(item, me)) ? <Text style={styles.senderName}>{item.sender.fullName.split(" ")[0]}</Text> : null}
                      {renderBody(item, false)}
                      {!mediaKind ? <Text style={styles.time}>{clock(item.createdAt)}</Text> : null}
                    </View>
                  )}
                </Pressable>
                {item.reactions && item.reactions.length ? (
                  <View style={[styles.reactions, mine ? { right: 8 } : { left: 8 }]}>
                    {item.reactions.map((r) => (
                      <TouchableOpacity key={r.emoji} onPress={() => reactMut.mutate({ id: item.id, emoji: r.emoji })} style={[styles.reactPill, r.mine && styles.reactPillMine]}>
                        <Text style={styles.reactEmoji}>{r.emoji}</Text>{r.count > 1 ? <Text style={styles.reactCount}>{r.count}</Text> : null}
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </View>
            </View>
          );
        }}
      />

      {/* Instagram-style input bar */}
      <View style={[styles.composer, { paddingBottom: keyboardUp ? 8 : Math.max(insets.bottom, 8) }]}>
        <TouchableOpacity style={styles.composerIcon} onPress={() => setAttachOpen(true)}><Ionicons name="add-circle" size={28} color={colors.primary} /></TouchableOpacity>
        <View style={styles.inputWrap}>
          <TextInput style={styles.input} value={text} onChangeText={setText} placeholder="Message..." placeholderTextColor={colors.textFaint} multiline />
          <TouchableOpacity onPress={() => setEmojiOpen(true)} style={styles.inlineIcon}><Ionicons name="happy-outline" size={22} color={colors.textMuted} /></TouchableOpacity>
          <TouchableOpacity onPress={() => setGifOpen(true)} style={styles.inlineIcon}><Text style={styles.gifLabel}>GIF</Text></TouchableOpacity>
        </View>
        {text.trim() ? (
          <TouchableOpacity style={styles.sendBtn} onPress={() => sendText.mutate(text.trim())} disabled={sendText.isPending}>
            {sendText.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={18} color="#fff" />}
          </TouchableOpacity>
        ) : (
          <>
            <TouchableOpacity style={styles.composerIcon} onPress={takePhoto}><Ionicons name="camera-outline" size={25} color={colors.textMuted} /></TouchableOpacity>
            <TouchableOpacity style={styles.composerIcon} onPress={() => Alert.alert("Voice notes", "Coming soon")}><Ionicons name="mic-outline" size={24} color={colors.textMuted} /></TouchableOpacity>
          </>
        )}
      </View>

      {/* Modals / sheets */}
      <AttachmentSheet visible={attachOpen} onClose={() => setAttachOpen(false)} onSelect={onAttach} />
      <EmojiPicker visible={emojiOpen} onClose={() => setEmojiOpen(false)} onPick={(e) => setText((t) => t + e)} />
      <GifPicker visible={gifOpen} onClose={() => setGifOpen(false)} onPick={(url) => { setGifOpen(false); sendGifMut.mutate(url); }} />
      <DoodleCanvas visible={doodleOpen} onClose={() => setDoodleOpen(false)} onSend={(uri) => { setDoodleOpen(false); sendImageMut.mutate({ image: { uri, name: `doodle_${Date.now()}.png`, type: "image/png" }, doodle: true }); }} />

      {/* Full image viewer */}
      <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.viewerBackdrop} onPress={() => setViewer(null)}>
          {viewer ? <Image source={{ uri: viewer }} style={styles.viewerImg} resizeMode="contain" /> : null}
          <TouchableOpacity style={styles.viewerClose} onPress={() => setViewer(null)}><Ionicons name="close" size={28} color="#fff" /></TouchableOpacity>
        </Pressable>
      </Modal>

      {/* Reaction picker */}
      <Modal visible={!!reactingId} transparent animationType="fade" onRequestClose={() => setReactingId(null)}>
        <Pressable style={styles.reactBackdrop} onPress={() => setReactingId(null)}>
          <View style={styles.reactBar}>
            {QUICK_REACTIONS.map((e) => (
              <TouchableOpacity key={e} onPress={() => { if (reactingId) reactMut.mutate({ id: reactingId, emoji: e }); setReactingId(null); }} style={styles.reactBarItem}>
                <Text style={styles.reactBarEmoji}>{e}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, minHeight: 240 },
  empty: { color: colors.textMuted, fontSize: 15 },
  bubbleRow: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 16, gap: 8 },
  rowMine: { justifyContent: "flex-end" },
  rowTheirs: { justifyContent: "flex-start" },
  rowAvatar: { width: 28, height: 28, borderRadius: 14 },
  rowAvatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  rowAvatarText: { color: "#fff", fontWeight: "700", fontSize: 12 },
  rowAvatarSpacer: { width: 28 },
  bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 20 },
  bubbleMine: { borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderBottomLeftRadius: 6 },
  bubbleAi: { borderColor: colors.borderGlow },
  bubbleMedia: { padding: 4, overflow: "hidden" },
  aiTag: { flexDirection: "row", alignItems: "center", gap: 4, marginBottom: 4, paddingHorizontal: 10, paddingTop: 6 },
  aiTagText: { fontSize: 10, fontWeight: "800", color: colors.primary, letterSpacing: 0.3 },
  senderName: { fontSize: 11, fontWeight: "800", color: colors.accent, marginBottom: 3 },
  bubbleText: { fontSize: 15, color: colors.text, lineHeight: 20 },
  bubbleTextMine: { color: "#fff" },
  media: { width: 200, height: 200, borderRadius: 16 },
  voRow: { flexDirection: "row", alignItems: "center", gap: 7, paddingHorizontal: 6, paddingVertical: 4 },
  voText: { fontSize: 14, fontWeight: "700", color: colors.text },
  docRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 6, paddingVertical: 4, maxWidth: 220 },
  docIcon: { width: 38, height: 38, borderRadius: 11, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  docName: { fontSize: 14, fontWeight: "600", color: colors.text, flexShrink: 1 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "flex-end", marginTop: 3 },
  time: { fontSize: 10, color: colors.textFaint, marginTop: 3, alignSelf: "flex-end" },
  timeMine: { color: "rgba(255,255,255,0.8)", marginTop: 0 },
  reactions: { position: "absolute", bottom: -14, flexDirection: "row", gap: 4 },
  reactPill: { flexDirection: "row", alignItems: "center", gap: 2, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2 },
  reactPillMine: { borderColor: colors.primary },
  reactEmoji: { fontSize: 12 },
  reactCount: { fontSize: 11, color: colors.textMuted, fontWeight: "700" },
  composer: { flexDirection: "row", padding: 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgElevated, alignItems: "center" },
  composerIcon: { padding: 5 },
  inputWrap: { flex: 1, flexDirection: "row", alignItems: "center", backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, paddingLeft: 14, paddingRight: 6, marginHorizontal: 4 },
  input: { flex: 1, maxHeight: 100, paddingVertical: 10, fontSize: 15, color: colors.text },
  inlineIcon: { paddingHorizontal: 5, paddingVertical: 4 },
  gifLabel: { fontSize: 12, fontWeight: "900", color: colors.textMuted, letterSpacing: 0.5 },
  sendBtn: { backgroundColor: colors.primary, borderRadius: 22, width: 44, height: 44, alignItems: "center", justifyContent: "center", marginLeft: 4 },
  viewerBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
  viewerImg: { width: "100%", height: "80%" },
  viewerClose: { position: "absolute", top: 60, right: 24 },
  reactBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", alignItems: "center", justifyContent: "center" },
  reactBar: { flexDirection: "row", gap: 6, backgroundColor: colors.bgElevated, borderRadius: 999, padding: 10, borderWidth: 1, borderColor: colors.border },
  reactBarItem: { padding: 6 },
  reactBarEmoji: { fontSize: 28 },
});
