/** Colours and fonts used by every screen. */
export const colors = {
  background: "#F5F1E8",
  surface: "#FFFDF8",
  sand: "#EBE4D6",
  line: "#E3DBCB",
  teal: "#0F3D3E",
  green: "#2E5E4E",
  tealSoft: "#E4ECE8",
  /** Used sparingly: prices, hearts, unread counts. */
  accent: "#B4532F",
  text: "#2B2A27",
  muted: "#6B675E",
  danger: "#A3352A",
  star: "#D9A02B",
} as const;

/** The Text component turns these, with a fontWeight, into the matching font file. */
export const fonts = { serif: "serif", sans: "sans" } as const;

/** For places that cannot use the Text component, such as the tab bar. */
export const fontFiles = {
  sansMedium: "DMSans_500Medium",
  sansSemiBold: "DMSans_600SemiBold",
} as const;
