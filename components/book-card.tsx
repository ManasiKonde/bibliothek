import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import type { Book } from "@/src/types/models";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import React from "react";
import { Dimensions, Pressable, StyleSheet, View } from "react-native";

const GAP = 14;
const PAGE_PADDING = 20;
const WIDTH = (Dimensions.get("window").width - PAGE_PADDING * 2 - GAP) / 2;

/** Row style for a FlatList with two columns of cards. */
export const bookRowStyle = { gap: GAP };

type Props = { book: Book; saved: boolean; onToggleSaved: () => void };

export function BookCard({ book, saved, onToggleSaved }: Props) {
  const router = useRouter();
  const first = book.images?.[0];
  const cover = typeof first === "string" && first.startsWith("http") ? first : null;
  const isRent = book.listing_type === "rent";
  const label = book.sold ? "Sold" : book.rented ? "Rented out" : isRent ? "For rent" : null;
  const taken = book.sold || book.rented;

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      onPress={() => router.push(`/book/${book.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`${book.title}, ${book.condition}, ₹ ${book.price}${label ? `, ${label}` : ""}`}
    >
      <View style={styles.coverWrap}>
        {cover ? (
          <Image source={{ uri: cover }} style={styles.cover} contentFit="cover" transition={200} />
        ) : (
          <View style={[styles.cover, styles.noCover]}>
            <Ionicons name="book-outline" size={34} color={colors.muted} />
          </View>
        )}
        {taken ? <View style={styles.dim} /> : null}
        {label ? (
          <View style={[styles.label, taken && styles.labelTaken]}>
            <Text style={[styles.labelText, taken && styles.labelTextTaken]}>{label}</Text>
          </View>
        ) : null}
        <Pressable
          style={styles.heart}
          hitSlop={8}
          onPress={onToggleSaved}
          accessibilityRole="button"
          accessibilityLabel={saved ? "Remove from wishlist" : "Add to wishlist"}
        >
          <Ionicons name={saved ? "heart" : "heart-outline"} size={18} color={saved ? colors.accent : colors.teal} />
        </Pressable>
      </View>
      <Text style={styles.title} numberOfLines={2}>
        {book.title}
      </Text>
      <Text style={styles.condition} numberOfLines={1}>
        {book.condition}
      </Text>
      <Text style={styles.price}>
        ₹ {book.price}
        {isRent && book.rental_days ? <Text style={styles.per}> / {book.rental_days} days</Text> : null}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: WIDTH, marginBottom: 24 },
  pressed: { opacity: 0.85 },
  coverWrap: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: colors.sand,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cover: { width: "100%", aspectRatio: 0.7 },
  noCover: { alignItems: "center", justifyContent: "center" },
  dim: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(245, 241, 232, 0.55)" },
  label: {
    position: "absolute",
    left: 8,
    bottom: 8,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: colors.surface,
  },
  labelTaken: { backgroundColor: colors.teal },
  labelText: { fontSize: 11, fontWeight: "600", color: colors.teal },
  labelTextTaken: { color: "white" },
  heart: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  title: { marginTop: 10, fontSize: 16, lineHeight: 21, fontFamily: fonts.serif, color: colors.teal },
  condition: { marginTop: 2, fontSize: 12, color: colors.muted },
  price: { marginTop: 4, fontSize: 16, fontWeight: "700", color: colors.accent },
  per: { fontSize: 12, fontWeight: "400", color: colors.muted },
});
