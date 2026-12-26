import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useText } from "@/lib/i18n";
import { colors } from "@/lib/theme";
import { LogoMark } from "./Logo";
import { Button, Txt } from "./ui";

/** A page that scrolls when it does not fit and stays clear of the keyboard. */
export const ScrollScreen = ({ header, children }: { header?: ReactNode; children: ReactNode }) => (
  <SafeAreaView style={styles.screen}>
    {header}
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  </SafeAreaView>
);

/** Shown while something loads, or when it could not. */
export function StatusScreen({
  message,
  error = false,
  onRetry,
  onBack,
}: {
  message: string;
  error?: boolean;
  onRetry?: () => void;
  onBack?: () => void;
}) {
  const { t } = useText();
  return (
    <SafeAreaView style={[styles.screen, styles.center]}>
      <LogoMark height={72} />
      {!error && <ActivityIndicator color={colors.ink} />}
      <Txt accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>
        {message}
      </Txt>
      <View style={{ gap: 10, alignSelf: "stretch" }}>
        {onRetry && <Button label={t("common.tryAgain")} onPress={onRetry} />}
        {onBack && <Button tone="plain" label={t("common.backHome")} onPress={onBack} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: 16, gap: 16 },
  center: { alignItems: "center", justifyContent: "center", gap: 20, padding: 32 },
});
