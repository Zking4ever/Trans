import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "./api";
import { applyAccountSettings, type VoxSettings } from "./voxbridge";

export interface User extends VoxSettings {
  id: string;
  name: string;
  email: string;
}

/**
 * The signed-in user. Anyone signed out is sent to sign in and then brought
 * back to this exact page, so a shared session link survives the detour.
 */
export function useUser(): { user: User | null; error: string | null } {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const [user, setUser] = useState<User | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let current = true;
    api.get<User>("/me").then(
      ({ data: me }) => {
        if (!current) return;
        const { spokenLanguage, listenerLanguage, asrMethod } = me;
        applyAccountSettings({ spokenLanguage, listenerLanguage, asrMethod });
        setUser(me);
      },
      (reason: ApiError) => {
        if (!current) return;
        if (reason.status !== 401) return setError(reason.message);
        const here = query ? `${pathname}?${query}` : pathname;
        router.replace(`/auth?next=${encodeURIComponent(here)}`);
      }
    );
    return () => {
      current = false;
    };
  }, [router, pathname, query]);

  return { user, error };
}
