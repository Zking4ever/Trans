import { useLocalSearchParams, useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@/components/Logo";
import { Button, Txt } from "@/components/ui";
import { useText } from "@/lib/i18n";
import { colors } from "@/lib/theme";

export default function Ended() {
  const router = useRouter();
  const { t } = useText();
  const { code } = useLocalSearchParams<{ code: string }>();
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.middle}>
        <LogoMark height={96} />
        <Txt kind="title" style={{ textAlign: "center" }}>
          {t("ended.title")}
        </Txt>
        <Txt color={colors.muted} style={{ textAlign: "center" }}>
          {t("ended.thanks")}
        </Txt>
      </View>
      <View style={{ gap: 10 }}>
        <Button
          label={t("common.backHome")}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
        />
        <Button
          tone="plain"
          label={t("ended.captions")}
          onPress={() => router.replace(`/session/${code}`)}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 24 },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 14 },
});
