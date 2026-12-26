/** The website's colours (frontend/app/globals.css). */
export const colors = {
  primary: "#393DB4",
  primaryTint: "#E3E5FB",
  onPrimaryTint: "#23267F",
  ink: "#0A0A0A",
  onInk: "#FFFFFF",
  muted: "#4D4D4D",
  background: "#EFEFEF",
  card: "#FFFFFF",
  low: "#F6F6F6",
  high: "#E6E6E6",
  outline: "#757575",
  line: "#CFCFCF",
  error: "#BA1A1A",
  errorTint: "#FFDAD6",
  onErrorTint: "#93000A",
  success: "#188038",
  warningTint: "#FEF7E0",
  onWarningTint: "#7A4100",
} as const;

/** Ethiopic letters are in neither font; the phone fills them in from its own. */
export const fonts = {
  brand: "Outfit_600SemiBold",
  body: "RadioCanadaBig_400Regular",
  medium: "RadioCanadaBig_500Medium",
  bold: "RadioCanadaBig_600SemiBold",
} as const;

export const radius = { small: 12, card: 20, pill: 999 } as const;
