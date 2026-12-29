import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import { BookCard, bookRowStyle } from "@/components/book-card";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

const FILTERS = ["All", "Like New", "Very Good", "Good", "Used", "Acceptable", "Annotated", "Dog-eared"];

export default function HomeScreen() {
  const { user } = useAuth();
  const { books, loading, booksError, fetchBooks, getUnreadCount, getPendingRequests, isWishlisted, toggleWishlist } = useBooks();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [selectedCondition, setSelectedCondition] = useState<string>("All");
  const [sortOrder, setSortOrder] = useState<"none" | "asc" | "desc">("none");
  const [unreadCount, setUnreadCount] = useState(0);
  const [pending, setPending] = useState({ orders: 0, rentals: 0 });
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchBooks();
    setRefreshing(false);
  };

  useFocusEffect(
    useCallback(() => {
      if (!user?.id) {
        setUnreadCount(0);
        setPending({ orders: 0, rentals: 0 });
        return;
      }
      getUnreadCount().then(setUnreadCount);
      getPendingRequests().then(setPending);
    }, [user?.id, getUnreadCount, getPendingRequests])
  );

  const filtered = useMemo(() => {
    // Home shows only other users' books (not the current user's listings)
    let result = user?.id
      ? books.filter((b) => b.seller?.id !== user.id)
      : [...books];

    const q = query.trim().toLowerCase();
    if (q) {
      result = result.filter((b) => (b.title || "").toLowerCase().includes(q));
    }

    // Condition filter
    if (selectedCondition !== "All") {
      result = result.filter((b) => b.condition === selectedCondition);
    }

    // 💰 Sorting
    if (sortOrder === "asc") {
      result.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sortOrder === "desc") {
      result.sort((a, b) => Number(b.price) - Number(a.price));
    }

    return result;
  }, [books, user?.id, query, selectedCondition, sortOrder]);
  const hasFilters = query.trim() !== "" || selectedCondition !== "All";
  const empty = loading ? (
    <ActivityIndicator size="large" color={colors.teal} style={styles.loader} />
  ) : (
    <View style={styles.emptyWrap}>
      <Text style={styles.emptyTitle}>
        {booksError ? "Books could not be loaded" : hasFilters ? "No matching books" : "No books yet"}
      </Text>
      <Text style={styles.emptyText}>
        {booksError
          ? "Check your connection and try again."
          : hasFilters
            ? "Try another title or condition."
            : "Books from other sellers will appear here."}
      </Text>
      <TouchableOpacity
        style={styles.emptyBtn}
        activeOpacity={0.9}
        accessibilityRole="button"
        onPress={() => {
          if (booksError) onRefresh();
          else if (hasFilters) {
            setQuery("");
            setSelectedCondition("All");
          } else router.push("/sell");
        }}
      >
        <Text style={styles.emptyBtnText}>
          {booksError ? "Try again" : hasFilters ? "Clear filters" : "Sell a book"}
        </Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={["top"]}>
      <View style={styles.headerRow}>
        <View>
          <Text style={styles.header}>Bibliothek</Text>
          <Text style={styles.subtitle}>Where the stories travel.</Text>
        </View>
        <Pressable
          style={styles.messageIconBtn}
          onPress={() => router.push("/inbox")}
          accessibilityLabel="Messages"
        >
          <View>
            <Ionicons name="chatbubble-outline" size={26} color={colors.teal} />
            {unreadCount > 0 && (
              <View style={styles.unreadBadge}>
                <Text style={styles.unreadBadgeText}>
                  {unreadCount > 99 ? "99+" : unreadCount}
                </Text>
              </View>
            )}
          </View>
        </Pressable>
      </View>

      {([["orders", "purchase"], ["rentals", "rental"]] as const).map(([key, word]) =>
        pending[key] > 0 ? (
          <Pressable
            key={key}
            style={styles.requestBanner}
            accessibilityRole="button"
            onPress={() => router.push(key === "orders" ? "/orders" : "/rentals")}
          >
            <Text style={styles.requestBannerText}>
              {pending[key]} {word} {pending[key] === 1 ? "request" : "requests"} waiting for your answer
            </Text>
            <Ionicons name="chevron-forward" size={18} color="white" />
          </Pressable>
        ) : null
      )}

      <View style={styles.searchWrap}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by title…"
          placeholderTextColor={colors.muted}
          style={styles.searchInput}
        />
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterScroll}
        contentContainerStyle={styles.filterRow}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          style={styles.sortBtn}
          accessibilityRole="button"
          onPress={() =>
            setSortOrder((prev) => (prev === "none" ? "asc" : prev === "asc" ? "desc" : "none"))
          }
        >
          <Ionicons name="swap-vertical" size={14} color={colors.teal} />
          <Text style={styles.filterText}>
            {sortOrder === "none" ? "Newest" : sortOrder === "asc" ? "Price: low to high" : "Price: high to low"}
          </Text>
        </TouchableOpacity>
        {FILTERS.map((filter) => {
          const active = selectedCondition === filter;
          return (
            <TouchableOpacity
              key={filter}
              style={[styles.filterBtn, active && styles.filterActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setSelectedCondition(filter)}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>{filter}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      <FlatList
        data={filtered}
        numColumns={2}
        columnWrapperStyle={bookRowStyle}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.teal]} />
        }
        ListEmptyComponent={empty}
        renderItem={({ item }) => (
          <BookCard book={item} saved={isWishlisted(item.id)} onToggleSaved={() => toggleWishlist(item.id)} />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    backgroundColor: colors.background,
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  header: { fontFamily: fonts.serif, fontSize: 30, fontWeight: "600", color: colors.teal },
  subtitle: { marginTop: 2, color: colors.muted },
  messageIconBtn: { padding: 8 },
  unreadBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "600",
  },

  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  searchInput: { flex: 1, fontSize: 15, paddingVertical: 11 },

  requestBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  requestBannerText: { color: "white", fontWeight: "600", flex: 1 },
  loader: { marginTop: 60 },

  emptyWrap: { marginTop: 50, alignItems: "center", padding: 20 },
  emptyTitle: {
    fontFamily: fonts.serif,
    fontSize: 18,
    fontWeight: "700",
    color: colors.teal,
    marginBottom: 8,
  },
  emptyText: { textAlign: "center", color: colors.muted, marginBottom: 14 },
  emptyBtn: {
    backgroundColor: colors.teal,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: { color: "white", fontWeight: "700" },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 14,
  },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterTextActive: { color: "white" },

  filterBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  filterActive: { backgroundColor: colors.teal, borderColor: colors.teal },
  filterText: { fontWeight: "500", fontSize: 13, color: colors.text },
  sortBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: colors.tealSoft,
  },
});
