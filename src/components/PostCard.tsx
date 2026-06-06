import { View, Text, Image, TouchableOpacity, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Post } from "../types";
import { CATEGORY_LABELS } from "../types";
import { useTheme, radius } from "../theme";

function timeAgo(iso: string): string {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

interface Props { post: Post; onPress: () => void; onLike: () => void; onAuthorPress?: () => void; }

export default function PostCard({ post, onPress, onLike, onAuthorPress }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  return (
    <TouchableOpacity style={styles.card} onPress={onPress} activeOpacity={0.85}>
      <TouchableOpacity style={styles.header} activeOpacity={onAuthorPress ? 0.7 : 1} onPress={onAuthorPress} disabled={!onAuthorPress}>
        {post.author.avatarUrl ? (
          <Image source={{ uri: post.author.avatarUrl }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.avatarFallback]}>
            <Text style={styles.avatarText}>{initials(post.author.fullName)}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{post.author.fullName}</Text>
          <Text style={styles.meta}>
            {post.author.university ? `${post.author.university} · ` : ""}{timeAgo(post.createdAt)}
          </Text>
        </View>
        <View style={styles.categoryPill}>
          <Text style={styles.categoryText}>{CATEGORY_LABELS[post.category] ?? post.category}</Text>
        </View>
      </TouchableOpacity>

      <Text style={styles.body}>{post.body}</Text>

      {post.imageUrl ? (
        <Image source={{ uri: post.imageUrl }} style={styles.image} resizeMode="cover" />
      ) : null}

      <View style={styles.actions}>
        <TouchableOpacity onPress={onLike} style={styles.actionBtn}>
          <Ionicons
            name={post.isLiked ? "heart" : "heart-outline"}
            size={19}
            color={post.isLiked ? colors.like : colors.textMuted}
          />
          <Text style={[styles.actionText, post.isLiked && { color: colors.like }]}>
            {post.likesCount > 0 ? post.likesCount : ""}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={onPress} style={styles.actionBtn}>
          <Ionicons name="chatbubble-outline" size={18} color={colors.textMuted} />
          <Text style={styles.actionText}>{post.commentsCount > 0 ? post.commentsCount : ""}</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }} />
        <Ionicons
          name={post.isSaved ? "bookmark" : "bookmark-outline"}
          size={18}
          color={post.isSaved ? colors.primary : colors.textMuted}
        />
      </View>
    </TouchableOpacity>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  card: {
    backgroundColor: colors.card, borderRadius: radius.xl,
    padding: 16, marginHorizontal: 12, marginVertical: 6,
    borderWidth: 1, borderColor: colors.border,
  },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
  avatar: { width: 42, height: 42, borderRadius: 21, marginRight: 10 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700", fontSize: 14 },
  name: { fontSize: 15, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted, marginTop: 1 },
  categoryPill: {
    backgroundColor: "rgba(124,124,248,0.15)", paddingHorizontal: 11, paddingVertical: 5,
    borderRadius: 999,
  },
  categoryText: { fontSize: 11, color: colors.primary, fontWeight: "700" },
  body: { fontSize: 15, color: colors.text, lineHeight: 22 },
  image: { width: "100%", height: 210, borderRadius: radius.lg, marginTop: 12 },
  actions: { flexDirection: "row", alignItems: "center", marginTop: 14, gap: 20 },
  actionBtn: { flexDirection: "row", alignItems: "center", gap: 6 },
  actionText: { fontSize: 14, color: colors.textMuted, fontWeight: "600" },
});
