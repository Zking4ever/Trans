import { Fragment, type ReactNode, useRef, useState } from "react";
import { ScrollView, type ScrollViewInstance, StyleSheet, Text, View } from "react-native";
import { useText } from "@/lib/i18n";
import { createStore } from "@/lib/store";
import { colors, fonts, radius } from "@/lib/theme";
import type { Segment } from "@/lib/useLiveSession";
import { IconButton, Txt } from "./ui";

const TEXT_SIZES = [14, 16, 18, 22, 28, 36, 44];

const sizeStore = createStore("caption_size", 2, (value) =>
  Number(value) in TEXT_SIZES ? Number(value) : 2
);

export function TextSizeButtons() {
  const { t } = useText();
  const size = sizeStore.use();
  const button = (step: number, label: string, icon: "text-decrease" | "text-increase") => (
    <IconButton
      icon={icon}
      label={label}
      disabled={!(size + step in TEXT_SIZES)}
      onPress={() => sizeStore.set(size + step)}
    />
  );
  return (
    <View style={styles.sizes}>
      {button(-1, t("caption.smaller"), "text-decrease")}
      {button(1, t("caption.larger"), "text-increase")}
    </View>
  );
}

/** How close to the end, in points, still counts as following the newest words. */
const END_MARGIN = 40;

/** A scrolling box of captions. It follows the newest words unless the reader scrolls back. */
export function CaptionBox({
  header,
  footer,
  children,
}: {
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useText();
  const scroller = useRef<ScrollViewInstance>(null);
  const [following, setFollowing] = useState(true);
  const follow = (animated: boolean) => scroller.current?.scrollToEnd({ animated });

  return (
    <View style={styles.box}>
      {header && <View style={styles.header}>{header}</View>}
      <View style={{ flex: 1 }}>
        <ScrollView
          ref={scroller}
          contentContainerStyle={styles.content}
          onScrollBeginDrag={() => setFollowing(false)}
          onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
            const fromEnd = contentSize.height - contentOffset.y - layoutMeasurement.height;
            if (fromEnd < END_MARGIN) setFollowing(true);
          }}
          scrollEventThrottle={100}
          onContentSizeChange={() => following && follow(false)}
          onLayout={() => following && follow(false)}
        >
          {children}
        </ScrollView>
        {!following && (
          <View style={styles.latest}>
            <IconButton
              icon="arrow-downward"
              label={t("caption.latest")}
              color={colors.onInk}
              background={colors.ink}
              onPress={() => {
                setFollowing(true);
                follow(true);
              }}
            />
          </View>
        )}
      </View>
      {footer && <View style={styles.footer}>{footer}</View>}
    </View>
  );
}

interface Interim {
  speaker: string;
  language: string;
  /** Words still being said. */
  text: string;
}

interface Turn {
  speaker: string;
  language: string;
  segments: Segment[];
  interim?: string;
}

/** Joins what one person says in a row, so that it reads as one paragraph. */
function turnsOf(segments: Segment[], interim?: Interim): Turn[] {
  const turns: Turn[] = [];
  const turnFor = (speaker: string, language: string) => {
    const last = turns.at(-1);
    if (last?.speaker === speaker && last.language === language) return last;
    const turn: Turn = { speaker, language, segments: [] };
    turns.push(turn);
    return turn;
  };
  for (const segment of segments) {
    turnFor(segment.speaker, segment.language).segments.push(segment);
  }
  if (interim?.text) turnFor(interim.speaker, interim.language).interim = interim.text;
  return turns;
}

function useCaptionStyle() {
  const fontSize = TEXT_SIZES[sizeStore.use()];
  // Ethiopic letters are taller than Latin ones, so lines need room.
  return { fontFamily: fonts.body, fontSize, lineHeight: Math.round(fontSize * 1.6) };
}

/** One paragraph in `language`. Captions without a translation yet show as "…". */
function Translated({
  segments,
  language,
  live,
}: {
  segments: Segment[];
  language: string;
  live: boolean;
}) {
  const { t } = useText();
  const style = useCaptionStyle();
  const textOf = (segment: Segment) =>
    segment.language === language ? segment.text : segment.translation;
  const isPending = (segment?: Segment) =>
    segment !== undefined && !textOf(segment) && !segment.translationFailed;

  return (
    <Text selectable accessibilityLanguage={language} style={[style, { color: colors.ink }]}>
      {segments.map((segment, index) => {
        if (!isPending(segment)) {
          return (
            <Fragment key={segment.id}>
              {textOf(segment) ?? (
                <Text style={styles.soft}>[{t("session.translationFailed")}]</Text>
              )}{" "}
            </Fragment>
          );
        }
        if (isPending(segments[index + 1])) return null;
        return (
          <Text key={segment.id} style={styles.soft}>
            {live && index === segments.length - 1 ? t("listener.translating") : "…"}{" "}
          </Text>
        );
      })}
    </Text>
  );
}

export function CaptionText({
  segments,
  hostName,
  interim,
  show,
  language,
  live,
}: {
  segments: Segment[];
  hostName: string;
  interim?: Interim;
  /** "both" adds a translation under anything not said in `language`. */
  show: "original" | "translation" | "both";
  language: string;
  /** Translations can still arrive. */
  live: boolean;
}) {
  const style = useCaptionStyle();
  const turns = turnsOf(segments, interim);
  return (
    <View style={{ gap: 14 }}>
      {turns.map((turn, index) => {
        const translated = show !== "original" && (show === "translation" || turn.language !== language);
        return (
          <View key={index} style={{ gap: 2 }}>
            {(turns.length > 1 || turn.speaker !== hostName) && (
              <Txt kind="small" color={colors.primary}>
                {turn.speaker}
              </Txt>
            )}
            {show !== "translation" && (
              <Text
                selectable
                accessibilityLanguage={turn.language}
                style={[style, { color: translated ? colors.muted : colors.ink }]}
              >
                {turn.segments.map((segment) => `${segment.text} `).join("")}
                {turn.interim && <Text style={styles.soft}>{turn.interim}</Text>}
              </Text>
            )}
            {translated && turn.segments.length > 0 && (
              <Translated segments={turn.segments} language={language} live={live} />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  sizes: {
    flexDirection: "row",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
  },
  box: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  content: { padding: 16 },
  latest: { position: "absolute", right: 12, bottom: 12 },
  footer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  soft: { color: colors.muted },
});
