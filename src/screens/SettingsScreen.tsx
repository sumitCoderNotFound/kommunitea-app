import { useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, Alert, ActivityIndicator } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme";
import { useAuth } from "../store/auth";
import { accountApi } from "../api/services";

export default function SettingsScreen() {
  const { colors, mode, setMode } = useTheme();
  const styles = makeStyles(colors);
  const logout = useAuth((s) => s.logout);
  const [pushNotifs, setPushNotifs] = useState(true);
  const [emailNotifs, setEmailNotifs] = useState(true);
  const [exporting, setExporting] = useState(false);

  const isDark = mode === "dark";

  const exportData = async () => {
    setExporting(true);
    try {
      const data = await accountApi.myData();
      const summary = `Your data export is ready. It includes your profile, posts, and activity (${Object.keys(data ?? {}).length} sections).`;
      Alert.alert("Data exported", summary);
    } catch {
      Alert.alert("Could not export", "Please try again later.");
    } finally {
      setExporting(false);
    }
  };

  const confirmDelete = () => {
    Alert.alert(
      "Delete account?",
      "This permanently deletes your account and all your data. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await accountApi.deleteAccount();
              await logout();
            } catch {
              Alert.alert("Could not delete", "Please try again later.");
            }
          },
        },
      ]
    );
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
      {/* Appearance */}
      <Text style={styles.sectionLabel}>APPEARANCE</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name={isDark ? "moon" : "sunny"} size={18} color={colors.primary} /></View>
            <View>
              <Text style={styles.rowTitle}>Dark mode</Text>
              <Text style={styles.rowSub}>{isDark ? "On" : "Off"}</Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={(v) => setMode(v ? "dark" : "light")}
            trackColor={{ true: colors.primary, false: colors.cardAlt }}
            thumbColor="#fff"
          />
        </View>
        <View style={styles.themeChips}>
          <TouchableOpacity style={[styles.themeChip, isDark && styles.themeChipActive]} onPress={() => setMode("dark")}>
            <Ionicons name="moon" size={15} color={isDark ? "#fff" : colors.textMuted} />
            <Text style={[styles.themeChipText, isDark && styles.themeChipTextActive]}>Dark</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.themeChip, !isDark && styles.themeChipActive]} onPress={() => setMode("light")}>
            <Ionicons name="sunny" size={15} color={!isDark ? "#fff" : colors.textMuted} />
            <Text style={[styles.themeChipText, !isDark && styles.themeChipTextActive]}>Light</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Notifications */}
      <Text style={styles.sectionLabel}>NOTIFICATIONS</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name="notifications" size={18} color={colors.primary} /></View>
            <Text style={styles.rowTitle}>Push notifications</Text>
          </View>
          <Switch value={pushNotifs} onValueChange={setPushNotifs} trackColor={{ true: colors.primary, false: colors.cardAlt }} thumbColor="#fff" />
        </View>
        <View style={styles.divider} />
        <View style={styles.row}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name="mail" size={18} color={colors.primary} /></View>
            <Text style={styles.rowTitle}>Email updates</Text>
          </View>
          <Switch value={emailNotifs} onValueChange={setEmailNotifs} trackColor={{ true: colors.primary, false: colors.cardAlt }} thumbColor="#fff" />
        </View>
      </View>

      {/* Privacy & data */}
      <Text style={styles.sectionLabel}>PRIVACY & DATA</Text>
      <View style={styles.card}>
        <TouchableOpacity style={styles.row} onPress={exportData} disabled={exporting}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name="download" size={18} color={colors.primary} /></View>
            <View>
              <Text style={styles.rowTitle}>Download my data</Text>
              <Text style={styles.rowSub}>Export your profile and activity</Text>
            </View>
          </View>
          {exporting ? <ActivityIndicator color={colors.primary} size="small" /> : <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />}
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.row} onPress={() => Alert.alert("Privacy", "Your profile is visible to other members of the Kommunitea community. We never sell your data.")}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name="shield-checkmark" size={18} color={colors.primary} /></View>
            <Text style={styles.rowTitle}>Privacy</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textFaint} />
        </TouchableOpacity>
      </View>

      {/* Account */}
      <Text style={styles.sectionLabel}>ACCOUNT</Text>
      <View style={styles.card}>
        <TouchableOpacity style={styles.row} onPress={logout}>
          <View style={styles.rowLeft}>
            <View style={styles.iconBox}><Ionicons name="log-out" size={18} color={colors.textMuted} /></View>
            <Text style={styles.rowTitle}>Log out</Text>
          </View>
        </TouchableOpacity>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.row} onPress={confirmDelete}>
          <View style={styles.rowLeft}>
            <View style={[styles.iconBox, { backgroundColor: colors.danger + "22" }]}><Ionicons name="trash" size={18} color={colors.danger} /></View>
            <Text style={[styles.rowTitle, { color: colors.danger }]}>Delete account</Text>
          </View>
        </TouchableOpacity>
      </View>

      <Text style={styles.version}>Kommunitea · v1.0</Text>
    </ScrollView>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  sectionLabel: { fontSize: 11, fontWeight: "800", color: colors.textMuted, letterSpacing: 1, marginTop: 18, marginBottom: 8, marginLeft: 4 },
  card: { backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.border, overflow: "hidden" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14 },
  rowLeft: { flexDirection: "row", alignItems: "center", gap: 12, flex: 1 },
  iconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary + "1A", alignItems: "center", justifyContent: "center" },
  rowTitle: { fontSize: 15, fontWeight: "600", color: colors.text },
  rowSub: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: 62 },
  themeChips: { flexDirection: "row", gap: 10, padding: 14, paddingTop: 0 },
  themeChip: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 10, borderRadius: 12, backgroundColor: colors.cardAlt, borderWidth: 1, borderColor: colors.border },
  themeChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  themeChipText: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  themeChipTextActive: { color: "#fff" },
  version: { textAlign: "center", color: colors.textFaint, fontSize: 12, marginTop: 24 },
});
