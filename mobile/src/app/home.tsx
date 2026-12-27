import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, TextInput, View } from "react-native";
import { Logo } from "@/components/Logo";
import { MicTest } from "@/components/MicTest";
import { ScrollScreen, StatusScreen } from "@/components/Screen";
import { LanguageMenu, Select } from "@/components/Select";
import { Sheet } from "@/components/Sheet";
import { Button, Card, IconButton, Notice, Txt } from "@/components/ui";
import { api, type ApiError, useAppConfig } from "@/lib/api";
import { canSwitchEngine, useEngine } from "@/lib/asr";
import { useAuth } from "@/lib/auth";
import { engineLabel, engineText, languageName, useText } from "@/lib/i18n";
import { initialsOf, isMicTested, parseSessionCode, useMicTested, useSettings } from "@/lib/settings";
import { colors, fonts, radius } from "@/lib/theme";

export default function Home() {
  const router = useRouter();
  const { t, language: appLanguage } = useText();
  const { user, signOut } = useAuth();
  const { config, error: configError, retry } = useAppConfig();
  const [settings, updateSettings] = useSettings();
  const [input, setInput] = useState("");
  const [joinError, setJoinError] = useState<string | null>(null);
  const [hostError, setHostError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [sheet, setSheet] = useState<"help" | "account" | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  const engine = useEngine(config, settings.asrMethod, settings.spokenLanguage);
  const micTested = useMicTested(engine?.id, settings.spokenLanguage);

  if (!config) {
    return configError ? (
      <StatusScreen error message={configError} onRetry={retry} />
    ) : (
      <StatusScreen message={t("common.loading")} />
    );
  }

  const language =
    config.languages.find((l) => l.code === settings.spokenLanguage) ?? config.languages[0];
  const languages = config.languages.map(({ code, label }) => ({ value: code, label }));
  const canTranslateTo = config.translationTargets.includes(settings.listenerLanguage);

  const join = () => {
    const code = parseSessionCode(input);
    setJoinError(code ? null : t("common.invalidCode"));
    if (!code) return;
    setInput("");
    router.push(`/session/${code}`);
  };

  const host = async () => {
    // The test may be from too long ago by now.
    if (!engine || !isMicTested(engine.id, language.code)) {
      setHostError(t("home.testText"));
      return;
    }
    setCreating(true);
    setHostError(null);
    try {
      const { code } = await api.post<{ code: string }>("/sessions", {
        spokenLanguage: language.code,
        asrMethod: settings.asrMethod,
      });
      router.push(`/session/${code}`);
    } catch (error) {
      setHostError((error as ApiError).message);
    } finally {
      setCreating(false);
    }
  };

  return (
    <ScrollScreen
      header={
        <View style={styles.header}>
          <Logo />
          <View style={styles.actions}>
            <LanguageMenu />
            <IconButton icon="help-outline" label={t("home.help")} onPress={() => setSheet("help")} />
            {user ? (
              <Button
                tone="tint"
                label={initialsOf(user.name)}
                accessibilityLabel={t("menu.account", { name: user.name })}
                onPress={() => setSheet("account")}
                style={styles.avatar}
              />
            ) : (
              <Button
                label={t("landing.signIn")}
                onPress={() => router.push("/auth")}
                style={styles.signIn}
              />
            )}
          </View>
        </View>
      }
    >
      {user && <Txt kind="title">{t("home.hello", { name: user.name.split(" ")[0] })}</Txt>}

      <Card>
        <Txt kind="heading">{t("home.joinTitle")}</Txt>
        {!user && <Txt color={colors.muted}>{t("home.noAccount")}</Txt>}
        <Button icon="qr-code-scanner" label={t("home.scan")} onPress={() => router.push("/scan")} />
        <Txt kind="small" color={colors.muted} style={{ textAlign: "center" }}>
          {t("home.orCode")}
        </Txt>
        <View style={styles.joinRow}>
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={join}
            placeholder={t("home.codePlaceholder")}
            accessibilityLabel={t("home.codePlaceholder")}
            placeholderTextColor={colors.outline}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            style={styles.input}
          />
          <Button tone="tint" label={t("common.join")} disabled={!input.trim()} onPress={join} />
        </View>
        {joinError && <Notice error>{joinError}</Notice>}
      </Card>

      {user ? (
        <>
          {/* The microphone test comes first: nobody can host without it. */}
          <Card>
            <Txt kind="heading">{t("home.hostTitle")}</Txt>
            <Txt color={colors.muted}>{t("home.testText")}</Txt>
            {engine ? (
              <MicTest
                key={`${engine.id}:${language.code}`}
                engine={engine}
                language={language}
                canSwitch={canSwitchEngine(config, settings.asrMethod, language.code, engine.id)}
              />
            ) : (
              <Notice>{t("home.chooseOther")}</Notice>
            )}
            <Button
              icon="mic"
              label={t("owner.start")}
              disabled={!micTested}
              busy={creating}
              onPress={() => void host()}
            />
            {hostError && <Notice error>{hostError}</Notice>}
          </Card>

          <Card style={{ gap: 18 }}>
            <Txt kind="heading">{t("home.settings")}</Txt>
            <Select
              label={t("home.spoken")}
              hint={t("home.spokenHint")}
              icon="record-voice-over"
              value={settings.spokenLanguage}
              options={languages}
              onChange={(spokenLanguage) => updateSettings({ spokenLanguage })}
            />
            <Select
              label={t("home.listener")}
              hint={t(canTranslateTo ? "home.listenerHint" : "home.listenerMissing")}
              icon="translate"
              value={settings.listenerLanguage}
              options={languages}
              onChange={(listenerLanguage) => updateSettings({ listenerLanguage })}
            />
            <Select
              label={t("home.method")}
              hint={
                engine
                  ? `${engineText(t, engine)} ${t("home.testBefore")}`
                  : t("home.noEngine", { language: languageName(appLanguage, language) })
              }
              icon="graphic-eq"
              value={settings.asrMethod}
              options={[
                { value: "auto", label: t("home.auto") },
                ...config.engines.map((option) => {
                  const name = engineLabel(t, option);
                  return {
                    value: option.id,
                    label: option.available ? name : t("engine.unavailable", { name }),
                    disabled: !option.available,
                  };
                }),
              ]}
              onChange={(asrMethod) => updateSettings({ asrMethod })}
            />
          </Card>
        </>
      ) : (
        <Card>
          <Txt kind="heading">{t("home.hostTitle")}</Txt>
          <Txt color={colors.muted}>{t("home.hostSignIn")}</Txt>
          <Button
            tone="tint"
            icon="login"
            label={t("landing.signIn")}
            onPress={() => router.push("/auth")}
          />
        </Card>
      )}

      {sheet === "help" && (
        <Sheet title={t("home.help")} onClose={() => setSheet(null)}>
          <View style={{ gap: 12, paddingVertical: 8 }}>
            <Txt>{t("home.guideListen", { join: t("common.join") })}</Txt>
            <Txt>{t("home.guideHost", { new: t("owner.start") })}</Txt>
          </View>
        </Sheet>
      )}
      {sheet === "account" && user && (
        <Sheet title={t("menu.signOutTitle")} onClose={() => setSheet(null)}>
          <View style={{ gap: 12, paddingVertical: 8 }}>
            <View>
              <Txt kind="label">{user.name}</Txt>
              <Txt color={colors.muted}>{user.email}</Txt>
            </View>
            <Button
              tone="danger"
              icon="logout"
              label={t("menu.signOut")}
              busy={signingOut}
              onPress={() => {
                setSigningOut(true);
                void signOut().then(() => {
                  setSigningOut(false);
                  setSheet(null);
                });
              }}
            />
            <Button tone="plain" label={t("common.cancel")} onPress={() => setSheet(null)} />
          </View>
        </Sheet>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 60,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: 16,
    paddingRight: 12,
  },
  actions: { flexDirection: "row", alignItems: "center", gap: 2 },
  avatar: { width: 40, height: 40, minHeight: 40, paddingHorizontal: 0, paddingVertical: 0 },
  signIn: { minHeight: 40, paddingHorizontal: 16, paddingVertical: 6 },
  joinRow: { flexDirection: "row", gap: 8 },
  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    color: colors.ink,
    fontFamily: fonts.body,
    fontSize: 16,
  },
});
