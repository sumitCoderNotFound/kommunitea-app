import { useState } from "react";
import {
  View, Text, Image, ScrollView, TextInput, TouchableOpacity,
  StyleSheet, ActivityIndicator, KeyboardAvoidingView, Platform, Alert,
} from "react-native";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { touchStreak } from "../lib/streak";
import { postsApi } from "../api/services";
import { useTheme, radius } from "../theme";
import { CATEGORY_LABELS } from "../types";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { FeedStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<FeedStackParamList, "PostDetail">;

function initials(name: string) {
  return name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();
}

export default function PostDetailScreen({ route }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const { id } = route.params;
  const qc = useQueryClient();
  const [comment, setComment] = useState("");

  const { data: post, isLoading } = useQuery({
    queryKey: ["post", id],
    queryFn: () => postsApi.getById(id),
  });

  const likeMutation = useMutation({
    mutationFn: () => postsApi.toggleLike(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["post", id] });
      qc.invalidateQueries({ queryKey: ["posts"] });
      touchStreak(qc, "like_created");
    },
  });

  const commentMutation = useMutation({
    mutationFn: (body: string) => postsApi.comment(id, body),
    onSuccess: () => {
      setComment("");
      qc.invalidateQueries({ queryKey: ["post", id] });
      qc.invalidateQueries({ queryKey: ["posts"] });
      touchStreak(qc, "comment_created");
    },
    onError: (e) => Alert.alert("Could not post comment", e instanceof Error ? e.message : ""),
  });

  if (isLoading || !post) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bg }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      keyboardVerticalOffset={90}
    >
      <ScrollView contentContainerStyle={{ padding: 16 }}>
        <View style={styles.header}>
          {post.author.avatarUrl ? (
            <Image source={{ uri: post.author.avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarText}>{initials(post.author.fullName)}</Text>
            </View>
          )}
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{post.author.fullName}</Text>
            {post.author.university ? <Text style={styles.meta}>{post.author.university}</Text> : null}
          </View>
          <View style={styles.categoryPill}>
            <Text style={styles.categoryText}>{CATEGORY_LABELS[post.category] ?? post.category}</Text>
          </View>
        </View>

        <Text style={styles.body}>{post.body}</Text>
        {post.imageUrl ? <Image source={{ uri: post.imageUrl }} style={styles.image} resizeMode="cover" /> : null}

        <View style={styles.actions}>
          <TouchableOpacity onPress={() => likeMutation.mutate()}>
            <Text style={[styles.actionText, post.isLiked && styles.liked]}>
              {post.isLiked ? "Liked" : "Like"} {post.likesCount > 0 ? post.likesCount : ""}
            </Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.commentsTitle}>Comments ({post.commentsCount})</Text>
        {(post.comments ?? []).map((c) => (
          <View key={c.id} style={styles.comment}>
            <Text style={styles.commentName}>{c.author.fullName}</Text>
            <Text style={styles.commentBody}>{c.body}</Text>
          </View>
        ))}
        {(post.comments ?? []).length === 0 ? (
          <Text style={styles.empty}>No comments yet. Start the conversation.</Text>
        ) : null}
      </ScrollView>

      <View style={styles.composer}>
        <TextInput
          style={styles.commentInput}
          value={comment}
          onChangeText={setComment}
          placeholder="Write a comment..."
          placeholderTextColor={colors.textMuted}
          multiline
        />
        <TouchableOpacity
          style={styles.sendBtn}
          onPress={() => comment.trim() && commentMutation.mutate(comment.trim())}
          disabled={commentMutation.isPending}
        >
          {commentMutation.isPending ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.sendText}>Send</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  avatar: { width: 44, height: 44, borderRadius: 22, marginRight: 10 },
  avatarFallback: { backgroundColor: colors.primary, alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700" },
  name: { fontSize: 16, fontWeight: "700", color: colors.text },
  meta: { fontSize: 12, color: colors.textMuted },
  categoryPill: { backgroundColor: colors.card, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.border },
  categoryText: { fontSize: 11, color: colors.textMuted, fontWeight: "600" },
  body: { fontSize: 16, color: colors.text, lineHeight: 23 },
  image: { width: "100%", height: 240, borderRadius: radius.md, marginTop: 12 },
  actions: { flexDirection: "row", marginTop: 14, marginBottom: 8 },
  actionText: { fontSize: 15, color: colors.textMuted, fontWeight: "600" },
  liked: { color: colors.like },
  commentsTitle: { fontSize: 15, fontWeight: "700", color: colors.text, marginTop: 18, marginBottom: 10 },
  comment: { backgroundColor: colors.card, borderRadius: radius.md, padding: 12, marginBottom: 8, borderWidth: 1, borderColor: colors.border },
  commentName: { fontSize: 13, fontWeight: "700", color: colors.text, marginBottom: 2 },
  commentBody: { fontSize: 14, color: colors.text, lineHeight: 20 },
  empty: { color: colors.textMuted, fontStyle: "italic" },
  composer: { flexDirection: "row", padding: 10, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, alignItems: "flex-end" },
  commentInput: { flex: 1, maxHeight: 100, backgroundColor: colors.bg, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 10, fontSize: 15, color: colors.text },
  sendBtn: { backgroundColor: colors.primary, borderRadius: radius.md, paddingHorizontal: 18, paddingVertical: 12, marginLeft: 8 },
  sendText: { color: "#fff", fontWeight: "700" },
});
