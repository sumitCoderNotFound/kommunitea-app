import { useState } from "react";
import { View, Text, TouchableOpacity, StyleSheet, Modal, TextInput, ScrollView, Pressable, ActivityIndicator, Alert, Linking } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { schedulerApi, type JobApplication, type ApplicationStatus, type WeeklyGoal } from "../../api/services";
import { touchStreak } from "../../lib/streak";
import { useTheme, radius } from "../../theme";

const STATUSES: { key: ApplicationStatus; label: string; color: string }[] = [
  { key: "saved", label: "Saved", color: "#6B7280" },
  { key: "applied", label: "Applied", color: "#7C5CFF" },
  { key: "response", label: "Response", color: "#0EA5E9" },
  { key: "interview", label: "Interview", color: "#34D399" },
  { key: "offer", label: "Offer", color: "#22C55E" },
  { key: "rejected", label: "Rejected", color: "#EF4444" },
  { key: "follow_up", label: "Follow-up", color: "#F59E0B" },
];
const statusMeta = (s: ApplicationStatus) => STATUSES.find((x) => x.key === s) ?? STATUSES[0];

export default function ApplicationTracker({ colors, styles: planStyles }: { colors: any; styles?: any }) {
  const s = makeStyles(colors);
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [statusFor, setStatusFor] = useState<JobApplication | null>(null);
  const [goalOpen, setGoalOpen] = useState(false);

  const appsQ = useQuery({ queryKey: ["applications"], queryFn: () => schedulerApi.applications() });
  const goalsQ = useQuery({ queryKey: ["scheduler-goals"], queryFn: () => schedulerApi.goals() });
  const apps = appsQ.data ?? [];
  const goals = (goalsQ.data ?? []).filter((g) => g.kind === "jobs" || (g.applicationsCount ?? 0) > 0 || g.status === "active");

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["applications"] });
    qc.invalidateQueries({ queryKey: ["scheduler-goals"] });
    qc.invalidateQueries({ queryKey: ["scheduler-overview"] });
  };
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApplicationStatus }) => schedulerApi.setApplicationStatus(id, status),
    onSuccess: (_d, v) => { invalidate(); if (v.status === "applied") touchStreak(qc, "job_saved"); setStatusFor(null); },
    onError: () => Alert.alert("Could not update", "Please try again."),
  });
  const del = useMutation({ mutationFn: (id: string) => schedulerApi.deleteApplication(id), onSuccess: invalidate });

  // counts per status for the pipeline summary
  const counts = STATUSES.map((st) => ({ ...st, n: apps.filter((a) => a.status === st.key).length }));

  return (
    <View style={{ marginTop: 8 }}>
      {/* Goals (job goals) */}
      <View style={s.head}>
        <Text style={s.title}>Weekly Goals</Text>
        <TouchableOpacity onPress={() => setGoalOpen(true)}><Text style={s.link}>+ New goal</Text></TouchableOpacity>
      </View>
      {goals.length === 0 ? (
        <Text style={s.empty}>No goals yet. Try "Apply for 5 jobs".</Text>
      ) : goals.map((g) => <GoalCard key={g.id} goal={g} colors={colors} />)}

      {/* Application tracker */}
      <View style={s.head}>
        <Text style={s.title}>Application Tracker</Text>
        <TouchableOpacity onPress={() => setAddOpen(true)}><Text style={s.link}>+ Add</Text></TouchableOpacity>
      </View>

      {/* pipeline summary */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.pipeline}>
        {counts.map((c) => (
          <View key={c.key} style={[s.pipePill, { borderColor: c.color + "55" }]}>
            <View style={[s.dot, { backgroundColor: c.color }]} />
            <Text style={s.pipeText}>{c.label}</Text>
            <Text style={[s.pipeNum, { color: c.color }]}>{c.n}</Text>
          </View>
        ))}
      </ScrollView>

      {appsQ.isLoading ? <ActivityIndicator color={colors.primary} style={{ marginTop: 16 }} /> :
        apps.length === 0 ? <Text style={s.empty}>No applications yet. Tap "+ Add" or save a job.</Text> :
        apps.map((a) => {
          const m = statusMeta(a.status);
          return (
            <View key={a.id} style={[s.card, { borderLeftColor: m.color }]}>
              <View style={{ flex: 1 }}>
                <Text style={s.company}>{a.roleTitle ? `${a.roleTitle} · ` : ""}{a.company}</Text>
                <Text style={s.meta}>{a.source || "Application"}{a.appliedDate ? ` · ${a.appliedDate}` : ""}</Text>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 8, alignItems: "center" }}>
                  <TouchableOpacity style={[s.statusPill, { backgroundColor: m.color + "22" }]} onPress={() => setStatusFor(a)}>
                    <Text style={[s.statusText, { color: m.color }]}>{m.label}</Text>
                    <Ionicons name="chevron-down" size={12} color={m.color} />
                  </TouchableOpacity>
                  {a.jobLink ? <TouchableOpacity onPress={() => Linking.openURL(a.jobLink!)}><Ionicons name="open-outline" size={18} color={colors.textMuted} /></TouchableOpacity> : null}
                  <TouchableOpacity onPress={() => del.mutate(a.id)}><Ionicons name="trash-outline" size={17} color={colors.textFaint} /></TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}

      {/* status picker */}
      <Modal visible={!!statusFor} transparent animationType="fade" onRequestClose={() => setStatusFor(null)}>
        <Pressable style={s.backdrop} onPress={() => setStatusFor(null)}>
          <View style={s.statusSheet}>
            <Text style={s.sheetTitle}>Update status</Text>
            {STATUSES.map((st) => (
              <TouchableOpacity key={st.key} style={s.statusOption} onPress={() => statusFor && setStatus.mutate({ id: statusFor.id, status: st.key })}>
                <View style={[s.dot, { backgroundColor: st.color }]} />
                <Text style={s.statusOptionText}>{st.label}</Text>
                {statusFor?.status === st.key ? <Ionicons name="checkmark" size={18} color={colors.primary} /> : null}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      <AddApplicationModal visible={addOpen} onClose={() => setAddOpen(false)} colors={colors} goals={goals}
        onSaved={() => { invalidate(); setAddOpen(false); }} />
      <AddGoalModal visible={goalOpen} onClose={() => setGoalOpen(false)} colors={colors}
        onSaved={() => { qc.invalidateQueries({ queryKey: ["scheduler-goals"] }); setGoalOpen(false); }} />
    </View>
  );
}

function GoalCard({ goal, colors }: { goal: WeeklyGoal; colors: any }) {
  const s = makeStyles(colors);
  const pct = goal.target ? Math.round((goal.progress / goal.target) * 100) : 0;
  return (
    <View style={[s.goalCard]}>
      <View style={{ flex: 1 }}>
        <Text style={s.goalTitle}>{goal.title}</Text>
        <View style={s.goalTrack}><View style={[s.goalFill, { width: `${pct}%` }]} /></View>
      </View>
      <Text style={s.goalCount}>{goal.progress}/{goal.target}</Text>
    </View>
  );
}

function AddApplicationModal({ visible, onClose, colors, goals, onSaved }: any) {
  const s = makeStyles(colors);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [link, setLink] = useState("");
  const [source, setSource] = useState("");
  const [status, setStatus] = useState<ApplicationStatus>("saved");
  const [goal, setGoal] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reset = () => { setCompany(""); setRole(""); setLink(""); setSource(""); setStatus("saved"); setGoal(null); };
  const save = async () => {
    if (!company.trim()) return;
    setSaving(true);
    try {
      await schedulerApi.createApplication({ company: company.trim(), roleTitle: role.trim(), jobLink: link.trim(), source: source.trim(), status, goal });
      reset(); onSaved();
    } catch { Alert.alert("Could not add", "Please try again."); }
    finally { setSaving(false); }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <Text style={s.sheetTitle}>Add application</Text>
        <TextInput style={s.input} value={company} onChangeText={setCompany} placeholder="Company *" placeholderTextColor={colors.textFaint} />
        <TextInput style={s.input} value={role} onChangeText={setRole} placeholder="Role title" placeholderTextColor={colors.textFaint} />
        <TextInput style={s.input} value={link} onChangeText={setLink} placeholder="Job link (optional)" placeholderTextColor={colors.textFaint} autoCapitalize="none" />
        <TextInput style={s.input} value={source} onChangeText={setSource} placeholder="Source (LinkedIn, Indeed, Referral...)" placeholderTextColor={colors.textFaint} />
        <Text style={s.lbl}>Status</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {STATUSES.map((st) => (
            <TouchableOpacity key={st.key} onPress={() => setStatus(st.key)} style={[s.chip, status === st.key && { backgroundColor: st.color, borderColor: st.color }]}>
              <Text style={[s.chipText, status === st.key && { color: "#fff" }]}>{st.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        {goals.length ? (
          <>
            <Text style={s.lbl}>Link to goal (optional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {goals.map((g: WeeklyGoal) => (
                <TouchableOpacity key={g.id} onPress={() => setGoal(goal === g.id ? null : g.id)} style={[s.chip, goal === g.id && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                  <Text style={[s.chipText, goal === g.id && { color: "#fff" }]}>{g.title}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </>
        ) : null}
        <TouchableOpacity style={[s.saveBtn, (!company.trim() || saving) && { opacity: 0.5 }]} onPress={save} disabled={!company.trim() || saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.saveText}>Add application</Text>}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

function AddGoalModal({ visible, onClose, colors, onSaved }: any) {
  const s = makeStyles(colors);
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("5");
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (!title.trim()) return;
    setSaving(true);
    try { await schedulerApi.createGoal({ title: title.trim(), target: parseInt(target) || 1, kind: "jobs" }); setTitle(""); setTarget("5"); onSaved(); }
    catch { Alert.alert("Could not create goal", "Please try again."); }
    finally { setSaving(false); }
  };
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={s.backdrop} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.handle} />
        <Text style={s.sheetTitle}>New goal</Text>
        <TextInput style={s.input} value={title} onChangeText={setTitle} placeholder='e.g. Apply for 5 jobs' placeholderTextColor={colors.textFaint} autoFocus />
        <Text style={s.lbl}>Target</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {["3", "5", "10", "15"].map((t) => (
            <TouchableOpacity key={t} onPress={() => setTarget(t)} style={[s.chip, target === t && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Text style={[s.chipText, target === t && { color: "#fff" }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity style={[s.saveBtn, (!title.trim() || saving) && { opacity: 0.5 }]} onPress={save} disabled={!title.trim() || saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={s.saveText}>Create goal</Text>}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, marginTop: 20, marginBottom: 10 },
  title: { fontSize: 18, fontWeight: "800", color: colors.text },
  link: { fontSize: 13, fontWeight: "700", color: colors.primary },
  empty: { color: colors.textMuted, fontSize: 13, paddingHorizontal: 18, paddingVertical: 8 },
  pipeline: { paddingHorizontal: 16, gap: 8, paddingBottom: 4 },
  pipePill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, backgroundColor: colors.card },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pipeText: { fontSize: 12, color: colors.textMuted, fontWeight: "600" },
  pipeNum: { fontSize: 13, fontWeight: "800" },
  card: { flexDirection: "row", backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, borderRadius: radius.md, padding: 14, marginHorizontal: 18, marginTop: 10 },
  company: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  statusPill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  statusText: { fontSize: 12, fontWeight: "800" },
  goalCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: 14, marginHorizontal: 18, marginBottom: 8 },
  goalTitle: { fontSize: 14, fontWeight: "700", color: colors.text },
  goalTrack: { height: 6, backgroundColor: colors.cardAlt, borderRadius: 999, overflow: "hidden", marginTop: 8 },
  goalFill: { height: 6, backgroundColor: colors.primary, borderRadius: 999 },
  goalCount: { fontSize: 15, fontWeight: "800", color: colors.primary },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", justifyContent: "center", alignItems: "center" },
  statusSheet: { backgroundColor: colors.bgElevated, borderRadius: 20, padding: 18, width: "78%", borderWidth: 1, borderColor: colors.border },
  statusOption: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  statusOptionText: { fontSize: 15, color: colors.text, fontWeight: "600", flex: 1 },
  sheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.bgElevated, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 36 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  sheetTitle: { fontSize: 18, fontWeight: "800", color: colors.text, marginBottom: 14 },
  input: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: colors.text, marginBottom: 10 },
  lbl: { fontSize: 12, fontWeight: "800", color: colors.textMuted, textTransform: "uppercase", letterSpacing: 0.5, marginTop: 6, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  saveBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center", marginTop: 18 },
  saveText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
