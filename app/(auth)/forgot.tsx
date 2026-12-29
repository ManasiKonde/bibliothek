import { ScreenHeader } from "@/components/screen-header";
import { useAuth } from "@/src/context/AuthContext";
import { isValidEmail, passwordProblem } from "@/src/lib/validation";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

/** Reset a forgotten password with the code from the reset email. */
export default function ForgotPassword() {
  const { sendPasswordReset, resetPassword } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const onSend = async () => {
    const clean = email.trim();
    if (!isValidEmail(clean)) {
      setError("Enter a valid email.");
      return;
    }
    setError(null);
    setBusy(true);
    const res = await sendPasswordReset(clean);
    setBusy(false);
    if (res.ok) setSentTo(clean);
    else setError(res.error ?? "Could not send the email. Try again later.");
  };

  const onReset = async () => {
    if (!sentTo) return;
    const problem = code.length < 6 ? "Enter the code from the email." : passwordProblem(password);
    if (problem) {
      setError(problem);
      return;
    }
    setError(null);
    setBusy(true);
    const res = await resetPassword(sentTo, code, password);
    setBusy(false);
    if (res.ok) {
      Alert.alert("Password changed", "You are now logged in.");
      router.replace("/(tabs)");
    } else {
      // An alert, because a correct code logs the user in and closes this screen.
      Alert.alert("Password not changed", res.error ?? "Try again.");
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <ScreenHeader title="Reset password" />
      <KeyboardAvoidingView style={styles.safe} behavior="padding">
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <Text style={styles.text}>
            {sentTo
              ? `If ${sentTo} has an account, we sent it a code. Check your spam folder too.`
              : "Enter your account's email and we will send you a code."}
          </Text>
          {error ? <Text style={styles.error}>{error}</Text> : null}

          {sentTo ? (
            <>
              <TextInput
                style={styles.input}
                placeholder="Code from the email"
                placeholderTextColor="#6b7280"
                value={code}
                onChangeText={(t) => setCode(t.replace(/[^0-9]/g, "").slice(0, 10))}
                keyboardType="number-pad"
                autoComplete="one-time-code"
              />
              <TextInput
                style={styles.input}
                placeholder="New password"
                placeholderTextColor="#6b7280"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                autoComplete="new-password"
              />
              <Text style={styles.hint}>8+ characters with an uppercase letter, a number and a symbol.</Text>
            </>
          ) : (
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor="#6b7280"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              keyboardType="email-address"
            />
          )}

          <Pressable
            accessibilityRole="button"
            style={[styles.button, busy && styles.disabled]}
            disabled={busy}
            onPress={sentTo ? onReset : onSend}
          >
            <Text style={styles.buttonText}>
              {busy ? "Please wait..." : sentTo ? "Change password" : "Send code"}
            </Text>
          </Pressable>
          {sentTo ? (
            <Pressable accessibilityRole="button" hitSlop={8} disabled={busy} onPress={() => setSentTo(null)}>
              <Text style={styles.link}>Send a new code</Text>
            </Pressable>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F1E8" },
  container: { padding: 20, gap: 12 },
  text: { fontSize: 15, lineHeight: 22, color: "#444" },
  hint: { fontSize: 13, color: "#555" },
  error: { color: "#b91c1c", fontWeight: "700" },
  input: {
    backgroundColor: "white",
    color: "#111",
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#ddd",
  },
  button: { backgroundColor: "#0F3D3E", padding: 14, borderRadius: 12, alignItems: "center" },
  disabled: { opacity: 0.5 },
  buttonText: { color: "white", fontWeight: "900" },
  link: { color: "#0F3D3E", fontWeight: "900", textAlign: "center", padding: 8 },
});
