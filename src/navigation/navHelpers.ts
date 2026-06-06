import { useNavigation } from "@react-navigation/native";

/**
 * Safe cross-tab navigation helpers. Always resolves the tab navigator via
 * getParent() so nested-stack screens navigate correctly, with a fallback to
 * the local navigator if no parent is found.
 */
export function useAppNav() {
  const navigation = useNavigation<any>();

  const toTab = (tab: string, params?: object) => {
    const parent = navigation.getParent?.();
    const target = parent ?? navigation;
    target.navigate(tab, params);
  };

  return {
    goToHome: () => toTab("FeedTab"),
    goToTribe: () => toTab("ExploreTab"),
    goToPlan: () => toTab("SchedulerTab"),
    goToInbox: () => toTab("ChatTab"),
    goToProfile: () => toTab("ProfileTab"),
    openPost: (id: string | number) => toTab("FeedTab", { screen: "PostDetail", params: { id: String(id) } }),
    openChat: (conversationId: string, title: string) =>
      toTab("ChatTab", { screen: "ChatThread", params: { conversationId, title } }),
    openNotifications: () => toTab("FeedTab", { screen: "Notifications" }),
    openConnections: (userId: string, tab: "followers" | "following" = "followers") =>
      toTab("ProfileTab", { screen: "Connections", params: { userId, tab } }),
    raw: navigation,
  };
}
