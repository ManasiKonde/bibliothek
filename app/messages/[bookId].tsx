import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Message } from "@/src/types/models";
import { ScreenHeader } from "@/components/screen-header";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useRef, useState } from "react";
import { Alert, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const REFRESH_MS = 5000;

function getBookTitleFromMessages(messages: Message[]): string {
  const first = messages.find((m) => m.book_title);
  return first?.book_title ?? "Chat";
}

export default function MessagesScreen() {
  const { user } = useAuth();
  const { books, getMessages, markMessagesAsRead, sendMessage } = useBooks();
  const router = useRouter();
  const params = useLocalSearchParams();
  const bookId =
    typeof params.bookId === "string" ? params.bookId : params.bookId?.[0];
  const paramOtherUserId =
    typeof params.otherUserId === "string"
      ? params.otherUserId
      : params.otherUserId?.[0];
  const paramBookTitle =
    typeof params.bookTitle === "string"
      ? params.bookTitle
      : params.bookTitle?.[0];

  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [text, setText] = useState("");
  const [loadFailed, setLoadFailed] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const book = books.find((b) => b.id === bookId);
  const sellerId = book?.seller.id;
  const otherUserId = paramOtherUserId ?? (sellerId !== user?.id ? sellerId : undefined) ?? "";
  const otherUserName = sellerId && sellerId === otherUserId ? book.seller.name : sellerId ? "buyer" : "reader";
  const displayTitle =
    paramBookTitle ?? book?.title ?? getBookTitleFromMessages(messages);
  const bookTitleForSend = paramBookTitle ?? book?.title ?? getBookTitleFromMessages(messages);

  const isMine = useCallback(
    (m: Message) => user?.id != null && m.from_user_id === user.id,
    [user?.id]
  );

  const load = useCallback(async () => {
    if (!bookId || !otherUserId || !user?.id) {
      setLoading(false);
      return;
    }
    const list = await getMessages(bookId, otherUserId);
    setLoading(false);
    setLoadFailed(list === null);
    if (!list) return;
    // Keep the old list when nothing changed, so the screen does not redraw every few seconds.
    setMessages((prev) => (prev.length === list.length ? prev : list));
    if (list.some((m) => m.to_user_id === user.id && !m.read_at)) {
      await markMessagesAsRead(bookId, otherUserId);
    }
  }, [bookId, otherUserId, user?.id, getMessages, markMessagesAsRead]);

  // Check for new messages while this chat is open.
  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, REFRESH_MS);
      return () => clearInterval(timer);
    }, [load])
  );

  const send = async () => {
    const msg = text.trim();
    if (!msg || !bookId || !otherUserId || sending) return;
    setSending(true);
    const ok = await sendMessage(bookId, otherUserId, msg, bookTitleForSend);
    setSending(false);
    if (ok) {
      setText("");
      load();
    } else {
      Alert.alert("Message not sent", "Check your connection and try again.");
    }
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Messages</Text>
          <Text style={styles.muted}>Please log in to chat.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!bookId || !otherUserId) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Messages</Text>
          <Text style={styles.muted}>Open this chat from a book or your inbox.</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior="padding"
      >
        <ScreenHeader title={displayTitle} subtitle={`Chat with ${otherUserName}`} />

        <ScrollView
          ref={scrollRef}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
          style={styles.scroll}
          contentContainerStyle={styles.messagesContainer}
          keyboardShouldPersistTaps="handled"
        >
          {loading ? (
            <Text style={styles.muted}>Loading messages…</Text>
          ) : messages.length === 0 ? (
            <Text style={styles.muted}>
              {loadFailed ? "Messages could not be loaded. Trying again…" : "No messages yet. Say hi!"}
            </Text>
          ) : (
            messages.map((m) => {
              const mine = isMine(m);
              return (
                <View
                  key={m.id}
                  style={[
                    styles.bubbleRow,
                    mine ? styles.bubbleRowMe : styles.bubbleRowOther,
                  ]}
                >
                  <View
                    style={[
                      styles.bubble,
                      mine ? styles.bubbleMe : styles.bubbleOther,
                    ]}
                  >
                    <Text style={[styles.bubbleText, mine && styles.bubbleTextMe]}>{m.text}</Text>
                  </View>
                </View>
              );
            })
          )}
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            placeholder="Type a message…"
            placeholderTextColor={colors.muted}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={2000}
          />
          <Pressable
            style={[
              styles.sendBtn,
              (sending || !text.trim()) && styles.sendBtnDisabled,
            ]}
            disabled={sending || !text.trim()}
            onPress={send}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <Ionicons name="send" size={20} color="white" />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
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
  backBtn: {
    marginTop: 16,
    backgroundColor: colors.green,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
  },
  backBtnText: { color: "white", fontWeight: "600" },

  scroll: { flex: 1 },
  messagesContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  bubbleRow: {
    flexDirection: "row",
  },
  bubbleRowMe: { justifyContent: "flex-end" },
  bubbleRowOther: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "80%",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
  },
  bubbleMe: {
    backgroundColor: colors.teal,
    borderBottomRightRadius: 4,
  },
  bubbleOther: {
    backgroundColor: colors.surface,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { color: "#111827", fontSize: 15, lineHeight: 21 },
  bubbleTextMe: { color: "#fff" },

  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.background,
    gap: 8,
  },
  input: {
    flex: 1,
    maxHeight: 96,
    minHeight: 40,
    backgroundColor: colors.surface,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 15,
    color: colors.text,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});

