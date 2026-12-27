import { Redirect, useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";
import { forgetJoin, pendingJoin } from "@/lib/pendingJoin";
import { onboardedStore } from "@/lib/settings";

/** Sends people to where they belong: the introduction, a session or home. */
export default function Index() {
  const router = useRouter();
  const { user } = useAuth();
  const onboarded = onboardedStore.use();
  const code = pendingJoin();

  useEffect(() => {
    if (!code) return;
    forgetJoin();
    if (router.canDismiss()) router.dismissAll(); // Leaves no older session open underneath.
    router.replace("/home"); // So that leaving the session leads home.
    router.push(`/session/${code}`);
  }, [code, router]);

  // Someone who opened a session link wants to get in, not a tour.
  if (code) return null;
  return <Redirect href={user || onboarded ? "/home" : "/onboarding"} />;
}
