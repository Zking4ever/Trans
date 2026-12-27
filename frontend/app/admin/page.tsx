"use client";

import { Suspense, useCallback, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Admins } from "@/components/admin/Admins";
import { LiveSessions } from "@/components/admin/LiveSessions";
import { Overview } from "@/components/admin/Overview";
import { Sessions } from "@/components/admin/Sessions";
import { Users } from "@/components/admin/Users";
import { Logo } from "@/components/Logo";
import { StatusScreen } from "@/components/StatusScreen";
import { UserMenu } from "@/components/UserMenu";
import { useAppConfig } from "@/lib/api";
import { useUser } from "@/lib/useUser";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "live", label: "Live now" },
  { id: "users", label: "Users" },
  { id: "sessions", label: "Sessions" },
  { id: "admins", label: "Admins" },
] as const;

/** For administrators only. The server checks that on every request too. */
function AdminDashboard() {
  const router = useRouter();
  const requested = useSearchParams().get("tab");
  const { user, error } = useUser();
  const config = useAppConfig();
  const [owner, setOwner] = useState<{ id: string; name: string } | null>(null);
  const languageName = useCallback(
    (code: string) => config?.languages.find((item) => item.code === code)?.shortLabel ?? code,
    [config]
  );

  if (error) return <StatusScreen message={error} isError />;
  if (!user) return <StatusScreen message="Loading…" />;
  if (!user.isAdmin) return <StatusScreen message="Only administrators can open this page." isError />;

  const tab = TABS.find(({ id }) => id === requested) ?? TABS[0];
  return (
    <div className="min-h-screen bg-surface text-on-surface">
      <header className="bg-surface-container-lowest">
        <div className="mx-auto flex min-h-16 max-w-[1120px] items-center justify-between gap-4 px-4 py-2 sm:px-6">
          <Logo href="/home" />
          <UserMenu user={user} />
        </div>
        <nav aria-label="Admin" className="mx-auto max-w-[1120px] overflow-x-auto px-2 sm:px-4">
          <ul className="flex">
            {TABS.map(({ id, label }) => (
              <li key={id}>
                <Link
                  href={`/admin?tab=${id}`}
                  aria-current={id === tab.id ? "page" : undefined}
                  onClick={() => setOwner(null)}
                  className={`block whitespace-nowrap border-b-2 px-3 py-3 font-body text-label-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:px-4 ${
                    id === tab.id
                      ? "border-primary text-on-surface"
                      : "border-transparent text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  {label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto max-w-[1120px] px-4 py-6 sm:px-6 sm:py-8">
        <h1 className="mb-5 font-headline text-headline-lg">{tab.label}</h1>
        {tab.id === "overview" && <Overview languageName={languageName} />}
        {tab.id === "live" && <LiveSessions languageName={languageName} />}
        {tab.id === "users" && (
          <Users
            onShowSessions={({ id, name }) => {
              setOwner({ id, name });
              router.push("/admin?tab=sessions");
            }}
          />
        )}
        {tab.id === "sessions" && (
          <Sessions
            key={owner?.id}
            languageName={languageName}
            owner={owner}
            onClearOwner={() => setOwner(null)}
          />
        )}
        {tab.id === "admins" && <Admins myEmail={user.email} />}
      </main>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<StatusScreen message="Loading…" />}>
      <AdminDashboard />
    </Suspense>
  );
}
