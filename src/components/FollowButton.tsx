import { useState } from "react";
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator } from "react-native";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { profilesApi } from "../api/services";
import { touchStreak } from "../lib/streak";
import { useToast } from "./Toast";
import { useTheme, radius } from "../theme";

type FollowState = "none" | "requested" | "following";

export default function FollowButton({ userId, isPrivate, initial, onChange, style }: {
  userId: string; isPrivate?: boolean; initial: FollowState; onChange?: (s: FollowState) => void; style?: any;
}) {
  const { colors } = useTheme();
  const s = makeStyles(colors);
  const qc = useQueryClient();
  const { showToast } = useToast();
  const [state, setState] = useState<FollowState>(initial);

  const mut = useMutation({
    mutationFn: (next: FollowState) => (next === "none" ? profilesApi.unfollow(userId) : profilesApi.follow(userId)),
    onError: (_e, _next, ctx: any) => { setState(ctx.prev); onChange?.(ctx.prev); showToast("Could not update", "error"); },
    onMutate: (next: FollowState) => {
      const prev = state;
      setState(next); onChange?.(next);
      return { prev };
    },
    onSuccess: (_d, next) => {
      qc.invalidateQueries({ queryKey: ["profile", userId] });
      qc.invalidateQueries({ queryKey: ["profiles"] });
      if (next === "following" || next === "requested") touchStreak(qc, "follow_created");
    },
  });

  const onPress = () => {
    if (state === "none") mut.mutate(isPrivate ? "requested" : "following");
    else mut.mutate("none"); // unfollow / cancel request
  };

  const label = state === "following" ? "Following" : state === "requested" ? "Requested" : "Follow";
  const filled = state === "none";

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[s.btn, filled ? s.filled : s.outline, style]} disabled={mut.isPending}>
      {mut.isPending ? <ActivityIndicator size="small" color={filled ? "#fff" : colors.text} /> :
        <Text style={[s.text, filled ? s.textFilled : s.textOutline]}>{label}</Text>}
    </TouchableOpacity>
  );
}

const makeStyles = (colors: any) => StyleSheet.create({
  btn: { paddingVertical: 9, paddingHorizontal: 18, borderRadius: radius.md, alignItems: "center", justifyContent: "center", minWidth: 100 },
  filled: { backgroundColor: colors.primary },
  outline: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border },
  text: { fontWeight: "800", fontSize: 14 },
  textFilled: { color: "#fff" },
  textOutline: { color: colors.text },
});
