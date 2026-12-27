import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { rememberJoin } from "@/lib/pendingJoin";
import { parseSessionCode } from "@/lib/settings";

/** Opens redeemed://join/abc-defg-hij. */
export default function Join() {
  const router = useRouter();
  const { code: input } = useLocalSearchParams<{ code: string }>();
  useEffect(() => {
    const code = parseSessionCode(input);
    if (code) rememberJoin(code);
    router.replace("/");
  }, [input, router]);
  return null;
}
