import { useRouter } from "expo-router";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Animated, Easing, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { LanguageMenu } from "@/components/Select";
import { Button, Icon, type IconName, Txt } from "@/components/ui";
import { Waveform } from "@/components/Waveform";
import { type TextKey, useText } from "@/lib/i18n";
import { onboardedStore } from "@/lib/settings";
import { colors, radius } from "@/lib/theme";

/** The parts of the logo. Each page lights one more, and the last one completes the "R". */
const LOGO_PARTS = [
  { d: "M0 60.4A27.1 27.1 0 0 1 0 114.6", color: colors.ink },
  { d: "M0 34A53.5 53.5 0 0 1 38.7 124.5", color: colors.primary },
  { d: "M0 7.5A80 80 0 0 1 57.8 142.8", color: "#8084D0" },
  { d: "M0 107.1V122l27 27h19.2L16.6 117.9Z", color: colors.ink, filled: true },
];

const PAGES: { title: TextKey[]; text: TextKey; art: (active: boolean) => ReactNode }[] = [
  {
    title: ["landing.title1", "landing.title2", "landing.title3", "landing.title4"],
    text: "landing.intro",
    art: (active) => (
      <Speech dark>
        <Waveform onDark active={active} scale={0.6} />
        <Txt kind="label" color={colors.onInk}>
          God keeps his promise.
        </Txt>
      </Speech>
    ),
  },
  {
    title: ["feature.translateTitle"],
    text: "feature.translateText",
    art: () => (
      <>
        <Speech dark>
          <Txt kind="label" color={colors.onInk}>
            God keeps his promise.
          </Txt>
        </Speech>
        <Speech name="አማርኛ">
          <Txt kind="label">እግዚአብሔር የገባውን ቃል ይጠብቃል።</Txt>
        </Speech>
        <Speech name="Afaan Oromoo">
          <Txt kind="label">Waaqayyo waadaa isaa ni eega.</Txt>
        </Speech>
      </>
    ),
  },
  {
    title: ["onboarding.scanTitle"],
    text: "onboarding.scanText",
    art: (active) => <ScanArt active={active} />,
  },
  {
    title: ["onboarding.speakTitle"],
    text: "onboarding.speakText",
    art: () => (
      <View style={styles.hands}>
        <Bubble icon="front-hand" background={colors.warningTint} color={colors.onWarningTint} />
        <Icon name="arrow-forward" color={colors.muted} />
        <Bubble icon="mic" background={colors.ink} color={colors.onInk} />
      </View>
    ),
  },
];

const Speech = ({
  dark = false,
  name,
  children,
}: {
  dark?: boolean;
  name?: string;
  children: ReactNode;
}) => (
  <View style={[styles.speech, dark && { backgroundColor: colors.ink }]}>
    {name && (
      <Txt kind="small" color={colors.primary}>
        {name}
      </Txt>
    )}
    {children}
  </View>
);

const Bubble = ({
  icon,
  background,
  color,
}: {
  icon: IconName;
  background: string;
  color: string;
}) => (
  <View style={[styles.bubble, { backgroundColor: background }]}>
    <Icon name={icon} size={44} color={color} />
  </View>
);

const SCAN_SIZE = 168;

function ScanArt({ active }: { active: boolean }) {
  const [line] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!active) return;
    const move = (toValue: number) =>
      Animated.timing(line, {
        toValue,
        duration: 1300,
        easing: Easing.inOut(Easing.quad),
        useNativeDriver: true,
      });
    const loop = Animated.loop(Animated.sequence([move(1), move(0)]));
    loop.start();
    return () => loop.stop();
  }, [active, line]);
  return (
    <View style={styles.scan}>
      <Icon name="qr-code-2" size={SCAN_SIZE - 28} />
      <Animated.View
        style={[
          styles.scanLine,
          {
            transform: [
              {
                translateY: line.interpolate({
                  inputRange: [0, 1],
                  outputRange: [18, SCAN_SIZE - 22],
                }),
              },
            ],
          },
        ]}
      />
    </View>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const { t } = useText();
  const { width, height } = useWindowDimensions();
  const pager = useRef<ScrollViewInstance>(null);
  const [scrollX] = useState(() => new Animated.Value(0));
  const [page, setPage] = useState(0);
  const isLast = page === PAGES.length - 1;
  const artHeight = Math.min(height * 0.46, 420);

  const finish = () => {
    onboardedStore.set(true);
    router.replace("/auth");
  };
  const next = () =>
    isLast ? finish() : pager.current?.scrollTo({ x: width * (page + 1), animated: true });

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <LanguageMenu />
        {!isLast && (
          <Button tone="plain" label={t("onboarding.skip")} onPress={finish} style={styles.skip} />
        )}
      </View>

      <View style={{ flex: 1 }}>
        <View pointerEvents="none" style={[styles.logo, { height: artHeight }]}>
          {LOGO_PARTS.map(({ d, color, filled }, index) => {
            const part = (tint: string) => (
              <Svg
                viewBox="0 0 88 149"
                height={artHeight}
                width={(artHeight * 88) / 149}
                fill="none"
                style={StyleSheet.absoluteFill}
              >
                <Path
                  d={d}
                  strokeWidth={filled ? 0 : 15}
                  stroke={filled ? undefined : tint}
                  fill={filled ? tint : "none"}
                />
              </Svg>
            );
            const opacity =
              index === 0
                ? 1
                : scrollX.interpolate({
                    inputRange: [(index - 1) * width, index * width],
                    outputRange: [0, 1],
                    extrapolate: "clamp",
                  });
            return (
              <View key={d} style={StyleSheet.absoluteFill}>
                {part("#E2E2E2")}
                <Animated.View style={[StyleSheet.absoluteFill, { opacity }]}>
                  {part(color)}
                </Animated.View>
              </View>
            );
          })}
        </View>

        <Animated.ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={Animated.event([{ nativeEvent: { contentOffset: { x: scrollX } } }], {
            useNativeDriver: true,
            listener: ({ nativeEvent }: { nativeEvent: { contentOffset: { x: number } } }) =>
              setPage(Math.round(nativeEvent.contentOffset.x / width)),
          })}
        >
          {PAGES.map(({ title, text, art }, index) => (
            <View
              key={text}
              // Screen readers should only find the page that is showing.
              accessibilityElementsHidden={index !== page}
              importantForAccessibility={index === page ? "auto" : "no-hide-descendants"}
              style={{ width }}
            >
              <View style={[styles.art, { height: artHeight }]}>{art(index === page)}</View>
              <ScrollView contentContainerStyle={styles.words}>
                <Txt kind="title" style={index === 0 ? styles.headline : styles.pageTitle}>
                  {index === 0
                    ? `${t(title[0])} ${t(title[1])}\n${t(title[2])} ${t(title[3])}`
                    : t(title[0])}
                </Txt>
                <Txt color={colors.muted} style={{ fontSize: 17, lineHeight: 26 }}>
                  {t(text)}
                </Txt>
              </ScrollView>
            </View>
          ))}
        </Animated.ScrollView>
      </View>

      <View style={styles.footer}>
        <Button
          label={t(isLast ? "onboarding.start" : "onboarding.next")}
          icon={isLast ? undefined : "arrow-forward"}
          onPress={next}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  header: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
  },
  skip: { minHeight: 40, paddingVertical: 4, borderColor: "transparent", backgroundColor: "transparent" },
  logo: { position: "absolute", left: 0, top: 0, right: 0 },
  art: { justifyContent: "center", alignItems: "flex-end", gap: 12, paddingRight: 20, paddingLeft: 90 },
  words: { gap: 12, paddingHorizontal: 24, paddingTop: 18, paddingBottom: 12 },
  headline: { fontSize: 38, lineHeight: 46 },
  pageTitle: { fontSize: 30, lineHeight: 39 },
  footer: { paddingHorizontal: 24, paddingTop: 6, paddingBottom: 16 },
  speech: {
    maxWidth: 250,
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: radius.card,
    backgroundColor: colors.card,
    boxShadow: "0 8 24 rgba(10, 10, 10, 0.10)",
  },
  hands: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 18,
    borderRadius: 28,
    backgroundColor: colors.card,
    boxShadow: "0 8 24 rgba(10, 10, 10, 0.10)",
  },
  bubble: { width: 80, height: 80, borderRadius: 40, alignItems: "center", justifyContent: "center" },
  scan: {
    width: SCAN_SIZE,
    height: SCAN_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 28,
    backgroundColor: colors.card,
    boxShadow: "0 8 24 rgba(10, 10, 10, 0.10)",
  },
  scanLine: {
    position: "absolute",
    top: 0,
    left: 14,
    right: 14,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
