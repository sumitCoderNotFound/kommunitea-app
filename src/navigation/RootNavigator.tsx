import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { TouchableOpacity, View, Text } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import FloatingTabBar from "../components/FloatingTabBar";

import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import FeedScreen from "../screens/FeedScreen";
import PostDetailScreen from "../screens/PostDetailScreen";
import CreatePostScreen from "../screens/CreatePostScreen";
import ProfileScreen from "../screens/ProfileScreen";
import EditProfileScreen from "../screens/EditProfileScreen";
import SettingsScreen from "../screens/SettingsScreen";
import ConnectionsScreen from "../screens/ConnectionsScreen";
import ExploreScreen from "../screens/ExploreScreen";
import UserProfileScreen from "../screens/UserProfileScreen";
import NotificationsScreen from "../screens/NotificationsScreen";
import ChatListScreen from "../screens/ChatListScreen";
import ChatThreadScreen from "../screens/ChatThreadScreen";
import NewMessageScreen from "../screens/NewMessageScreen";
import SchedulerScreen from "../screens/SchedulerScreen";
import { useTheme } from "../theme";
import { useAuth } from "../store/auth";
import OnboardingScreen from "../screens/OnboardingScreen";

export type AuthStackParamList = { Login: undefined; Register: undefined };
export type FeedStackParamList = {
  Feed: undefined;
  PostDetail: { id: string };
  CreatePost: undefined;
  Notifications: undefined;
  UserProfile: { userId: string };
};
export type ChatStackParamList = {
  Conversations: undefined;
  NewMessage: undefined;
  ChatThread: { conversationId: string; title: string };
  UserProfile: { userId: string };
};
export type ProfileStackParamList = {
  Profile: undefined;
  EditProfile: undefined;
  Settings: undefined;
  Connections: { userId: string; tab: "followers" | "following" };
  UserProfile: { userId: string };
};
export type ExploreStackParamList = {
  Explore: undefined;
  UserProfile: { userId: string };
  Connections: { userId: string; tab: "followers" | "following" };
};
export type MainTabParamList = {
  FeedTab: undefined;
  ExploreTab: undefined;
  SchedulerTab: undefined;
  ChatTab: undefined;
  ProfileTab: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParamList>();
const FeedStack = createNativeStackNavigator<FeedStackParamList>();
const ChatStack = createNativeStackNavigator<ChatStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();
const ExploreStack = createNativeStackNavigator<ExploreStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

// Header styling that follows the active theme.
function useHeaderStyle() {
  const { colors } = useTheme();
  return {
    headerStyle: { backgroundColor: colors.bgElevated },
    headerTintColor: colors.text,
    headerTitleStyle: { fontWeight: "700" as const, color: colors.text },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: colors.bg },
  };
}

function AuthFlow() {
  return (
    <AuthStack.Navigator screenOptions={{ headerShown: false }}>
      <AuthStack.Screen name="Login" component={LoginScreen} />
      <AuthStack.Screen name="Register" component={RegisterScreen} />
    </AuthStack.Navigator>
  );
}

function FeedFlow() {
  const headerStyle = useHeaderStyle();
  const { colors } = useTheme();
  return (
    <FeedStack.Navigator screenOptions={headerStyle}>
      <FeedStack.Screen
        name="Feed"
        component={FeedScreen}
        options={{ headerShown: false }}
      />
      <FeedStack.Screen name="PostDetail" component={PostDetailScreen} options={{ title: "Post" }} />
      <FeedStack.Screen name="CreatePost" component={CreatePostScreen} options={{ title: "New post" }} />
      <FeedStack.Screen name="Notifications" component={NotificationsScreen} options={{ title: "Activity" }} />
      <FeedStack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "Profile" }} />
    </FeedStack.Navigator>
  );
}

function ChatFlow() {
  const headerStyle = useHeaderStyle();
  const { colors } = useTheme();
  return (
    <ChatStack.Navigator screenOptions={headerStyle}>
      <ChatStack.Screen name="Conversations" component={ChatListScreen} options={{ title: "Inbox" }} />
      <ChatStack.Screen name="NewMessage" component={NewMessageScreen} options={{ title: "New message" }} />
      <ChatStack.Screen name="ChatThread" component={ChatThreadScreen}
        options={({ route, navigation }) => {
          const name = route.params.title ?? "Chat";
          const init = name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
          return {
            headerBackVisible: false,
            headerLeft: () => (
              <TouchableOpacity onPress={() => navigation.goBack()} style={{ flexDirection: "row", alignItems: "center", paddingRight: 8 }}>
                <Ionicons name="chevron-back" size={26} color={colors.text} />
              </TouchableOpacity>
            ),
            headerTitle: () => (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>{init}</Text>
                </View>
                <View>
                  <Text style={{ color: colors.text, fontWeight: "700", fontSize: 15.5 }}>{name}</Text>
                  <Text style={{ color: colors.textMuted, fontSize: 11.5 }}>Tap to view profile</Text>
                </View>
              </View>
            ),
            headerRight: () => (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 18 }}>
                <Ionicons name="call-outline" size={21} color={colors.text} />
                <Ionicons name="videocam-outline" size={23} color={colors.text} />
                <Ionicons name="information-circle-outline" size={23} color={colors.text} />
              </View>
            ),
          };
        }} />
      <ChatStack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "Profile" }} />
    </ChatStack.Navigator>
  );
}

function ExploreFlow() {
  const headerStyle = useHeaderStyle();
  return (
    <ExploreStack.Navigator screenOptions={headerStyle}>
      <ExploreStack.Screen name="Explore" component={ExploreScreen} options={{ headerShown: false }} />
      <ExploreStack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "Profile" }} />
      <ExploreStack.Screen name="Connections" component={ConnectionsScreen}
        options={({ route }) => ({ title: route.params.tab === "followers" ? "Followers" : "Following" })} />
    </ExploreStack.Navigator>
  );
}

function ProfileFlow() {
  const headerStyle = useHeaderStyle();
  const { colors } = useTheme();
  return (
    <ProfileStack.Navigator screenOptions={headerStyle}>
      <ProfileStack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ headerShown: false }}
      />
      <ProfileStack.Screen name="EditProfile" component={EditProfileScreen} options={{ title: "Edit Profile" }} />
      <ProfileStack.Screen name="Settings" component={SettingsScreen} options={{ title: "Settings" }} />
      <ProfileStack.Screen name="Connections" component={ConnectionsScreen}
        options={({ route }) => ({ title: route.params.tab === "followers" ? "Followers" : "Following" })} />
      <ProfileStack.Screen name="UserProfile" component={UserProfileScreen} options={{ title: "Profile" }} />
    </ProfileStack.Navigator>
  );
}

function MainTabs() {
  const headerStyle = useHeaderStyle();
  return (
    <Tab.Navigator tabBar={(props) => <FloatingTabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="FeedTab" component={FeedFlow} options={{ title: "Home" }} />
      <Tab.Screen name="ExploreTab" component={ExploreFlow}
        options={{ title: "Tribe", headerShown: false }} />
      <Tab.Screen name="SchedulerTab" component={SchedulerScreen}
        options={{ title: "Plan", headerShown: false }} />
      <Tab.Screen name="ChatTab" component={ChatFlow} options={{ title: "Inbox" }}
        listeners={({ navigation }) => ({
          tabPress: () => {
            // Tapping Inbox always returns to the conversation list (not the last open chat).
            (navigation.navigate as any)("ChatTab", { screen: "Conversations" });
          },
        })} />
      <Tab.Screen name="ProfileTab" component={ProfileFlow} options={{ title: "Me" }} />
    </Tab.Navigator>
  );
}

export default function RootNavigator() {
  const user = useAuth((s) => s.user);
  if (!user) return <AuthFlow />;
  if (!user.isOnboarded) return <OnboardingScreen />;
  return <MainTabs />;
}
