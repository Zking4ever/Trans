import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api, ApiError } from "./api";
import { applyAccountSettings, type VoxSettings } from "./voxbridge";

export interface User extends VoxSettings {
  id: string;
  name: string;
  email: string;
  isAdmin: boolean;
}

export const signInHref = (next: string) => `/auth?next=${encodeURIComponent(next)}`;

/** Whoever is visiting: `undefined` until that is known, and `null` for someone signed out. */
export function useVisitor(): { user: User | null | undefined; error: string | null } {
  const [user, setUser] = useState<User | null | undefined>(undefined);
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
        if (reason.status === 401) setUser(null);
        else setError(reason.message);
      }
    );
    return () => {
      current = false;
    };
  }, []);

  return { user, error };
}

/**
 * The signed-in user, for pages that need an account. Anyone signed out is sent
 * to sign in and then brought back to this exact page.
 */
export function useUser(): { user: User | null; error: string | null } {
  const router = useRouter();
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const { user, error } = useVisitor();

  useEffect(() => {
    if (user === null) router.replace(signInHref(query ? `${pathname}?${query}` : pathname));
  }, [user, router, pathname, query]);

  return { user: user ?? null, error };
}
