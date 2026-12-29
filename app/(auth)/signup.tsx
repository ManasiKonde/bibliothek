import { Text, TextInput } from "@/components/text";
import { colors, fontFiles, fonts } from "@/src/theme";
import { useAuth } from "@/src/context/AuthContext";
import { isValidEmail, passwordProblem } from "@/src/lib/validation";
import { Ionicons } from "@expo/vector-icons";
import { Link, useRouter } from "expo-router";
import { MotiView } from "moti";
import React, { useMemo, useState } from "react";
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from "react-native";

function passwordScore(pw: string) {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  return score; // 0..5
}

function passwordLabel(score: number) {
  if (score <= 1) return "Weak";
  if (score === 2) return "Okay";
  if (score === 3) return "Good";
  if (score === 4) return "Strong";
  return "Very strong";
}

export default function Signup() {
  const { signup, resendConfirmation } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [secure, setSecure] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [registered, setRegistered] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [resendNote, setResendNote] = useState<string | null>(null);

  const trimmedName = name.trim();
  const trimmedEmail = email.trim();

  const pwScore = useMemo(() => passwordScore(password), [password]);
  const pwText = useMemo(() => passwordLabel(pwScore), [pwScore]);

  const fieldErrors = useMemo(() => {
    const errs: { name?: string; email?: string; password?: string } = {};

    if (!trimmedName) errs.name = "Name is required.";
    else if (trimmedName.length < 2) errs.name = "Name looks too short.";

    if (!trimmedEmail) errs.email = "Email is required.";
    else if (!isValidEmail(trimmedEmail)) errs.email = "Enter a valid email.";

    const problem = passwordProblem(password);
    if (problem) errs.password = problem;

    return errs;
  }, [trimmedName, trimmedEmail, password]);

  // Errors appear only after the first attempt to submit.
  const shownErrors = submitted ? fieldErrors : {};
  const isValid = Object.keys(fieldErrors).length === 0;

  const onSubmit = async () => {
    setError(null);
    setRegistered(false);
    setSubmitted(true);
    if (!isValid || loading) return;

    setLoading(true);
    const res = await signup(trimmedName, trimmedEmail, password);
    setLoading(false);

    if (res.alreadyRegistered) {
      setRegistered(true);
      return;
    }
    if (!res.ok) {
      setError(res.error || "Signup failed");
      return;
    }

    if (res.needsConfirmation) {
      setPassword("");
      setResendNote(null);
      setSentTo(trimmedEmail);
      return;
    }

    // Go to tabs (Auth layout may also redirect, but this feels snappier)
    router.replace("/(tabs)");
  };

  const onResend = async () => {
    if (!sentTo) return;
    setResendNote(null);
    setLoading(true);
    const res = await resendConfirmation(sentTo);
    setLoading(false);
    setResendNote(res.ok ? "Email sent again." : res.error || "Could not resend the email.");
  };

  if (sentTo) {
    return (
      <View style={styles.container}>
        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.small}>
          We sent a confirmation link to {sentTo}. Open it, then come back here and log in. If you
          can&apos;t find it, check your spam folder.
        </Text>
        {resendNote ? <Text style={styles.small}>{resendNote}</Text> : null}

        <Pressable
          accessibilityRole="button"
          style={styles.button}
          onPress={() => router.replace("/(auth)/login")}
        >
          <Text style={styles.buttonText}>Go to login</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={onResend}
          disabled={loading}
        >
          <Text style={styles.buttonText}>{loading ? "Sending..." : "Resend email"}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setSentTo(null)}>
          <Text style={[styles.small, styles.link]}>Use a different email</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.safe} behavior="padding">
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
      <MotiView
        from={{ opacity: 0, translateY: 10 }}
        animate={{ opacity: 1, translateY: 0 }}
        transition={{ type: "timing", duration: 350 }}
      >
        <Text style={styles.title}>Create Account 📚</Text>
        <Text style={styles.subtitle}>Where the stories travel.</Text>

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

        {registered ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              This email already has an account, so no confirmation email was sent.
            </Text>
            <Link href="/(auth)/login" replace style={styles.link}>
              Log in
            </Link>
            <Link href={{ pathname: "/(auth)/forgot", params: { email: trimmedEmail } }} style={styles.link}>
              Reset password
            </Link>
          </View>
        ) : null}

        {/* Name */}
        <TextInput
          placeholder="Full Name"
          placeholderTextColor={colors.muted}
          style={[
            styles.input,
            shownErrors.name ? styles.inputBad : styles.inputGood,
          ]}
          value={name}
          onChangeText={setName}
        />
        {shownErrors.name ? (
          <Text style={styles.hintBad}>{shownErrors.name}</Text>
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
            autoComplete="new-password"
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

        {/* Strength Meter */}
        <View style={styles.strengthRow}>
          <View style={styles.strengthTrack}>
            <MotiView
              from={{ width: 0 }}
              animate={{ width: `${(pwScore / 5) * 100}%` }}
              transition={{ type: "timing", duration: 250 }}
              style={styles.strengthFill}
            />
          </View>
          <Text style={styles.strengthText}>{pwText}</Text>
        </View>

        {shownErrors.password ? (
          <Text style={styles.hintBad}>{shownErrors.password}</Text>
        ) : (
          <Text style={styles.hintGood}>
            Use 8+ chars, 1 uppercase, 1 number, 1 special char.
          </Text>
        )}

        <Pressable
          style={[styles.button, loading && styles.buttonDisabled]}
          onPress={onSubmit}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "Creating..." : "Sign Up"}
          </Text>
        </Pressable>

        <Text style={styles.small}>
          By signing up you agree to our{" "}
          <Link href="/terms" asChild>
            <Pressable hitSlop={8}>
              <Text style={styles.link}>Terms & Conditions</Text>
            </Pressable>
          </Link>
          .
        </Text>

        <Text style={styles.small}>
          Already have an account? <Link href="/(auth)/login" replace style={styles.link}>Login</Link>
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
  hintGood: {
    color: colors.text,
    marginTop: 6,
    fontWeight: "500",
  },

  strengthRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  strengthTrack: {
    flex: 1,
    height: 10,
    borderRadius: 999,
    backgroundColor: colors.sand,
    overflow: "hidden",
  },
  strengthFill: {
    height: "100%",
    backgroundColor: colors.teal,
  },
  strengthText: {
    width: 88,
    textAlign: "right",
    fontWeight: "600",
    color: colors.teal,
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
  link: {
    color: colors.teal,
    fontFamily: fontFiles.sansSemiBold,
    textDecorationLine: "underline",
  },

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
