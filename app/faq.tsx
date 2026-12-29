import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { ScreenHeader } from "@/components/screen-header";
import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const FAQS = [
  {
    q: "How do I sell a book?",
    a: "Go to the Sell tab, upload clear images (cover + corners + spine), fill title/price/condition, and submit.",
  },
  {
    q: "How many images can I upload?",
    a: "Up to 5 photos per listing.",
  },
  {
    q: "How does condition work?",
    a: "You choose the condition label (Like New, Good, Used and so on) and mark any damage. Buyers can check the photos and message you.",
  },
  {
    q: "How do I buy or rent a book?",
    a: "Open a book and tap Request to buy or Request to rent. The seller accepts or declines. You then agree on payment and handover in chat and pay the seller directly. For a rental, the period starts when you confirm that you have the book.",
  },
  {
    q: "Can I return a book?",
    a: "For orders placed in the app, open Profile, then My Orders, and tap I have received this book when it arrives. You can then request a return within 7 days of delivery. The seller can approve or reject it. Refunds and return shipping are between you and the seller.",
  },
];

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScreenHeader title="FAQs" />
      <ScrollView
        style={styles.safe}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Quick answers</Text>

        {FAQS.map((item, idx) => {
          const open = openIndex === idx;
          return (
            <View key={idx} style={styles.card}>
              <Pressable
                onPress={() => setOpenIndex(open ? null : idx)}
                style={styles.row}
              >
                <Text style={styles.q}>{item.q}</Text>
                <Text style={styles.icon}>{open ? "−" : "+"}</Text>
              </Pressable>

              {open ? <Text style={styles.a}>{item.a}</Text> : null}
            </View>
          );
        })}

        <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20 },
  subtitle: { marginTop: 6, marginBottom: 14, color: colors.green },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    elevation: 1,
  },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 10 },
  q: { flex: 1, fontWeight: "700", color: colors.teal, fontSize: 15 },
  icon: { fontFamily: fonts.serif, fontSize: 20, fontWeight: "700", color: colors.teal },
  a: { marginTop: 10, color: colors.text, lineHeight: 20 },
});
