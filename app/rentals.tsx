import { ScreenHeader } from "@/components/screen-header";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Rental, RentalStatus } from "@/src/types/models";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function statusLabel(s: RentalStatus): string {
  switch (s) {
    case "requested":
      return "Requested";
    case "declined":
      return "Declined";
    case "cancelled":
      return "Cancelled";
    case "accepted":
      return "Accepted";
    case "active":
      return "Active";
    case "overdue":
      return "Overdue";
    case "completed":
      return "Completed";
    case "blocked":
      return "Blocked";
    default:
      return s;
  }
}

function rentalSummary(r: Rental, userId: string): string {
  const lending = r.seller_id === userId;
  if (r.status === "requested" && lending) return `${r.buyer_name ?? "Someone"} wants to rent this. Tap to answer.`;
  const due = r.extended_due_date ?? r.due_date;
  return [lending ? "Lending" : "Borrowing", due ? `Due: ${formatDate(due)}` : null, statusLabel(r.status)]
    .filter(Boolean)
    .join(" · ");
}

export default function RentalsScreen() {
  const { user } = useAuth();
  const { getRentalsForUser } = useBooks();
  const router = useRouter();
  const [rentals, setRentals] = useState<Rental[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!user?.id) {
      setRentals([]);
      setLoading(false);
      return;
    }
    const list = await getRentalsForUser(user.id);
    setRentals(list);
    setLoading(false);
  }, [user?.id, getRentalsForUser]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>My Rentals</Text>
          <Text style={styles.muted}>Please log in to see your rentals.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScreenHeader title="My Rentals" />

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#0F3D3E" />
        </View>
      ) : rentals.length === 0 ? (
        <View style={styles.center}>
          <Text style={styles.muted}>No rentals yet.</Text>
          <Text style={styles.mutedSmall}>Books you borrow or lend will appear here.</Text>
        </View>
      ) : (
        <FlatList
          data={rentals}
          keyExtractor={(r) => r.id}
          renderItem={({ item: r }) => (
            <Pressable
              style={styles.row}
              onPress={() => router.push({ pathname: "/rental/[id]", params: { id: r.id } })}
            >
              <View style={styles.rowContent}>
                <Text style={styles.rowTitle} numberOfLines={1}>{r.book_title ?? "Book"}</Text>
                <Text style={styles.rowMeta}>
                  {rentalSummary(r, user.id)}
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#666" />
            </Pressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F1E8" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  title: { fontSize: 22, fontWeight: "900", color: "#0F3D3E", marginBottom: 8 },
  muted: { color: "#666", textAlign: "center" },
  mutedSmall: { color: "#888", fontSize: 12, marginTop: 4, textAlign: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e0d8",
  },
  backBtn: { padding: 8, minWidth: 40 },
  headerTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: "800",
    color: "#0F3D3E",
    textAlign: "center",
  },

  list: { flex: 1 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e0d8",
    backgroundColor: "#fff",
  },
  rowContent: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 16, fontWeight: "700", color: "#0F3D3E" },
  rowMeta: { fontSize: 13, color: "#6b7280", marginTop: 4 },
});
