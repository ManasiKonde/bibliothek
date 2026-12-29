import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import { Link, useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

const FILTERS = ["All", "Like New", "Very Good", "Good", "Used", "Acceptable", "Annotated", "Dog-eared"];

function getConditionStyle(condition?: string) {
  const c = (condition || "").toLowerCase();
  if (c.includes("like new") || c.includes("new")) return styles.chipLikeNew;
  if (c.includes("good")) return styles.chipGood;
  if (c.includes("used")) return styles.chipUsed;
  if (c.includes("annot")) return styles.chipAnnotated;
  if (c.includes("dog")) return styles.chipDogEared;
  return styles.chipDefault;
}

export default function HomeScreen() {
  const { user } = useAuth();
  const { books, loading, booksError, fetchBooks, getUnreadCount, getPendingRequests } = useBooks();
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
    <ActivityIndicator size="large" color="#0F3D3E" style={styles.loader} />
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
            <Ionicons name="chatbubble-outline" size={26} color="#0F3D3E" />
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
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search by title…"
          placeholderTextColor="#7a7a7a"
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
          <Text style={styles.filterText}>
            {sortOrder === "none" ? "Sort: Newest" : sortOrder === "asc" ? "₹ Low → High" : "₹ High → Low"}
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
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#0F3D3E"]} />
        }
        ListEmptyComponent={empty}
        renderItem={({ item }) => {
          const firstImage = item.images?.[0];
          const coverUri = typeof firstImage === "string" && firstImage.startsWith("http") ? firstImage : null;
          const extraCount = (item.images?.length || 0) - 1;

          return (
            <Link href={`/book/${item.id}`} asChild>
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.92}
              >
              <View style={styles.coverWrap}>
                {coverUri ? (
                  <Image source={{ uri: coverUri }} style={styles.cover} />
                ) : (
                  <View style={styles.noCover}>
                    <Text style={styles.noCoverText}>No cover</Text>
                  </View>
                )}

                {extraCount > 0 ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>+{extraCount} photos</Text>
                  </View>
                ) : null}
              </View>

              <View style={styles.info}>
                <Text style={styles.title} numberOfLines={2}>
                  {item.title}
                </Text>

                <View style={styles.metaRow}>
                  <View style={styles.chips}>
                    <View style={[styles.chipBase, getConditionStyle(item.condition)]}>
                      <Text style={styles.chipText}>{item.condition || "Condition"}</Text>
                    </View>
                    {item.listing_type === "rent" ? (
                      <View style={[styles.chipBase, styles.chipRent]}>
                        <Text style={styles.chipText}>For rent</Text>
                      </View>
                    ) : null}
                    {item.sold || item.rented ? (
                      <View style={styles.soldChip}>
                        <Text style={styles.soldChipText}>{item.sold ? "Sold" : "Rented out"}</Text>
                      </View>
                    ) : null}
                    {item.flags?.length === 0 ? (
                      <Text style={styles.trustBadgeGreen}>No damage reported</Text>
                    ) : null}
                  </View>
                  <Text style={styles.price}>
                    ₹ {item.price}
                    {item.listing_type === "rent" && item.rental_days
                      ? ` / ${item.rental_days} days`
                      : ""}
                  </Text>
                </View>
              </View>
            </TouchableOpacity>
            </Link>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 8,
    backgroundColor: "#F5F1E8",
  },
  headerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  header: { fontSize: 30, fontWeight: "800", color: "#0F3D3E" },
  subtitle: { marginTop: 4, color: "#2E5E4E" },
  messageIconBtn: { padding: 8 },
  unreadBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  unreadBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "800",
  },

  searchWrap: {
    backgroundColor: "white",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    elevation: 2,
    marginBottom: 14,
  },
  searchInput: { fontSize: 15, color: "#111" },

  card: {
    backgroundColor: "white",
    borderRadius: 16,
    marginBottom: 18,
    overflow: "hidden",
    elevation: 4,
  },
  coverWrap: { position: "relative", backgroundColor: "#fff" },
  cover: { width: "100%", height: 230, resizeMode: "cover" },
  noCover: {
    width: "100%",
    height: 230,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#eee",
  },
  noCoverText: { color: "#666", fontWeight: "600" },

  badge: {
    position: "absolute",
    right: 12,
    bottom: 12,
    backgroundColor: "rgba(15, 61, 62, 0.85)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  badgeText: { color: "white", fontSize: 12, fontWeight: "700" },

  info: { padding: 14 },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: "#0F3D3E",
    marginBottom: 10,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  chips: { flex: 1, flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 },
  price: { fontSize: 16, fontWeight: "900", color: "#0F3D3E" },

  chipBase: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999 },
  chipText: { fontSize: 12, fontWeight: "800", color: "#111" },
  requestBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#0F3D3E",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 12,
  },
  requestBannerText: { color: "white", fontWeight: "800", flex: 1 },
  soldChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#b91c1c",
  },
  soldChipText: { fontSize: 12, fontWeight: "800", color: "white" },
  chipDefault: { backgroundColor: "#EAEAEA" },
  chipLikeNew: { backgroundColor: "#D1FAE5" },
  chipGood: { backgroundColor: "#DBEAFE" },
  chipUsed: { backgroundColor: "#FEF3C7" },
  chipAnnotated: { backgroundColor: "#FCE7F3" },
  chipDogEared: { backgroundColor: "#E9D5FF" },
  chipRent: { backgroundColor: "#CFFAFE" },
  loader: { marginTop: 60 },

  emptyWrap: { marginTop: 50, alignItems: "center", padding: 20 },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: "#0F3D3E",
    marginBottom: 8,
  },
  emptyText: { textAlign: "center", color: "#555", marginBottom: 14 },
  emptyBtn: {
    backgroundColor: "#0F3D3E",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyBtnText: { color: "white", fontWeight: "900" },
  filterRow: {
    flexDirection: "row",
    gap: 8,
    paddingBottom: 14,
  },
  filterScroll: { flexGrow: 0, flexShrink: 0 },
  filterTextActive: { color: "white" },

  filterBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#EAEAEA",
  },

  filterActive: {
    backgroundColor: "#0F3D3E",
  },

  filterText: {
    fontWeight: "800",
    fontSize: 12,
    color: "#111",
  },

  sortBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#DBEAFE",
  },
  trustBadgeGreen: {
    backgroundColor: "#DCFCE7",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    fontSize: 10,
    fontWeight: "800",
    color: "#15803D",
  },
});
