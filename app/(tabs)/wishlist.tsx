import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { BookCard, bookRowStyle } from "@/components/book-card";
import { useBooks } from "@/src/context/BookContext";
import { useRouter } from "expo-router";
import React, { useMemo } from "react";
import { Alert, FlatList, Pressable, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function WishlistScreen() {
  const router = useRouter();
  const { books, wishlist, clearWishlist, toggleWishlist } = useBooks();

  const savedBooks = useMemo(() => {
    // Keep the wishlist order (newest saved first) by mapping wishlist ids -> books
    return wishlist
      .map((id) => books.find((b) => b.id === id))
      .filter(Boolean) as typeof books;
  }, [books, wishlist]);

  const onClear = () =>
    Alert.alert("Clear wishlist?", "This removes all saved books from your wishlist.", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear", style: "destructive", onPress: clearWishlist },
    ]);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.container}>
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Wishlist</Text>
            <Text style={styles.subtitle}>
              Books you saved for later
            </Text>
          </View>

          {savedBooks.length > 0 ? (
            <Pressable
              onPress={onClear}
              style={styles.clearBtn}
              accessibilityRole="button"
            >
              <Text style={styles.clearText}>Clear</Text>
            </Pressable>
          ) : null}
        </View>

        <FlatList
          data={savedBooks}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 24 }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyTitle}>No saved books yet</Text>
              <Text style={styles.emptyText}>
                Open a book and tap the heart to save it.
              </Text>

              <Pressable
                style={styles.primaryBtn}
                onPress={() => router.replace("/")}
              >
                <Text style={styles.primaryText}>Browse books</Text>
              </Pressable>
            </View>
          }
          numColumns={2}
          columnWrapperStyle={bookRowStyle}
          renderItem={({ item }) => <BookCard book={item} saved onToggleSaved={() => toggleWishlist(item.id)} />}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { flex: 1, paddingHorizontal: 20, paddingTop: 10 },

  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },

  title: { fontFamily: fonts.serif, fontSize: 28, fontWeight: "700", color: colors.teal },
  subtitle: { marginTop: 4, color: colors.green },

  clearBtn: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: colors.sand,
  },
  clearText: { fontWeight: "700", color: colors.danger },

  emptyWrap: { marginTop: 60, alignItems: "center", paddingHorizontal: 20 },
  emptyTitle: { fontFamily: fonts.serif, fontSize: 18, fontWeight: "700", color: colors.teal },
  emptyText: { marginTop: 8, textAlign: "center", color: colors.muted },

  primaryBtn: {
    marginTop: 14,
    backgroundColor: colors.teal,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  primaryText: { color: "white", fontWeight: "700" },
});
