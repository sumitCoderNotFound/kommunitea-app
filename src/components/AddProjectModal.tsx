import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Modal, ScrollView, Pressable, ActivityIndicator, Alert, Image } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { projectsApi, type ProjectCategory, type ProjectStatus, type ProjectVisibility, type ProjectLink, type CreateProjectPayload } from "../api/services";
import { useTheme, radius } from "../theme";

const CATEGORIES: { key: ProjectCategory; label: string }[] = [
  { key: "web_app", label: "Web App" }, { key: "mobile_app", label: "Mobile App" }, { key: "ai_ml", label: "AI/ML" },
  { key: "backend", label: "Backend" }, { key: "frontend", label: "Frontend" }, { key: "full_stack", label: "Full Stack" },
  { key: "ui_ux", label: "UI/UX" }, { key: "startup_idea", label: "Startup Idea" }, { key: "university_project", label: "University" },
  { key: "open_source", label: "Open Source" }, { key: "other", label: "Other" },
];
const STATUSES: { key: ProjectStatus; label: string }[] = [
  { key: "idea", label: "Idea" }, { key: "in_progress", label: "In Progress" }, { key: "completed", label: "Completed" },
  { key: "looking_for_team", label: "Looking for Team" }, { key: "open_to_collab", label: "Open to Collab" },
];
const VISIBILITY: { key: ProjectVisibility; label: string }[] = [
  { key: "public", label: "Public" }, { key: "followers", label: "Followers" }, { key: "community", label: "Community" }, { key: "private", label: "Private" },
];
const LINK_TYPES = ["GitHub", "Live Demo", "LinkedIn Post", "Portfolio", "Figma", "YouTube Demo", "Case Study", "App Store", "Play Store", "Documentation", "Other"];

export default function AddProjectModal({ visible, onClose, onSaved }: { visible: boolean; onClose: () => void; onSaved: () => void }) {
  const { colors } = useTheme();
  const s = makeStyles(colors);

  const [title, setTitle] = useState("");
  const [tagline, setTagline] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<ProjectCategory>("web_app");
  const [status, setStatus] = useState<ProjectStatus>("in_progress");
  const [demoVideo, setDemoVideo] = useState("");
  const [techStack, setTechStack] = useState("");
  const [visibility, setVisibility] = useState<ProjectVisibility>("public");
  const [lookingForCollaborators, setLooking] = useState(false);
  const [rolesNeeded, setRoles] = useState("");
  const [links, setLinks] = useState<ProjectLink[]>([]);
  const [linkType, setLinkType] = useState("GitHub");
  const [linkUrl, setLinkUrl] = useState("");
  const [cover, setCover] = useState<{ uri: string; name: string; type: string } | null>(null);
  const [shots, setShots] = useState<{ uri: string; name: string; type: string }[]>([]);
  const [saving, setSaving] = useState(false);

  const reset = () => {
    setTitle(""); setTagline(""); setDescription(""); setCategory("web_app"); setStatus("in_progress");
    setDemoVideo(""); setTechStack(""); setVisibility("public"); setLooking(false); setRoles("");
    setLinks([]); setLinkType("GitHub"); setLinkUrl(""); setCover(null); setShots([]);
  };

  const pickImage = async (multi: boolean) => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo access to add images."); return; }
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsMultipleSelection: multi });
    if (res.canceled) return;
    if (multi) {
      setShots(res.assets.map((a) => ({ uri: a.uri, name: a.fileName ?? `shot_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" })));
    } else {
      const a = res.assets[0];
      setCover({ uri: a.uri, name: a.fileName ?? `cover_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" });
    }
  };

  const addLink = () => {
    if (!linkUrl.trim()) return;
    setLinks([...links, { type: linkType, label: linkType, url: linkUrl.trim() }]);
    setLinkUrl("");
  };

  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try {
      const payload: CreateProjectPayload = {
        title: title.trim(), tagline: tagline.trim(), description: description.trim(),
        category, status, demoVideo: demoVideo.trim(), visibility, lookingForCollaborators,
        techStack: techStack.split(",").map((t) => t.trim()).filter(Boolean),
        rolesNeeded: rolesNeeded.split(",").map((t) => t.trim()).filter(Boolean),
        links,
      };
      const created = await projectsApi.create(payload);
      if (cover || shots.length) {
        await projectsApi.uploadMedia(created.id, { cover: cover ?? undefined, screenshots: shots });
      }
      reset(); onSaved();
    } catch (e) {
      Alert.alert("Could not save project", e instanceof Error ? e.message : "Please try again.");
    } finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <View style={s.headRow}>
          <Text style={s.title}>New Project</Text>
          <TouchableOpacity onPress={onClose}><Ionicons name="close" size={24} color={colors.textMuted} /></TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
          {/* Cover */}
          <TouchableOpacity style={s.coverPick} onPress={() => pickImage(false)}>
            {cover ? <Image source={{ uri: cover.uri }} style={s.coverImg} /> : (
              <View style={s.coverEmpty}><Ionicons name="image-outline" size={26} color={colors.textMuted} /><Text style={s.coverText}>Add cover image</Text></View>
            )}
          </TouchableOpacity>

          <Field label="Project title *" value={title} onChange={setTitle} placeholder="e.g. Kommunitea" />
          <Field label="Short tagline" value={tagline} onChange={setTagline} placeholder="One line about it" />
          <Field label="Description" value={description} onChange={setDescription} placeholder="What does it do?" multiline />

          <Label text="Category" />
          <Chips items={CATEGORIES} value={category} onPick={(k: string) => setCategory(k as ProjectCategory)} colors={colors} s={s} />
          <Label text="Status" />
          <Chips items={STATUSES} value={status} onPick={(k: string) => setStatus(k as ProjectStatus)} colors={colors} s={s} />

          <Field label="Tech stack (comma separated)" value={techStack} onChange={setTechStack} placeholder="React, Django, Postgres" />
          <Field label="Demo video link" value={demoVideo} onChange={setDemoVideo} placeholder="https://youtube.com/..." />

          {/* Links */}
          <Label text="Links" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
            {LINK_TYPES.map((t) => (
              <TouchableOpacity key={t} onPress={() => setLinkType(t)} style={[s.chip, linkType === t && s.chipOn]}>
                <Text style={[s.chipText, linkType === t && s.chipTextOn]}>{t}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
          <View style={{ flexDirection: "row", gap: 8 }}>
            <TextInput style={[s.input, { flex: 1, marginBottom: 0 }]} value={linkUrl} onChangeText={setLinkUrl} placeholder="https://..." placeholderTextColor={colors.textFaint} autoCapitalize="none" />
            <TouchableOpacity style={s.addLinkBtn} onPress={addLink}><Ionicons name="add" size={22} color="#fff" /></TouchableOpacity>
          </View>
          {links.map((l, i) => (
            <View key={i} style={s.linkRow}>
              <Ionicons name="link" size={15} color={colors.primary} />
              <Text style={s.linkText} numberOfLines={1}>{l.type}: {l.url}</Text>
              <TouchableOpacity onPress={() => setLinks(links.filter((_, idx) => idx !== i))}><Ionicons name="close" size={16} color={colors.textFaint} /></TouchableOpacity>
            </View>
          ))}

          {/* Screenshots */}
          <Label text="Screenshots" />
          <TouchableOpacity style={s.shotsPick} onPress={() => pickImage(true)}>
            <Ionicons name="images-outline" size={20} color={colors.primary} />
            <Text style={s.shotsText}>{shots.length ? `${shots.length} selected` : "Add screenshots"}</Text>
          </TouchableOpacity>

          {/* Collaboration */}
          <TouchableOpacity style={s.toggleRow} onPress={() => setLooking(!lookingForCollaborators)} activeOpacity={0.7}>
            <Text style={s.toggleLabel}>Looking for collaborators</Text>
            <View style={[s.track, lookingForCollaborators && s.trackOn]}><View style={[s.thumb, lookingForCollaborators && s.thumbOn]} /></View>
          </TouchableOpacity>
          {lookingForCollaborators ? <Field label="Roles needed (comma separated)" value={rolesNeeded} onChange={setRoles} placeholder="Frontend, Designer, Backend" /> : null}

          <Label text="Visibility" />
          <Chips items={VISIBILITY} value={visibility} onPick={(k: string) => setVisibility(k as ProjectVisibility)} colors={colors} s={s} />

          <TouchableOpacity style={[s.saveBtn, (!title.trim() || saving) && { opacity: 0.5 }]} onPress={save} disabled={!title.trim() || saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.saveText}>Create project</Text>}
          </TouchableOpacity>
        </ScrollView>
      </View>
    </Modal>
  );
}

function Field({ label, value, onChange, placeholder, multiline }: any) {
  const { colors } = useTheme(); const s = makeStyles(colors);
  return (
    <View style={{ marginBottom: 12 }}>
      <Text style={s.fieldLabel}>{label}</Text>
      <TextInput style={[s.input, multiline && s.textarea]} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.textFaint} multiline={multiline} autoCapitalize="none" />
    </View>
  );
}
function Label({ text }: { text: string }) {
  const { colors } = useTheme(); const s = makeStyles(colors);
  return <Text style={s.sectionLabel}>{text}</Text>;
}
function Chips({ items, value, onPick, s }: any) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, marginBottom: 8 }}>
      {items.map((it: any) => (
        <TouchableOpacity key={it.key} onPress={() => onPick(it.key)} style={[s.chip, value === it.key && s.chipOn]}>
          <Text style={[s.chipText, value === it.key && s.chipTextOn]}>{it.label}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)" },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, maxHeight: "92%", backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 30 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 12 },
  headRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  title: { fontSize: 20, fontWeight: "800", color: colors.text },
  coverPick: { height: 130, borderRadius: radius.md, overflow: "hidden", marginBottom: 14, borderWidth: 1, borderColor: colors.border, borderStyle: "dashed" },
  coverImg: { width: "100%", height: "100%" },
  coverEmpty: { flex: 1, alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: colors.card },
  coverText: { color: colors.textMuted, fontSize: 13, fontWeight: "600" },
  fieldLabel: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 6 },
  sectionLabel: { fontSize: 12, fontWeight: "800", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 6, marginBottom: 8 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, marginBottom: 12 },
  textarea: { minHeight: 80, textAlignVertical: "top" },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  chipTextOn: { color: "#fff" },
  addLinkBtn: { width: 46, height: 46, borderRadius: radius.md, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  linkRow: { flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 8 },
  linkText: { flex: 1, fontSize: 13, color: colors.text },
  shotsPick: { flexDirection: "row", alignItems: "center", gap: 8, padding: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.primary, borderStyle: "dashed", marginBottom: 6 },
  shotsText: { color: colors.primary, fontWeight: "700", fontSize: 14 },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 14 },
  toggleLabel: { fontSize: 15, color: colors.text, fontWeight: "600" },
  track: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.cardAlt, padding: 3, justifyContent: "center" },
  trackOn: { backgroundColor: colors.primary },
  thumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  thumbOn: { alignSelf: "flex-end" },
  saveBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center", marginTop: 16 },
  saveText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
