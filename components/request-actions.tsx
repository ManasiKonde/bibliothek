import { Text } from "@/components/text";
import { colors } from "@/src/theme";
import { useBooks } from "@/src/context/BookContext";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, View } from "react-native";

type Item = {
  id: string;
  book_id: string;
  book_title: string | null;
  buyer_id: string;
  seller_id: string;
  status: string;
  delivery_address?: string | null;
  delivery_city?: string | null;
  delivery_pincode?: string | null;
  delivery_phone?: string | null;
};

type Props = {
  kind: "order" | "rental";
  item: Item;
  userId: string;
  /** Called after a change, to load the new state. */
  onChanged: () => void;
};

/** How the book changes hands, and the next steps the signed-in person can take. */
export function RequestActions({ kind, item, userId, onChanged }: Props) {
  const router = useRouter();
  const { changeOrder, changeRental } = useBooks();
  const [busy, setBusy] = useState(false);

  const isBuyer = item.buyer_id === userId;
  const isRental = kind === "rental";
  const requested = item.status === "requested";
  const agreed = item.status === (isRental ? "accepted" : "confirmed");
  const closed = item.status === "declined" || item.status === "cancelled";

  const run = async (next: "accept" | "decline" | "cancel" | "start") => {
    setBusy(true);
    const res = isRental
      ? await changeRental(
          item.id,
          next === "accept" ? "accepted" : next === "decline" ? "declined" : next === "start" ? "active" : "cancelled"
        )
      : await changeOrder(
          item.id,
          next === "accept" ? "confirmed" : next === "decline" ? "declined" : "cancelled"
        );
    setBusy(false);
    if (!res.ok) Alert.alert("Not updated", res.error ?? "Check your connection and try again.");
    onChanged();
  };

  const confirm = (title: string, text: string, label: string, next: Parameters<typeof run>[0]) =>
    Alert.alert(title, text, [
      { text: "Go back", style: "cancel" },
      { text: label, onPress: () => run(next) },
    ]);

  const hint = requested
    ? isBuyer
      ? "Waiting for the seller to accept or decline."
      : "Accepting takes the book off the market and declines any other requests for it."
    : agreed
      ? isRental
        ? isBuyer
          ? "Agree on payment, the deposit and handover in chat. Tap the button below when you have the book. The rental period starts then."
          : "Agree on payment, the deposit and handover in chat. Ask the renter to confirm in the app when you hand the book over. The rental period starts then."
        : "Agree on payment and handover in chat."
      : null;

  const address = [item.delivery_address, item.delivery_city, item.delivery_pincode].filter(Boolean).join(", ");

  return (
    <View>
      {!closed && (address || item.delivery_phone || requested || agreed) ? (
        <View style={styles.card}>
          <Text style={styles.label}>Handover</Text>
          <Text style={styles.value}>{address ? `Send to: ${address}` : "Meet in person, or as agreed in chat"}</Text>
          {item.delivery_phone ? <Text style={styles.value}>Phone: {item.delivery_phone}</Text> : null}
        </View>
      ) : null}

      {hint ? <Text style={styles.hint}>{hint}</Text> : null}

      {requested && !isBuyer ? (
        <View style={styles.row}>
          <Pressable
            style={[styles.btn, styles.flex, busy && styles.disabled]}
            disabled={busy}
            onPress={() =>
              confirm(
                "Accept this request?",
                "The listing will be taken off the market and other requests for it will be declined.",
                "Accept",
                "accept"
              )
            }
          >
            <Text style={styles.btnText}>Accept</Text>
          </Pressable>
          <Pressable
            style={[styles.btn, styles.grey, styles.flex, busy && styles.disabled]}
            disabled={busy}
            onPress={() => confirm("Decline this request?", "This cannot be undone.", "Decline", "decline")}
          >
            <Text style={styles.btnText}>Decline</Text>
          </Pressable>
        </View>
      ) : null}

      {isRental && agreed && isBuyer ? (
        <Pressable
          style={[styles.btn, busy && styles.disabled]}
          disabled={busy}
          onPress={() =>
            confirm(
              "Do you have the book?",
              "The rental period starts now. Late fees can apply after the due date.",
              "Yes, I have it",
              "start"
            )
          }
        >
          <Text style={styles.btnText}>I have the book</Text>
        </Pressable>
      ) : null}

      {!closed ? (
        <Pressable
          style={[styles.btn, styles.light]}
          onPress={() =>
            router.push({
              pathname: "/messages/[bookId]",
              params: {
                bookId: item.book_id,
                otherUserId: isBuyer ? item.seller_id : item.buyer_id,
                bookTitle: item.book_title ?? "Book",
              },
            })
          }
        >
          <Text style={styles.lightText}>{isBuyer ? "Message seller" : isRental ? "Message renter" : "Message buyer"}</Text>
        </Pressable>
      ) : null}

      {agreed || (requested && isBuyer) ? (
        <Pressable
          style={styles.cancel}
          disabled={busy}
          onPress={() =>
            confirm(
              requested ? "Cancel this request?" : isRental ? "Cancel this rental?" : "Cancel this order?",
              requested
                ? "You can send a new request later."
                : "The book will be listed again. Sort out any payment already made directly with each other.",
              "Yes, cancel",
              "cancel"
            )
          }
        >
          <Text style={styles.cancelText}>
            {requested ? "Cancel request" : isRental ? "Cancel rental" : "Cancel order"}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: 14, padding: 14, marginTop: 10, gap: 4 },
  label: { fontSize: 12, color: colors.muted },
  value: { fontSize: 15, fontWeight: "600", color: colors.teal },
  hint: { fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 12 },
  row: { flexDirection: "row", gap: 10 },
  flex: { flex: 1 },
  btn: { marginTop: 12, backgroundColor: colors.teal, paddingVertical: 13, borderRadius: 14, alignItems: "center" },
  btnText: { color: "white", fontWeight: "700", fontSize: 15 },
  grey: { backgroundColor: colors.muted },
  light: { backgroundColor: colors.sand },
  lightText: { color: colors.teal, fontWeight: "600", fontSize: 15 },
  cancel: { paddingVertical: 14, alignItems: "center" },
  cancelText: { color: colors.danger, fontWeight: "600" },
  disabled: { opacity: 0.6 },
});
