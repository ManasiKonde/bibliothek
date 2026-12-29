import { DefaultTheme, ThemeProvider } from "@react-navigation/native";
import { DMSans_400Regular } from "@expo-google-fonts/dm-sans/400Regular";
import { DMSans_500Medium } from "@expo-google-fonts/dm-sans/500Medium";
import { DMSans_600SemiBold } from "@expo-google-fonts/dm-sans/600SemiBold";
import { DMSans_700Bold } from "@expo-google-fonts/dm-sans/700Bold";
import { Fraunces_600SemiBold } from "@expo-google-fonts/fraunces/600SemiBold";
import { Fraunces_700Bold } from "@expo-google-fonts/fraunces/700Bold";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AppFlowProvider } from "@/src/context/AppFlowContext";
import { AuthProvider, useAuth } from "@/src/context/AuthContext";
import { BookProvider } from "@/src/context/BookContext";
import { colors } from "@/src/theme";
import { ActivityIndicator, LogBox, View } from "react-native";
import React from "react";

// Suppress keep-awake errors from Expo in dev (not supported on all platforms)
LogBox.ignoreLogs(["Unable to activate keep awake"]);
if (typeof globalThis !== "undefined") {
  const onUnhandled = (e: PromiseRejectionEvent) => {
    const msg = e?.reason?.message ?? e?.reason ?? "";
    if (String(msg).includes("keep awake")) {
      e.preventDefault?.();
      return;
    }
  };
  globalThis.addEventListener?.("unhandledrejection", onUnhandled);
}

export const unstable_settings = {
  anchor: "index",
};

// All screens are designed for a light background, whatever the phone setting is.
const LIGHT_THEME = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background, primary: colors.teal },
};

function RootNavigator() {
  const { initializing } = useAuth();
  const [fontsLoaded, fontError] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Fraunces_600SemiBold,
    Fraunces_700Bold,
  });

  // If the fonts fail to load, the app still opens with the phone's own font.
  if (initializing || (!fontsLoaded && !fontError)) {
    return (
      <View
        style={{
          flex: 1,
          justifyContent: "center",
          alignItems: "center",
          backgroundColor: colors.background,
        }}
      >
        <ActivityIndicator size="large" color={colors.teal} />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="onboarding/index" />
      <Stack.Screen name="(auth)" />
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="modal" options={{ presentation: "modal" }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <AppFlowProvider>
        <AuthProvider>
          <BookProvider>
            <ThemeProvider value={LIGHT_THEME}>
              <RootNavigator />
              <StatusBar style="dark" />
            </ThemeProvider>
          </BookProvider>
        </AuthProvider>
      </AppFlowProvider>
    </SafeAreaProvider>
  );
}
