import { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator, Alert,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { profilesApi } from "../api/services";
import { useAuth } from "../store/auth";
import { useTheme, radius } from "../theme";
import type { UserType } from "../types";

const ROLES: { key: UserType; label: string; icon: any }[] = [
  { key: "student", label: "Student", icon: "school" },
  { key: "graduate", label: "Graduate", icon: "ribbon" },
  { key: "professional", label: "Working Professional", icon: "briefcase" },
  { key: "job_seeker", label: "Job Seeker", icon: "search" },
  { key: "recruiter", label: "Recruiter", icon: "people" },
  { key: "creator", label: "Creator", icon: "videocam" },
  { key: "newcomer", label: "Coming to / New to UK", icon: "airplane" },
];
const LOOKING_FOR = ["Accommodation", "Jobs", "Referrals", "Friends", "Communities", "Projects", "Visa Help", "Content Creation"];
const INTERESTS = ["Tech", "Business", "Healthcare", "Sports", "Food", "Student Life", "Career", "Travel"];

export default function OnboardingScreen() {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const insets = useSafeAreaInsets();
  const refreshUser = useAuth((s) => s.refreshUser);
  const user = useAuth((s) => s.user);

  const [step, setStep] = useState(0);
  const [role, setRole] = useState<UserType | null>(null);
  const [place, setPlace] = useState("");
  const [looking, setLooking] = useState<string[]>([]);
  const [interests, setInterests] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const toggle = (arr: string[], set: (v: string[]) => void, val: string) =>
    set(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);

  const finish = async (skip = false) => {
    setSaving(true);
    try {
      const payload: any = { isOnboarded: true };
      if (!skip) {
        if (role) payload.userType = role;
        if (place.trim()) {
          payload.city = place.trim();
          if (role === "newcomer") payload.destinationCity = place.trim();
          if (role === "student" || role === "graduate") payload.university = place.trim();
        }
        if (looking.length) payload.lookingFor = looking.map((l) => l.toLowerCase());
        if (interests.length) payload.interests = interests;
      } else if (role) {
        payload.userType = role; // keep the role even on skip if chosen
      }
      await profilesApi.updateMe(payload);
      await refreshUser();
      // routing flips to MainTabs automatically once isOnboarded = true
    } catch (e) {
      Alert.alert("Something went wrong", "Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const canContinue = step === 0 ? !!role : true;
  const next = () => (step < 3 ? setStep(step + 1) : finish(false));

  return (
    <View style={[styles.container, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 16 }]}>
      {/* progress dots */}
      <View style={styles.progress}>
        {[0, 1, 2, 3].map((i) => (
          <View key={i} style={[styles.dot, i <= step && styles.dotActive, { width: i === step ? 24 : 8 }]} />
        ))}
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 20 }}>
        {step === 0 && (
          <>
            <Text style={styles.title}>Tell us who you are</Text>
            <Text style={styles.sub}>We'll personalise Kommunitea around you.</Text>
            <View style={{ marginTop: 20, gap: 10 }}>
              {ROLES.map((r) => {
                const on = role === r.key;
                return (
                  <TouchableOpacity key={r.key} onPress={() => setRole(r.key)} activeOpacity={0.85}>
                    {on ? (
                      <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.roleOn}>
                        <Ionicons name={r.icon} size={22} color="#fff" />
                        <Text style={styles.roleTextOn}>{r.label}</Text>
                        <Ionicons name="checkmark-circle" size={22} color="#fff" />
                      </LinearGradient>
                    ) : (
                      <View style={styles.role}>
                        <Ionicons name={r.icon} size={22} color={colors.primary} />
                        <Text style={styles.roleText}>{r.label}</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 1 && (
          <>
            <Text style={styles.title}>Where are you based or moving to?</Text>
            <Text style={styles.sub}>Your city, university or destination.</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="location-outline" size={20} color={colors.textMuted} />
              <TextInput
                style={styles.input} value={place} onChangeText={setPlace}
                placeholder="e.g. Newcastle, Northumbria University" placeholderTextColor={colors.textFaint} autoFocus
              />
            </View>
          </>
        )}

        {step === 2 && (
          <>
            <Text style={styles.title}>What are you looking for?</Text>
            <Text style={styles.sub}>Pick as many as you like.</Text>
            <View style={styles.chips}>
              {LOOKING_FOR.map((l) => {
                const on = looking.includes(l);
                return (
                  <TouchableOpacity key={l} onPress={() => toggle(looking, setLooking, l)} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{l}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        {step === 3 && (
          <>
            <Text style={styles.title}>Your interests</Text>
            <Text style={styles.sub}>Optional — helps us suggest people and communities.</Text>
            <View style={styles.chips}>
              {INTERESTS.map((l) => {
                const on = interests.includes(l);
                return (
                  <TouchableOpacity key={l} onPress={() => toggle(interests, setInterests, l)} style={[styles.chip, on && styles.chipOn]}>
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{l}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}
      </ScrollView>

      <View style={styles.footer}>
        <TouchableOpacity onPress={() => finish(true)} disabled={saving} style={styles.skipBtn}>
          <Text style={styles.skipText}>Skip for now</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={next} disabled={!canContinue || saving} activeOpacity={0.85} style={{ flex: 1 }}>
          <LinearGradient
            colors={canContinue ? [colors.gradientFrom, colors.gradientTo] : [colors.cardAlt, colors.cardAlt]}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.nextBtn}
          >
            {saving ? <ActivityIndicator color="#fff" /> : (
              <Text style={[styles.nextText, !canContinue && { color: colors.textMuted }]}>{step < 3 ? "Continue" : "Finish"}</Text>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 22 },
  progress: { flexDirection: "row", gap: 6, marginBottom: 24 },
  dot: { height: 8, borderRadius: 4, backgroundColor: colors.cardAlt },
  dotActive: { backgroundColor: colors.primary },
  title: { fontSize: 26, fontWeight: "800", color: colors.text, letterSpacing: -0.5 },
  sub: { fontSize: 14, color: colors.textMuted, marginTop: 6 },
  role: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 16 },
  roleOn: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: radius.lg, paddingVertical: 16, paddingHorizontal: 16 },
  roleText: { fontSize: 16, fontWeight: "700", color: colors.text, flex: 1 },
  roleTextOn: { fontSize: 16, fontWeight: "800", color: "#fff", flex: 1 },
  inputWrap: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.lg, paddingHorizontal: 16, paddingVertical: 14, marginTop: 22 },
  input: { flex: 1, fontSize: 16, color: colors.text },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 22 },
  chip: { paddingHorizontal: 16, paddingVertical: 11, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 14, fontWeight: "700", color: colors.textMuted },
  chipTextOn: { color: "#fff" },
  footer: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 12 },
  skipBtn: { paddingVertical: 14, paddingHorizontal: 8 },
  skipText: { fontSize: 14, fontWeight: "700", color: colors.textMuted },
  nextBtn: { borderRadius: radius.lg, paddingVertical: 16, alignItems: "center" },
  nextText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
