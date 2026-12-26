import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useText } from "@/lib/i18n";
import { colors, radius } from "@/lib/theme";
import type { SessionState } from "@/lib/useLiveSession";
import { TextSizeButtons } from "./Captions";
import { Elapsed } from "./Elapsed";
import { LogoMark } from "./Logo";
import { LanguageMenu } from "./Select";
import { Txt } from "./ui";

/** The top of a session: what is happening, who is speaking and the text size. */
export function SessionHeader({
  session,
  status,
  onAir,
  speaker,
  action,
}: {
  session: SessionState;
  status: string;
  onAir: boolean;
  speaker: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <View style={styles.row}>
        <LogoMark height={28} />
        <View
          accessibilityLiveRegion="polite"
          style={[styles.status, onAir && { backgroundColor: colors.errorTint }]}
        >
          <View style={[styles.dot, onAir && { backgroundColor: colors.error }]} />
          <Txt
            kind="small"
            numberOfLines={1}
            color={onAir ? colors.onErrorTint : colors.muted}
            style={{ flexShrink: 1 }}
          >
            {status}
          </Txt>
        </View>
        <View style={{ flex: 1 }} />
        <LanguageMenu />
        {action}
      </View>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Txt kind="label" numberOfLines={1}>
            {speaker}
          </Txt>
          <View style={styles.row}>
            <Txt kind="small" color={colors.muted}>
              {session.code}
            </Txt>
            <Elapsed from={session.startedAt} until={session.endedAt} />
          </View>
        </View>
        <TextSizeButtons />
      </View>
    </View>
  );
}

/** Shown in place of captions while there are none. */
export const NoCaptions = ({ ended }: { ended: boolean }) => {
  const { t } = useText();
  return (
    <Txt color={colors.muted}>{t(ended ? "listener.nothingSaid" : "listener.captionsHere")}</Txt>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  status: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.card,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.outline },
});
