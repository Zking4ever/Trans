"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useText } from "@/lib/i18n";
import type { User } from "@/lib/useUser";
import { initialsOf } from "@/lib/voxbridge";

export function UserMenu({ user }: { user: User }) {
  const router = useRouter();
  const { t } = useText();

  const signOut = async () => {
    await api.post("/auth/logout").catch(() => {});
    router.push("/");
  };

  return (
    <details className="relative">
      <summary
        aria-label={t("menu.account", { name: user.name })}
        className="inline-flex h-9 w-9 list-none items-center justify-center rounded-full bg-primary-container text-on-primary-container cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden"
      >
        <span className="font-body text-label-sm">{initialsOf(user.name)}</span>
      </summary>
      <div className="absolute right-0 z-10 mt-2 w-60 rounded-md border border-outline-variant bg-surface-container-lowest p-4 shadow-md">
        <p className="font-body text-label-lg text-on-surface truncate">{user.name}</p>
        <p className="font-body text-label-sm text-on-surface-variant truncate">{user.email}</p>
        {user.isAdmin && (
          <Link
            href="/admin"
            className="mt-3 block w-full rounded-full bg-primary-tint px-4 py-2 text-center font-body text-label-lg text-on-primary-tint transition-colors duration-state-change hover:bg-primary hover:text-on-primary"
          >
            {t("menu.admin")}
          </Link>
        )}
        <button
          type="button"
          onClick={signOut}
          className="mt-3 w-full rounded-full border border-outline-variant px-4 py-2 font-body text-label-lg text-primary transition-colors duration-state-change hover:bg-primary-tint cursor-pointer"
        >
          {t("menu.signOut")}
        </button>
      </div>
    </details>
  );
}
