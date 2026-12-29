import React, { createContext, useContext } from "react";
import {
  StyleSheet,
  Text as NativeText,
  TextInput as NativeTextInput,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from "react-native";
import { colors, fonts } from "@/src/theme";

const InsideText = createContext(false);

/** Android needs one font file per weight, so the weight picks the file. */
function fontFile(family: string | undefined, weight: TextStyle["fontWeight"]): string {
  const w = weight === "bold" ? 700 : Number(weight) || 400;
  if (family === fonts.serif) return w >= 700 ? "Fraunces_700Bold" : "Fraunces_600SemiBold";
  if (w >= 700) return "DMSans_700Bold";
  if (w >= 600) return "DMSans_600SemiBold";
  if (w >= 500) return "DMSans_500Medium";
  return "DMSans_400Regular";
}

export function Text({ style, ...props }: TextProps) {
  const nested = useContext(InsideText);
  const { fontWeight, fontFamily, ...rest } = StyleSheet.flatten(style) ?? {};
  // Text inside other text keeps the outer font unless it asks for another.
  const font =
    nested && !fontWeight && !fontFamily ? null : { fontFamily: fontFile(fontFamily, fontWeight) };
  return (
    <InsideText.Provider value={true}>
      <NativeText {...props} style={[nested ? null : { color: colors.text }, rest, font]} />
    </InsideText.Provider>
  );
}

export function TextInput({ style, ...props }: TextInputProps) {
  const { fontWeight, fontFamily, ...rest } = StyleSheet.flatten(style) ?? {};
  return (
    <NativeTextInput
      placeholderTextColor={colors.muted}
      {...props}
      style={[{ color: colors.text }, rest, { fontFamily: fontFile(fontFamily, fontWeight) }]}
    />
  );
}
