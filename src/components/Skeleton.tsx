import { useEffect, useRef } from "react";
import { Animated, StyleSheet, View, ViewStyle } from "react-native";
import { useTheme, radius } from "../theme";

export function Skeleton({ width, height, style, round }: { width?: number | string; height?: number; style?: ViewStyle; round?: boolean }) {
  const { colors } = useTheme();
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(shimmer, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.4, 0.85] });
  return (
    <Animated.View style={[{ width: (width as any) ?? "100%", height: height ?? 14, borderRadius: round ? 999 : 8, backgroundColor: colors.cardAlt, opacity }, style]} />
  );
}

// A post-card shaped skeleton for the feed.
export function PostSkeleton() {
  const { colors } = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <View style={styles.row}>
        <Skeleton width={42} height={42} round />
        <View style={{ flex: 1, gap: 6 }}>
          <Skeleton width={"55%"} height={12} />
          <Skeleton width={"35%"} height={10} />
        </View>
      </View>
      <Skeleton width={"95%"} height={12} style={{ marginTop: 14 }} />
      <Skeleton width={"80%"} height={12} style={{ marginTop: 8 }} />
      <Skeleton width={"100%"} height={160} style={{ marginTop: 12, borderRadius: 14 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, borderWidth: 1, padding: 14, marginHorizontal: 14, marginBottom: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});

// Several post skeletons stacked — used as the feed loading state.
export function FeedSkeleton() {
  return (
    <View>
      {[0, 1, 2].map((i) => <PostSkeleton key={i} />)}
    </View>
  );
}
