import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Review } from "@/src/types/models";
import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import ImageViewer from "react-native-image-zoom-viewer";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const IMAGE_SIZE = Math.min(SCREEN_WIDTH - 130, 340);

export default function BookDetails() {
  const { user } = useAuth();
  const {
    books,
    loading,
    toggleWishlist,
    isWishlisted,
    deleteBook,
    markAsSold,
    getReviews,
    addReview,
  } = useBooks();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const id = typeof params.id === "string" ? params.id : params.id?.[0];
  const [imageIndex, setImageIndex] = useState(0);
  const [zoomVisible, setZoomVisible] = useState(false);
  const [zoomIndex, setZoomIndex] = useState(0);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewRating, setReviewRating] = useState(3);
  const [reviewComment, setReviewComment] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const book = books.find((b) => b.id === id);
  const isSeller = user && book && book.seller?.id === user.id;
  const sold = Boolean(book?.sold);

  const loadReviews = useCallback(async () => {
    if (!id) return;
    setReviewsLoading(true);
    const list = await getReviews(id);
    setReviews(list);
    setReviewsLoading(false);
  }, [id, getReviews]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  if (!book && loading) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ActivityIndicator size="large" color={colors.teal} style={{ marginTop: 80 }} />
      </SafeAreaView>
    );
  }

  if (!book) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <View style={styles.notFound}>
          <Text style={styles.notFoundText}>This book is no longer listed.</Text>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go back</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const isRent = book.listing_type === "rent";
  const taken = sold || Boolean(book.rented);
  const imageUris = (book.images ?? []).filter((u) => u.startsWith("http"));
  const hasFlags =
    Array.isArray(book.flags) && book.flags.length > 0;
  const saved = isWishlisted(book.id);
  const alreadyReviewed =
    Boolean(user?.id) && reviews.some((r) => r.userId === user?.id);

  function formatReviewDate(iso: string): string {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  }

  const handleSubmitReview = async () => {
    if (!user) return;
    const comment = reviewComment.trim();
    if (reviewRating < 1 || reviewRating > 5) {
      Alert.alert("Invalid rating", "Please choose 1–5 stars.");
      return;
    }
    setReviewSubmitting(true);
    const ok = await addReview(
      book.id,
      { rating: reviewRating, comment },
      { id: user.id, name: user.name }
    );
    setReviewSubmitting(false);
    if (ok) {
      setReviewComment("");
      setReviewRating(3);
      loadReviews();
    } else {
      Alert.alert("Review not submitted", "Check your connection and try again.");
    }
  };

  const openZoom = (index: number) => {
    setZoomIndex(index);
    setZoomVisible(true);
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete listing?",
      "This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            const res = await deleteBook(book.id);
            if (res.ok) {
              router.replace("/(tabs)");
            } else {
              Alert.alert("Could not delete", res.error ?? "Try again later.");
            }
          },
        },
      ]
    );
  };

  const handleMarkAsSold = () => {
    Alert.alert(
      "Mark as sold?",
      "Buyers will see it as sold. You cannot undo this.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Mark as sold",
          onPress: async () => {
            const ok = await markAsSold(book.id);
            if (!ok) Alert.alert("Error", "Could not update.");
          },
        },
      ]
    );
  };

  const imageUrls = imageUris.map((url) => ({ url }));

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior="padding"
      >
        <ScrollView
          contentContainerStyle={[styles.container, styles.containerKeyboard]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
        <View style={styles.header}>
          <Pressable
            onPress={() => router.back()}
            style={styles.iconBtn}
            accessibilityLabel="Go back"
          >
            <Ionicons name="arrow-back" size={24} color={colors.teal} />
          </Pressable>
          <Pressable
            onPress={() => toggleWishlist(book.id)}
            style={styles.iconBtn}
            accessibilityLabel={
              saved ? "Remove from wishlist" : "Add to wishlist"
            }
          >
            <Ionicons
              name={saved ? "heart" : "heart-outline"}
              size={26}
              color={saved ? colors.danger : colors.teal}
            />
          </Pressable>
        </View>

        {imageUris.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={IMAGE_SIZE + 12}
            snapToAlignment="start"
            decelerationRate="fast"
            onMomentumScrollEnd={(e) => {
              const i = Math.round(
                e.nativeEvent.contentOffset.x / (IMAGE_SIZE + 12)
              );
              setImageIndex(Math.min(i, imageUris.length - 1));
            }}
            style={styles.galleryScroll}
            contentContainerStyle={styles.galleryContent}
          >
            {imageUris.map((uri, i) => (
              <Pressable
                key={`${uri}-${i}`}
                onPress={() => openZoom(i)}
                style={[
                  styles.galleryImage,
                  { width: IMAGE_SIZE },
                ]}
              >
                <Image
                  source={{ uri: typeof uri === "string" ? uri : "" }}
                  style={StyleSheet.absoluteFill}
                  resizeMode="cover"
                />
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <View
            style={[
              styles.galleryImage,
              styles.noImage,
              { width: IMAGE_SIZE },
            ]}
          >
            <Text style={styles.noImageText}>No image</Text>
          </View>
        )}

        {imageUris.length > 1 ? (
          <View style={styles.dots}>
            {imageUris.map((_, i) => (
              <View
                key={i}
                style={[styles.dot, i === imageIndex && styles.dotActive]}
              />
            ))}
          </View>
        ) : null}

        <Text style={styles.title}>{String(book.title)}</Text>

        <View style={styles.priceRow}>
          {isSeller ? (
            <Text style={styles.price}>
              ₹ {book.price}
              {isRent ? ` / ${book.rental_days} days` : ""}
            </Text>
          ) : null}
          <View style={styles.conditionChip}>
            <Text style={styles.conditionChipText}>
              {String(book.condition ?? "Condition")}
            </Text>
          </View>
          {sold || book.rented ? (
            <View style={styles.soldChip}>
              <Text style={styles.soldChipText}>{sold ? "Sold" : "Rented out"}</Text>
            </View>
          ) : null}
        </View>

        {book.seller ? (
          <View style={styles.sellerCard}>
            <Text style={styles.sellerLabel}>{book.listing_type === "rent" ? "Offered by" : "Sold by"}</Text>
            <Text style={styles.sellerName}>
              {String(book.seller.name)}
            </Text>
            <Text style={styles.sellerLocation}>
              {String(book.seller.location)}
            </Text>
          </View>
        ) : null}

        {hasFlags ? (
          <View style={styles.flagsSection}>
            <Text style={styles.flagsLabel}>Condition notes</Text>
            <View style={styles.flagsRow}>
              {book.flags!.map((flag) => (
                <View key={flag} style={styles.flagChip}>
                  <Text style={styles.flagChipText}>{String(flag)}</Text>
                </View>
              ))}
            </View>
          </View>
        ) : null}

        {book.notes ? (
          <View style={styles.notesSection}>
            <Text style={styles.notesLabel}>Note from seller</Text>
            <Text style={styles.notesText}>{String(book.notes)}</Text>
          </View>
        ) : null}

        {book.listing_type === "rent" ? (
          <View style={styles.rentalBlock}>
            <Text style={styles.rentalBlockTitle}>Rental terms</Text>
            <Text style={styles.rentalRow}>Rental period: {book.rental_days} days</Text>
            {book.usage_rules ? (
              <Text style={styles.rentalRow}>Usage rules: {book.usage_rules}</Text>
            ) : null}
            <Text style={styles.rentalRow}>Damage penalty: ₹ {book.damage_penalty ?? 0}</Text>
            {book.major_damage_penalty != null ? (
              <Text style={styles.rentalRow}>Major damage penalty: ₹ {book.major_damage_penalty}</Text>
            ) : null}
            <Text style={styles.rentalRow}>Late return: ₹ {book.late_penalty_per_day ?? 0} per day</Text>
            <Text style={styles.rentalRow}>Security deposit: ₹ {book.security_deposit ?? 0} (refundable)</Text>
          </View>
        ) : null}

        {isSeller ? (
          <View style={styles.sellerActions}>
            {!sold ? (
              <Pressable
                style={styles.markSoldBtn}
                onPress={handleMarkAsSold}
              >
                <Text style={styles.markSoldText}>Mark as sold</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={styles.deleteBtn}
              onPress={handleDelete}
            >
              <Text style={styles.deleteBtnText}>Delete listing</Text>
            </Pressable>
          </View>
        ) : null}

        <Text style={styles.reviewsHeading}>Reviews</Text>
        {reviewsLoading ? (
          <Text style={styles.mutedText}>Loading reviews...</Text>
        ) : reviews.length === 0 ? (
          <Text style={styles.mutedText}>No reviews yet.</Text>
        ) : (
          <View style={styles.reviewsList}>
            {reviews.map((r) => (
              <View key={r.id} style={styles.reviewCard}>
                <View style={styles.reviewHeader}>
                  <Text style={styles.reviewUser}>{String(r.user)}</Text>
                  <Text style={styles.reviewDate}>{formatReviewDate(r.createdAt)}</Text>
                </View>
                <View style={[styles.starsRow, { marginTop: 4 }]}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={star <= r.rating ? "star" : "star-outline"}
                      size={14}
                      color={colors.star}
                    />
                  ))}
                </View>
                {r.comment ? (
                  <Text style={styles.reviewComment}>{String(r.comment)}</Text>
                ) : null}
              </View>
            ))}
          </View>
        )}

        {user && !isSeller ? (
          alreadyReviewed ? (
            <View style={styles.writeReviewCard}>
              <Text style={styles.alreadyReviewedText}>You already reviewed this book.</Text>
            </View>
          ) : (
            <View style={styles.writeReviewCard}>
              <Text style={styles.writeReviewTitle}>Write a review</Text>
              <Text style={styles.reviewLabel}>Rating</Text>
              <View style={styles.starsRow}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Pressable
                    key={star}
                    onPress={() => setReviewRating(star)}
                    style={styles.starBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`${star} star${star > 1 ? "s" : ""}`}
                  >
                    <Ionicons
                      name={star <= reviewRating ? "star" : "star-outline"}
                      size={28}
                      color={colors.star}
                    />
                  </Pressable>
                ))}
              </View>
              <Text style={styles.reviewLabel}>Comment (optional)</Text>
              <TextInput
                value={reviewComment}
                onChangeText={setReviewComment}
                placeholder="Your experience with this listing..."
                placeholderTextColor={colors.muted}
                style={styles.reviewInput}
                multiline
                maxLength={2000}
                numberOfLines={3}
              />
              <Pressable
                style={[styles.reviewSubmitBtn, reviewSubmitting && styles.btnDisabled]}
                onPress={handleSubmitReview}
                disabled={reviewSubmitting}
              >
                <Text style={styles.reviewSubmitText}>
                  {reviewSubmitting ? "Submitting..." : "Submit review"}
                </Text>
              </Pressable>
            </View>
          )
        ) : null}

        <View style={{ height: 32 }} />
      </ScrollView>
      {!isSeller ? (
        <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.barPrice}>
            <Text style={styles.price}>₹ {book.price}</Text>
            {isRent ? <Text style={styles.barNote}>for {book.rental_days} days</Text> : null}
          </View>
          <Pressable
            style={styles.barMessage}
            accessibilityRole="button"
            accessibilityLabel="Message seller"
            onPress={() =>
              router.push({
                pathname: "/messages/[bookId]",
                params: { bookId: book.id, otherUserId: book.seller.id, bookTitle: book.title },
              })
            }
          >
            <Ionicons name="chatbubble-outline" size={22} color={colors.teal} />
          </Pressable>
          <Pressable
            style={[styles.barButton, taken && styles.barButtonOff]}
            disabled={taken}
            accessibilityRole="button"
            onPress={() =>
              router.push(
                isRent
                  ? { pathname: "/rent-checkout/[id]", params: { id: book.id } }
                  : { pathname: "/checkout/[id]", params: { id: book.id } }
              )
            }
          >
            <Text style={[styles.barButtonText, taken && styles.barButtonTextOff]}>
              {sold ? "Sold" : book.rented ? "Rented out" : isRent ? "Request to rent" : "Request to buy"}
            </Text>
          </Pressable>
        </View>
      ) : null}
      </KeyboardAvoidingView>

      <Modal
        visible={zoomVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setZoomVisible(false)}
      >
        <ImageViewer
          imageUrls={imageUrls}
          index={zoomIndex}
          onCancel={() => setZoomVisible(false)}
          enableImageZoom
          enableSwipeDown
          onSwipeDown={() => setZoomVisible(false)}
          saveToLocalByLongPress={false}
        />
        <Pressable
          style={styles.zoomClose}
          onPress={() => setZoomVisible(false)}
          accessibilityRole="button"
          accessibilityLabel="Close photo"
        >
          <Ionicons name="close" size={26} color="white" />
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { paddingHorizontal: 20, paddingBottom: 20 },
  containerKeyboard: { paddingBottom: 40 },

  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  iconBtn: { padding: 8 },

  galleryScroll: { marginHorizontal: -20 },
  galleryContent: { paddingHorizontal: (SCREEN_WIDTH - IMAGE_SIZE) / 2, gap: 12 },
  galleryImage: {
    height: IMAGE_SIZE * 1.4,
    borderRadius: 16,
    overflow: "hidden",
  },
  noImage: {
    alignSelf: "center",
    backgroundColor: colors.line,
    justifyContent: "center",
    alignItems: "center",
  },
  noImageText: { color: colors.muted, fontWeight: "600" },

  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 10,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.line,
  },
  dotActive: { backgroundColor: colors.teal, width: 18 },

  title: { fontFamily: fonts.serif, fontWeight: "700", fontSize: 28, lineHeight: 34, color: colors.teal, marginTop: 20 },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 10,
    flexWrap: "wrap",
  },
  price: { fontSize: 22, fontWeight: "700", color: colors.accent },
  conditionChip: {
    backgroundColor: colors.tealSoft,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  conditionChipText: { color: colors.teal, fontSize: 12, fontWeight: "600" },
  soldChip: {
    backgroundColor: colors.danger,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  soldChipText: { color: "white", fontSize: 12, fontWeight: "600" },

  sellerCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
    elevation: 1,
  },
  sellerLabel: { fontSize: 12, color: colors.muted, marginBottom: 4 },
  sellerName: { fontSize: 16, fontWeight: "600", color: colors.teal },
  sellerLocation: { fontSize: 14, color: colors.muted, marginTop: 2 },

  flagsSection: { marginTop: 16 },
  flagsLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.teal,
    marginBottom: 8,
  },
  flagsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  flagChip: {
    backgroundColor: colors.sand,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  flagChipText: { fontSize: 12, fontWeight: "600", color: colors.muted },

  notesSection: {
    marginTop: 16,
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderLeftWidth: 4,
    borderLeftColor: colors.green,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: colors.muted,
    marginBottom: 6,
  },
  notesText: { fontSize: 14, color: colors.text, lineHeight: 20 },

  rentalBlock: {
    marginTop: 16,
    padding: 14,
    backgroundColor: colors.tealSoft,
    borderRadius: 12,
  },
  rentalBlockTitle: { fontSize: 16, fontWeight: "600", color: colors.teal, marginBottom: 8 },
  rentalRow: { fontSize: 14, color: colors.text, marginBottom: 4 },
  sellerActions: { marginTop: 16, gap: 10 },
  markSoldBtn: {
    backgroundColor: colors.teal,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  markSoldText: { color: "white", fontWeight: "600" },
  deleteBtn: {
    borderWidth: 1,
    borderColor: colors.danger,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  deleteBtnText: { color: colors.danger, fontWeight: "600" },

  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  barPrice: { flex: 1 },
  barNote: { fontSize: 12, color: colors.muted },
  barMessage: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
    justifyContent: "center",
  },
  barButton: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 24,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  barButtonOff: { backgroundColor: colors.sand },
  barButtonText: { color: "white", fontWeight: "600", fontSize: 16 },
  barButtonTextOff: { color: colors.muted },

  reviewsHeading: {
    fontFamily: fonts.serif,
    fontSize: 18,
    fontWeight: "700",
    color: colors.teal,
    marginTop: 28,
    marginBottom: 10,
  },
  mutedText: { fontSize: 14, color: colors.muted, marginBottom: 12 },
  reviewsList: { gap: 10, marginBottom: 16 },
  reviewCard: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    elevation: 1,
  },
  reviewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  reviewUser: { fontSize: 14, fontWeight: "600", color: colors.teal },
  reviewDate: { fontSize: 12, color: colors.muted },
  starsRow: { flexDirection: "row", gap: 2 },
  reviewComment: { fontSize: 14, color: colors.text, lineHeight: 20 },
  alreadyReviewedText: { fontSize: 14, color: colors.green, fontWeight: "600" },
  writeReviewCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 14,
    marginTop: 8,
    elevation: 1,
  },
  writeReviewTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: colors.teal,
    marginBottom: 12,
  },
  reviewLabel: { fontSize: 12, fontWeight: "600", color: colors.muted, marginBottom: 6 },
  starBtn: { padding: 4 },
  reviewInput: {
    backgroundColor: colors.sand,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: "top",
    marginBottom: 12,
  },
  reviewSubmitBtn: {
    backgroundColor: colors.teal,
    padding: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  reviewSubmitText: { color: "white", fontWeight: "600" },
  btnDisabled: { opacity: 0.6 },
  zoomClose: {
    position: "absolute",
    top: 48,
    right: 16,
    padding: 10,
    borderRadius: 999,
    backgroundColor: "rgba(0,0,0,0.6)",
  },

  notFound: { flex: 1, padding: 20, justifyContent: "center" },
  notFoundText: { fontSize: 16, color: colors.text, marginBottom: 12 },
  backBtn: {
    alignSelf: "flex-start",
    backgroundColor: colors.teal,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
  },
  backBtnText: { color: "white", fontWeight: "600" },
});
