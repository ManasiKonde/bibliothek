import { useBooks } from "@/src/context/BookContext";
import { useAuth } from "@/src/context/AuthContext";
import { useLocalSearchParams, useRouter } from "expo-router";
import React from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Props = { mode: "buy" | "rent" };

/**
 * Shown by the buy and rent checkout routes while there is no payment system.
 * It never creates an order or rental; buyers can only message the seller.
 */
export function CheckoutComingSoon({ mode }: Props) {
  const router = useRouter();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];
  const { user } = useAuth();
  const { books } = useBooks();
  const book = books.find((b) => b.id === id);
  const isRent = mode === "rent";

  if (!book) {
    return (
      <SafeAreaView style={styles.center} edges={["top", "bottom"]}>
        <Text style={styles.title}>Book not found</Text>
        <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={() => router.back()}>
          <Text style={styles.btnText}>Go back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const cover = book.images?.[0];
  const canMessage = !!book.seller.id && book.seller.id !== user?.id;

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={styles.title}>{isRent ? "Rent this book" : "Buy this book"}</Text>

        <View style={styles.card}>
          {cover ? <Image source={{ uri: cover }} style={styles.cover} /> : null}
          <View style={styles.info}>
            <Text style={styles.bookTitle}>{book.title}</Text>
            <Text style={styles.text}>{book.condition}</Text>
            <Text style={styles.price}>
              ₹ {book.price}
              {isRent ? ` for ${book.rental_days ?? 0} days` : ""}
            </Text>
            <Text style={styles.text}>
              {book.seller.name}, {book.seller.location}
            </Text>
          </View>
        </View>

        <View style={styles.notice}>
          <Text style={styles.noticeTitle}>Coming soon</Text>
          <Text style={styles.text}>
            {isRent ? "Renting" : "Buying"} in the app is being rebuilt. No order has been placed and
            you have not been charged.
          </Text>
        </View>

        {canMessage ? (
          <Pressable
            accessibilityRole="button"
            style={styles.primaryBtn}
            onPress={() =>
              router.push({
                pathname: "/messages/[bookId]",
                params: { bookId: book.id, otherUserId: book.seller.id, bookTitle: book.title },
              })
            }
          >
            <Text style={styles.btnText}>Message seller</Text>
          </Pressable>
        ) : null}

        <Pressable accessibilityRole="button" style={styles.secondaryBtn} onPress={() => router.back()}>
          <Text style={styles.btnText}>Back</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#F5F1E8" },
  center: { flex: 1, backgroundColor: "#F5F1E8", padding: 20, justifyContent: "center" },
  scroll: { padding: 20 },
  title: { fontSize: 24, fontWeight: "900", color: "#0F3D3E", marginBottom: 14 },
  card: { backgroundColor: "white", borderRadius: 16, overflow: "hidden", elevation: 4 },
  cover: { width: "100%", height: 220, resizeMode: "cover" },
  info: { padding: 14, gap: 6 },
  bookTitle: { fontSize: 18, fontWeight: "900", color: "#0F3D3E" },
  price: { fontSize: 18, fontWeight: "900", color: "#0F3D3E" },
  text: { fontSize: 14, lineHeight: 20, color: "#444" },
  notice: { backgroundColor: "#E8F0EF", borderRadius: 12, padding: 14, marginTop: 16, gap: 6 },
  noticeTitle: { fontSize: 16, fontWeight: "800", color: "#0F3D3E" },
  primaryBtn: {
    marginTop: 18,
    backgroundColor: "#0F3D3E",
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  secondaryBtn: {
    marginTop: 12,
    backgroundColor: "#2E5E4E",
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  btnText: { color: "white", fontWeight: "900", fontSize: 16 },
});
