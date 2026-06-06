import { useState } from "react";
import {
  View, Text, TextInput, TouchableOpacity, StyleSheet, Image,
  ScrollView, ActivityIndicator, Alert,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { touchStreak } from "../lib/streak";
import { postsApi } from "../api/services";
import { useTheme, radius } from "../theme";
import { CATEGORY_LABELS, type PostCategory } from "../types";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { FeedStackParamList } from "../navigation/RootNavigator";

type Props = NativeStackScreenProps<FeedStackParamList, "CreatePost">;

const CATEGORIES = Object.keys(CATEGORY_LABELS) as PostCategory[];

export default function CreatePostScreen({ navigation }: Props) {
  const { colors } = useTheme();
  const styles = makeStyles(colors);
  const qc = useQueryClient();
  const [body, setBody] = useState("");
  const [category, setCategory] = useState<PostCategory>("university_life");
  const [image, setImage] = useState<{ uri: string; name: string; type: string } | null>(null);

  const createMutation = useMutation({
    mutationFn: () => postsApi.create({ body: body.trim(), category, image }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["posts"] });
      touchStreak(qc, "post_created");
      navigation.goBack();
    },
    onError: (e) => Alert.alert("Could not post", e instanceof Error ? e.message : "Try again."),
  });

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission needed", "Allow photo access to add an image.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      const name = asset.fileName ?? `upload_${Date.now()}.jpg`;
      const type = asset.mimeType ?? "image/jpeg";
      setImage({ uri: asset.uri, name, type });
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={{ padding: 16 }}>
      <Text style={styles.label}>What do you want to share?</Text>
      <TextInput
        style={styles.textarea}
        value={body}
        onChangeText={setBody}
        placeholder="Share an opportunity, ask a question, or post an update..."
        placeholderTextColor={colors.textMuted}
        multiline
      />

      <Text style={styles.label}>Category</Text>
      <View style={styles.categoryWrap}>
        {CATEGORIES.map((c) => (
          <TouchableOpacity
            key={c}
            style={[styles.categoryChip, category === c && styles.categoryChipActive]}
            onPress={() => setCategory(c)}
          >
            <Text style={[styles.categoryChipText, category === c && styles.categoryChipTextActive]}>
              {CATEGORY_LABELS[c]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>Image (optional)</Text>
      {image ? (
        <View>
          <Image source={{ uri: image.uri }} style={styles.preview} />
          <TouchableOpacity onPress={() => setImage(null)} style={styles.removeImage}>
            <Text style={styles.removeImageText}>Remove image</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity style={styles.imageBtn} onPress={pickImage}>
          <Text style={styles.imageBtnText}>+ Add a photo</Text>
        </TouchableOpacity>
      )}

      <TouchableOpacity
        style={[styles.submit, (!body.trim() || createMutation.isPending) && styles.submitDisabled]}
        onPress={() => body.trim() && createMutation.mutate()}
        disabled={!body.trim() || createMutation.isPending}
      >
        {createMutation.isPending ? <ActivityIndicator color="#fff" /> : <Text style={styles.submitText}>Post</Text>}
      </TouchableOpacity>
    </ScrollView>
  );
}

const makeStyles = (colors: ReturnType<typeof useTheme>['colors']) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  label: { fontSize: 14, fontWeight: "700", color: colors.text, marginTop: 16, marginBottom: 8 },
  textarea: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: 14, fontSize: 16, color: colors.text,
    minHeight: 120, textAlignVertical: "top",
  },
  categoryWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  categoryChip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
  },
  categoryChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  categoryChipText: { fontSize: 13, color: colors.text, fontWeight: "600" },
  categoryChipTextActive: { color: "#fff" },
  imageBtn: {
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border,
    borderRadius: radius.md, padding: 18, alignItems: "center", borderStyle: "dashed",
  },
  imageBtnText: { color: colors.primary, fontWeight: "700", fontSize: 15 },
  preview: { width: "100%", height: 220, borderRadius: radius.md },
  removeImage: { marginTop: 8, alignItems: "center" },
  removeImageText: { color: colors.danger, fontWeight: "600" },
  submit: {
    backgroundColor: colors.primary, borderRadius: radius.md,
    paddingVertical: 15, alignItems: "center", marginTop: 28, marginBottom: 40,
  },
  submitDisabled: { opacity: 0.5 },
  submitText: { color: "#fff", fontSize: 16, fontWeight: "700" },
});
