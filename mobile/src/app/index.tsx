import { Redirect, useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { forgetJoin, pendingJoin } from "@/lib/pendingJoin";
import { onboardedStore } from "@/lib/settings";

/** Sends people to where they belong: the introduction, sign-in, their session or home. */
export default function Index() {
  const router = useRouter();
  const { user } = useAuth();
  const onboarded = onboardedStore.use();
  const code = pendingJoin();
  const joining = user !== null && code !== null;

  useEffect(() => {
    if (!joining) return;
    forgetJoin();
    router.replace("/home"); // So that leaving the session leads home.
    router.push(`/session/${code}`);
  }, [joining, code, router]);

  if (joining) return null;
  if (user) return <Redirect href="/home" />;
  // Someone who opened a session link wants to get in, not a tour.
  return <Redirect href={onboarded || code ? "/auth" : "/onboarding"} />;
}
