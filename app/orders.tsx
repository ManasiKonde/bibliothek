import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { CoverThumb } from "@/components/cover-thumb";
import { ScreenHeader } from "@/components/screen-header";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Order } from "@/src/types/models";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const RETURN_DAYS = 7;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** The last moment a return can be requested, or null if the book has not arrived. */
function returnDeadline(order: Order): Date | null {
  if (order.status !== "delivered") return null;
  // Orders delivered before delivery dates were saved fall back to the order date.
  const start = new Date(order.delivered_at ?? order.created_at).getTime();
  return new Date(start + RETURN_DAYS * MS_PER_DAY);
}

function canRequestReturn(order: Order): boolean {
  const deadline = returnDeadline(order);
  return deadline != null && Date.now() <= deadline.getTime();
}

function awaitingArrival(order: Order): boolean {
  return ["completed", "confirmed", "shipped"].includes(order.status);
}


function formatDate(s: string): string {
  if (!s) return "";
  const d = new Date(s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString();
}

function statusLabel(status: Order["status"]): string {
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

export default function OrdersScreen() {
  const { user } = useAuth();
  const {
    getOrdersForUser,
    requestReturn,
    setOrderReturnStatus,
    updateOrderStatus,
  } = useBooks();
  const router = useRouter();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [actioningId, setActioningId] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState("");
  const [returnOrderId, setReturnOrderId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user?.id) return;
    const list = await getOrdersForUser(user.id);
    setOrders(list);
  }, [user?.id, getOrdersForUser]);

  useFocusEffect(
    useCallback(() => {
      load().finally(() => setLoading(false));
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const myPurchases = useMemo(
    () => orders.filter((o) => o.buyer_id === user?.id),
    [orders, user?.id]
  );
  const returnRequestsForMe = useMemo(
    () =>
      orders.filter(
        (o) => o.seller_id === user?.id && o.status === "return_requested"
      ),
    [orders, user?.id]
  );
  const mySales = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.seller_id === user?.id && o.status !== "return_requested" && o.status !== "requested"
      ),
    [orders, user?.id]
  );
  const purchaseRequests = useMemo(
    () => orders.filter((o) => o.seller_id === user?.id && o.status === "requested"),
    [orders, user?.id]
  );

  const onRequestReturn = useCallback(
    async (orderId: string, reason: string) => {
      setActioningId(orderId);
      const ok = await requestReturn(orderId, reason.trim() || undefined);
      setActioningId(null);
      setReturnOrderId(null);
      setReturnReason("");
      if (ok) {
        await load();
        Alert.alert("Return requested", "Your return request has been submitted. The seller will respond shortly.");
      } else {
        Alert.alert("Error", "Could not submit return request.");
      }
    },
    [requestReturn, load]
  );

  const onMarkShippedOrDelivered = useCallback(
    async (orderId: string, status: "shipped" | "delivered") => {
      setActioningId(orderId);
      const ok = await updateOrderStatus(orderId, status);
      setActioningId(null);
      if (ok) await load();
      else Alert.alert("Error", "Could not update order status.");
    },
    [updateOrderStatus, load]
  );

  const onConfirmReceived = useCallback(
    (order: Order) => {
      Alert.alert(
        "Have you received this book?",
        `This marks "${order.book_title}" as delivered. You can then request a return for ${RETURN_DAYS} days.`,
        [
          { text: "Not yet", style: "cancel" },
          { text: "Yes, I have it", onPress: () => onMarkShippedOrDelivered(order.id, "delivered") },
        ]
      );
    },
    [onMarkShippedOrDelivered]
  );

  const onApproveReject = useCallback(
    async (orderId: string, status: "return_approved" | "return_rejected") => {
      setActioningId(orderId);
      const ok = await setOrderReturnStatus(orderId, status);
      setActioningId(null);
      if (ok) {
        await load();
      } else {
        Alert.alert("Error", "Could not update return status.");
      }
    },
    [setOrderReturnStatus, load]
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScreenHeader title="My Orders" />
        <Text style={styles.muted}>Please log in to see your orders.</Text>
      </SafeAreaView>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScreenHeader title="My Orders" />
        <ActivityIndicator size="large" color={colors.teal} style={styles.loader} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScreenHeader title="My Orders" />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.teal]}
          />
        }
      >

        {purchaseRequests.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Purchase requests</Text>
            {purchaseRequests.map((o) => (
              <Pressable
                key={o.id}
                style={styles.card}
                onPress={() => router.push({ pathname: "/order/[id]", params: { id: o.id } })}
              >
                <View style={styles.bookRow}>
                  <CoverThumb bookId={o.book_id} />
                  <View style={styles.bookInfo}>
                    <Text style={styles.bookTitle}>{o.book_title}</Text>
                    <Text style={styles.muted}>
                      {o.buyer_name} wants to buy this{o.price != null ? ` for ₹ ${o.price}` : ""}
                    </Text>
                  </View>
                </View>
                <Text style={styles.statusMessage}>Tap to accept or decline</Text>
              </Pressable>
            ))}
          </>
        ) : null}

        {returnRequestsForMe.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>Return requests (as seller)</Text>
            {returnRequestsForMe.map((o) => (
              <Pressable
                key={o.id}
                style={styles.card}
                onPress={() => router.push({ pathname: "/order/[id]", params: { id: o.id } })}
              >
                <View style={styles.bookRow}>
                  <CoverThumb bookId={o.book_id} />
                  <View style={styles.bookInfo}>
                    <Text style={styles.bookTitle}>{o.book_title}</Text>
                    <Text style={styles.muted}>
                      Buyer: {o.buyer_name} · {formatDate(o.created_at)}
                    </Text>
                  </View>
                </View>
                {o.return_reason ? (
                  <Text style={styles.returnReasonLabel}>Reason: {o.return_reason}</Text>
                ) : null}
                <View style={styles.row}>
                  <Pressable
                    style={[
                      styles.smallBtn,
                      styles.approveBtn,
                      actioningId === o.id && styles.btnDisabled,
                    ]}
                    disabled={!!actioningId}
                    onPress={() => onApproveReject(o.id, "return_approved")}
                  >
                    <Text style={styles.smallBtnText}>Approve</Text>
                  </Pressable>
                  <Pressable
                    style={[
                      styles.smallBtn,
                      styles.rejectBtn,
                      actioningId === o.id && styles.btnDisabled,
                    ]}
                    disabled={!!actioningId}
                    onPress={() => onApproveReject(o.id, "return_rejected")}
                  >
                    <Text style={styles.smallBtnText}>Reject</Text>
                  </Pressable>
                </View>
              </Pressable>
            ))}
          </>
        ) : null}

        {mySales.length > 0 ? (
          <>
            <Text style={styles.sectionTitle}>My sales</Text>
            {mySales.map((o) => (
              <Pressable
                key={o.id}
                style={styles.card}
                onPress={() => router.push({ pathname: "/order/[id]", params: { id: o.id } })}
              >
                <View style={styles.bookRow}>
                  <CoverThumb bookId={o.book_id} />
                  <View style={styles.bookInfo}>
                    <Text style={styles.bookTitle}>{o.book_title}</Text>
                    <Text style={styles.muted}>
                      Buyer: {o.buyer_name} · {formatDate(o.created_at)} · {statusLabel(o.status)}
                    </Text>
                  </View>
                </View>
                {o.status === "confirmed" && (o.price == null || o.delivery_address) ? (
                  <Pressable
                    style={[
                      styles.smallBtn,
                      styles.shipBtn,
                      actioningId === o.id && styles.btnDisabled,
                    ]}
                    disabled={!!actioningId}
                    onPress={() => onMarkShippedOrDelivered(o.id, "shipped")}
                  >
                    <Text style={styles.smallBtnText}>Mark as shipped</Text>
                  </Pressable>
                ) : null}
                {o.status === "shipped" ? (
                  <Pressable
                    style={[
                      styles.smallBtn,
                      styles.shipBtn,
                      actioningId === o.id && styles.btnDisabled,
                    ]}
                    disabled={!!actioningId}
                    onPress={() => onMarkShippedOrDelivered(o.id, "delivered")}
                  >
                    <Text style={styles.smallBtnText}>Mark as delivered</Text>
                  </Pressable>
                ) : null}
              </Pressable>
            ))}
          </>
        ) : null}

        <Text style={styles.sectionTitle}>My purchases</Text>
        {myPurchases.length === 0 ? (
          <Text style={styles.muted}>No orders yet.</Text>
        ) : (
          myPurchases.map((o) => (
            <Pressable
              key={o.id}
              style={styles.card}
              onPress={() => router.push({ pathname: "/order/[id]", params: { id: o.id } })}
            >
              <View style={styles.bookRow}>
                <CoverThumb bookId={o.book_id} />
                <View style={styles.bookInfo}>
                  <Text style={styles.bookTitle}>{o.book_title}</Text>
                  <Text style={styles.muted}>
                    {formatDate(o.created_at)} · {statusLabel(o.status)}
                  </Text>
                </View>
              </View>
              {awaitingArrival(o) ? (
                <Pressable
                  style={[
                    styles.smallBtn,
                    styles.shipBtn,
                    actioningId === o.id && styles.btnDisabled,
                  ]}
                  disabled={!!actioningId}
                  onPress={() => onConfirmReceived(o)}
                >
                  <Text style={styles.smallBtnText}>I have received this book</Text>
                </Pressable>
              ) : null}
              {canRequestReturn(o) ? (
                <View style={styles.returnSection}>
                  <Text style={styles.pendingText}>
                    You can request a return until {returnDeadline(o)?.toLocaleDateString()}.
                  </Text>
                  {returnOrderId === o.id ? (
                    <>
                      <Text style={styles.returnReasonLabel}>Why do you want to return?</Text>
                      <TextInput
                        style={styles.returnReasonInput}
                        placeholder="e.g. Condition doesn't match listing"
                        placeholderTextColor={colors.muted}
                        value={returnOrderId === o.id ? returnReason : ""}
                        onChangeText={(t) => {
                          if (returnOrderId === o.id) setReturnReason(t);
                        }}
                        multiline
                        numberOfLines={2}
                      />
                      <View style={styles.row}>
                        <Pressable
                          style={[
                            styles.returnBtn,
                            actioningId === o.id && styles.btnDisabled,
                          ]}
                          disabled={!!actioningId}
                          onPress={() => onRequestReturn(o.id, returnReason)}
                        >
                          <Text style={styles.returnBtnText}>Request return</Text>
                        </Pressable>
                        <Pressable
                          style={styles.cancelReturnBtn}
                          onPress={() => {
                            setReturnOrderId(null);
                            setReturnReason("");
                          }}
                        >
                          <Text style={styles.cancelReturnText}>Cancel</Text>
                        </Pressable>
                      </View>
                    </>
                  ) : (
                    <Pressable
                      style={styles.returnBtn}
                      onPress={() => setReturnOrderId(o.id)}
                    >
                      <Text style={styles.returnBtnText}>Request return</Text>
                    </Pressable>
                  )}
                </View>
              ) : null}
              {o.status === "return_requested" ? (
                <Text style={styles.statusMessage}>Return requested</Text>
              ) : null}
              {o.status === "return_approved" ? (
                <>
                  <Text style={styles.statusMessage}>Return approved</Text>
                  <Text style={styles.pendingText}>
                    Arrange the return and any refund directly with the seller.
                  </Text>
                </>
              ) : null}
              {o.status === "return_rejected" ? (
                <>
                  <Text style={styles.rejectedText}>Return rejected</Text>
                  <Text style={styles.pendingText}>You can message the seller from the book page.</Text>
                </>
              ) : null}
            </Pressable>
          ))
        )}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flex: 1 },
  container: { padding: 20 },
  title: { fontFamily: fonts.serif, fontSize: 24, fontWeight: "700", color: colors.teal, marginBottom: 16 },
  loader: { marginTop: 24 },
  muted: { color: colors.muted, marginTop: 4 },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 16,
    fontWeight: "700",
    color: colors.teal,
    marginTop: 16,
    marginBottom: 8,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    elevation: 1,
  },
  bookTitle: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "700", color: colors.teal },
  bookRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  bookInfo: { flex: 1 },
  row: { flexDirection: "row", gap: 10, marginTop: 10 },
  smallBtn: {
    alignItems: "center",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  approveBtn: { backgroundColor: colors.teal, flex: 1 },
  rejectBtn: { backgroundColor: colors.muted, flex: 1 },
  smallBtnText: { color: "white", fontWeight: "600", fontSize: 13 },
  returnSection: { marginTop: 10, gap: 8 },
  returnReasonLabel: { fontSize: 13, fontWeight: "600", color: colors.teal, marginTop: 6, marginBottom: 6 },
  returnReasonInput: {
    backgroundColor: colors.background,
    borderRadius: 10,
    padding: 10,
    marginBottom: 8,
    minHeight: 64,
    textAlignVertical: "top",
    fontSize: 14,
  },
  returnBtn: {
    backgroundColor: colors.teal,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: "center",
    flex: 1,
  },
  returnBtnText: { color: "white", fontWeight: "600" },
  cancelReturnBtn: { paddingVertical: 10, paddingHorizontal: 16, justifyContent: "center" },
  cancelReturnText: { color: colors.teal, fontWeight: "600" },
  shipBtn: { backgroundColor: colors.teal, marginTop: 12 },
  statusMessage: { marginTop: 8, fontSize: 14, fontWeight: "600", color: colors.teal },
  pendingText: { marginTop: 6, fontSize: 13, color: colors.muted },
  rejectedText: { marginTop: 8, fontSize: 13, color: colors.danger, fontWeight: "600" },
  btnDisabled: { opacity: 0.6 },
});
