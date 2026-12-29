import { Text, TextInput } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { useBooks } from "@/src/context/BookContext";
import { useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ProfileScreen() {
  const { user, updateProfile, logout } = useAuth();
  const { books, clearAllBooks } = useBooks();
  const router = useRouter();

  const [name, setName] = useState(user?.name || "");
  const [location, setLocation] = useState(user?.location || "India");
  const [addressLine, setAddressLine] = useState(user?.address_line || "");
  const [addressCity, setAddressCity] = useState(user?.address_city || "");
  const [addressPincode, setAddressPincode] = useState(user?.address_pincode || "");
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setLocation(user.location || "India");
      setAddressLine(user.address_line || "");
      setAddressCity(user.address_city || "");
      setAddressPincode(user.address_pincode || "");
    }
  }, [user, user?.id, user?.name, user?.location, user?.address_line, user?.address_city, user?.address_pincode]);

  const myListingsCount = useMemo(() => {
    if (!user) return 0;
    return books.filter((b) => b.seller?.id === user.id).length;
  }, [books, user]);
  const myBooks = useMemo(() => {
    if (!user) return [];
    return books.filter((b) => b.seller?.id === user.id);
  }, [books, user]);

  const onSave = async () => {
    if (!user) return;

    const cleanName = name.trim();
    const cleanLocation = location.trim();

    if (cleanName.length < 2) {
      Alert.alert("Invalid name", "Name should be at least 2 characters.");
      return;
    }

    if (cleanLocation.length < 2) {
      Alert.alert(
        "Invalid location",
        "Location should be at least 2 characters.",
      );
      return;
    }

    const pincode = addressPincode.trim();
    if (pincode && pincode.length !== 6) {
      Alert.alert("Invalid pincode", "Enter a 6-digit pincode, or leave it empty.");
      return;
    }

    try {
      setSaving(true);
      const res = await updateProfile({
        name: cleanName,
        location: cleanLocation,
        address_line: addressLine.trim(),
        address_city: addressCity.trim(),
        address_pincode: pincode,
      });
      if (res.ok) Alert.alert("Saved", "Your profile was updated.");
      else Alert.alert("Not saved", res.error ?? "Check your connection and try again.");
    } finally {
      setSaving(false);
    }
  };

  const onLogout = () => {
    Alert.alert("Logout?", "You'll be taken to login screen.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Logout",
        style: "destructive",
        onPress: async () => {
          const res = await logout();
          if (!res.ok) {
            Alert.alert("Could not log out", res.error ?? "Try again.");
            return;
          }
          router.replace("/(auth)/login");
        },
      },
    ]);
  };

  const onDeleteListings = () => {
    Alert.alert(
      `Delete all ${myListingsCount} listings?`,
      "This permanently deletes your listings and their photos for everyone. It cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete all",
          style: "destructive",
          onPress: async () => {
            const ok = await clearAllBooks();
            if (!ok) Alert.alert("Not deleted", "Check your connection and try again.");
          },
        },
      ],
    );
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.safe} edges={["top"]}>
        <ScrollView
          style={styles.safe}
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={styles.title}>Profile</Text>
          <Text style={styles.muted}>Please log in to see your profile.</Text>
          <View style={{ height: 30 }} />
        </ScrollView>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior="padding"
      >
        <FlatList
          data={myBooks}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.container, styles.containerKeyboard]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          ListHeaderComponent={
          <>
            <Text style={styles.title}>Profile</Text>

            <View style={styles.account}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{(user.name || user.email || "?").charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.accountName} numberOfLines={1}>{user.name || "Reader"}</Text>
                <Text style={styles.muted} numberOfLines={1}>{user.email}</Text>
              </View>
            </View>

            <View style={styles.tiles}>
              <Pressable style={styles.tile} accessibilityRole="button" onPress={() => router.push("/orders")}>
                <Ionicons name="bag-handle-outline" size={24} color={colors.teal} />
                <Text style={styles.tileText}>My Orders</Text>
              </Pressable>
              <Pressable style={styles.tile} accessibilityRole="button" onPress={() => router.push("/rentals")}>
                <Ionicons name="time-outline" size={24} color={colors.teal} />
                <Text style={styles.tileText}>My Rentals</Text>
              </Pressable>
            </View>

            <View style={styles.card}>
              <Pressable
                style={styles.editHeader}
                accessibilityRole="button"
                accessibilityState={{ expanded: editing }}
                onPress={() => setEditing((v) => !v)}
              >
                <Text style={[styles.cardTitle, { marginBottom: 0 }]}>Edit details</Text>
                <Ionicons name={editing ? "chevron-up" : "chevron-down"} size={20} color={colors.teal} />
              </Pressable>
              {editing ? (
                <>
              <Text style={styles.label}>Name</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                style={styles.input}
              />

              <Text style={styles.label}>Location</Text>
              <TextInput
                value={location}
                onChangeText={setLocation}
                style={styles.input}
              />

              <Text style={styles.label}>Default delivery address (optional)</Text>
              <TextInput
                value={addressLine}
                onChangeText={setAddressLine}
                placeholder="Address line"
                style={styles.input}
              />
              <TextInput
                value={addressCity}
                onChangeText={setAddressCity}
                placeholder="City"
                style={[styles.input, { marginTop: 8 }]}
              />
              <TextInput
                value={addressPincode}
                onChangeText={(t) => setAddressPincode(t.replace(/[^0-9]/g, "").slice(0, 6))}
                placeholder="Pincode"
                keyboardType="number-pad"
                style={[styles.input, { marginTop: 8 }]}
              />

              <Pressable
                style={[styles.primaryBtn, saving && styles.btnDisabled]}
                onPress={onSave}
                disabled={saving}
              >
                <Text style={styles.primaryText}>
                  {saving ? "Saving..." : "Save Changes"}
                </Text>
              </Pressable>
                </>
              ) : null}
            </View>

            <Text style={[styles.cardTitle, { marginBottom: 10 }]}>
              My Listings ({myListingsCount})
            </Text>
          </>
        }
        ListEmptyComponent={<Text style={styles.muted}>You have not listed any books yet.</Text>}
        renderItem={({ item }) => {
          const cover = item.images?.[0];

          return (
            <Pressable
              style={styles.listItem}
              onPress={() => router.push(`/book/${item.id}`)}
            >
              {cover ? (
                <Image source={{ uri: cover }} style={styles.thumb} />
              ) : (
                <View style={styles.thumbFallback}>
                  <Text style={styles.thumbFallbackText}>No Cover</Text>
                </View>
              )}

              <View style={{ flex: 1 }}>
                <Text style={styles.bookTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={styles.muted}>
                  {item.condition} • ₹ {item.price}
                  {item.sold ? " • Sold" : item.rented ? " • Rented out" : item.listing_type === "rent" ? " • For rent" : ""}
                </Text>
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          <>
            <View style={[styles.card, styles.menu]}>
              {(
                [
                  ["information-circle-outline", "About", () => router.push("/about")],
                  ["help-circle-outline", "FAQ", () => router.push("/faq")],
                  ["document-text-outline", "Terms & Conditions", () => router.push("/terms")],
                  ["log-out-outline", "Logout", onLogout],
                ] as const
              ).map(([icon, label, onPress], index) => (
                <Pressable
                  key={label}
                  style={[styles.menuRow, index > 0 && styles.menuLine]}
                  accessibilityRole="button"
                  onPress={onPress}
                >
                  <Ionicons name={icon} size={20} color={colors.teal} />
                  <Text style={styles.menuText}>{label}</Text>
                  <Ionicons name="chevron-forward" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>

            {myListingsCount > 0 ? (
              <Pressable style={styles.dangerBtn} onPress={onDeleteListings}>
                <Text style={styles.dangerText}>Delete all my listings</Text>
              </Pressable>
            ) : null}

            <View style={{ height: 40 }} />
          </>
        }
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 20,
    backgroundColor: colors.background,
  },
  containerKeyboard: { paddingBottom: 24 },

  title: {
    fontFamily: fonts.serif,
    fontSize: 28,
    fontWeight: "700",
    color: colors.teal,
  },
  subtitle: { marginTop: 6, marginBottom: 14, color: colors.green },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    elevation: 1,
  },
  cardTitle: {
    fontFamily: fonts.serif,
    fontWeight: "700",
    color: colors.teal,
    marginBottom: 10,
    fontSize: 16,
  },
  muted: { color: colors.muted },
  value: { fontWeight: "700", color: colors.text, marginTop: 4 },

  divider: { height: 1, backgroundColor: colors.sand, marginVertical: 12 },

  label: { marginTop: 10, marginBottom: 6, color: colors.text, fontWeight: "600" },
  input: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.sand,
  },

  primaryBtn: {
    marginTop: 14,
    backgroundColor: colors.teal,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: "center",
  },
  btnDisabled: { opacity: 0.6 },
  primaryText: { color: "white", fontWeight: "700", fontSize: 16 },

  account: { flexDirection: "row", alignItems: "center", gap: 14, marginTop: 14, marginBottom: 18 },
  avatar: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.teal,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontFamily: fonts.serif, fontSize: 26, color: "white" },
  accountName: { fontFamily: fonts.serif, fontSize: 21, color: colors.teal },
  tiles: { flexDirection: "row", gap: 12, marginBottom: 14 },
  tile: {
    flex: 1,
    gap: 8,
    padding: 16,
    borderRadius: 16,
    backgroundColor: colors.tealSoft,
  },
  tileText: { fontWeight: "600", color: colors.teal },
  editHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  menu: { marginTop: 18, paddingVertical: 2 },
  menuRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 15 },
  menuLine: { borderTopWidth: 1, borderTopColor: colors.line },
  menuText: { flex: 1, fontSize: 15, fontWeight: "500" },
  dangerBtn: { paddingVertical: 12, alignItems: "center" },
  dangerText: { color: colors.danger, fontWeight: "600" },
  listItem: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    backgroundColor: colors.background,
    borderRadius: 14,
    padding: 10,
  },
  thumb: {
    width: 48,
    height: 68,
    borderRadius: 8,
    resizeMode: "cover",
  },
  thumbFallback: {
    width: 48,
    height: 68,
    borderRadius: 8,
    backgroundColor: colors.sand,
    justifyContent: "center",
    alignItems: "center",
  },
  thumbFallbackText: {
    color: colors.muted,
    fontWeight: "600",
    fontSize: 11,
  },
  bookTitle: {
    fontFamily: fonts.serif,
    fontSize: 14,
    fontWeight: "700",
    color: colors.teal,
    marginBottom: 4,
  },
});
