import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useRef } from "react";
import { HostView } from "@/components/HostView";
import { ListenerView } from "@/components/ListenerView";
import { StatusScreen } from "@/components/Screen";
import { type AppConfig, useAppConfig } from "@/lib/api";
import { type User, useAuth } from "@/lib/auth";
import { useText } from "@/lib/i18n";
import { rememberJoin } from "@/lib/pendingJoin";
import { useSettings } from "@/lib/settings";
import { useLiveSession } from "@/lib/useLiveSession";

export interface SessionViewProps {
  live: ReturnType<typeof useLiveSession>;
  config: AppConfig;
  /** Null for a guest, who can only listen. */
  user: User | null;
  onLeave: () => void;
  onSignIn: () => void;
}

/** A session. The host and the listeners each get their own view of it. */
export default function Session() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { user } = useAuth();
  const { t } = useText();
  const router = useRouter();
  const { config, error: configError, retry } = useAppConfig();
  if (!config) {
    return configError ? (
      <StatusScreen error message={configError} onRetry={retry} onBack={() => router.replace("/home")} />
    ) : (
      <StatusScreen message={t("session.joining")} />
    );
  }
  return <LiveSession code={code} user={user} config={config} />;
}

function LiveSession({ code, user, config }: { code: string; user: User | null; config: AppConfig }) {
  useKeepAwake();
  const { t } = useText();
  const router = useRouter();
  const { forget } = useAuth();
  const [settings] = useSettings();
  const live = useLiveSession(code, settings.listenerLanguage, user !== null, forget);
  const status = live.session?.status;

  // Everyone in the session moves on when it ends. Opening it later still shows its captions.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (!status) return;
    if (status !== "ended") wasOpen.current = true;
    else if (wasOpen.current) router.replace(`/ended/${code}`);
  }, [status, code, router]);

  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/home");
  }, [router]);

  const signIn = useCallback(() => {
    rememberJoin(code); // Signing in leads straight back here.
    router.push("/auth");
  }, [code, router]);

  if (live.error) return <StatusScreen error message={live.error} onBack={leave} />;
  if (!live.session) return <StatusScreen message={t("session.joining")} onBack={leave} />;
  const View = live.role === "owner" ? HostView : ListenerView;
  return <View live={live} config={config} user={user} onLeave={leave} onSignIn={signIn} />;
}
