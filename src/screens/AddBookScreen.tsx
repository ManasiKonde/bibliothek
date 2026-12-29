import { Text, TextInput } from "@/components/text";
import { Ionicons } from "@expo/vector-icons";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import type { Book, BookCondition, BookFlag, ListingType } from "@/src/types/models";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Picker } from "@react-native-picker/picker";
import { deletePhotos, MAX_PHOTOS as MAX_IMAGES, uploadPhotos } from "@/src/lib/photos";

const BOOK_CONDITIONS: BookCondition[] = [
  "Like New",
  "Very Good",
  "Good",
  "Used",
  "Acceptable",
  "Annotated",
  "Dog-eared",
];

const BOOK_FLAGS: BookFlag[] = [
  "Highlights",
  "Annotations",
  "Torn Pages",
  "Dog-eared Pages",
  "Water Damage",
  "Loose Binding",
  "Missing Pages",
  "Cover Damage",
];

const MIN_IMAGES = 1;
const MAX_PRICE = 1000000;

export default function AddBookScreen() {
  const { addBook } = useBooks();
  const { user } = useAuth();
  const router = useRouter();

  const [listingType, setListingType] = useState<ListingType>("sell");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [condition, setCondition] = useState<BookCondition>("Good");
  const [flags, setFlags] = useState<BookFlag[]>([]);
  const [notes, setNotes] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [rentalDays, setRentalDays] = useState("");
  const [usageRules, setUsageRules] = useState("");
  const [damagePenalty, setDamagePenalty] = useState("");
  const [majorDamagePenalty, setMajorDamagePenalty] = useState("");
  const [latePenaltyPerDay, setLatePenaltyPerDay] = useState("");
  const [securityDeposit, setSecurityDeposit] = useState("");

  const imageCountText = useMemo(
    () => `${images.length}/${MAX_IMAGES}`,
    [images.length],
  );

  // This tab stays open in the background, so clear it after a listing is published.
  const resetForm = () => {
    setListingType("sell");
    setCondition("Good");
    setFlags([]);
    setImages([]);
    for (const clear of [
      setTitle, setPrice, setNotes, setRentalDays, setUsageRules, setDamagePenalty,
      setMajorDamagePenalty, setLatePenaltyPerDay, setSecurityDeposit,
    ]) clear("");
  };

  const pickImages = async () => {
    if (images.length >= MAX_IMAGES) {
      Alert.alert("Photo limit reached", `You can add up to ${MAX_IMAGES} photos. Remove one first.`);
      return;
    }
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Permission required",
        "Please allow access to your gallery.",
      );
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_IMAGES - images.length,
      quality: 0.8,
    });

    if (!result.canceled) {
      const uris = result.assets.map((a) => a.uri);
      setImages((prev) =>
        Array.from(new Set([...prev, ...uris])).slice(0, MAX_IMAGES),
      );
    }
  };

  const removeImage = (uri: string) => {
    setImages((prev) => prev.filter((x) => x !== uri));
  };

  const handleSubmit = async () => {
    if (!user) {
      Alert.alert("Login required", "Please login to sell a book.");
      router.push("/(auth)/login");
      return;
    }

    const cleanTitle = title.trim();
    const cleanPrice = price.trim();

    if (!cleanTitle) {
      Alert.alert("Missing title", "Please enter the book title.");
      return;
    }

    if (!cleanPrice) {
      Alert.alert("Missing price", "Please enter a price.");
      return;
    }

    if (Number(cleanPrice) <= 0) {
      Alert.alert("Invalid price", "Price must be greater than 0.");
      return;
    }

    if (Number(cleanPrice) > MAX_PRICE) {
      Alert.alert("Invalid price", "The highest allowed price is ₹ 10,00,000.");
      return;
    }

    if (images.length < MIN_IMAGES) {
      Alert.alert("Add photos", `Please upload at least ${MIN_IMAGES} photo.`);
      return;
    }

    if (listingType === "rent") {
      const days = Number(rentalDays);
      if (!rentalDays.trim() || !Number.isInteger(days) || days < 1 || days > 365) {
        Alert.alert("Rental period", "Enter a rental period from 1 to 365 days.");
        return;
      }
      if (!usageRules.trim()) {
        Alert.alert("Usage rules", "Describe how the book must be handled.");
        return;
      }
      const dmg = Number(damagePenalty);
      const late = Number(latePenaltyPerDay);
      const dep = Number(securityDeposit);
      if (!damagePenalty.trim() || Number.isNaN(dmg) || dmg < 0) {
        Alert.alert("Damage penalty", "Enter a valid amount (0 or more).");
        return;
      }
      if (!latePenaltyPerDay.trim() || Number.isNaN(late) || late < 0) {
        Alert.alert("Late return penalty", "Enter per-day fine amount (0 or more).");
        return;
      }
      if (!securityDeposit.trim() || Number.isNaN(dep) || dep < 0) {
        Alert.alert("Security deposit", "Enter refundable deposit amount.");
        return;
      }
    }

    setSubmitting(true);
    try {
      const uploadedUrls = await uploadPhotos(user.id, images);

      const bookId = `${user.id}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      const newBook: Book = {
        id: bookId,
        title: cleanTitle,
        price: cleanPrice,
        condition,
        flags,
        notes: notes.trim() || undefined,
        images: uploadedUrls,
        seller: {
          id: user.id,
          name: user.name ?? "Unknown",
          location: user.location ?? "India",
          rating: 0,
          totalSales: 0,
        },
        reviews: [],
        listing_type: listingType,
        ...(listingType === "rent"
          ? {
              rental_days: Number(rentalDays),
              usage_rules: usageRules.trim(),
              damage_penalty: Number(damagePenalty),
              major_damage_penalty: majorDamagePenalty.trim() ? Number(majorDamagePenalty) : undefined,
              late_penalty_per_day: Number(latePenaltyPerDay),
              security_deposit: Number(securityDeposit),
            }
          : {}),
      };

      const res = await addBook(newBook);
      setSubmitting(false);

      if (!res.ok) {
        await deletePhotos(uploadedUrls);
        Alert.alert("Error", res.error ?? "Could not add book.");
        return;
      }
      resetForm();
      Alert.alert("Book listed", "You can find it in Profile, under My Listings.");
      router.navigate("/(tabs)/profile");
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      Alert.alert("Error", message);
      setSubmitting(false);
    }
  };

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
        <Text style={styles.heading}>List Your Book</Text>

        <View style={styles.listingTypeRow}>
          <Pressable
            style={[styles.listingTypeBtn, listingType === "sell" && styles.listingTypeBtnActive]}
            onPress={() => setListingType("sell")}
          >
            <Text style={[styles.listingTypeText, listingType === "sell" && styles.listingTypeTextActive]}>Sell</Text>
          </Pressable>
          <Pressable
            style={[styles.listingTypeBtn, listingType === "rent" && styles.listingTypeBtnActive]}
            onPress={() => setListingType("rent")}
          >
            <Text style={[styles.listingTypeText, listingType === "rent" && styles.listingTypeTextActive]}>Rent</Text>
          </Pressable>
        </View>

        <TextInput
          placeholderTextColor={colors.muted}
          placeholder="Book Title *"
          value={title}
          maxLength={200}
          onChangeText={setTitle}
          style={styles.input}
        />

        <TextInput
          placeholderTextColor={colors.muted}
          placeholder={listingType === "sell" ? "Price (numbers only) *" : "Rental fee (numbers only) *"}
          value={price}
          onChangeText={(txt) => setPrice(txt.replace(/[^0-9]/g, ""))}
          keyboardType="numeric"
          style={styles.input}
        />

        {listingType === "rent" && (
          <>
            <Text style={styles.label}>Rental period (days) *</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="e.g. 10"
              value={rentalDays}
              onChangeText={(t) => setRentalDays(t.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Usage rules *</Text>
            <Text style={styles.hint}>How the book must be handled (no writing, no food, etc.)</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="e.g. No highlighting, return in same condition"
              value={usageRules}
              onChangeText={setUsageRules}
              style={styles.notesInput}
              multiline
              numberOfLines={2}
              maxLength={500}
            />
            <Text style={styles.label}>Minor damage penalty (₹) *</Text>
            <Text style={styles.hint}>Charged for minor damage (e.g. highlights, wear)</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="e.g. 50"
              value={damagePenalty}
              onChangeText={(t) => setDamagePenalty(t.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Major damage penalty (₹) optional</Text>
            <Text style={styles.hint}>Significant damage; total loss = full book value (rental price)</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="e.g. 200 or leave blank"
              value={majorDamagePenalty}
              onChangeText={(t) => setMajorDamagePenalty(t.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Late return penalty (₹ per day) *</Text>
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="Per-day fine after due date"
              value={latePenaltyPerDay}
              onChangeText={(t) => setLatePenaltyPerDay(t.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              style={styles.input}
            />
            <Text style={styles.label}>Security deposit (₹) *</Text>
            <Text style={styles.hint}>
              Refundable; suggested 20–30% of rental price. You collect and return it yourself.
            </Text>
            {price.trim() && /^\d+$/.test(price) && (
              <Pressable
                style={styles.suggestedBtn}
                onPress={() => setSecurityDeposit(String(Math.round(Number(price) * 0.25)))}
              >
                <Text style={styles.suggestedBtnText}>Use suggested (25%): ₹ {Math.round(Number(price) * 0.25)}</Text>
              </Pressable>
            )}
            <TextInput
              placeholderTextColor={colors.muted}
              placeholder="Refundable deposit amount"
              value={securityDeposit}
              onChangeText={(t) => setSecurityDeposit(t.replace(/[^0-9]/g, ""))}
              keyboardType="numeric"
              style={styles.input}
            />
          </>
        )}

        <Text style={styles.label}>Condition</Text>
        <View style={styles.pickerWrap}>
          <Picker
            selectedValue={condition}
            onValueChange={(v) => setCondition((v as BookCondition) || "Good")}
            style={styles.picker}
            dropdownIconColor={colors.teal}
            mode="dropdown"
            itemStyle={Platform.OS === "ios" ? styles.pickerItemStyle : undefined}
          >
            {BOOK_CONDITIONS.map((c) => (
              <Picker.Item key={c} label={c} value={c} color={colors.teal} />
            ))}
          </Picker>
        </View>

        <Text style={styles.label}>Condition notes (optional)</Text>
        <Text style={styles.hint}>Tap any that apply to your copy</Text>
        <View style={styles.flagsRow}>
          {BOOK_FLAGS.map((flag) => {
            const selected = flags.includes(flag);
            return (
              <Pressable
                key={flag}
                onPress={() =>
                  setFlags((prev) =>
                    selected ? prev.filter((f) => f !== flag) : [...prev, flag]
                  )
                }
                style={[
                  styles.flagChip,
                  selected && styles.flagChipSelected,
                ]}
              >
                <Text
                  style={[
                    styles.flagChipText,
                    selected && styles.flagChipTextSelected,
                  ]}
                >
                  {flag}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Extra notes for readers (optional)</Text>
        <Text style={styles.hint}>
          Condition details, edition info, or anything else buyers should know
        </Text>
        <TextInput
          placeholderTextColor={colors.muted}
          placeholder="e.g. Slight crease on spine, signed on first page"
          value={notes}
          onChangeText={setNotes}
          style={styles.notesInput}
          multiline
          numberOfLines={3}
          maxLength={500}
        />

        <View style={styles.conditionSpacer} />

        <Pressable style={styles.imageButton} onPress={pickImages}>
          <Ionicons name="images-outline" size={24} color={colors.teal} />
          <Text style={styles.imageButtonText}>
            Add photos ({imageCountText})
          </Text>
        </Pressable>

        <View style={styles.imageContainer}>
          {images.map((uri) => (
            <Pressable
              key={uri}
              onPress={() => removeImage(uri)}
              accessibilityRole="button"
              accessibilityLabel="Remove this photo"
              style={styles.previewWrap}
            >
              <Image source={{ uri }} style={styles.previewImage} />
              <View style={styles.removePill}>
                <Text style={styles.removeText}>Tap to remove</Text>
              </View>
            </Pressable>
          ))}
        </View>

        <Pressable
          style={[styles.submitBtn, submitting && styles.submitBtnDisabled]}
          onPress={handleSubmit}
          disabled={submitting}
        >
          <Text style={styles.submitText}>
            {submitting ? "Uploading..." : "List book"}
          </Text>
        </Pressable>

        <View style={{ height: 24 }} />
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, backgroundColor: colors.background },
  containerKeyboard: { paddingBottom: 24 },
  heading: {
    fontFamily: fonts.serif,
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 16,
    color: colors.teal,
  },
  listingTypeRow: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 16,
  },
  listingTypeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.line,
    alignItems: "center",
  },
  listingTypeBtnActive: {
    borderColor: colors.teal,
    backgroundColor: colors.tealSoft,
  },
  listingTypeText: {
    fontSize: 16,
    fontWeight: "600",
    color: colors.muted,
  },
  listingTypeTextActive: {
    color: colors.teal,
  },
  input: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
    color: colors.teal,
    marginBottom: 6,
  },
  pickerWrap: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    marginBottom: 4,
    overflow: "hidden",
    minHeight: 56,
  },
  picker: {
    height: 56,
    color: colors.teal,
    fontSize: 16,
    fontWeight: "600",
  },
  pickerItemStyle: {
    fontSize: 17,
    color: colors.teal,
    fontWeight: "500",
  },
  hint: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 10,
  },
  suggestedBtn: {
    backgroundColor: colors.tealSoft,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    marginBottom: 8,
    alignSelf: "flex-start",
  },
  suggestedBtnText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.teal,
  },
  notesInput: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    marginBottom: 12,
    minHeight: 88,
    textAlignVertical: "top",
  },
  flagsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  flagChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  flagChipSelected: {
    backgroundColor: colors.teal,
    borderColor: colors.teal,
  },
  flagChipText: {
    fontSize: 13,
    fontWeight: "600",
    color: colors.text,
  },
  flagChipTextSelected: {
    color: "white",
  },
  conditionSpacer: {
    height: 20,
  },
  imageButton: {
    alignItems: "center",
    gap: 6,
    paddingVertical: 20,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: colors.teal,
    backgroundColor: colors.tealSoft,
  },
  imageButtonText: { color: colors.teal, fontWeight: "600" },
  imageContainer: { flexDirection: "row", flexWrap: "wrap", marginBottom: 12 },
  previewWrap: { marginRight: 10, marginBottom: 10, position: "relative" },
  previewImage: { width: 100, height: 100, borderRadius: 10 },
  removePill: {
    position: "absolute",
    bottom: 6,
    left: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 4,
    borderRadius: 8,
  },
  removeText: {
    color: "white",
    fontSize: 10,
    textAlign: "center",
    fontWeight: "600",
  },
  submitBtn: {
    backgroundColor: colors.teal,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 6,
  },
  submitBtnDisabled: { opacity: 0.6 },
  submitText: { color: "white", fontWeight: "700", fontSize: 16 },
});
