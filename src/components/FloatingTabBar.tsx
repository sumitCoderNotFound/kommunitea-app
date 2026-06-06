import { useEffect, useRef } from "react";
import { View, TouchableOpacity, StyleSheet, Animated, Text, Platform } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useQuery } from "@tanstack/react-query";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { messagesApi } from "../api/services";
import { useTheme, radius } from "../theme";

type IconName = keyof typeof Ionicons.glyphMap;

const ICONS: Record<string, { on: IconName; off: IconName; label: string }> = {
  FeedTab: { on: "home", off: "home-outline", label: "Home" },
  ExploreTab: { on: "people", off: "people-outline", label: "Tribe" },
  SchedulerTab: { on: "rocket", off: "rocket-outline", label: "Plan" },
  ChatTab: { on: "chatbubble", off: "chatbubble-outline", label: "Inbox" },
  ProfileTab: { on: "person", off: "person-outline", label: "Me" },
};

function TabButton({ focused, routeName, onPress, badge = 0 }: { focused: boolean; routeName: string; onPress: () => void; badge?: number }) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  const scale = useRef(new Animated.Value(focused ? 1 : 0)).current;

  useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      friction: 7,
      tension: 120,
    }).start();
  }, [focused, scale]);

  const meta = ICONS[routeName] ?? { on: "ellipse", off: "ellipse-outline", label: routeName };

  const pillScale = scale.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
  const iconLift = scale.interpolate({ inputRange: [0, 1], outputRange: [0, -2] });

  return (
    <TouchableOpacity style={styles.tab} onPress={onPress} activeOpacity={0.8}>
      <Animated.View style={[styles.pill, { opacity: scale, transform: [{ scale: pillScale }] }]} />
      <Animated.View style={{ transform: [{ translateY: iconLift }], alignItems: "center" }}>
        <View>
          <Ionicons
            name={focused ? meta.on : meta.off}
            size={23}
            color={focused ? colors.primary : colors.textFaint}
          />
          {badge > 0 ? (
            <View style={styles.navBadge}><Text style={styles.navBadgeText}>{badge > 99 ? "99+" : badge}</Text></View>
          ) : null}
        </View>
        <Text style={[styles.label, { color: focused ? colors.primary : colors.textFaint }]}>
          {meta.label}
        </Text>
      </Animated.View>
    </TouchableOpacity>
  );
}

export default function FloatingTabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);

  const insets = useSafeAreaInsets();

  // Inbox unread badge (total unread messages + requests). Refreshes periodically + on cache changes.
  const countsQ = useQuery({ queryKey: ["message-counts"], queryFn: () => messagesApi.counts(), refetchInterval: 30_000 });
  const inboxUnread = countsQ.data?.unreadTotal ?? 0;

  // Hide the floating bar on full-screen nested routes (chat thread, new message,
  // post detail, create post, edit profile) so it never covers their input bars.
  const HIDE_ON = ["ChatThread", "NewMessage", "PostDetail", "CreatePost", "EditProfile"];

  // Walk the navigation state down to the deepest currently-focused route name,
  // regardless of how many navigators are nested.
  const deepestRouteName = (navState: any): string | undefined => {
    let route = navState?.routes?.[navState.index];
    while (route?.state?.routes && typeof route.state.index === "number") {
      route = route.state.routes[route.state.index];
    }
    return route?.name;
  };

  const activeName = deepestRouteName(state);
  if (activeName && HIDE_ON.includes(activeName)) return null;

  return (
    <View style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]} pointerEvents="box-none">
      <View style={styles.bar}>
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const onPress = () => {
            const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
          };
          const badge = route.name === "ChatTab" ? inboxUnread : 0;
          return <TabButton key={route.key} focused={focused} routeName={route.name} onPress={onPress} badge={badge} />;
        })}
      </View>
    </View>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "center", backgroundColor: "transparent" },
  bar: {
    flexDirection: "row",
    backgroundColor: colors.tabBar,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: colors.tabBarBorder,
    paddingHorizontal: 8,
    paddingVertical: 8,
    marginHorizontal: 16,
    // premium floating shadow
    shadowColor: colors.primary,
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 14,
    ...(Platform.OS === "web" ? { boxShadow: "0 8px 30px rgba(124,92,255,0.25)" } : null),
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", paddingVertical: 6, position: "relative" },
  pill: {
    position: "absolute",
    top: 2, bottom: 2, left: 6, right: 6,
    borderRadius: radius.lg,
    backgroundColor: "rgba(124,92,255,0.16)",
    borderWidth: 1,
    borderColor: colors.borderGlow,
  },
  label: { fontSize: 10, fontWeight: "700", marginTop: 3 },
  navBadge: { position: "absolute", top: -5, right: -10, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: colors.danger, alignItems: "center", justifyContent: "center", paddingHorizontal: 4, borderWidth: 1.5, borderColor: colors.tabBar },
  navBadgeText: { color: "#fff", fontSize: 9, fontWeight: "800" },
});
