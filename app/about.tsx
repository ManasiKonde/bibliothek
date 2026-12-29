import { Text } from "@/components/text";
import { colors, fonts } from "@/src/theme";
import { ScreenHeader } from "@/components/screen-header";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function About() {
  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScreenHeader title="About Bibliothek" />
      <ScrollView
        style={styles.safe}
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subtitle}>Where the stories travel.</Text>

        <View style={styles.card}>
          <Text style={styles.heading}>What is Bibliothek?</Text>
          <Text style={styles.text}>
            Bibliothek is a reader-first marketplace where people can buy, sell
            and rent books with confidence. Listings include real images and honest
            condition notes so buyers don’t have to “hope” the book is fine —
            they can actually see it.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>Why it exists</Text>
          <Text style={styles.text}>
            Existing marketplaces focus on commerce. Bibliothek focuses on trust
            + community. Every reader can be both a buyer and a seller.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.heading}>What we care about</Text>
          <Text style={styles.text}>• Clear photos and transparency</Text>
          <Text style={styles.text}>• Real condition & feedback</Text>
          <Text style={styles.text}>• Reader-first UX</Text>
          <Text style={styles.text}>• Sustainable reuse of books</Text>
        </View>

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
