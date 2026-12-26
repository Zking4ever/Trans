"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Logo } from "@/components/Logo";
import { StatusScreen } from "@/components/StatusScreen";

function SessionEndedContent() {
  const code = useSearchParams().get("code");
  return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-8 bg-surface px-6 text-center text-on-surface">
      <Logo href="/home" />
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-md">This session has ended</h1>
        <p className="max-w-md font-body text-body-lg text-on-surface-variant">
          Thank you for being here.
        </p>
      </div>
      <div className="flex flex-col items-center gap-4">
        <Link
          href="/home"
          className="rounded-full bg-primary-container px-6 py-2.5 font-body text-label-lg text-on-primary-container transition-colors duration-state-change hover:bg-primary"
        >
          Back to home
        </Link>
        {code && (
          <Link
            href={`/session/listener?code=${encodeURIComponent(code)}`}
            className="font-body text-label-lg text-primary hover:underline"
          >
            Read the captions
          </Link>
        )}
      </div>
    </main>
  );
}

export default function SessionEndedPage() {
  return (
    <Suspense fallback={<StatusScreen message="This session has ended" />}>
      <SessionEndedContent />
    </Suspense>
  );
}
