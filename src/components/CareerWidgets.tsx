import { View, Text, StyleSheet } from "react-native";
import Svg, { Circle } from "react-native-svg";
import type { ConsistencyDay } from "../api/services";
import { useTheme, radius } from "../theme";

// Circular progress ring used for the "Career Score".
export function ScoreRing({ score, label, size = 120 }: { score: number; label?: string; size?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, score));
  const offset = c - (pct / 100) * c;

  return (
    <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.cardAlt} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={colors.primary} strokeWidth={stroke} fill="none"
          strokeDasharray={`${c} ${c}`} strokeDashoffset={offset} strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={styles.ringCenter}>
        <Text style={styles.ringScore}>{pct}</Text>
        {label ? <Text style={styles.ringLabel}>{label}</Text> : null}
      </View>
    </View>
  );
}

// 7-column consistency heatmap from the last ~10 weeks of activity.
export function Heatmap({ days }: { days: ConsistencyDay[] }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  if (!days?.length) return null;
  const recent = days.slice(-70); // ~10 weeks
  const cellColor = (count: number) => {
    if (count <= 0) return colors.cardAlt;
    if (count === 1) return colors.primary + "55";
    if (count === 2) return colors.primary + "99";
    return colors.primary;
  };
  // chunk into weeks of 7
  const weeks: ConsistencyDay[][] = [];
  for (let i = 0; i < recent.length; i += 7) weeks.push(recent.slice(i, i + 7));

  return (
    <View style={styles.heatmap}>
      {weeks.map((week, wi) => (
        <View key={wi} style={styles.heatCol}>
          {week.map((d, di) => (
            <View key={di} style={[styles.heatCell, { backgroundColor: cellColor(d.count) }]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  ringCenter: { position: "absolute", alignItems: "center" },
  ringScore: { fontSize: 30, fontWeight: "800", color: colors.text },
  ringLabel: { fontSize: 11, color: colors.textMuted, marginTop: -2 },
  heatmap: { flexDirection: "row", gap: 4, flexWrap: "wrap" },
  heatCol: { gap: 4 },
  heatCell: { width: 12, height: 12, borderRadius: 3 },
});
