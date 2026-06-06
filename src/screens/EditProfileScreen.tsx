import { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Image, ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { touchStreak } from "../lib/streak";
import { useTheme, radius } from "../theme";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { ProfileStackParamList } from "../navigation/RootNavigator";
import type { UserType } from "../types";

type Props = NativeStackScreenProps<ProfileStackParamList, "EditProfile">;

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

const ROLES: { key: UserType; label: string }[] = [
  { key: "student", label: "Student" }, { key: "graduate", label: "Graduate" },
  { key: "professional", label: "Professional" }, { key: "job_seeker", label: "Job Seeker" },
  { key: "recruiter", label: "Recruiter" }, { key: "creator", label: "Creator" },
  { key: "newcomer", label: "New to UK" },
];
const NEEDS = ["Accommodation", "Airport pickup", "Bank account", "SIM card", "Visa", "Jobs", "Community"];

export default function EditProfileScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const user = useAuth((s) => s.user);
  const refreshUser = useAuth((s) => s.refreshUser);
  const qc = useQueryClient();

  // single form object keeps the many role fields manageable
  const [f, setF] = useState<any>({
    fullName: user?.fullName ?? "", bio: user?.bio ?? "", city: user?.city ?? "",
    userType: user?.userType ?? "student",
    skills: (user?.skills ?? []).join(", "), interests: (user?.interests ?? []).join(", "),
    university: user?.university ?? "", course: user?.course ?? "", studyLevel: user?.studyLevel ?? "",
    intakeYear: user?.intakeYear ?? "", graduationDate: user?.graduationDate ?? "",
    company: user?.company ?? "", jobTitle: user?.jobTitle ?? "", yearsExperience: user?.yearsExperience ?? "",
    industry: user?.industry ?? "", hiringFor: user?.hiringFor ?? "", companyWebsite: user?.companyWebsite ?? "",
    openToNetworking: user?.openToNetworking ?? true, openToReferrals: user?.openToReferrals ?? false, openToMentoring: user?.openToMentoring ?? false,
    targetRole: user?.targetRole ?? "", experienceLevel: user?.experienceLevel ?? "", jobType: user?.jobType ?? "", cvUploaded: user?.cvUploaded ?? false,
    contentNiche: user?.contentNiche ?? "", instagram: user?.instagram ?? "", youtube: user?.youtube ?? "", tiktok: user?.tiktok ?? "", linkedin: user?.linkedin ?? "",
    destinationCity: user?.destinationCity ?? "", arrivalDate: user?.arrivalDate ?? "",
    newcomerNeeds: user?.newcomerNeeds ?? [],
  });
  const set = (k: string, v: any) => setF((prev: any) => ({ ...prev, [k]: v }));
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const role = f.userType as UserType;
      const payload: any = {
        fullName: f.fullName.trim(), bio: f.bio.trim(), city: f.city.trim(), userType: role,
        skills: f.skills.split(",").map((s: string) => s.trim()).filter(Boolean),
        interests: f.interests.split(",").map((s: string) => s.trim()).filter(Boolean),
      };
      if (role === "student") Object.assign(payload, { university: f.university, course: f.course, studyLevel: f.studyLevel, intakeYear: f.intakeYear });
      if (role === "graduate") Object.assign(payload, { university: f.university, course: f.course, graduationDate: f.graduationDate });
      if (role === "professional") Object.assign(payload, { company: f.company, jobTitle: f.jobTitle, yearsExperience: f.yearsExperience, industry: f.industry, openToNetworking: f.openToNetworking, openToReferrals: f.openToReferrals, openToMentoring: f.openToMentoring });
      if (role === "job_seeker") Object.assign(payload, { targetRole: f.targetRole, experienceLevel: f.experienceLevel, jobType: f.jobType, cvUploaded: f.cvUploaded, openToReferrals: f.openToReferrals });
      if (role === "recruiter") Object.assign(payload, { company: f.company, jobTitle: f.jobTitle, hiringFor: f.hiringFor, industry: f.industry, companyWebsite: f.companyWebsite });
      if (role === "creator") Object.assign(payload, { contentNiche: f.contentNiche, instagram: f.instagram, youtube: f.youtube, tiktok: f.tiktok, linkedin: f.linkedin });
      if (role === "newcomer") Object.assign(payload, { destinationCity: f.destinationCity, university: f.university, arrivalDate: f.arrivalDate, newcomerNeeds: f.newcomerNeeds });
      await profilesApi.updateMe(payload);
    },
    onSuccess: async () => { await refreshUser(); qc.invalidateQueries({ queryKey: ["profiles"] }); touchStreak(qc, "profile_updated"); navigation.goBack(); },
    onError: (e) => Alert.alert("Could not save", e instanceof Error ? e.message : "Try again."),
  });

  const uploadAvatar = useMutation({
    mutationFn: (image: { uri: string; name: string; type: string }) => profilesApi.uploadAvatar(image),
    onSuccess: async () => { await refreshUser(); },
    onError: (e) => Alert.alert("Could not upload photo", e instanceof Error ? e.message : ""),
  });

  const pickAvatar = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) { Alert.alert("Permission needed", "Allow photo access to change your picture."); return; }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], quality: 0.8, allowsEditing: true, aspect: [1, 1] });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setAvatarPreview(a.uri);
      uploadAvatar.mutate({ uri: a.uri, name: a.fileName ?? `avatar_${Date.now()}.jpg`, type: a.mimeType ?? "image/jpeg" });
    }
  };

  if (!user) return null;
  const shownAvatar = avatarPreview ?? user.avatarUrl;
  const role = f.userType as UserType;
  const toggleNeed = (n: string) => set("newcomerNeeds", f.newcomerNeeds.includes(n) ? f.newcomerNeeds.filter((x: string) => x !== n) : [...f.newcomerNeeds, n]);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 50 }}>
        <View style={styles.avatarSection}>
          <TouchableOpacity onPress={pickAvatar} style={styles.avatarWrap}>
            {shownAvatar ? <Image source={{ uri: shownAvatar }} style={styles.avatar} /> : (
              <View style={[styles.avatar, styles.avatarFallback]}><Text style={styles.avatarText}>{initials(f.fullName || "U")}</Text></View>
            )}
            <View style={styles.cameraBadge}>
              {uploadAvatar.isPending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="camera" size={16} color="#fff" />}
            </View>
          </TouchableOpacity>
          <Text style={styles.changePhoto}>Tap to change photo</Text>
        </View>

        {/* Role selector */}
        <Text style={styles.sectionTitle}>I am a</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
          {ROLES.map((r) => (
            <TouchableOpacity key={r.key} onPress={() => set("userType", r.key)} style={[styles.roleChip, role === r.key && styles.roleChipOn]}>
              <Text style={[styles.roleChipText, role === r.key && styles.roleChipTextOn]}>{r.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Common */}
        <Text style={styles.sectionTitle}>About you</Text>
        <Field label="Full name" value={f.fullName} onChange={(v) => set("fullName", v)} placeholder="Your name" />
        <Field label="Bio" value={f.bio} onChange={(v) => set("bio", v)} placeholder="Tell the tribe about yourself" multiline />
        <Field label="City" value={f.city} onChange={(v) => set("city", v)} placeholder="e.g. Newcastle Upon Tyne" />
        <Field label="Skills (comma separated)" value={f.skills} onChange={(v) => set("skills", v)} placeholder="React, Python, Design" />
        <Field label="Interests (comma separated)" value={f.interests} onChange={(v) => set("interests", v)} placeholder="AI, Startups, Football" />

        {/* Role-specific */}
        {(role === "student" || role === "graduate") && (
          <>
            <Text style={styles.sectionTitle}>Education</Text>
            <Field label="University" value={f.university} onChange={(v) => set("university", v)} placeholder="e.g. Northumbria University" />
            <Field label="Course" value={f.course} onChange={(v) => set("course", v)} placeholder="e.g. MSc Computer Science" />
            {role === "student" ? <>
              <Field label="Study level" value={f.studyLevel} onChange={(v) => set("studyLevel", v)} placeholder="Undergraduate / Masters / PhD" />
              <Field label="Intake (month/year)" value={f.intakeYear} onChange={(v) => set("intakeYear", v)} placeholder="September 2025" />
            </> : <Field label="Graduation year" value={f.graduationDate} onChange={(v) => set("graduationDate", v)} placeholder="2024" />}
          </>
        )}
        {role === "professional" && (
          <>
            <Text style={styles.sectionTitle}>Work</Text>
            <Field label="Company" value={f.company} onChange={(v) => set("company", v)} placeholder="e.g. Monzo" />
            <Field label="Job title" value={f.jobTitle} onChange={(v) => set("jobTitle", v)} placeholder="e.g. Backend Engineer" />
            <Field label="Years of experience" value={f.yearsExperience} onChange={(v) => set("yearsExperience", v)} placeholder="e.g. 3" />
            <Field label="Industry" value={f.industry} onChange={(v) => set("industry", v)} placeholder="e.g. Fintech" />
            <Toggle label="Open to networking" value={f.openToNetworking} onChange={(v) => set("openToNetworking", v)} />
            <Toggle label="Open to referrals" value={f.openToReferrals} onChange={(v) => set("openToReferrals", v)} />
            <Toggle label="Open to mentoring" value={f.openToMentoring} onChange={(v) => set("openToMentoring", v)} />
          </>
        )}
        {role === "job_seeker" && (
          <>
            <Text style={styles.sectionTitle}>Job search</Text>
            <Field label="Target role" value={f.targetRole} onChange={(v) => set("targetRole", v)} placeholder="e.g. Graduate Software Engineer" />
            <Field label="Experience level" value={f.experienceLevel} onChange={(v) => set("experienceLevel", v)} placeholder="Entry / Mid / Senior" />
            <Field label="Job type" value={f.jobType} onChange={(v) => set("jobType", v)} placeholder="Full-time / Part-time / Internship" />
            <Toggle label="CV uploaded" value={f.cvUploaded} onChange={(v) => set("cvUploaded", v)} />
            <Toggle label="Looking for referrals" value={f.openToReferrals} onChange={(v) => set("openToReferrals", v)} />
          </>
        )}
        {role === "recruiter" && (
          <>
            <Text style={styles.sectionTitle}>Recruiting</Text>
            <Field label="Company" value={f.company} onChange={(v) => set("company", v)} placeholder="Company name" />
            <Field label="Your role" value={f.jobTitle} onChange={(v) => set("jobTitle", v)} placeholder="e.g. Talent Partner" />
            <Field label="Hiring for" value={f.hiringFor} onChange={(v) => set("hiringFor", v)} placeholder="e.g. Engineering, Sales" />
            <Field label="Industry" value={f.industry} onChange={(v) => set("industry", v)} placeholder="e.g. Tech" />
            <Field label="Company website" value={f.companyWebsite} onChange={(v) => set("companyWebsite", v)} placeholder="https://..." />
          </>
        )}
        {role === "creator" && (
          <>
            <Text style={styles.sectionTitle}>Creator</Text>
            <Field label="Content niche" value={f.contentNiche} onChange={(v) => set("contentNiche", v)} placeholder="e.g. Student life, Tech reviews" />
            <Field label="Instagram" value={f.instagram} onChange={(v) => set("instagram", v)} placeholder="https://instagram.com/..." />
            <Field label="YouTube" value={f.youtube} onChange={(v) => set("youtube", v)} placeholder="https://youtube.com/..." />
            <Field label="TikTok" value={f.tiktok} onChange={(v) => set("tiktok", v)} placeholder="https://tiktok.com/..." />
            <Field label="LinkedIn" value={f.linkedin} onChange={(v) => set("linkedin", v)} placeholder="https://linkedin.com/in/..." />
          </>
        )}
        {role === "newcomer" && (
          <>
            <Text style={styles.sectionTitle}>Moving to the UK</Text>
            <Field label="Destination city" value={f.destinationCity} onChange={(v) => set("destinationCity", v)} placeholder="e.g. Newcastle" />
            <Field label="University (if applicable)" value={f.university} onChange={(v) => set("university", v)} placeholder="e.g. Northumbria University" />
            <Field label="Arrival (month/year)" value={f.arrivalDate} onChange={(v) => set("arrivalDate", v)} placeholder="September 2025" />
            <Text style={styles.label}>I need help with</Text>
            <View style={styles.chips}>
              {NEEDS.map((n) => {
                const on = f.newcomerNeeds.includes(n);
                return <TouchableOpacity key={n} onPress={() => toggleNeed(n)} style={[styles.chip, on && styles.chipOn]}><Text style={[styles.chipText, on && styles.chipTextOn]}>{n}</Text></TouchableOpacity>;
              })}
            </View>
          </>
        )}

        <TouchableOpacity style={[styles.saveBtn, save.isPending && styles.saveDisabled]} onPress={() => save.mutate()} disabled={save.isPending}>
          {save.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Save changes</Text>}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, placeholder, multiline }: { label: string; value: string; onChange: (t: string) => void; placeholder: string; multiline?: boolean }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={[styles.input, multiline && styles.textarea]} value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={colors.textFaint} multiline={multiline} autoCapitalize="none" />
    </View>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <TouchableOpacity style={styles.toggleRow} onPress={() => onChange(!value)} activeOpacity={0.7}>
      <Text style={styles.toggleLabel}>{label}</Text>
      <View style={[styles.toggleTrack, value && styles.toggleTrackOn]}>
        <View style={[styles.toggleThumb, value && styles.toggleThumbOn]} />
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  avatarSection: { alignItems: "center", marginBottom: 12 },
  avatarWrap: { position: "relative" },
  avatar: { width: 100, height: 100, borderRadius: 50, borderWidth: 3, borderColor: colors.primary },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "800", fontSize: 32 },
  cameraBadge: { position: "absolute", right: 0, bottom: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.bg },
  changePhoto: { color: colors.textMuted, fontSize: 13, marginTop: 8 },
  sectionTitle: { fontSize: 15, fontWeight: "800", color: colors.text, marginTop: 18, marginBottom: 10 },
  roleChip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  roleChipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  roleChipText: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  roleChipTextOn: { color: "#fff" },
  field: { marginBottom: 14 },
  label: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 6 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text },
  textarea: { minHeight: 90, textAlignVertical: "top" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  chipTextOn: { color: "#fff" },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingVertical: 12 },
  toggleLabel: { fontSize: 15, color: colors.text, fontWeight: "600" },
  toggleTrack: { width: 48, height: 28, borderRadius: 14, backgroundColor: colors.cardAlt, padding: 3, justifyContent: "center" },
  toggleTrackOn: { backgroundColor: colors.primary },
  toggleThumb: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  toggleThumbOn: { alignSelf: "flex-end" },
  saveBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center", marginTop: 20 },
  saveDisabled: { opacity: 0.6 },
  saveText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
