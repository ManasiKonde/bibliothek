import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function Terms() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.iconBtn} accessibilityLabel="Go back">
          <Ionicons name="arrow-back" size={24} color={colors.teal} />
        </Pressable>
        <Text style={styles.headerTitle}>Terms & Conditions</Text>
        <View style={styles.iconBtn} />
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Terms & Conditions</Text>
        <Text style={styles.subtitle}>Last updated: February 2025</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>1. Using Bibliothek</Text>
          <Text style={styles.text}>
            By using the Bibliothek app you agree to these terms. Bibliothek is a
            marketplace where users can list, buy, and sell books. You are
            responsible for the accuracy of your listings and for completing
            transactions in good faith.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>2. Listings and condition</Text>
          <Text style={styles.text}>
            Sellers must describe book condition honestly and provide clear
            photos. Buyers should review listings before purchasing. Disputes
            about condition may be eligible for returns under our Return Policy
            below.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>3. Return Policy</Text>
          <Text style={styles.text}>
            You may request a return within 7 days of delivery if the book
            condition does not match the listing (e.g. damage not described,
            wrong edition, or missing pages not noted in the listing). The 7
            days start when you confirm you have received the book or the
            seller marks it as delivered, whichever comes first. To request a
            return, go to Profile, open &quot;My Orders&quot;, and tap &quot;Request return&quot; on
            the order. The seller may approve or reject the request. If
            approved, you and the seller are responsible for arranging the
            return (shipping, etc.). Bibliothek does not handle refunds or
            payments; resolve any refund directly with the seller.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>4. Your account</Text>
          <Text style={styles.text}>
            You must provide accurate account information. You are responsible
            for keeping your password secure. Do not share your account or use
            Bibliothek for fraud or abuse.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>5. Changes</Text>
          <Text style={styles.text}>
            We may update these terms from time to time. Continued use of the
            app after changes means you accept the updated terms.
          </Text>
        </View>

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  iconBtn: { padding: 8, minWidth: 40 },
  headerTitle: { fontFamily: fonts.serif, fontSize: 18, fontWeight: "600", color: colors.teal },
  scroll: { flex: 1 },
  container: { padding: 20 },
  title: { fontFamily: fonts.serif, fontSize: 22, fontWeight: "700", color: colors.teal },
  subtitle: { marginTop: 6, marginBottom: 14, color: colors.green },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    elevation: 1,
  },
  heading: {
    fontFamily: fonts.serif,
    fontSize: 16,
    fontWeight: "700",
    color: colors.teal,
    marginBottom: 8,
  },
  text: { color: colors.text, lineHeight: 20, marginBottom: 6 },
});
