import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import type { ComponentProps, ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  View,
  type ViewProps,
  type ViewStyle,
} from "react-native";
import { colors, fonts, radius } from "@/lib/theme";

export type IconName = ComponentProps<typeof MaterialIcons>["name"];

export const Icon = ({
  name,
  size = 22,
  color = colors.ink,
}: {
  name: IconName;
  size?: number;
  color?: string;
}) => <MaterialIcons name={name} size={size} color={color} />;

const textStyles = StyleSheet.create({
  title: { fontFamily: fonts.brand, fontSize: 26, lineHeight: 34 },
  heading: { fontFamily: fonts.brand, fontSize: 19, lineHeight: 26 },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24 },
  label: { fontFamily: fonts.medium, fontSize: 15, lineHeight: 21 },
  small: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 18 },
});

export function Txt({
  kind = "body",
  color = colors.ink,
  style,
  ...props
}: TextProps & { kind?: keyof typeof textStyles; color?: string }) {
  return (
    <Text
      accessibilityRole={kind === "title" || kind === "heading" ? "header" : undefined}
      {...props}
      style={[textStyles[kind], { color }, style]}
    />
  );
}

export const Card = ({ style, ...props }: ViewProps) => (
  <View {...props} style={[styles.card, style]} />
);

const TONES = {
  dark: { background: colors.ink, text: colors.onInk, border: colors.ink },
  tint: { background: colors.primaryTint, text: colors.onPrimaryTint, border: colors.primaryTint },
  plain: { background: colors.card, text: colors.ink, border: colors.line },
  danger: { background: colors.error, text: colors.onInk, border: colors.error },
  warning: {
    background: colors.warningTint,
    text: colors.onWarningTint,
    border: colors.onWarningTint,
  },
} as const;

export type Tone = keyof typeof TONES;

interface ButtonProps {
  label: string;
  onPress: () => void;
  icon?: IconName;
  tone?: Tone;
  disabled?: boolean;
  busy?: boolean;
  /** For buttons that switch something on and off. */
  selected?: boolean;
  /** The icon above the text, for rows of controls. */
  stacked?: boolean;
  /** Read by screen readers instead of the label. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  icon,
  tone = "dark",
  disabled = false,
  busy = false,
  selected,
  stacked = false,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const { background, text, border } = TONES[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, busy, selected }}
      disabled={disabled || busy}
      onPress={onPress}
      android_ripple={{ color: "#80808040" }}
      style={({ pressed }) => [
        styles.button,
        stacked && styles.stacked,
        { backgroundColor: background, borderColor: border },
        (disabled || pressed) && { opacity: disabled ? 0.45 : 0.85 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={text} />
      ) : (
        icon && <Icon name={icon} size={stacked ? 26 : 21} color={text} />
      )}
      <Txt
        kind={stacked ? "small" : "label"}
        color={text}
        numberOfLines={2}
        style={styles.buttonText}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

export const IconButton = ({
  icon,
  label,
  onPress,
  color = colors.ink,
  background,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  color?: string;
  background?: string;
  disabled?: boolean;
}) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={label}
    accessibilityState={{ disabled }}
    disabled={disabled}
    onPress={onPress}
    android_ripple={{ color: "#80808040", borderless: true }}
    style={[styles.iconButton, { backgroundColor: background, opacity: disabled ? 0.4 : 1 }]}
  >
    <Icon name={icon} color={color} />
  </Pressable>
);

/** Something the person should know or do. */
export const Notice = ({ children, error = false }: { children: ReactNode; error?: boolean }) => (
  <View
    accessibilityLiveRegion="polite"
    accessibilityRole="alert"
    style={[styles.notice, { backgroundColor: error ? colors.errorTint : colors.warningTint }]}
  >
    <Txt kind="label" color={error ? colors.onErrorTint : colors.onWarningTint}>
      {children}
    </Txt>
  </View>
);

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radius.card, padding: 18, gap: 14 },
  button: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 25,
    borderWidth: 1,
    overflow: "hidden",
  },
  stacked: {
    flex: 1,
    flexDirection: "column",
    gap: 4,
    paddingHorizontal: 3,
    borderRadius: 18,
    minHeight: 72,
  },
  buttonText: { textAlign: "center", flexShrink: 1 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  notice: { borderRadius: radius.small, paddingHorizontal: 16, paddingVertical: 12 },
});
