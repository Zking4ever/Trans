import { CameraView, useCameraPermissions } from "expo-camera";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, IconButton, Notice, Txt } from "@/components/ui";
import { useText } from "@/lib/i18n";
import { parseSessionCode } from "@/lib/settings";
import { colors } from "@/lib/theme";

/** Joins the session in a QR code. */
export default function Scan() {
  const router = useRouter();
  const { t } = useText();
  const [permission, askPermission] = useCameraPermissions();
  const [light, setLight] = useState(false);
  const [wrong, setWrong] = useState(false);
  const done = useRef(false);

  const handleScan = (data: string) => {
    if (done.current) return; // The camera reports the same code many times a second.
    const code = readSessionCode(data);
    if (!code) return setWrong(true);
    done.current = true;
    router.replace(`/session/${code}`);
  };

  return (
    <View style={styles.screen}>
      {permission?.granted && (
        <CameraView
          style={StyleSheet.absoluteFill}
          enableTorch={light}
          barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          onBarcodeScanned={({ data }) => handleScan(data)}
        />
      )}
      <SafeAreaView style={styles.content}>
        <View style={styles.header}>
          <IconButton
            icon="arrow-back"
            label={t("common.back")}
            color={colors.onInk}
            background="#00000080"
            onPress={() => router.back()}
          />
          <Txt kind="heading" color={colors.onInk} style={styles.title}>
            {t("scan.title")}
          </Txt>
          {permission?.granted ? (
            <IconButton
              icon={light ? "flash-on" : "flash-off"}
              label={t("scan.light")}
              color={colors.onInk}
              background="#00000080"
              onPress={() => setLight(!light)}
            />
          ) : (
            <View style={{ width: 44 }} />
          )}
        </View>

        {permission?.granted ? (
          <>
            <View style={styles.frame} />
            {wrong ? (
              <Notice error>{t("scan.wrong")}</Notice>
            ) : (
              <Txt color={colors.onInk} style={styles.hint}>
                {t("scan.hint")}
              </Txt>
            )}
          </>
        ) : (
          permission && (
            <View style={styles.ask}>
              <Txt color={colors.onInk} style={{ textAlign: "center" }}>
                {t("scan.permission")}
              </Txt>
              <Button
                tone="tint"
                label={t(permission.canAskAgain ? "scan.allow" : "common.openSettings")}
                onPress={() =>
                  void (permission.canAskAgain ? askPermission() : Linking.openSettings())
                }
              />
            </View>
          )
        )}
      </SafeAreaView>
    </View>
  );
}

/** Our QR codes hold a link such as https://…/join/abc-defg-hij. */
function readSessionCode(data: string) {
  const fromLink = /(?:\/join\/|[?&]code=)([^/?&#]+)/.exec(data)?.[1];
  // Without this, words in the link of an unrelated QR code could look like a session code.
  if (/^\w+:/.test(data) && !fromLink) return null;
  return parseSessionCode(fromLink ?? data);
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#000000" },
  content: { flex: 1, padding: 16, justifyContent: "space-between" },
  header: { flexDirection: "row", alignItems: "center", gap: 10 },
  title: { flex: 1, textAlign: "center" },
  frame: {
    alignSelf: "center",
    width: 250,
    height: 250,
    borderRadius: 32,
    borderWidth: 4,
    borderColor: colors.onInk,
  },
  hint: {
    alignSelf: "center",
    textAlign: "center",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#00000099",
  },
  ask: { flex: 1, justifyContent: "center", gap: 18, paddingHorizontal: 16 },
});
