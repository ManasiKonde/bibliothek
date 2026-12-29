import { Text, TextInput } from "@/components/text";
import { colors, fontFiles, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { isValidEmail } from "@/src/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { MotiView } from "moti";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";

export default function Login() {
  const { login } = useAuth();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secure, setSecure] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const trimmedEmail = email.trim();

  const fieldErrors = useMemo(() => {
    const errs: { email?: string; password?: string } = {};

    if (!trimmedEmail) errs.email = "Email is required.";
    else if (!isValidEmail(trimmedEmail)) errs.email = "Enter a valid email.";

    if (!password) errs.password = "Password is required.";

    return errs;
  }, [trimmedEmail, password]);

  // Errors appear only after the first attempt to submit.
  const shownErrors = submitted ? fieldErrors : {};
  const isValid = Object.keys(fieldErrors).length === 0;

  const onSubmit = async () => {
    setError(null);

    setSubmitted(true);
    if (!isValid || loading) return;

    setLoading(true);
    const res = await login(trimmedEmail, password);
    setLoading(false);

    if (!res.ok) {
      setError(res.error || "Login failed");
      return;
    }

    router.replace("/(tabs)");
  };

  return (
    <KeyboardAvoidingView style={styles.safe} behavior="padding">
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <MotiView
        from={{ opacity: 0, translateY: 10 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: "timing", duration: 350 }}
      >
        <Text style={styles.title}>Welcome Back 📚</Text>
        <Text style={styles.subtitle}>Continue your story.</Text>

        {error ? (
          <MotiView
            from={{ opacity: 0, translateY: -6 }}
            animate={{ opacity: 1, translateY: 0 }}
            transition={{ type: "timing", duration: 200 }}
            style={styles.errorBox}
          >
            <Text style={styles.errorText}>{error}</Text>
          </MotiView>
        ) : null}

        {/* Email */}
        <TextInput
          placeholder="Email"
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            shownErrors.email ? styles.inputBad : styles.inputGood,
          ]}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
          autoCorrect={false}
        />
        {shownErrors.email ? (
          <Text style={styles.hintBad}>{shownErrors.email}</Text>
        ) : null}

        {/* Password + Eye */}
        <View
          style={[
            styles.passwordWrapper,
            shownErrors.password ? styles.inputBad : styles.inputGood,
          ]}
        >
          <TextInput
            placeholder="Password"
          placeholderTextColor={colors.muted}
            style={styles.passwordInput}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={secure}
            autoCapitalize="none"
            autoComplete="current-password"
            onSubmitEditing={onSubmit}
          />

          <Pressable
            onPress={() => setSecure((s) => !s)}
            hitSlop={10}
            accessibilityLabel={secure ? "Show password" : "Hide password"}
          >
            <Ionicons
              name={secure ? "eye-off-outline" : "eye-outline"}
              size={22}
              color={colors.muted}
            />
          </Pressable>
        </View>
        {shownErrors.password ? (
          <Text style={styles.hintBad}>{shownErrors.password}</Text>
        ) : null}

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={onSubmit}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Logging in..." : "Login"}
          </Text>
        </Pressable>

        <Link
          href={{ pathname: "/(auth)/forgot", params: { email: trimmedEmail } }}
          style={[styles.small, styles.link]}
        >
          Forgot password?
        </Link>

        <Text style={styles.small}>
          New here? <Link href="/(auth)/signup" replace style={styles.link}>Create account</Link>
        </Text>
      </MotiView>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: {
    flexGrow: 1,
    padding: 20,
    justifyContent: "center",
    backgroundColor: colors.background,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 30,
    fontWeight: "700",
    marginBottom: 6,
    color: colors.teal,
  },
  subtitle: {
    color: colors.green,
    marginBottom: 16,
    fontWeight: "500",
  },

  input: {
    backgroundColor: colors.surface,
    padding: 12,
    borderRadius: 10,
    marginTop: 10,
  },

  passwordWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    marginTop: 10,
  },
  passwordInput: {
    flex: 1,
    paddingVertical: 12,
  },

  inputBad: {
    borderWidth: 1,
    borderColor: colors.danger,
  },
  inputGood: {
    borderWidth: 1,
    borderColor: colors.sand,
  },

  hintBad: {
    color: colors.danger,
    fontWeight: "600",
    marginTop: 6,
  },

  button: {
    backgroundColor: colors.teal,
    padding: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 16,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    color: "white",
    fontWeight: "700",
  },

  small: {
    marginTop: 14,
    color: colors.text,
  },

  link: { color: colors.teal, fontFamily: fontFiles.sansSemiBold, textDecorationLine: "underline" },
  errorBox: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.danger,
    marginBottom: 6,
  },
  errorText: {
    color: colors.danger,
    fontWeight: "700",
  },
});
