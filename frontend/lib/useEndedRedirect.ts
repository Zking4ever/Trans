import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import type { SessionState } from "./useLiveSession";

/**
 * Sends everyone to the "session ended" page when it ends while they are in it.
 * Opening an ended session later still shows its captions.
 */
export function useEndedRedirect(status: SessionState["status"] | undefined, code: string) {
  const router = useRouter();
  const wasOpen = useRef(false);
  // Next.js keeps a page's state after leaving it. Coming back is a fresh visit.
  useEffect(
    () => () => {
      wasOpen.current = false;
    },
    []
  );
  useEffect(() => {
    if (!status) return;
    if (status !== "ended") wasOpen.current = true;
    else if (wasOpen.current) router.replace(`/session/ended?code=${encodeURIComponent(code)}`);
  }, [status, code, router]);
}
