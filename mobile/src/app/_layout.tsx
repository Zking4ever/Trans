import { Outfit_600SemiBold } from "@expo-google-fonts/outfit/600SemiBold";
import { RadioCanadaBig_400Regular } from "@expo-google-fonts/radio-canada-big/400Regular";
import { RadioCanadaBig_500Medium } from "@expo-google-fonts/radio-canada-big/500Medium";
import { RadioCanadaBig_600SemiBold } from "@expo-google-fonts/radio-canada-big/600SemiBold";
import { loadAsync } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { AuthProvider, loadLogin } from "@/lib/auth";
import { loadStores } from "@/lib/store";
import { colors } from "@/lib/theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const fonts = loadAsync({
      Outfit_600SemiBold,
      RadioCanadaBig_400Regular,
      RadioCanadaBig_500Medium,
      RadioCanadaBig_600SemiBold,
    }).catch(() => {}); // The phone's own font works too.
    void Promise.all([loadStores(), loadLogin(), fonts]).then(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hide();
  }, [ready]);

  if (!ready) return null;
  return (
    <AuthProvider>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ animation: "none" }} />
        <Stack.Screen name="scan" options={{ animation: "slide_from_bottom" }} />
        {/* Swiping back by accident would take a host off the air. */}
        <Stack.Screen name="session/[code]" options={{ gestureEnabled: false }} />
      </Stack>
    </AuthProvider>
  );
}
