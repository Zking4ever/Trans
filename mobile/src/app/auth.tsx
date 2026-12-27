import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { LogoMark } from "@/components/Logo";
import { LanguageMenu } from "@/components/Select";
import { Button, IconButton, Notice, Txt } from "@/components/ui";
import { loginToken } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useText } from "@/lib/i18n";
import { forgetJoin, pendingJoin } from "@/lib/pendingJoin";
import { colors } from "@/lib/theme";

/** Sign-in. The browser also comes back here, as redeemed://auth?code=… */
export default function SignIn() {
  const { t } = useText();
  const router = useRouter();
  const { user, signIn, finishSignIn } = useAuth();
  const { code, error: failed } = useLocalSearchParams<{ code?: string; error?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const joining = pendingJoin() !== null;

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    try {
      setError(await work());
    } catch {
      setError(t("auth.errorFailed"));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (!code && !failed) return;
    let current = true;
    finishSignIn({ code, error: failed }).then(
      (message) => current && message && setError(message),
      () => {}
    );
    return () => {
      current = false;
    };
  }, [code, failed, finishSignIn]);

  // Leaving without signing in drops the way back, or the next start would open that session.
  useEffect(
    () => () => {
      if (!loginToken()) forgetJoin();
    },
    []
  );

  if (user) return <Redirect href="/" />;

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <IconButton
          icon="arrow-back"
          label={t("common.back")}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
        />
        <LanguageMenu />
      </View>
      <View style={styles.middle}>
        <LogoMark height={116} />
        <View style={{ gap: 10 }}>
          <Txt kind="title" style={{ textAlign: "center" }}>
            {t(joining ? "auth.titleJoin" : "auth.title")}
          </Txt>
          <Txt color={colors.muted} style={{ textAlign: "center" }}>
            {t(joining ? "auth.textJoin" : "auth.text")}
          </Txt>
        </View>
      </View>
      <View style={{ gap: 14 }}>
        {error && <Notice error>{error}</Notice>}
        <Button
          icon="login"
          label={t(busy ? "auth.opening" : "auth.google")}
          busy={busy}
          onPress={() => void run(signIn)}
        />
        <Txt kind="small" color={colors.muted} style={{ textAlign: "center" }}>
          {t("auth.stay")}
        </Txt>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, paddingHorizontal: 24, paddingBottom: 20 },
  header: {
    height: 52,
    marginLeft: -12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  middle: { flex: 1, alignItems: "center", justifyContent: "center", gap: 30 },
});
