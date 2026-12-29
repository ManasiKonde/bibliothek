import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Order, OrderStatus } from "@/src/types/models";
import { RequestActions } from "@/components/request-actions";
import { Ionicons } from "@expo/vector-icons";
import { Link, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function formatDate(s: string): string {
  if (!s) return "";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(undefined, { dateStyle: "medium" });
}

function statusLabel(status: OrderStatus): string {
  switch (status) {
    case "requested":
      return "Requested";
    case "declined":
      return "Declined";
    case "cancelled":
      return "Cancelled";
    case "completed":
    case "confirmed":
      return "Order confirmed";
    case "shipped":
      return "Shipped";
    case "delivered":
      return "Delivered";
    case "return_requested":
      return "Return requested";
    case "return_approved":
      return "Return approved";
    case "return_rejected":
      return "Return rejected";
    default:
      return status;
  }
}

function getTimelineSteps({ status, delivered_at }: Order): OrderStatus[] {
  const arrived: OrderStatus[] = delivered_at ? ["delivered"] : [];
  switch (status) {
    case "requested":
      return ["requested"];
    case "declined":
    case "cancelled":
      return ["requested", status];
    case "shipped":
      return ["confirmed", "shipped"];
    case "delivered":
      // The buyer can confirm arrival without the seller marking it shipped.
      return ["confirmed", "delivered"];
    // Older returns have no delivery date, so do not claim the book was delivered.
    case "return_requested":
      return ["confirmed", ...arrived, "return_requested"];
    case "return_approved":
    case "return_rejected":
      return ["confirmed", ...arrived, "return_requested", status];
    default:
      return ["confirmed"];
  }
}

export default function OrderDetailScreen() {
  const { user } = useAuth();
  const { books, getOrdersForUser } = useBooks();
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];

  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const list = await getOrdersForUser(user.id);
    setOrders(list);
  }, [user?.id, getOrdersForUser]);

  useEffect(() => {
    load().finally(() => setLoading(false));
  }, [load]);

  const order = orders.find((o) => o.id === id);
  const book = order ? books.find((b) => b.id === order.book_id) : null;
  const cover = book?.images?.[0];
  const isBuyer = user?.id && order?.buyer_id === user.id;

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Order details</Text>
          <Text style={styles.muted}>Please log in to view orders.</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  if (loading || !order) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.teal} />
          </Pressable>
          <Text style={styles.headerTitle}>Order details</Text>
          <View style={styles.iconBtn} />
        </View>
        {loading ? (
          <ActivityIndicator size="large" color={colors.teal} style={styles.loader} />
        ) : (
          <View style={styles.center}>
            <Text style={styles.muted}>Order not found.</Text>
            <Pressable style={styles.backBtn} onPress={() => router.back()}>
              <Text style={styles.backBtnText}>Go back</Text>
            </Pressable>
          </View>
        )}
      </SafeAreaView>
    );
  }

  const timelineSteps = getTimelineSteps(order);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.teal} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>Order details</Text>
        <View style={styles.iconBtn} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          <View style={styles.bookRow}>
            {cover ? (
              <Image source={{ uri: cover }} style={styles.cover} />
            ) : (
              <View style={styles.coverFallback}>
                <Text style={styles.coverFallbackText}>No cover</Text>
              </View>
            )}
            <View style={styles.bookInfo}>
              <Text style={styles.bookTitle}>{order.book_title}</Text>
              {order.price != null ? <Text style={styles.price}>₹ {order.price}</Text> : null}
              <Text style={styles.muted}>Placed {formatDate(order.created_at)}</Text>
              {book ? (
                <Link href={`/book/${order.book_id}`} asChild>
                  <Pressable hitSlop={8}>
                    <Text style={styles.linkText}>View listing</Text>
                  </Pressable>
                </Link>
              ) : (
                <Text style={styles.muted}>No longer listed</Text>
              )}
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>Status</Text>
        <View style={styles.timelineCard}>
          {timelineSteps.map((status, idx) => (
            <View key={status} style={styles.timelineRow}>
              <View style={[styles.timelineDot, idx < timelineSteps.length - 1 && styles.timelineDotLine]} />
              <Text style={styles.timelineLabel}>
                {statusLabel(status)}
                {status === "delivered" && order.delivered_at ? ` on ${formatDate(order.delivered_at)}` : ""}
              </Text>
            </View>
          ))}
        </View>

        <Text style={styles.sectionTitle}>{isBuyer ? "Seller" : "Buyer"}</Text>
        <View style={styles.card}>
          <Text style={styles.partyName}>{isBuyer ? "Seller's name" : "Buyer's name"}</Text>
          <Text style={styles.partyValue}>{isBuyer ? (book?.seller?.name ?? "Seller") : order.buyer_name}</Text>
        </View>

        <RequestActions kind="order" item={order} userId={user.id} onChanged={load} />

        {order.return_reason ? (
          <>
            <Text style={styles.sectionTitle}>Return reason</Text>
            <View style={styles.card}>
              <Text style={styles.returnReasonText}>{order.return_reason}</Text>
            </View>
          </>
        ) : null}

        <Pressable style={styles.backBtn} onPress={() => router.back()}>
          <Text style={styles.backBtnText}>Back to My Orders</Text>
        </Pressable>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iconBtn: { padding: 8, minWidth: 40 },
  headerTitle: { fontFamily: fonts.serif, fontSize: 18, fontWeight: "600", color: colors.teal, flex: 1, textAlign: "center" },
  scroll: { flex: 1 },
  container: { padding: 20 },
  loader: { marginTop: 24 },
  title: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: colors.teal, marginBottom: 8 },
  muted: { color: colors.muted, marginTop: 4 },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 16,
    fontWeight: "700",
    color: colors.teal,
    marginTop: 20,
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  bookRow: { flexDirection: "row", gap: 12, alignItems: "center" },
  cover: { width: 72, height: 72, borderRadius: 10 },
  coverFallback: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: colors.sand,
    justifyContent: "center",
    alignItems: "center",
  },
  coverFallbackText: { fontSize: 11, color: colors.muted, fontWeight: "600" },
  bookInfo: { flex: 1 },
  bookTitle: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "700", color: colors.teal },
  price: { fontSize: 16, fontWeight: "600", color: colors.teal, marginTop: 4 },
  linkText: { fontSize: 14, fontWeight: "600", color: colors.teal, marginTop: 6, textDecorationLine: "underline" },
  timelineCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  timelineRow: { flexDirection: "row", alignItems: "center", marginBottom: 8 },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.teal,
    marginRight: 12,
  },
  timelineDotLine: { marginBottom: -8 },
  timelineLabel: { fontSize: 14, fontWeight: "600", color: colors.teal },
  partyName: { fontSize: 12, color: colors.muted, marginBottom: 4 },
  partyValue: { fontSize: 16, fontWeight: "600", color: colors.teal },
  returnReasonText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  backBtn: {
    paddingHorizontal: 24,
    marginTop: 24,
    backgroundColor: colors.teal,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  backBtnText: { color: "white", fontWeight: "700" },
});
