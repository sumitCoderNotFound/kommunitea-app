import { useState, useMemo } from "react";
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, ActivityIndicator, Alert, Modal, TextInput, Pressable,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Polyline, Circle as SvgCircle } from "react-native-svg";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import {
  schedulerApi, profilesApi, suggestCategory, streakApi,
  type Task, type Opportunity, type Overview, type WeeklyGoal, type TaskCategory,
} from "../api/services";
import { touchStreak } from "../lib/streak";
import ApplicationTracker from "../components/plan/ApplicationTracker";
import { useAuth } from "../store/auth";
import { useTheme, radius } from "../theme";

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}
const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DOW_FULL = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const CATS: { key: TaskCategory; label: string }[] = [
  { key: "job_deadline", label: "Application" }, { key: "interview", label: "Interview" },
  { key: "networking", label: "Networking" }, { key: "community_event", label: "Event" },
  { key: "career_fair", label: "Career Fair" }, { key: "university", label: "University" },
  { key: "personal_goal", label: "Goal" }, { key: "other", label: "Other" },
];
const TIME_SLOTS = ["09:00", "10:00", "12:00", "14:00", "16:00", "18:00"];

function catColor(c: TaskCategory, colors: any): string {
  if (c === "interview") return colors.success;
  if (c === "job_deadline") return colors.danger;
  if (c === "networking") return "#3B82F6";
  if (c === "community_event" || c === "career_fair") return colors.warning;
  return colors.primary;
}
function clock(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}
function sameDay(a: Date, b: Date) { return a.toDateString() === b.toDateString(); }
function tlIcon(c: TaskCategory): any {
  if (c === "interview" || c === "networking") return "people";
  if (c === "community_event" || c === "career_fair") return "videocam";
  return "checkmark-circle";
}

type PlanView = "dashboard" | "timeline";
type TLTab = "Day" | "Week" | "Month" | "Timeline";

export default function SchedulerScreen() {
  const { colors, mode } = useTheme();
  const styles = makeStyles(colors, mode);
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const navigation = useNavigation<any>();
  const user = useAuth((s) => s.user);
  const firstName = user?.fullName?.split(" ")[0] ?? "there";

  const [view, setView] = useState<PlanView>("dashboard");
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [tlTab, setTlTab] = useState<TLTab>("Day");
  const [filter, setFilter] = useState<"all" | TaskCategory>("all");
  const [addOpen, setAddOpen] = useState(false);

  const overviewQ = useQuery({ queryKey: ["scheduler-overview"], queryFn: () => schedulerApi.overview() });
  const tasksQ = useQuery({ queryKey: ["scheduler-tasks"], queryFn: () => schedulerApi.tasks() });
  const goalsQ = useQuery({ queryKey: ["scheduler-goals"], queryFn: () => schedulerApi.goals() });
  const oppsQ = useQuery({ queryKey: ["scheduler-opps"], queryFn: () => schedulerApi.opportunities() });
  const analyticsQ = useQuery({ queryKey: ["analytics"], queryFn: () => profilesApi.analytics() });
  const streakQ = useQuery({ queryKey: ["streak"], queryFn: () => streakApi.get() });

  const invalidateAll = () => {
    qc.invalidateQueries({ queryKey: ["scheduler-overview"] });
    qc.invalidateQueries({ queryKey: ["scheduler-tasks"] });
    qc.invalidateQueries({ queryKey: ["scheduler-goals"] });
    qc.invalidateQueries({ queryKey: ["analytics"] });
  };
  const toggleTask = useMutation({
    mutationFn: (t: Task) => schedulerApi.updateTask(t.id, { completed: !t.completed }),
    onSuccess: (_d, t) => { invalidateAll(); if (!t.completed) touchStreak(qc, "task_completed"); },
  });
  const deleteTask = useMutation({ mutationFn: (id: string) => schedulerApi.deleteTask(id), onSuccess: invalidateAll });
  const addOpp = useMutation({ mutationFn: (id: string) => schedulerApi.addOpportunityToScheduler(id), onSuccess: () => { invalidateAll(); Alert.alert("Added", "Added to your scheduler."); } });

  // Jobs -> Plan: one tap to Save or Apply an opportunity as a tracked application.
  const saveOpp = useMutation({
    mutationFn: ({ opp, status }: { opp: any; status: "saved" | "applied" }) =>
      schedulerApi.createApplication({ company: opp?.org || opp?.title || "Opportunity", roleTitle: opp?.title || "", source: "Kommunitea", status }),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["applications"] });
      qc.invalidateQueries({ queryKey: ["scheduler-goals"] });
      if (v.status === "applied") touchStreak(qc, "job_saved");
      Alert.alert(v.status === "applied" ? "Applied" : "Saved", v.status === "applied" ? "Added to your tracker as Applied." : "Saved to your tracker.");
    },
    onError: () => Alert.alert("Could not add", "Please try again."),
  });
  const createTask = useMutation({
    mutationFn: (p: { title: string; category: TaskCategory; priority: "high" | "medium" | "low"; dueAt: string | null }) => schedulerApi.createTask(p),
    onSuccess: () => { invalidateAll(); setAddOpen(false); },
    onError: (e) => Alert.alert("Could not add task", e instanceof Error ? e.message : ""),
  });

  const overview = overviewQ.data as Overview | undefined;
  const tasks = tasksQ.data ?? [];
  const goals = goalsQ.data ?? [];
  const opps = oppsQ.data ?? [];
  const careerScore = analyticsQ.data?.careerScore ?? 0;
  const streakData = streakQ.data;
  const streak = streakData?.currentStreak ?? 0;
  const longestStreak = streakData?.longestStreak ?? 0;

  const week = useMemo(() => {
    const base = new Date(selectedDate);
    const start = new Date(base);
    start.setDate(base.getDate() - ((base.getDay() + 6) % 7)); // Monday of selected week
    return Array.from({ length: 7 }, (_, i) => { const d = new Date(start); d.setDate(start.getDate() + i); return d; });
  }, [selectedDate]);

  const tasksOn = (d: Date) => tasks.filter((t) => t.dueAt && sameDay(new Date(t.dueAt), d));
  const hasTaskOn = (d: Date) => tasks.some((t) => t.dueAt && sameDay(new Date(t.dueAt), d));

  const focusCards = useMemo(() => {
    const cards: { title: string; sub: string; progress?: number; target?: number; badge?: string; color: string }[] = [];
    goals.slice(0, 2).forEach((g) => cards.push({ title: g.title, sub: `${g.progress} of ${g.target} completed`, progress: g.progress, target: g.target, color: colors.primary }));
    const interview = tasks.find((t) => t.category === "interview" && !t.completed);
    if (interview) cards.push({ title: interview.title, sub: interview.dueAt ? clock(interview.dueAt) : "Scheduled", badge: "Upcoming", color: colors.success });
    return cards.slice(0, 3);
  }, [goals, tasks, colors]);

  // Real weekly progress only (no fabricated numbers).
  const weekTasks = tasks.filter((t) => t.dueAt && new Date(t.dueAt) >= week[0]);
  const weekDone = weekTasks.filter((t) => t.completed).length;
  const weekTotal = weekTasks.length;
  const weekPct = weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0;

  // Real consistency from the streak history (last 7 days); null when there's no data yet.
  const chartData = useMemo(() => {
    const h = streakData?.history ?? [];
    if (!h.length) return null;
    return h.slice(-7).map((d) => d.count);
  }, [streakData]);

  if (overviewQ.isLoading && tasksQ.isLoading) {
    return <View style={styles.loading}><ActivityIndicator size="large" color={colors.primary} /></View>;
  }

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.headerTitle}>Plan</Text>
        <View style={styles.headerIcons}>
          <TouchableOpacity style={[styles.headerIcon, view === "timeline" && styles.headerIconOn]} onPress={() => setView(view === "dashboard" ? "timeline" : "dashboard")}>
            <Ionicons name="calendar-outline" size={20} color={view === "timeline" ? colors.primary : colors.text} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerIcon} onPress={() => navigation.navigate("FeedTab", { screen: "Notifications" })}><Ionicons name="notifications-outline" size={20} color={colors.text} /></TouchableOpacity>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: insets.bottom + 130 }}>
        {view === "dashboard" ? (
          <DashboardView
            colors={colors} styles={styles} firstName={firstName} careerScore={careerScore}
            week={week} selectedDate={selectedDate}
            onSelectDate={(d: Date) => { setSelectedDate(d); if (!sameDay(d, new Date())) { setView("timeline"); setTlTab("Day"); } }}
            hasTaskOn={hasTaskOn} focusCards={focusCards} streak={streak} longestStreak={longestStreak}
            weekPct={weekPct} weekDone={weekDone} weekTotal={weekTotal} chartData={chartData} opps={opps} addOpp={addOpp} saveOpp={saveOpp}
          />
        ) : (
          <TimelineView
            colors={colors} styles={styles} tlTab={tlTab} setTlTab={setTlTab}
            selectedDate={selectedDate} setSelectedDate={setSelectedDate} week={week}
            tasks={tasks} tasksOn={tasksOn} hasTaskOn={hasTaskOn} filter={filter} setFilter={setFilter}
            toggleTask={toggleTask} deleteTask={deleteTask} opps={opps}
          />
        )}
      </ScrollView>

      <TouchableOpacity style={[styles.fab, { bottom: insets.bottom + 96 }]} activeOpacity={0.85} onPress={() => setAddOpen(true)}>
        <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} style={styles.fabGrad}><Ionicons name="add" size={30} color="#fff" /></LinearGradient>
      </TouchableOpacity>

      <AddTaskModal
        visible={addOpen} onClose={() => setAddOpen(false)} colors={colors} styles={styles}
        initialDate={selectedDate} saving={createTask.isPending}
        onSave={(p) => createTask.mutate(p)}
      />
    </View>
  );
}

// ---------------- ADD TASK MODAL (fully functional) ----------------
function AddTaskModal({ visible, onClose, colors, styles, initialDate, onSave, saving }: {
  visible: boolean; onClose: () => void; colors: any; styles: any; initialDate: Date; saving: boolean;
  onSave: (p: { title: string; category: TaskCategory; priority: "high" | "medium" | "low"; dueAt: string | null }) => void;
}) {
  const [title, setTitle] = useState("");
  const [cat, setCat] = useState<TaskCategory>("job_deadline");
  const [priority, setPriority] = useState<"high" | "medium" | "low">("medium");
  const [date, setDate] = useState<Date>(initialDate);
  const [time, setTime] = useState<string>("09:00");

  const next14 = useMemo(() => Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i); return d; }), [visible]);

  const reset = () => { setTitle(""); setCat("job_deadline"); setPriority("medium"); setTime("09:00"); };
  const save = () => {
    if (!title.trim()) return;
    const [hh, mm] = time.split(":").map(Number);
    const due = new Date(date); due.setHours(hh, mm, 0, 0);
    onSave({ title: title.trim(), category: cat, priority, dueAt: due.toISOString() });
    reset();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View style={styles.modalSheet}>
        <View style={styles.modalHandle} />
        <Text style={styles.modalTitle}>New Task</Text>

        <TextInput
          style={styles.modalInput} value={title} onChangeText={(t) => { setTitle(t); }}
          onBlur={() => { if (title.trim()) setCat(suggestCategory(title)); }}
          placeholder="What do you need to do?" placeholderTextColor={colors.textFaint} autoFocus
        />

        <Text style={styles.modalLabel}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modalChips}>
          {CATS.map((c) => (
            <TouchableOpacity key={c.key} onPress={() => setCat(c.key)} style={[styles.mChip, cat === c.key && { backgroundColor: catColor(c.key, colors), borderColor: catColor(c.key, colors) }]}>
              <Text style={[styles.mChipText, cat === c.key && { color: "#fff" }]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <Text style={styles.modalLabel}>Date</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.modalChips}>
          {next14.map((d) => {
            const on = sameDay(d, date);
            return (
              <TouchableOpacity key={d.toISOString()} onPress={() => setDate(d)} style={[styles.mDate, on && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
                <Text style={[styles.mDateDow, on && { color: "rgba(255,255,255,0.85)" }]}>{DOW[d.getDay()]}</Text>
                <Text style={[styles.mDateNum, on && { color: "#fff" }]}>{d.getDate()}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.modalLabel}>Time</Text>
        <View style={styles.modalChipsWrap}>
          {TIME_SLOTS.map((t) => (
            <TouchableOpacity key={t} onPress={() => setTime(t)} style={[styles.mChip, time === t && { backgroundColor: colors.primary, borderColor: colors.primary }]}>
              <Text style={[styles.mChipText, time === t && { color: "#fff" }]}>{t}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.modalLabel}>Priority</Text>
        <View style={styles.modalChipsWrap}>
          {(["high", "medium", "low"] as const).map((p) => {
            const c = p === "high" ? colors.danger : p === "medium" ? colors.warning : colors.success;
            return (
              <TouchableOpacity key={p} onPress={() => setPriority(p)} style={[styles.mChip, priority === p && { backgroundColor: c, borderColor: c }]}>
                <Text style={[styles.mChipText, { textTransform: "capitalize" }, priority === p && { color: "#fff" }]}>{p}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity style={[styles.modalSave, (!title.trim() || saving) && { opacity: 0.5 }]} onPress={save} disabled={!title.trim() || saving}>
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.modalSaveText}>Add Task</Text>}
        </TouchableOpacity>
      </View>
    </Modal>
  );
}

// ---------------- DASHBOARD VIEW ----------------
function DashboardView({ colors, styles, firstName, careerScore, week, selectedDate, onSelectDate, hasTaskOn, focusCards, streak, longestStreak, weekPct, weekDone, weekTotal, chartData, opps, addOpp, saveOpp }: any) {
  const topOpp = opps[0] as Opportunity | undefined;
  return (
    <View>
      <View style={styles.greetBlock}>
        <View style={{ flex: 1 }}>
          <Text style={styles.greetSmall}>{greeting()}, {firstName} 👋</Text>
          <Text style={styles.headline}>Your career journey starts today.</Text>
        </View>
      </View>
      <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.scoreCard}>
        <View><Text style={styles.scoreLabel}>Career Score</Text><Text style={styles.scoreNum}>{careerScore}</Text></View>
        <View style={styles.scoreRing}><Ionicons name="trending-up" size={26} color="#fff" /></View>
      </LinearGradient>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dateStrip}>
        {week.map((d: Date) => {
          const on = sameDay(d, selectedDate);
          return (
            <TouchableOpacity key={d.toISOString()} onPress={() => onSelectDate(d)}>
              {on ? (
                <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} style={[styles.datePill, styles.datePillOn]}>
                  <Text style={styles.dateDowOn}>{DOW[d.getDay()]}</Text><Text style={styles.dateNumOn}>{d.getDate()}</Text>
                  <View style={[styles.dateDot, { backgroundColor: "#fff" }]} />
                </LinearGradient>
              ) : (
                <View style={styles.datePill}>
                  <Text style={styles.dateDow}>{DOW[d.getDay()]}</Text><Text style={styles.dateNum}>{d.getDate()}</Text>
                  <View style={[styles.dateDot, { backgroundColor: hasTaskOn(d) ? colors.primary : "transparent" }]} />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>Today's Focus</Text>
        <View style={styles.aiBadge}><Ionicons name="sparkles" size={11} color={colors.accent} /><Text style={styles.aiBadgeText}>AI INSIGHTS</Text></View>
      </View>
      {focusCards.length === 0 ? (
        <View style={[styles.focusCard, styles.shadow]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.focusTitle}>No focus items yet</Text>
            <Text style={styles.focusSub}>Add a goal or schedule an interview to see your focus here.</Text>
          </View>
          <Ionicons name="sparkles-outline" size={24} color={colors.textFaint} />
        </View>
      ) : null}
      {focusCards.map((f: any, i: number) => (
        <View key={i} style={[styles.focusCard, styles.shadow]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.focusTitle}>{f.title}</Text>
            <Text style={styles.focusSub}>{f.sub}</Text>
            {f.progress != null && f.target != null ? (
              <View style={styles.focusTrack}><View style={[styles.focusFill, { width: `${Math.round((f.progress / f.target) * 100)}%`, backgroundColor: f.color }]} /></View>
            ) : null}
          </View>
          {f.badge ? (
            <View style={[styles.focusBadge, { backgroundColor: f.color + "22" }]}><Text style={[styles.focusBadgeText, { color: f.color }]}>{f.badge}</Text></View>
          ) : f.progress != null && f.progress >= (f.target ?? 99) ? (
            <Ionicons name="checkmark-circle" size={26} color={colors.success} />
          ) : (
            <ProgressRing pct={f.target ? f.progress / f.target : 0} color={f.color} />
          )}
        </View>
      ))}

      <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Career Momentum</Text></View>
      <View style={[styles.streakCard, styles.shadow]}>
        <LinearGradient colors={streak > 0 ? ["#FFB024", "#F5860B"] : [colors.cardAlt, colors.cardAlt]} style={styles.streakFlame}>
          <Ionicons name="flame" size={22} color={streak > 0 ? "#fff" : colors.textMuted} />
        </LinearGradient>
        <View style={{ flex: 1 }}>
          {streak > 0 ? (
            <>
              <Text style={styles.streakTitle}>{streak} Day Streak</Text>
              <Text style={styles.streakSub}>{longestStreak > streak ? `Longest: ${longestStreak} days. Keep going!` : "You're on your best streak ever!"}</Text>
            </>
          ) : (
            <>
              <Text style={styles.streakTitle}>Start your streak today</Text>
              <Text style={styles.streakSub}>Do something on Kommunitea to begin.</Text>
            </>
          )}
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.textFaint} />
      </View>

      <View style={styles.miniRow}>
        <View style={[styles.miniCard, styles.shadow]}>
          <Text style={styles.miniLabel}>Weekly Progress</Text><Text style={styles.miniBig}>{weekPct}%</Text>
          <View style={styles.miniTrack}><View style={[styles.miniFill, { width: `${weekPct}%` }]} /></View>
          <Text style={styles.miniSub}>{weekTotal ? `${weekDone}/${weekTotal} completed` : "No tasks this week"}</Text>
        </View>
        <View style={[styles.miniCard, styles.shadow]}>
          <Text style={styles.miniLabel}>Longest Streak</Text><Text style={styles.miniBig}>{longestStreak}</Text>
          {chartData ? <LineChart data={chartData} color={colors.primary} /> : <View style={styles.chartEmpty}><Text style={styles.chartEmptyText}>No activity yet</Text></View>}
          <View style={styles.chartLabels}>{["M", "T", "W", "T", "F", "S", "S"].map((l, i) => <Text key={i} style={styles.chartLabel}>{l}</Text>)}</View>
        </View>
      </View>

      <ApplicationTracker colors={colors} />

      <View style={styles.sectionHead}><Text style={styles.sectionTitle}>Opportunities for you</Text><Text style={styles.viewAll}>View all</Text></View>
      <View style={[styles.oppCard, styles.shadow]}>
        <View style={styles.oppLogo}><Text style={styles.oppLogoText}>{(topOpp?.org ?? "Amazon")[0]}</Text></View>
        <View style={{ flex: 1 }}>
          <Text style={styles.oppTitle}>{topOpp?.title ?? "Amazon Graduate Scheme 2025"}</Text>
          <Text style={styles.oppMeta}>{topOpp?.location ?? "London, UK"} • Graduate</Text>
        </View>
        <View style={{ gap: 6, alignItems: "flex-end" }}>
          <TouchableOpacity style={styles.applyBtn} onPress={() => saveOpp.mutate({ opp: topOpp, status: "applied" })}>
            <Text style={styles.applyText}>Apply</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => saveOpp.mutate({ opp: topOpp, status: "saved" })}>
            <Text style={styles.saveLink}>Save to Plan</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

// ---------------- TIMELINE VIEW (Day/Week/Month/Timeline all functional) ----------------
function TimelineView({ colors, styles, tlTab, setTlTab, selectedDate, setSelectedDate, week, tasks, tasksOn, hasTaskOn, filter, setFilter, toggleTask, deleteTask, opps }: any) {
  const tabs: TLTab[] = ["Day", "Week", "Month", "Timeline"];
  const chips: { key: "all" | TaskCategory; label: string }[] = [
    { key: "all", label: "All" }, { key: "job_deadline", label: "Applications" },
    { key: "interview", label: "Interviews" }, { key: "networking", label: "Networking" },
    { key: "community_event", label: "Events" },
  ];
  const event = (opps as Opportunity[]).find((o) => o.kind === "event");
  const dayTasks = (tasksOn(selectedDate) as Task[]);

  return (
    <View>
      <View style={styles.segment}>
        {tabs.map((t) => (
          <TouchableOpacity key={t} style={{ flex: 1 }} onPress={() => setTlTab(t)}>
            {tlTab === t ? (
              <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} style={styles.segOn}><Text style={styles.segTextOn}>{t}</Text></LinearGradient>
            ) : (<View style={styles.segOff}><Text style={styles.segText}>{t}</Text></View>)}
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.dateTitleRow}>
        <Text style={styles.dateTitle}>{DOW_FULL[selectedDate.getDay()]}, {selectedDate.getDate()} {MONTHS[selectedDate.getMonth()]}</Text>
        <TouchableOpacity onPress={() => setSelectedDate(new Date())}><Text style={styles.viewAll}>Today</Text></TouchableOpacity>
      </View>

      {/* DAY */}
      {tlTab === "Day" ? (
        <DayAgenda colors={colors} styles={styles} dayTasks={dayTasks} toggleTask={toggleTask} deleteTask={deleteTask} event={event} />
      ) : null}

      {/* TIMELINE (hourly) */}
      {tlTab === "Timeline" ? (
        <HourlyTimeline colors={colors} styles={styles} dayTasks={dayTasks} event={event} />
      ) : null}

      {/* WEEK */}
      {tlTab === "Week" ? (
        <View style={{ marginTop: 8 }}>
          {week.map((d: Date) => {
            const dt = tasksOn(d) as Task[];
            const isSel = sameDay(d, selectedDate);
            return (
              <View key={d.toISOString()} style={styles.weekDay}>
                <TouchableOpacity style={styles.weekDayHead} onPress={() => setSelectedDate(d)}>
                  <Text style={[styles.weekDayName, isSel && { color: colors.primary }]}>{DOW_FULL[d.getDay()]} {d.getDate()}</Text>
                  <Text style={styles.weekDayCount}>{dt.length ? `${dt.length} task${dt.length > 1 ? "s" : ""}` : "Free"}</Text>
                </TouchableOpacity>
                {dt.map((t) => (
                  <View key={t.id} style={[styles.weekTask, { borderLeftColor: t.completed ? colors.success : catColor(t.category, colors) }]}>
                    <Text style={[styles.weekTaskTitle, t.completed && styles.taskDone]}>{t.title}</Text>
                    <Text style={styles.weekTaskTime}>{clock(t.dueAt)}</Text>
                  </View>
                ))}
              </View>
            );
          })}
        </View>
      ) : null}

      {/* MONTH */}
      {tlTab === "Month" ? (
        <MonthGrid colors={colors} styles={styles} selectedDate={selectedDate} setSelectedDate={setSelectedDate} hasTaskOn={hasTaskOn} dayTasks={dayTasks} toggleTask={toggleTask} />
      ) : null}

      {/* ALL TASKS (always shown under any tab) */}
      <View style={styles.sectionHead}>
        <Text style={styles.sectionTitle}>All Tasks</Text>
        <View style={styles.filterBtn}><Ionicons name="options-outline" size={16} color={colors.text} /></View>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {chips.map((c) => (
          <TouchableOpacity key={c.key} onPress={() => setFilter(c.key)} style={[styles.chip, filter === c.key && styles.chipOn]}>
            <Text style={[styles.chipText, filter === c.key && styles.chipTextOn]}>{c.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
      {(() => {
        const list = (filter === "all" ? tasks : tasks.filter((t: Task) => t.category === filter)) as Task[];
        if (list.length === 0) return <Text style={styles.empty}>No tasks here yet. Tap + to add one.</Text>;
        return list.map((t) => (
          <View key={t.id} style={[styles.taskCard, { borderLeftColor: t.completed ? colors.success : catColor(t.category, colors) }]}>
            <TouchableOpacity onPress={() => toggleTask.mutate(t)}>
              {t.completed ? <View style={styles.checkOn}><Ionicons name="checkmark" size={14} color="#fff" /></View> : <View style={styles.checkOff} />}
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={[styles.taskTitle, t.completed && styles.taskDone]}>{t.title}</Text>
              <Text style={styles.taskMeta}>{t.completed ? `Completed${t.completedAt ? " " + clock(t.completedAt) : ""}` : `${t.category.replace("_", " ")}${t.dueAt ? " • " + new Date(t.dueAt).toLocaleDateString([], { day: "numeric", month: "short" }) : ""}`}</Text>
            </View>
            <TouchableOpacity onPress={() => deleteTask.mutate(t.id)}><Ionicons name="trash-outline" size={18} color={colors.textFaint} /></TouchableOpacity>
          </View>
        ));
      })()}
    </View>
  );
}

function DayAgenda({ colors, styles, dayTasks, toggleTask, deleteTask, event }: any) {
  return (
    <View>
      <View style={styles.allDayRow}>
        <Text style={styles.allDayLabel}>All Day</Text>
        <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.allDayBar}>
          <Text style={styles.allDayText}>{event?.title ?? "No all-day events"}</Text><Ionicons name="notifications" size={15} color="#fff" />
        </LinearGradient>
      </View>
      <View style={{ marginTop: 12 }}>
        {(dayTasks as Task[]).length === 0 ? (
          <Text style={styles.empty}>Nothing scheduled for this day. Tap + to add.</Text>
        ) : (dayTasks as Task[]).map((t) => (
          <View key={t.id} style={[styles.dayTask, { borderLeftColor: catColor(t.category, colors) }]}>
            <View style={[styles.tlIcon, { backgroundColor: catColor(t.category, colors) }]}><Ionicons name={tlIcon(t.category)} size={14} color="#fff" /></View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.dayTaskTitle, t.completed && styles.taskDone]}>{t.title}</Text>
              <Text style={styles.dayTaskTime}>{clock(t.dueAt)} • {t.category.replace("_", " ")}</Text>
            </View>
            <TouchableOpacity onPress={() => toggleTask.mutate(t)}>
              {t.completed ? <Ionicons name="checkmark-circle" size={24} color={colors.success} /> : <View style={styles.checkOff} />}
            </TouchableOpacity>
          </View>
        ))}
      </View>
    </View>
  );
}

function HourlyTimeline({ colors, styles, dayTasks, event }: any) {
  const hours = Array.from({ length: 10 }, (_, i) => 9 + i); // 09..18
  const taskAt = (h: number) => (dayTasks as Task[]).filter((t) => t.dueAt && new Date(t.dueAt).getHours() === h);
  return (
    <View style={styles.timeline}>
      {event ? (
        <View style={styles.allDayRow}>
          <Text style={styles.allDayLabel}>All Day</Text>
          <LinearGradient colors={[colors.gradientFrom, colors.gradientTo]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.allDayBar}>
            <Text style={styles.allDayText}>{event.title}</Text><Ionicons name="notifications" size={15} color="#fff" />
          </LinearGradient>
        </View>
      ) : null}
      {hours.map((h) => {
        const items = taskAt(h);
        return (
          <View key={h} style={styles.tlRow}>
            <Text style={styles.tlTime}>{String(h).padStart(2, "0")}:00</Text>
            <View style={{ flex: 1, gap: 8 }}>
              {items.length === 0 ? <View style={styles.tlEmpty} /> : items.map((t) => (
                <View key={t.id} style={[styles.tlBlock, { backgroundColor: catColor(t.category, colors) + "26", borderLeftColor: catColor(t.category, colors) }]}>
                  <View style={[styles.tlIcon, { backgroundColor: catColor(t.category, colors) }]}><Ionicons name={tlIcon(t.category)} size={14} color="#fff" /></View>
                  <Text style={styles.tlTitle}>{t.title}</Text>
                </View>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function MonthGrid({ colors, styles, selectedDate, setSelectedDate, hasTaskOn, dayTasks, toggleTask }: any) {
  const year = selectedDate.getFullYear(), month = selectedDate.getMonth();
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7; // Monday-first
  const daysIn = new Date(year, month + 1, 0).getDate();
  const cells: (Date | null)[] = [...Array(lead).fill(null), ...Array.from({ length: daysIn }, (_, i) => new Date(year, month, i + 1))];
  const today = new Date();
  return (
    <View>
      <View style={styles.monthHead}>
        {["M", "T", "W", "T", "F", "S", "S"].map((l, i) => <Text key={i} style={styles.monthDow}>{l}</Text>)}
      </View>
      <View style={styles.monthGrid}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={styles.monthCell} />;
          const sel = sameDay(d, selectedDate), isToday = sameDay(d, today);
          return (
            <TouchableOpacity key={i} style={styles.monthCell} onPress={() => setSelectedDate(d)}>
              <View style={[styles.monthDayWrap, sel && { backgroundColor: colors.primary }, !sel && isToday && { borderWidth: 1, borderColor: colors.primary }]}>
                <Text style={[styles.monthDay, sel && { color: "#fff" }]}>{d.getDate()}</Text>
              </View>
              {hasTaskOn(d) ? <View style={[styles.monthDot, { backgroundColor: sel ? colors.primary : colors.accent }]} /> : <View style={{ height: 5 }} />}
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={{ marginTop: 8 }}>
        {(dayTasks as Task[]).length === 0 ? (
          <Text style={styles.empty}>No tasks on {selectedDate.getDate()} {MONTHS[month]}.</Text>
        ) : (dayTasks as Task[]).map((t) => (
          <View key={t.id} style={[styles.taskCard, { borderLeftColor: t.completed ? colors.success : catColor(t.category, colors) }]}>
            <TouchableOpacity onPress={() => toggleTask.mutate(t)}>
              {t.completed ? <View style={styles.checkOn}><Ionicons name="checkmark" size={14} color="#fff" /></View> : <View style={styles.checkOff} />}
            </TouchableOpacity>
            <View style={{ flex: 1 }}><Text style={[styles.taskTitle, t.completed && styles.taskDone]}>{t.title}</Text><Text style={styles.taskMeta}>{clock(t.dueAt)}</Text></View>
          </View>
        ))}
      </View>
    </View>
  );
}

function ProgressRing({ pct, color }: { pct: number; color: string }) {
  const r = 13, c = 2 * Math.PI * r;
  return (
    <Svg width={32} height={32}>
      <SvgCircle cx={16} cy={16} r={r} stroke={color + "33"} strokeWidth={3} fill="none" />
      <SvgCircle cx={16} cy={16} r={r} stroke={color} strokeWidth={3} fill="none" strokeDasharray={`${c}`} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" transform="rotate(-90 16 16)" />
    </Svg>
  );
}
function LineChart({ data, color }: { data: number[]; color: string }) {
  const w = 120, h = 36, max = Math.max(...data, 1);
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * w},${h - (v / max) * (h - 6) - 3}`).join(" ");
  return <Svg width={w} height={h} style={{ marginTop: 8 }}><Polyline points={pts} fill="none" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"], mode: string) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  shadow: mode === "dark" ? { shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 5 } : { shadowColor: "#5B6072", shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: "800", color: colors.text, letterSpacing: -0.5 },
  headerIcons: { flexDirection: "row", gap: 10 },
  headerIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  headerIconOn: { borderColor: colors.primary, backgroundColor: colors.primary + "1A" },
  greetBlock: { flexDirection: "row", alignItems: "center", paddingHorizontal: 18, marginTop: 4 },
  greetSmall: { fontSize: 14, color: colors.textMuted, fontWeight: "600" },
  headline: { fontSize: 26, fontWeight: "800", color: colors.text, marginTop: 6, lineHeight: 32, letterSpacing: -0.5 },
  scoreCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginHorizontal: 18, marginTop: 16, borderRadius: radius.xl, padding: 18 },
  scoreLabel: { fontSize: 13, color: "rgba(255,255,255,0.85)", fontWeight: "600" },
  scoreNum: { fontSize: 38, fontWeight: "800", color: "#fff", marginTop: 2 },
  scoreRing: { width: 54, height: 54, borderRadius: 27, backgroundColor: "rgba(255,255,255,0.18)", alignItems: "center", justifyContent: "center" },
  dateStrip: { paddingHorizontal: 14, gap: 8, paddingTop: 18 },
  datePill: { width: 52, paddingVertical: 12, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", gap: 4 },
  datePillOn: { borderWidth: 0 },
  dateDow: { fontSize: 11, color: colors.textMuted, fontWeight: "700" },
  dateDowOn: { fontSize: 11, color: "rgba(255,255,255,0.85)", fontWeight: "700" },
  dateNum: { fontSize: 17, color: colors.text, fontWeight: "800" },
  dateNumOn: { fontSize: 17, color: "#fff", fontWeight: "800" },
  dateDot: { width: 5, height: 5, borderRadius: 2.5 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, marginTop: 24, marginBottom: 12 },
  sectionTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  aiBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.accent + "1A", paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  aiBadgeText: { fontSize: 9, fontWeight: "800", color: colors.accent, letterSpacing: 0.5 },
  viewAll: { fontSize: 13, color: colors.primary, fontWeight: "700" },
  focusCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 16, marginHorizontal: 18, marginBottom: 10 },
  focusTitle: { fontSize: 15, fontWeight: "700", color: colors.text },
  focusSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 3 },
  focusTrack: { height: 6, backgroundColor: colors.cardAlt, borderRadius: 999, overflow: "hidden", marginTop: 10 },
  focusFill: { height: 6, borderRadius: 999 },
  focusBadge: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
  focusBadgeText: { fontSize: 11, fontWeight: "800" },
  streakCard: { flexDirection: "row", alignItems: "center", gap: 14, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: mode === "dark" ? "#F59E0B44" : "#F5C97A", padding: 16, marginHorizontal: 18 },
  streakFlame: { width: 46, height: 46, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  streakTitle: { fontSize: 17, fontWeight: "800", color: colors.text },
  streakSub: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  miniRow: { flexDirection: "row", gap: 12, paddingHorizontal: 18, marginTop: 12 },
  miniCard: { flex: 1, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14 },
  miniLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "700" },
  miniBig: { fontSize: 22, fontWeight: "800", color: colors.text, marginTop: 6 },
  miniTrack: { height: 6, backgroundColor: colors.cardAlt, borderRadius: 999, overflow: "hidden", marginTop: 10 },
  miniFill: { height: 6, backgroundColor: colors.primary, borderRadius: 999 },
  miniSub: { fontSize: 11, color: colors.textMuted, marginTop: 8 },
  chartLabels: { flexDirection: "row", justifyContent: "space-between", marginTop: 4 },
  chartEmpty: { height: 36, marginTop: 8, alignItems: "center", justifyContent: "center" },
  chartEmptyText: { fontSize: 10, color: colors.textFaint },
  chartLabel: { fontSize: 9, color: colors.textFaint, fontWeight: "600" },
  oppCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: 14, marginHorizontal: 18 },
  oppLogo: { width: 46, height: 46, borderRadius: 13, backgroundColor: "#FF9900", alignItems: "center", justifyContent: "center" },
  oppLogoText: { color: "#fff", fontWeight: "800", fontSize: 20 },
  oppTitle: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  oppMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  applyBtn: { backgroundColor: colors.primary, paddingHorizontal: 18, paddingVertical: 9, borderRadius: 999 },
  applyText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  saveLink: { color: colors.primary, fontWeight: "700", fontSize: 12 },
  segment: { flexDirection: "row", marginHorizontal: 18, marginTop: 8, backgroundColor: colors.card, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 4, gap: 4 },
  segOn: { paddingVertical: 9, borderRadius: 11, alignItems: "center" },
  segOff: { paddingVertical: 9, borderRadius: 11, alignItems: "center" },
  segTextOn: { color: "#fff", fontWeight: "800", fontSize: 13 },
  segText: { color: colors.textMuted, fontWeight: "700", fontSize: 13 },
  dateTitleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 18, marginTop: 20 },
  dateTitle: { fontSize: 18, fontWeight: "800", color: colors.text },
  allDayRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 18, marginTop: 16 },
  allDayLabel: { fontSize: 11, color: colors.textMuted, fontWeight: "700", width: 48 },
  allDayBar: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, paddingVertical: 11, borderRadius: 12 },
  allDayText: { color: "#fff", fontWeight: "700", fontSize: 13 },
  timeline: { paddingHorizontal: 18, marginTop: 16, gap: 10 },
  tlRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, minHeight: 30 },
  tlTime: { width: 56, fontSize: 12, color: colors.textMuted, fontWeight: "600", paddingTop: 4 },
  tlEmpty: { height: 1, backgroundColor: colors.border, marginTop: 14 },
  tlBlock: { flexDirection: "row", alignItems: "center", gap: 10, borderLeftWidth: 4, borderRadius: 12, padding: 12 },
  tlIcon: { width: 26, height: 26, borderRadius: 9, alignItems: "center", justifyContent: "center" },
  tlTitle: { fontSize: 14, fontWeight: "700", color: colors.text, flex: 1 },
  dayTask: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, padding: 14, marginHorizontal: 18, marginBottom: 10 },
  dayTaskTitle: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  dayTaskTime: { fontSize: 12, color: colors.textMuted, marginTop: 2, textTransform: "capitalize" },
  weekDay: { paddingHorizontal: 18, marginTop: 14 },
  weekDayHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  weekDayName: { fontSize: 14, fontWeight: "800", color: colors.text },
  weekDayCount: { fontSize: 12, color: colors.textMuted },
  weekTask: { borderLeftWidth: 3, backgroundColor: colors.card, borderRadius: 10, padding: 10, marginBottom: 6, flexDirection: "row", justifyContent: "space-between" },
  weekTaskTitle: { fontSize: 13.5, color: colors.text, fontWeight: "600", flex: 1 },
  weekTaskTime: { fontSize: 11, color: colors.textMuted, marginLeft: 8 },
  monthHead: { flexDirection: "row", paddingHorizontal: 14, marginTop: 16 },
  monthDow: { flex: 1, textAlign: "center", fontSize: 11, color: colors.textMuted, fontWeight: "700" },
  monthGrid: { flexDirection: "row", flexWrap: "wrap", paddingHorizontal: 10, marginTop: 8 },
  monthCell: { width: `${100 / 7}%`, alignItems: "center", paddingVertical: 4 },
  monthDayWrap: { width: 34, height: 34, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  monthDay: { fontSize: 14, color: colors.text, fontWeight: "600" },
  monthDot: { width: 5, height: 5, borderRadius: 2.5, marginTop: 2 },
  filterBtn: { width: 34, height: 34, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" },
  chipRow: { paddingHorizontal: 18, gap: 8, paddingBottom: 4 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  chipTextOn: { color: "#fff" },
  taskCard: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, borderLeftWidth: 4, padding: 14, marginHorizontal: 18, marginTop: 10 },
  checkOff: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.border },
  checkOn: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  taskTitle: { fontSize: 14.5, fontWeight: "700", color: colors.text },
  taskDone: { textDecorationLine: "line-through", color: colors.textMuted },
  taskMeta: { fontSize: 12, color: colors.textMuted, marginTop: 2, textTransform: "capitalize" },
  empty: { color: colors.textMuted, fontSize: 14, textAlign: "center", paddingVertical: 24, paddingHorizontal: 18 },
  fab: { position: "absolute", right: 20, width: 58, height: 58, borderRadius: 29, overflow: "hidden", shadowColor: colors.primary, shadowOpacity: 0.5, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 10 },
  fabGrad: { flex: 1, alignItems: "center", justifyContent: "center" },
  // modal
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)" },
  modalSheet: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: colors.bgElevated, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 20, paddingBottom: 36 },
  modalHandle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: 14 },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.text, marginBottom: 14 },
  modalInput: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: 14, paddingVertical: 13, fontSize: 15, color: colors.text },
  modalLabel: { fontSize: 12, fontWeight: "800", color: colors.textMuted, letterSpacing: 0.5, marginTop: 16, marginBottom: 8, textTransform: "uppercase" },
  modalChips: { gap: 8, paddingRight: 8 },
  modalChipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  mChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  mChipText: { fontSize: 12.5, fontWeight: "700", color: colors.textMuted },
  mDate: { width: 46, paddingVertical: 8, borderRadius: 12, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center" },
  mDateDow: { fontSize: 10, color: colors.textMuted, fontWeight: "700" },
  mDateNum: { fontSize: 15, color: colors.text, fontWeight: "800", marginTop: 2 },
  modalSave: { backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: 15, alignItems: "center", marginTop: 22 },
  modalSaveText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
