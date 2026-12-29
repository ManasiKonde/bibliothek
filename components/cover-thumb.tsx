import { colors } from "@/src/theme";
import { useBooks } from "@/src/context/BookContext";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import React from "react";
import { StyleSheet, View } from "react-native";

/** Small cover for lists. Shows an icon if the book is no longer listed. */
export function CoverThumb({ bookId }: { bookId: string }) {
  const { books } = useBooks();
  const uri = books.find((b) => b.id === bookId)?.images?.[0];
  return uri ? (
    <Image source={{ uri }} style={styles.cover} contentFit="cover" transition={150} />
  ) : (
    <View style={[styles.cover, styles.empty]}>
      <Ionicons name="book-outline" size={20} color={colors.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  cover: { width: 44, height: 62, borderRadius: 6, backgroundColor: colors.sand },
  empty: { alignItems: "center", justifyContent: "center" },
});
