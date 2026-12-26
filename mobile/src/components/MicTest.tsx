import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { api, type AsrEngine, type Language } from "@/lib/api";
import { askForMicrophone, getAdapter, type Recognizer } from "@/lib/asr";
import { markUnsupported, UNCERTAIN_LANGUAGES, useUnsupported } from "@/lib/asr/support";
import { engineName, languageName, useText } from "@/lib/i18n";
import { markMicTested, useMicTested } from "@/lib/settings";
import { colors, radius } from "@/lib/theme";
import { Button, Icon, Notice, Txt } from "./ui";
import { Waveform } from "./Waveform";

const MAX_TEST_MS = 15_000;

/**
 * Runs the real recogniser and shows the cleaned text listeners would get.
 * Give it a `key` of engine and language so changing either starts afresh.
 */
export function MicTest({
  engine,
  language,
  canSwitch,
}: {
  engine: AsrEngine;
  language: Language;
  /** Another engine takes over by itself if this one cannot do the language. */
  canSwitch: boolean;
}) {
  const { t, language: appLanguage } = useText();
  const spoken = languageName(appLanguage, language);
  const switched =
    useUnsupported().includes(`webspeech:${language.code}`) && engine.id !== "webspeech";
  const tested = useMicTested(engine.id, language.code);
  const [phase, setPhase] = useState<"idle" | "listening" | "checking">("idle");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognizer = useRef<Recognizer | null>(null);
  const results = useRef<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      void recognizer.current?.stop();
    };
  }, []);

  const finish = async () => {
    clearTimeout(timer.current);
    const current = recognizer.current;
    if (!current) return;
    recognizer.current = null;
    setPhase("checking");
    await current.stop();

    const heard = results.current;
    const cleaned = await api
      .post<{ text: string }>("/speech/clean", { language: language.code, results: heard })
      .then(({ text: clean }) => clean)
      .catch(() => heard.join(" ").trim());

    setText(cleaned);
    if (cleaned) markMicTested(engine.id, language.code);
    else if (canSwitch && UNCERTAIN_LANGUAGES.has(language.code)) {
      // Some phones stay silent instead of saying they lack a language such as om-ET.
      // This changes the engine, which starts a fresh test.
      markUnsupported(engine.id, language.code);
    } else setError((before) => before ?? t("mic.nothing", { language: spoken }));
    setPhase("idle");
  };

  const begin = async () => {
    results.current = [];
    setText("");
    setError(null);
    setPhase("listening");
    const refused = await askForMicrophone(engine.id);
    if (!mounted.current) return;
    if (refused) {
      setError(refused);
      return setPhase("idle");
    }
    recognizer.current = getAdapter(engine.id).start({
      language,
      onInterim: (interim) => setText([...results.current, interim].join(" ").trim()),
      onFinal: (final) => {
        results.current.push(final);
        setText(results.current.join(" ").trim());
      },
      onError: (message) => {
        clearTimeout(timer.current);
        recognizer.current = null;
        setError(message);
        setPhase("idle");
      },
    });
    timer.current = setTimeout(() => void finish(), MAX_TEST_MS);
  };

  const listening = phase === "listening";
  const prompt = listening
    ? t("mic.speakNow", { done: t("mic.done") })
    : tested
      ? t("mic.ready")
      : switched
        ? t("mic.switched", {
            language: spoken,
            engine: engineName(t, engine),
            test: t("mic.test"),
          })
        : t("mic.prompt", { language: spoken, test: t("mic.test") });
  const label = listening
    ? "mic.done"
    : phase === "checking"
      ? "mic.checking"
      : tested
        ? "mic.testAgain"
        : "mic.test";

  return (
    <View style={{ gap: 12 }}>
      <View style={styles.box}>
        <Waveform active={listening} scale={0.8} />
        <Txt accessibilityLiveRegion="polite" style={{ textAlign: "center" }}>
          {text || prompt}
        </Txt>
      </View>
      {error && <Notice error>{error}</Notice>}
      <View style={styles.row}>
        <View style={styles.status}>
          <Icon
            name={tested ? "verified" : "mic"}
            size={19}
            color={tested ? colors.success : colors.muted}
          />
          <Txt kind="small" color={tested ? colors.success : colors.muted} style={{ flexShrink: 1 }}>
            {engineName(t, engine)} · {t(tested ? "mic.tested" : "mic.notTested")}
          </Txt>
        </View>
        <Button
          tone="tint"
          icon={listening ? "check" : "play-arrow"}
          label={t(label)}
          busy={phase === "checking"}
          onPress={() => void (listening ? finish() : begin())}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    alignItems: "center",
    gap: 12,
    padding: 16,
    borderRadius: radius.small,
    backgroundColor: colors.low,
  },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 10 },
  status: { flex: 1, flexDirection: "row", alignItems: "center", gap: 6 },
});
