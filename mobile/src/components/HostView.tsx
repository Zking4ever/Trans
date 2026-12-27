import { useCallback, useEffect, useState } from "react";
import { BackHandler, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SessionViewProps } from "@/app/session/[code]";
import { askForMicrophone, canSwitchEngine, useEngine } from "@/lib/asr";
import { useRecognizer } from "@/lib/asr/useRecognizer";
import { engineName, languageName as nameOf, useText } from "@/lib/i18n";
import { initialsOf, type Settings, useMicTested, useSettings } from "@/lib/settings";
import { colors, radius } from "@/lib/theme";
import type { Listener } from "@/lib/useLiveSession";
import { CaptionBox, CaptionText } from "./Captions";
import { MicTest } from "./MicTest";
import { Select } from "./Select";
import { NoCaptions, SessionHeader } from "./SessionHeader";
import { ShareSheet } from "./ShareSheet";
import { Sheet } from "./Sheet";
import { Button, Card, Icon, IconButton, Notice, Txt } from "./ui";
import { Waveform } from "./Waveform";

export function HostView({ live, config, onLeave }: SessionViewProps) {
  const { t, language: appLanguage } = useText();
  const [, updateSettings] = useSettings();
  const { request, startSpeaking, pauseSpeaking, sendInterim, sendFinal } = live;
  const session = live.session!;
  const { guest } = session;

  const [sheet, setSheet] = useState<"share" | "people" | "settings" | "stop" | null>(null);
  const [stopping, setStopping] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const language = config.languages.find((l) => l.code === session.spokenLanguage)!;
  const engine = useEngine(config, session.asrMethod, language.code);
  const tested = useMicTested(engine?.id, language.code);
  const canSwitch = canSwitchEngine(config, session.asrMethod, language.code, engine?.id);

  const isLive = session.status === "live";
  const ended = session.status === "ended";
  const speaking = live.micOn;
  const onAir = live.connected && (speaking || guest?.micOn === true);

  const handleMicError = useCallback(
    (message: string) => {
      setError(message);
      pauseSpeaking();
    },
    [pauseSpeaking]
  );
  useRecognizer(speaking, engine?.id, language, {
    sendInterim,
    sendFinal,
    onError: handleMicError,
    canSwitch,
  });

  // The back button must not take a host off the air by accident.
  useEffect(() => {
    if (!isLive) return;
    const subscription = BackHandler.addEventListener("hardwareBackPress", () => {
      setSheet("stop");
      return true;
    });
    return () => subscription.remove();
  }, [isLive]);

  const start = async () =>
    setError((await askForMicrophone(engine!.id)) ?? (await startSpeaking(session.spokenLanguage)));

  const ask = async (event: string, payload?: object) => {
    const reply = await request(event, payload);
    setError(reply.ok ? null : reply.message);
    return reply.ok;
  };

  /** Everyone, this phone included, moves to the "session ended" screen when it is done. */
  const stop = async () => {
    setStopping(true);
    pauseSpeaking();
    await ask("host:end");
    setStopping(false);
    setSheet(null);
  };

  const changeSettings = (patch: Partial<Pick<Settings, "spokenLanguage" | "asrMethod">>) => {
    updateSettings(patch);
    const { spokenLanguage, asrMethod } = session;
    void ask("host:settings", { spokenLanguage, asrMethod, ...patch });
  };

  const languageName = (code: string) => {
    const found = config.languages.find((l) => l.code === code);
    return found ? nameOf(appLanguage, found) : code;
  };

  const raised = live.listeners.filter((listener) => listener.handRaised);
  const status = !live.connected
    ? t("session.reconnecting")
    : guest
      ? t("owner.hasMic", { name: guest.name })
      : t(
          speaking
            ? "owner.broadcasting"
            : isLive
              ? "owner.paused"
              : ended
                ? "owner.ended"
                : "owner.notStarted"
        );
  const notice =
    error ??
    (live.replaced
      ? t("owner.otherTab", { resume: t("owner.resume") })
      : engine || ended
        ? null
        : t("owner.noEngine", { language: languageName(language.code) }));

  return (
    <SafeAreaView style={styles.screen}>
      <SessionHeader
        session={session}
        status={status}
        onAir={onAir}
        speaker={
          guest
            ? `${guest.name} · ${languageName(guest.language)}`
            : [session.ownerName, languageName(language.code), engine && engineName(t, engine)]
                .filter(Boolean)
                .join(" · ")
        }
        action={
          !ended && (
            <IconButton
              icon="share"
              label={t("owner.share")}
              color={colors.onPrimaryTint}
              background={colors.primaryTint}
              onPress={() => setSheet("share")}
            />
          )
        }
      />
      {notice && <Notice>{notice}</Notice>}

      {raised.slice(0, 2).map((listener) => (
        <RaisedHand
          key={listener.id}
          listener={listener}
          language={languageName(listener.language)}
          canSpeak={isLive}
          onAnswer={(event) => void ask(event, { userId: listener.id })}
        />
      ))}

      {session.status === "waiting" && engine && !tested ? (
        <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
          <Card>
            <Txt kind="heading">{t("home.testTitle")}</Txt>
            <MicTest
              key={`${engine.id}:${language.code}`}
              engine={engine}
              language={language}
              canSwitch={canSwitch}
            />
          </Card>
        </ScrollView>
      ) : (
        <CaptionBox
          footer={
            (speaking || guest) && (
              <View style={styles.row}>
                <Waveform active={onAir} scale={0.45} />
                <Txt kind="small" color={colors.muted} style={{ flex: 1 }}>
                  {guest && !guest.micOn
                    ? t("owner.waitingMic", { name: guest.name })
                    : t("session.listening")}
                </Txt>
              </View>
            )
          }
        >
          {live.segments.length === 0 && !live.interim ? (
            <NoCaptions ended={ended} />
          ) : (
            <CaptionText
              segments={live.segments}
              hostName={session.ownerName}
              interim={{
                speaker: guest?.name ?? session.ownerName,
                language: guest?.language ?? session.spokenLanguage,
                text: live.interim,
              }}
              show="both"
              language={session.spokenLanguage}
              live={isLive && live.connected}
            />
          )}
        </CaptionBox>
      )}

      {ended ? (
        <Button icon="arrow-back" label={t("common.backHome")} onPress={onLeave} />
      ) : (
        <View style={styles.dock}>
          <Button
            stacked
            tone="plain"
            icon="group"
            label={`${live.listeners.length}`}
            accessibilityLabel={`${t("owner.participants")}: ${live.listeners.length}`}
            onPress={() => setSheet("people")}
          />
          {guest ? (
            <Button
              stacked
              icon="undo"
              label={t("owner.takeBack")}
              disabled={!live.connected}
              onPress={() => void ask("host:take-mic")}
              style={{ flex: 1.5 }}
            />
          ) : (
            <Button
              stacked
              icon={speaking ? "pause" : "mic"}
              label={t(speaking ? "owner.pause" : isLive ? "owner.resume" : "owner.start")}
              disabled={!engine || !live.connected || (session.status === "waiting" && !tested)}
              onPress={() => (speaking ? pauseSpeaking() : void start())}
              style={{ flex: 1.5 }}
            />
          )}
          <Button
            stacked
            tone="plain"
            icon="tune"
            label={t("home.settings")}
            onPress={() => setSheet("settings")}
            style={{ flex: 1.2 }}
          />
          <Button
            stacked
            tone="danger"
            icon="stop"
            label={t("owner.stop")}
            onPress={() => setSheet("stop")}
            style={{ flex: 1.4 }}
          />
        </View>
      )}

      {sheet === "share" && (
        <ShareSheet code={session.code} joinUrl={session.joinUrl} onClose={() => setSheet(null)} />
      )}
      {sheet === "people" && (
        <Sheet
          title={`${t("owner.participants")} (${live.listeners.length})`}
          onClose={() => setSheet(null)}
        >
          <ScrollView contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
            {live.listeners.length === 0 && <Txt color={colors.muted}>{t("owner.noOne")}</Txt>}
            {live.listeners.map((listener) =>
              listener.handRaised ? (
                <RaisedHand
                  key={listener.id}
                  listener={listener}
                  language={languageName(listener.language)}
                  canSpeak={isLive}
                  onAnswer={(event) => void ask(event, { userId: listener.id })}
                />
              ) : (
                <View key={listener.id} style={styles.person}>
                  <Person
                    name={listener.isGuest ? t("owner.guest") : listener.name}
                    detail={t(
                      listener.id === guest?.id ? "owner.hasMicShort" : "owner.isListening",
                      { language: languageName(listener.language) }
                    )}
                  />
                  <Icon
                    name={
                      listener.id !== guest?.id ? "headphones" : guest.micOn ? "mic" : "mic-off"
                    }
                    size={20}
                    color={colors.success}
                  />
                </View>
              )
            )}
          </ScrollView>
        </Sheet>
      )}
      {sheet === "settings" && (
        <Sheet title={t("owner.settings")} onClose={() => setSheet(null)}>
          <View style={{ gap: 16, paddingVertical: 8 }}>
            <Select
              label={t("home.spoken")}
              value={session.spokenLanguage}
              options={config.languages.map(({ code, label }) => ({ value: code, label }))}
              onChange={(spokenLanguage) => changeSettings({ spokenLanguage })}
            />
            <Select
              label={t("home.method")}
              value={session.asrMethod}
              options={[
                { value: "auto", label: t("owner.autoShort") },
                ...config.engines.map((option) => {
                  const name = engineName(t, option);
                  return {
                    value: option.id,
                    label: option.available ? name : t("engine.unavailable", { name }),
                    disabled: !option.available,
                  };
                }),
              ]}
              onChange={(asrMethod) => changeSettings({ asrMethod })}
            />
          </View>
        </Sheet>
      )}
      {sheet === "stop" && (
        <Sheet title={t("owner.stopTitle")} onClose={() => setSheet(null)}>
          <View style={{ gap: 12, paddingVertical: 8 }}>
            <Txt color={colors.muted}>{t("owner.stopText")}</Txt>
            <Button
              tone="danger"
              icon="stop"
              label={t(stopping ? "owner.stopping" : "owner.stop")}
              busy={stopping}
              disabled={!live.connected}
              onPress={() => void stop()}
            />
            <Button tone="plain" label={t("common.cancel")} onPress={() => setSheet(null)} />
          </View>
        </Sheet>
      )}
    </SafeAreaView>
  );
}

const Person = ({ name, detail }: { name: string; detail: string }) => (
  <>
    <View style={styles.avatar}>
      <Txt kind="small" color={colors.onPrimaryTint}>
        {initialsOf(name)}
      </Txt>
    </View>
    <View style={{ flex: 1 }}>
      <Txt kind="label" numberOfLines={1}>
        {name}
      </Txt>
      <Txt kind="small" color={colors.muted}>
        {detail}
      </Txt>
    </View>
  </>
);

function RaisedHand({
  listener,
  language,
  canSpeak,
  onAnswer,
}: {
  listener: Listener;
  language: string;
  canSpeak: boolean;
  onAnswer: (event: "host:give-mic" | "host:lower-hand") => void;
}) {
  const { t } = useText();
  return (
    <View style={styles.hand}>
      <View style={styles.row}>
        <Person name={listener.name} detail={t("owner.wantsToSpeak", { language })} />
        <IconButton
          icon="close"
          label={t("owner.lowerHand", { name: listener.name })}
          onPress={() => onAnswer("host:lower-hand")}
        />
      </View>
      <Button
        tone="warning"
        icon="front-hand"
        label={t("owner.letSpeak")}
        disabled={!canSpeak}
        onPress={() => onAnswer("host:give-mic")}
        style={styles.letSpeak}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 14, gap: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  dock: { flexDirection: "row", gap: 6 },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: radius.small,
    backgroundColor: colors.low,
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.primaryTint,
  },
  hand: {
    gap: 8,
    padding: 10,
    borderRadius: radius.small,
    backgroundColor: colors.warningTint,
  },
  letSpeak: { minHeight: 44, paddingVertical: 6 },
});
