import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Rental, RentalStatus } from "@/src/types/models";
import { RequestActions } from "@/components/request-actions";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MAX_PHOTOS, uploadPhotos } from "@/src/lib/photos";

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
    case "requested": return "Requested";
    case "accepted": return "Accepted, waiting for handover";
    case "declined": return "Declined";
    case "cancelled": return "Cancelled";
    case "active": return "Active";
    case "overdue": return "Overdue";
    case "completed": return "Completed";
    case "blocked": return "Blocked";
    default: return s;
  }
}

export default function RentalDetailScreen() {
  const { user } = useAuth();
  const {
    getRentalsForUser,
    getRentalTransactions,
    markRentalReturned,
  } = useBooks();
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];

  const [rental, setRental] = useState<Rental | null>(null);
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState<{ type: string; amount_paise: number; notes: string | null; created_at: string }[]>([]);
  const [uploading, setUploading] = useState(false);

  const load = useCallback(async () => {
    if (!user?.id || !id) {
      setRental(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const list = await getRentalsForUser(user.id);
    const r = list.find((x) => x.id === id) ?? null;
    setRental(r);
    if (r) {
      const tx = await getRentalTransactions(r.id);
      setTransactions(tx);
    }
    setLoading(false);
  }, [user?.id, id, getRentalsForUser, getRentalTransactions]);

  useEffect(() => {
    load();
  }, [load]);

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.center}>
          <Text style={styles.title}>Rental</Text>
          <Text style={styles.muted}>Please log in.</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (loading || !rental) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={24} color={colors.teal} />
          </Pressable>
          <Text style={styles.headerTitle}>Rental</Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.center}>
          <Text style={styles.muted}>{loading ? "Loading..." : "Rental not found."}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const isBuyer = rental.buyer_id === user.id;
  const dueDate = rental.extended_due_date ?? rental.due_date;
  /** Null means the seller backed out or the upload failed, so the return is not recorded. */
  const pickReturnImages = async (): Promise<string[] | null> => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permission required", "Please allow access to your gallery.");
      return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS,
      quality: 0.8,
    });
    if (result.canceled) return null;
    try {
      return await uploadPhotos(user.id, result.assets.slice(0, MAX_PHOTOS).map((a) => a.uri));
    } catch (e) {
      Alert.alert("Upload failed", e instanceof Error ? e.message : "Try again.");
      return null;
    }
  };

  const handleMarkReturned = () => {
    Alert.alert(
      "Mark as returned",
      "Add return condition photos (optional)?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "No photos", onPress: () => confirmMarkReturned([]) },
        {
          text: "Add photos",
          onPress: async () => {
            setUploading(true);
            const urls = await pickReturnImages();
            setUploading(false);
            if (urls) confirmMarkReturned(urls);
          },
        },
      ]
    );
  };

  const confirmMarkReturned = (returnImageUrls: string[]) => {
    const returnDate = new Date().toISOString();
    const due = new Date(dueDate ?? returnDate);
    const returned = new Date(returnDate);
    const daysLate = Math.max(0, Math.ceil((returned.getTime() - due.getTime()) / (24 * 60 * 60 * 1000)));
    const lateFee = daysLate * rental.late_penalty_per_day;

    const finish = (damageFee: number) =>
      doMarkReturned(returnDate, returnImageUrls, {
        lateFeeCharged: lateFee,
        damageFeeCharged: damageFee,
      });
    const lateNote =
      lateFee > 0 ? `Returned ${daysLate} day(s) late. A late fee of ₹ ${lateFee} will be recorded. ` : "";

    if (rental.damage_penalty > 0) {
      Alert.alert(
        "Any damage?",
        `${lateNote}Settle any fees directly with the renter.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "No damage", onPress: () => finish(0) },
          { text: `Damaged: ₹ ${rental.damage_penalty}`, onPress: () => finish(rental.damage_penalty) },
        ]
      );
    } else {
      Alert.alert("Complete this rental?", `${lateNote}This cannot be undone.`, [
        { text: "Cancel", style: "cancel" },
        { text: "Complete", onPress: () => finish(0) },
      ]);
    }
  };

  const doMarkReturned = async (
    returnDate: string,
    returnImageUrls: string[],
    options: { lateFeeCharged: number; damageFeeCharged: number }
  ) => {
    const ok = await markRentalReturned(rental.id, returnDate, returnImageUrls.length ? returnImageUrls : undefined, {
      lateFee: options.lateFeeCharged,
      damageFee: options.damageFeeCharged,
    });
    if (ok) {
      load();
      Alert.alert("Returned", "Rental complete. Please return any deposit, minus agreed charges, directly to the renter.");
    } else {
      Alert.alert("Error", "Could not update.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.teal} />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>{rental.book_title ?? "Rental"}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Status</Text>
          <Text style={styles.statusText}>{statusLabel(rental.status)}</Text>
          {!isBuyer ? <Text style={styles.row}>Renter: {rental.buyer_name ?? "Reader"}</Text> : null}
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>Dates</Text>
          <Text style={styles.row}>Rental period: {rental.rental_days} days</Text>
          {rental.start_date ? <Text style={styles.row}>Start: {formatDate(rental.start_date)}</Text> : null}
          {dueDate ? <Text style={styles.row}>Due: {formatDate(dueDate)}</Text> : null}
          {rental.return_date ? (
            <Text style={styles.row}>Returned: {formatDate(rental.return_date)}</Text>
          ) : null}
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>Terms</Text>
          <Text style={styles.termsText}>{rental.usage_rules}</Text>
          <Text style={styles.row}>Damage penalty: ₹ {rental.damage_penalty}</Text>
          <Text style={styles.row}>Late penalty: ₹ {rental.late_penalty_per_day} per day</Text>
        </View>

        <View style={styles.block}>
          <Text style={styles.blockTitle}>Amounts</Text>
          <Text style={styles.row}>Rental fee: ₹ {rental.rental_fee}</Text>
          {rental.extension_fee != null && rental.extension_fee > 0 ? (
            <Text style={styles.row}>Extension fee: ₹ {rental.extension_fee}</Text>
          ) : null}
          <Text style={styles.row}>Security deposit: ₹ {rental.security_deposit}</Text>
          {rental.late_fee_charged > 0 ? (
            <Text style={styles.row}>Late fee: ₹ {rental.late_fee_charged}</Text>
          ) : null}
          {rental.damage_fee_charged > 0 ? (
            <Text style={styles.row}>Damage fee: ₹ {rental.damage_fee_charged}</Text>
          ) : null}
        </View>

        {transactions.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>Recorded charges</Text>
            {transactions.map((tx, i) => (
              <View key={i} style={styles.txRow}>
                <Text style={styles.txType}>{tx.type.replace(/_/g, " ")}</Text>
                <Text style={styles.txAmount}>{tx.amount_paise >= 0 ? "+" : ""}₹ {(tx.amount_paise / 100).toFixed(2)}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {!isBuyer && (rental.status === "active" || rental.status === "overdue") && !rental.return_date ? (
          <>
            <Pressable
              style={[styles.primaryBtn, uploading && styles.btnDisabled]}
              disabled={uploading}
              onPress={handleMarkReturned}
            >
              <Text style={styles.primaryBtnText}>{uploading ? "Uploading..." : "Mark as returned"}</Text>
            </Pressable>
          </>
        ) : null}

        <RequestActions kind="rental" item={rental} userId={user.id} onChanged={load} />

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  center: { flex: 1, justifyContent: "center", alignItems: "center", padding: 20 },
  title: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: colors.teal, marginBottom: 8 },
  muted: { color: colors.muted, textAlign: "center" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  backBtn: { padding: 8, minWidth: 40 },
  headerTitle: { flex: 1, fontSize: 16, fontWeight: "600", color: colors.teal, textAlign: "center" },

  scroll: { padding: 16, paddingBottom: 40 },
  block: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 12,
  },
  blockTitle: { fontFamily: fonts.serif, fontSize: 14, fontWeight: "600", color: colors.teal, marginBottom: 8 },
  statusText: { fontSize: 16, fontWeight: "600", color: colors.text, marginBottom: 4 },
  row: { fontSize: 14, color: colors.text, marginBottom: 4 },
  termsText: { fontSize: 14, color: colors.text, marginBottom: 8 },

  primaryBtn: {
    backgroundColor: colors.teal,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
    marginTop: 8,
  },
  primaryBtnText: { color: "white", fontWeight: "700", fontSize: 16 },
  btnDisabled: { opacity: 0.6 },
  txRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 6 },
  txType: { fontSize: 14, color: colors.text, textTransform: "capitalize" },
  txAmount: { fontSize: 14, fontWeight: "600", color: colors.teal },
});
