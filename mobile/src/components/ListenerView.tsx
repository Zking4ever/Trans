import { type ReactNode, useCallback, useState } from "react";
import { PanResponder, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { SessionViewProps } from "@/app/session/[code]";
import { askForMicrophone, canSwitchEngine, useEngine } from "@/lib/asr";
import { useRecognizer } from "@/lib/asr/useRecognizer";
import { languageName as nameOf, useText } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { createStore } from "@/lib/store";
import { colors } from "@/lib/theme";
import { useHasVoice, useReadAloud } from "@/lib/useReadAloud";
import { CaptionBox, CaptionText } from "./Captions";
import { Select } from "./Select";
import { NoCaptions, SessionHeader } from "./SessionHeader";
import { Sheet } from "./Sheet";
import { Button, Icon, type IconName, Notice, Txt } from "./ui";

/** Tablets have room for the original and the translation side by side. */
const WIDE = 700;

/** The part of the height the original gets. The translation has the rest. */
const splitStore = createStore("caption_split", 0.4, (value) => clampSplit(Number(value) || 0.4));
const clampSplit = (value: number) => Math.min(0.8, Math.max(0.2, value));

export function ListenerView({ live, config, user, onLeave, onSignIn }: SessionViewProps) {
  const { t, language: appLanguage } = useText();
  const [settings, updateSettings] = useSettings();
  const wide = useWindowDimensions().width >= WIDE;
  const language = settings.listenerLanguage;
  const { request, handRaised, micOn, startSpeaking, pauseSpeaking, sendInterim, sendFinal } = live;
  const session = live.session!;
  const { guest } = session;
  const ended = session.status === "ended";
  const hasMic = guest !== null && guest.id === user?.id;
  const [askSignIn, setAskSignIn] = useState(false);

  const [readAloud, setReadAloud] = useState(false);
  const phoneVoice = useHasVoice(language);
  const serverVoice = config.voices.includes(language);
  const hasVoice = phoneVoice || serverVoice;
  const isListening = readAloud && hasVoice;
  const voiceError = useReadAloud({
    enabled: isListening,
    paused: micOn, // Or the microphone would pick up the voice.
    segments: live.segments,
    language,
    phoneVoice,
    serverSession: serverVoice ? session.code : null,
  });

  // The host can hand this listener the microphone. They speak the language they selected.
  const [micError, setMicError] = useState<string | null>(null);
  const engine = useEngine(config, "auto", language);
  const handleMicError = useCallback(
    (message: string) => {
      setMicError(message);
      pauseSpeaking();
    },
    [pauseSpeaking]
  );
  useRecognizer(
    micOn,
    engine?.id,
    config.languages.find((l) => l.code === language),
    {
      sendInterim,
      sendFinal,
      onError: handleMicError,
      canSwitch: canSwitchEngine(config, "auto", language, engine?.id),
    }
  );

  const languageName = (code: string) => {
    const found = config.languages.find((l) => l.code === code);
    return found ? nameOf(appLanguage, found) : code;
  };

  const toggleMic = async () => {
    if (micOn) return pauseSpeaking();
    setMicError((await askForMicrophone(engine!.id)) ?? (await startSpeaking(language)));
  };

  const changeLanguage = (next: string) => {
    setMicError(null);
    updateSettings({ listenerLanguage: next });
    if (micOn) void startSpeaking(next).then(setMicError);
  };

  const onAir =
    session.status === "live" && (guest !== null || session.hostOnline) && live.connected;
  const status = ended
    ? t("session.ended")
    : !live.connected
      ? t("session.reconnecting")
      : session.status === "waiting"
        ? t("session.waiting")
        : t(onAir ? "session.live" : "session.hostLost");
  const notice =
    micError ??
    (live.replaced
      ? t("listener.otherTab")
      : hasMic && !engine
        ? t("listener.cannotSpeak", { language: languageName(language) })
        : hasMic && !micOn
          ? t("listener.micGiven")
          : voiceError);

  const speaker = guest?.name ?? session.ownerName;
  const originalLanguage = guest?.language ?? session.spokenLanguage;
  const captions = {
    segments: live.segments,
    hostName: session.ownerName,
    language,
    live: !ended && live.connected,
  };

  const original = (
    <CaptionBox
      header={
        <BoxTitle
          icon="record-voice-over"
          title={t("listener.original")}
          language={languageName(originalLanguage)}
        />
      }
    >
      {live.segments.length === 0 && !live.interim ? (
        <NoCaptions ended={ended} />
      ) : (
        <CaptionText
          {...captions}
          show="original"
          interim={{ speaker, language: originalLanguage, text: live.interim }}
        />
      )}
    </CaptionBox>
  );
  const translation = (
    <CaptionBox
      header={
        <BoxTitle
          icon="translate"
          title={t("listener.translated")}
          language={languageName(language)}
        />
      }
    >
      <CaptionText {...captions} show="translation" />
    </CaptionBox>
  );

  return (
    <SafeAreaView style={styles.screen}>
      <SessionHeader
        session={session}
        status={status}
        onAir={onAir}
        speaker={t(hasMic ? "session.speakerYou" : "session.speaker", { name: speaker })}
      />
      <Select
        label={t("listener.language")}
        icon="translate"
        value={language}
        options={config.languages.map(({ code, label }) => ({ value: code, label }))}
        onChange={changeLanguage}
      />
      {notice && <Notice>{notice}</Notice>}

      {/* Whoever has the microphone only needs their own words. */}
      {hasMic ? (
        original
      ) : wide ? (
        <View style={styles.columns}>
          {original}
          {translation}
        </View>
      ) : (
        <Split top={original} bottom={translation} />
      )}

      <View style={styles.dock}>
        {!ended && (
          <Button
            stacked
            tone={isListening ? "dark" : "plain"}
            icon={isListening ? "headset" : "headset-off"}
            label={t(
              isListening
                ? "listener.listening"
                : hasVoice
                  ? "listener.listen"
                  : "listener.noVoice"
            )}
            accessibilityLabel={hasVoice ? undefined : t("listener.noVoiceHint")}
            selected={isListening}
            disabled={!hasVoice}
            onPress={() => setReadAloud(!isListening)}
          />
        )}
        {hasMic ? (
          <>
            <Button
              stacked
              tone={micOn ? "dark" : "tint"}
              icon={micOn ? "mic" : "mic-off"}
              label={t(micOn ? "listener.micOn" : "listener.micOff")}
              selected={micOn}
              disabled={!engine || !live.connected}
              onPress={() => void toggleMic()}
            />
            <Button
              stacked
              tone="plain"
              icon="check"
              label={t("listener.done")}
              disabled={!live.connected}
              onPress={() => {
                pauseSpeaking();
                void request("speaker:done");
              }}
            />
          </>
        ) : (
          !ended && (
            <Button
              stacked
              tone={handRaised ? "warning" : "plain"}
              icon="front-hand"
              label={t(handRaised ? "listener.raised" : "listener.raise")}
              selected={handRaised}
              disabled={!live.connected}
              onPress={() =>
                user ? void request("listener:hand", { raised: !handRaised }) : setAskSignIn(true)
              }
            />
          )
        )}
        <Button
          stacked
          tone="danger"
          icon="logout"
          label={t("common.leave")}
          onPress={onLeave}
        />
      </View>

      {askSignIn && (
        <Sheet title={t("auth.titleJoin")} onClose={() => setAskSignIn(false)}>
          <View style={{ gap: 12, paddingVertical: 8 }}>
            <Txt color={colors.muted}>{t("listener.signInText")}</Txt>
            <Button
              icon="login"
              label={t("landing.signIn")}
              onPress={() => {
                setAskSignIn(false);
                onSignIn();
              }}
            />
            <Button tone="plain" label={t("common.cancel")} onPress={() => setAskSignIn(false)} />
          </View>
        </Sheet>
      )}
    </SafeAreaView>
  );
}

const BoxTitle = ({
  icon,
  title,
  language,
}: {
  icon: IconName;
  title: string;
  language: string;
}) => (
  <View style={styles.title}>
    <Icon name={icon} size={18} color={colors.primary} />
    <Txt kind="small" numberOfLines={1} style={{ flex: 1 }}>
      {title}
    </Txt>
    <Txt kind="small" color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
      {language}
    </Txt>
  </View>
);

/** Two boxes with a bar between them that can be dragged to share the height. */
function Split({ top, bottom }: { top: ReactNode; bottom: ReactNode }) {
  const { t } = useText();
  const saved = splitStore.use();
  const [dragged, setDragged] = useState<number | null>(null);
  const split = dragged ?? saved;

  const [drag] = useState(() => {
    let height = 1;
    const at = (dy: number) => clampSplit(splitStore.get() + dy / height);
    const finish = (dy: number) => {
      splitStore.set(at(dy));
      setDragged(null);
    };
    const { panHandlers } = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_event, { dy }) => setDragged(at(dy)),
      onPanResponderRelease: (_event, { dy }) => finish(dy),
      onPanResponderTerminate: (_event, { dy }) => finish(dy),
    });
    return {
      panHandlers,
      setHeight: (next: number) => {
        height = next;
      },
    };
  });

  return (
    <View
      style={{ flex: 1 }}
      onLayout={({ nativeEvent }) => drag.setHeight(nativeEvent.layout.height)}
    >
      <View style={{ flex: split }}>{top}</View>
      <View
        {...drag.panHandlers}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={t("caption.height")}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }) =>
          splitStore.set(clampSplit(saved + (nativeEvent.actionName === "increment" ? 0.1 : -0.1)))
        }
        style={styles.bar}
      >
        <View style={styles.grip} />
      </View>
      <View style={{ flex: 1 - split }}>{bottom}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background, padding: 14, gap: 12 },
  columns: { flex: 1, flexDirection: "row", gap: 12 },
  title: { flexDirection: "row", alignItems: "center", gap: 8 },
  dock: { flexDirection: "row", gap: 6 },
  bar: { height: 24, alignItems: "center", justifyContent: "center" },
  grip: { width: 48, height: 5, borderRadius: 3, backgroundColor: colors.outline },
});
