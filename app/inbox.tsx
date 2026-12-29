import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Conversation } from "@/src/types/models";
import { CoverThumb } from "@/components/cover-thumb";
import { ScreenHeader } from "@/components/screen-header";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const diff = now.getTime() - d.getTime();
    if (diff < 86400000) return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (diff < 172800000) return "Yesterday";
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}

export default function InboxScreen() {
  const { user } = useAuth();
  const { books, getConversations } = useBooks();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) {
      setConversations([]);
      setLoading(false);
      return;
    }
    const list = await getConversations();
    setConversations(list);
    setLoading(false);
  }, [user?.id, getConversations]);

  // Reload on return from a chat, so previews and unread marks are current.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Inbox</Text>
          <Text style={styles.muted}>Please log in to see messages.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScreenHeader title="Inbox" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.teal} />
        </View>
      ) : conversations.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>No conversations yet.</Text>
          <Text style={styles.mutedSmall}>
            Message a seller from a book page to start.
          </Text>
        </View>
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(c) => `${c.bookId}-${c.otherUserId}`}
          renderItem={({ item: c }) => {
            // Older messages were saved without the book's title.
            const title = books.find((b) => b.id === c.bookId)?.title ?? c.bookTitle;
            return (
            <Pressable
              style={styles.row}
              onPress={() =>
                router.push({
                  pathname: "/messages/[bookId]",
                  params: {
                    bookId: c.bookId,
                    otherUserId: c.otherUserId,
                    bookTitle: title,
                  },
                })
              }
            >
              <CoverThumb bookId={c.bookId} />
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {title}
                </Text>
                <Text style={styles.rowPreview} numberOfLines={1}>
                  {c.lastMessageText || "No messages yet"}
                </Text>
              </View>
              <View style={styles.rowEnd}>
                <Text style={styles.rowTime}>{formatTime(c.lastMessageAt)}</Text>
                {c.unread > 0 ? (
                  <View style={styles.unread}>
                    <Text style={styles.unreadText}>{c.unread > 99 ? "99+" : c.unread}</Text>
                  </View>
                ) : null}
              </View>
            </Pressable>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  title: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: colors.teal, marginBottom: 8 },
  muted: { color: colors.muted, textAlign: "center" },
  mutedSmall: { color: colors.muted, fontSize: 12, marginTop: 4, textAlign: "center" },

  row: {
    gap: 14,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.surface,
  },
  rowContent: { flex: 1, minWidth: 0 },
  rowTitle: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "600", color: colors.teal },
  rowPreview: { fontSize: 14, color: colors.muted, marginTop: 2 },
  rowEnd: { alignItems: "flex-end", gap: 4, marginLeft: 8 },
  rowTime: { fontSize: 12, color: colors.muted },
  unread: {
    minWidth: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
    backgroundColor: colors.accent,
    alignItems: "center",
  },
  unreadText: { color: "white", fontSize: 11, fontWeight: "600" },
});
