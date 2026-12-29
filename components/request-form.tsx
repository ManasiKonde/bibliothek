import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { ScreenHeader } from "@/components/screen-header";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { DeliveryDetails } from "@/src/types/models";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = { mode: "buy" | "rent" };

/** Asks the seller to sell or rent a book. No money is handled in the app. */
export function RequestForm({ mode }: Props) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];
  const { user } = useAuth();
  const { books, loading, requestBook, getOrdersForUser, getRentalsForUser } = useBooks();
  const book = books.find((b) => b.id === id);
  const isRent = mode === "rent";
  const userId = user?.id;

  const [openRequestId, setOpenRequestId] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [deliver, setDeliver] = useState(false);
  const [address, setAddress] = useState(user?.address_line ?? "");
  const [city, setCity] = useState(user?.address_city ?? "");
  const [pincode, setPincode] = useState(user?.address_pincode ?? "");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        setChecking(false);
        return;
      }
      const load: Promise<{ id: string; book_id: string; buyer_id: string; status: string }[]> = isRent
        ? getRentalsForUser(userId)
        : getOrdersForUser(userId);
      load
        .then((list) => {
          const open = list.find((r) => r.book_id === id && r.buyer_id === userId && r.status === "requested");
          setOpenRequestId(open?.id ?? null);
        })
        .finally(() => setChecking(false));
    }, [userId, id, isRent, getOrdersForUser, getRentalsForUser])
  );

  const title = isRent ? "Request to rent" : "Request to buy";
  const openRequest = (requestId: string) =>
    router.replace(
      isRent
        ? { pathname: "/rental/[id]", params: { id: requestId } }
        : { pathname: "/order/[id]", params: { id: requestId } }
    );

  if (!book || checking) {
    return (
      <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
        <ScreenHeader title={title} />
        {loading || checking ? (
          <ActivityIndicator size="large" color={colors.teal} style={{ marginTop: 60 }} />
        ) : (
          <Text style={styles.message}>This book is no longer listed.</Text>
        )}
      </SafeAreaView>
    );
  }

  const unavailable = !user
    ? "Please log in to send a request."
    : book.seller.id === user.id
      ? "This is your own listing."
      : book.sold
        ? "This book has already been sold."
        : book.rented
          ? "This book is rented out at the moment."
          : null;

  const send = async () => {
    let delivery: DeliveryDetails | undefined;
    if (deliver) {
      if (!address.trim() || !city.trim() || !/^\d{6}$/.test(pincode.trim())) {
        Alert.alert("Check the address", "Enter your address, city and 6-digit pincode.");
        return;
      }
      delivery = { address: address.trim(), city: city.trim(), pincode: pincode.trim() };
    }
    if (phone.trim() && !/^\d{10}$/.test(phone.trim())) {
      Alert.alert("Check the phone number", "Enter a 10-digit number, or leave it empty.");
      return;
    }
    setSending(true);
    const res = await requestBook(book.id, mode, { ...delivery, phone: phone.trim() || undefined });
    setSending(false);
    if (!res.ok || !res.id) {
      Alert.alert("Request not sent", res.error ?? "Check your connection and try again.");
      return;
    }
    openRequest(res.id);
    Alert.alert("Request sent", `${book.seller.name} can now accept or decline it.`);
  };

  const cover = book.images?.[0];

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScreenHeader title={title} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            {cover ? <Image source={{ uri: cover }} style={styles.cover} /> : null}
            <View style={styles.info}>
              <Text style={styles.bookTitle}>{book.title}</Text>
              <Text style={styles.text}>
                {book.condition} · {book.seller.name}, {book.seller.location}
              </Text>
              <Text style={styles.price}>
                ₹ {book.price}
                {isRent ? ` for ${book.rental_days ?? 0} days` : ""}
              </Text>
            </View>
          </View>

          {isRent ? (
            <View style={styles.box}>
              <Text style={styles.boxTitle}>Rental terms</Text>
              <Text style={styles.text}>Security deposit: ₹ {book.security_deposit ?? 0} (refundable)</Text>
              <Text style={styles.text}>Late return: ₹ {book.late_penalty_per_day ?? 0} per day</Text>
              <Text style={styles.text}>Damage penalty: ₹ {book.damage_penalty ?? 0}</Text>
              <Text style={styles.text}>{book.usage_rules}</Text>
            </View>
          ) : null}

          {unavailable ? (
            <Text style={styles.message}>{unavailable}</Text>
          ) : openRequestId ? (
            <>
              <Text style={styles.message}>You have already sent a request for this book.</Text>
              <Pressable
                accessibilityRole="button"
                style={styles.primaryBtn}
                onPress={() => openRequest(openRequestId)}
              >
                <Text style={styles.btnText}>View my request</Text>
              </Pressable>
            </>
          ) : (
            <>
              <Text style={styles.heading}>How do you want to get the book?</Text>
              <View style={styles.choices}>
                {[false, true].map((value) => (
                  <Pressable
                    key={String(value)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: deliver === value }}
                    style={[styles.choice, deliver === value && styles.choiceActive]}
                    onPress={() => setDeliver(value)}
                  >
                    <Text style={[styles.choiceText, deliver === value && styles.choiceTextActive]}>
                      {value ? "Send it to me" : "Meet in person"}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {deliver ? (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="Address"
                    placeholderTextColor={colors.muted}
                    value={address}
                    onChangeText={setAddress}
                    maxLength={300}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="City"
                    placeholderTextColor={colors.muted}
                    value={city}
                    onChangeText={setCity}
                    maxLength={100}
                  />
                  <TextInput
                    style={styles.input}
                    placeholder="Pincode"
                    placeholderTextColor={colors.muted}
                    value={pincode}
                    onChangeText={setPincode}
                    keyboardType="number-pad"
                    maxLength={6}
                  />
                </>
              ) : null}
              <TextInput
                style={styles.input}
                placeholder="Phone (optional, 10 digits)"
                placeholderTextColor={colors.muted}
                value={phone}
                onChangeText={setPhone}
                keyboardType="number-pad"
                maxLength={10}
              />
              <Text style={styles.hint}>
                The seller can see the details you enter here. They are removed if the request is declined or
                cancelled.
              </Text>

              <View style={styles.box}>
                <Text style={styles.boxTitle}>Paying</Text>
                <Text style={styles.text}>
                  You pay the seller directly{isRent ? ", including the deposit" : ""}, once they accept. Bibliothek
                  does not take or protect payments, so check the book before you pay if you can.
                </Text>
              </View>

              <Pressable
                accessibilityRole="button"
                style={[styles.primaryBtn, sending && styles.disabled]}
                disabled={sending}
                onPress={send}
              >
                <Text style={styles.btnText}>{sending ? "Sending..." : "Send request"}</Text>
              </Pressable>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scroll: { padding: 20, paddingBottom: 40 },
  card: { backgroundColor: colors.surface, borderRadius: 16, overflow: "hidden", elevation: 1, flexDirection: "row" },
  cover: { width: 100, minHeight: 120, resizeMode: "cover" },
  info: { padding: 14, gap: 6, flex: 1 },
  bookTitle: { fontFamily: fonts.serif, fontSize: 18, fontWeight: "700", color: colors.teal },
  price: { fontSize: 18, fontWeight: "700", color: colors.teal },
  text: { fontSize: 14, lineHeight: 20, color: colors.text },
  heading: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "700", color: colors.teal, marginTop: 20, marginBottom: 10 },
  choices: { flexDirection: "row", gap: 12, marginBottom: 12 },
  choice: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    alignItems: "center",
  },
  choiceActive: { borderColor: colors.teal, backgroundColor: colors.tealSoft },
  choiceText: { fontWeight: "600", color: colors.muted },
  choiceTextActive: { color: colors.teal },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.text,
    marginBottom: 10,
  },
  hint: { fontSize: 12, lineHeight: 18, color: colors.muted },
  box: { backgroundColor: colors.tealSoft, borderRadius: 12, padding: 14, marginTop: 16, gap: 6 },
  boxTitle: { fontFamily: fonts.serif, fontSize: 15, fontWeight: "600", color: colors.teal },
  message: { fontSize: 15, color: colors.text, textAlign: "center", marginTop: 24, paddingHorizontal: 20 },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: colors.teal,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  disabled: { opacity: 0.6 },
  btnText: { color: "white", fontWeight: "700", fontSize: 16 },
});
