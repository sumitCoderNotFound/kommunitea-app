import { useState, useRef } from "react";
import { Modal, View, Text, TouchableOpacity, StyleSheet, PanResponder, ActivityIndicator } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { captureRef } from "react-native-view-shot";
import { useTheme } from "../../theme";

const COLORS = ["#7C5CFF", "#FF6B81", "#34D399", "#F59E0B", "#0EA5E9", "#FFFFFF", "#111827"];

export default function DoodleCanvas({ visible, onClose, onSend }: { visible: boolean; onClose: () => void; onSend: (uri: string) => void }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const s = makeStyles(colors);
  const [paths, setPaths] = useState<{ d: string; color: string }[]>([]);
  const [current, setCurrent] = useState("");
  const [color, setColor] = useState(COLORS[0]);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<View>(null);
  const cur = useRef("");

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: (e) => { cur.current = `M${e.nativeEvent.locationX.toFixed(1)},${e.nativeEvent.locationY.toFixed(1)}`; setCurrent(cur.current); },
      onPanResponderMove: (e) => { cur.current += ` L${e.nativeEvent.locationX.toFixed(1)},${e.nativeEvent.locationY.toFixed(1)}`; setCurrent(cur.current); },
      onPanResponderRelease: () => { setPaths((p) => [...p, { d: cur.current, color: colorRef.current }]); cur.current = ""; setCurrent(""); },
    })
  ).current;

  // keep latest color for the responder closure
  const colorRef = useRef(color);
  colorRef.current = color;

  const undo = () => setPaths((p) => p.slice(0, -1));
  const clear = () => { setPaths([]); setCurrent(""); };

  const send = async () => {
    if (paths.length === 0) return;
    try {
      setSaving(true);
      const uri = await captureRef(canvasRef, { format: "png", quality: 0.9, result: "tmpfile" });
      onSend(uri);
      clear();
    } catch {
      // fail silently; user can retry
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={[s.container, { paddingTop: insets.top }]}>
        <View style={s.topBar}>
          <TouchableOpacity onPress={onClose} style={s.iconBtn}><Ionicons name="close" size={24} color={colors.text} /></TouchableOpacity>
          <Text style={s.title}>Doodle</Text>
          <View style={s.topRight}>
            <TouchableOpacity onPress={undo} style={s.iconBtn}><Ionicons name="arrow-undo" size={22} color={colors.text} /></TouchableOpacity>
            <TouchableOpacity onPress={clear} style={s.iconBtn}><Ionicons name="trash-outline" size={21} color={colors.text} /></TouchableOpacity>
          </View>
        </View>

        <View ref={canvasRef} collapsable={false} style={s.canvas} {...pan.panHandlers}>
          <Svg style={StyleSheet.absoluteFill}>
            {paths.map((p, i) => <Path key={i} d={p.d} stroke={p.color} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}
            {current ? <Path d={current} stroke={color} strokeWidth={4} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
          </Svg>
          {paths.length === 0 && !current ? <Text style={s.hint}>Draw something with your finger</Text> : null}
        </View>

        <View style={[s.bottomBar, { paddingBottom: insets.bottom + 12 }]}>
          <View style={s.colors}>
            {COLORS.map((c) => (
              <TouchableOpacity key={c} onPress={() => setColor(c)} style={[s.swatch, { backgroundColor: c }, color === c && s.swatchOn]} />
            ))}
          </View>
          <TouchableOpacity style={[s.sendBtn, (paths.length === 0 || saving) && { opacity: 0.5 }]} onPress={send} disabled={paths.length === 0 || saving}>
            {saving ? <ActivityIndicator color="#fff" /> : <Ionicons name="send" size={20} color="#fff" />}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  topBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, paddingVertical: 8 },
  title: { fontSize: 17, fontWeight: "800", color: colors.text },
  topRight: { flexDirection: "row", gap: 4 },
  iconBtn: { padding: 8 },
  canvas: { flex: 1, margin: 14, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  hint: { color: colors.textFaint, fontSize: 14 },
  bottomBar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  colors: { flexDirection: "row", gap: 10, flex: 1, flexWrap: "wrap" },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, borderColor: "transparent" },
  swatchOn: { borderColor: colors.text },
  sendBtn: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginLeft: 12 },
});
