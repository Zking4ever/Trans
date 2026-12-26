import * as Clipboard from "expo-clipboard";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, ScrollView, Share, StyleSheet, View } from "react-native";
import { SvgXml } from "react-native-svg";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import { colors, radius } from "@/lib/theme";
import { Sheet } from "./Sheet";
import { Button, IconButton, Txt } from "./ui";

export function ShareSheet({
  code,
  joinUrl,
  onClose,
}: {
  code: string;
  joinUrl: string;
  onClose: () => void;
}) {
  const { t } = useText();
  const [qr, setQr] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    api.text(`/sessions/${code}/qr.svg`).then(setQr, () => setQrFailed(true));
    return () => clearTimeout(timer.current);
  }, [code]);

  const copy = async () => {
    await Clipboard.setStringAsync(code);
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Sheet title={t("share.title")} onClose={onClose}>
      <ScrollView contentContainerStyle={styles.content}>
        {!qrFailed && (
          <View style={styles.qr}>
            {qr ? <SvgXml xml={qr} width={208} height={208} /> : <ActivityIndicator color={colors.ink} />}
          </View>
        )}
        <View style={styles.code}>
          <Txt kind="title" selectable numberOfLines={1} adjustsFontSizeToFit style={{ flexShrink: 1 }}>
            {code}
          </Txt>
          <IconButton
            icon={copied ? "check" : "content-copy"}
            label={t("share.copyCode")}
            color={colors.primary}
            onPress={copy}
          />
        </View>
        <Button
          icon="share"
          label={t("share.send")}
          onPress={() => void Share.share({ message: joinUrl }).catch(() => {})}
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: { gap: 14, paddingTop: 8 },
  qr: {
    alignSelf: "center",
    width: 232,
    height: 232,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: "#FFFFFF",
  },
  code: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
});
