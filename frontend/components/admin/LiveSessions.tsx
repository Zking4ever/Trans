"use client";

import { api } from "@/lib/api";
import { formatDateTime, type OpenSession, plural, useAdminData } from "@/lib/admin";
import { AdminButton, Badge, Message, Row, Rows, StatusBadge, useAction } from "./ui";

/** Sessions that are live or have people waiting in them. Refreshes by itself. */
export function LiveSessions({ languageName }: { languageName(code: string): string }) {
  const { data, error, reload } = useAdminData<{ sessions: OpenSession[] }>("/live", 5000);
  const action = useAction(reload);

  if (!data) return <Message isError={Boolean(error)}>{error ?? "Loading…"}</Message>;
  return (
    <div className="flex flex-col gap-4">
      {(error ?? action.error) && <Message isError>{error ?? action.error}</Message>}
      {data.sessions.length === 0 ? (
        <Message>No sessions are running right now. New ones appear here by themselves.</Message>
      ) : (
        <Rows>
          {data.sessions.map((session) => (
            <Row
              key={session.id}
              title={session.ownerName}
              badges={
                <>
                  <StatusBadge status={session.status} />
                  {!session.hostOnline && <Badge tone="warning">Host away</Badge>}
                </>
              }
              details={
                <>
                  <p>
                    <span className="font-mono">{session.code}</span> · speaks{" "}
                    {languageName(session.spokenLanguage)}
                    {session.startedAt && ` · started ${formatDateTime(session.startedAt)}`}
                  </p>
                  <p>
                    {plural(session.listeners, "listener")}
                    {session.guests > 0 && ` (${session.guests} without an account)`}
                    {session.languages.length > 0 &&
                      ` in ${session.languages.map(languageName).join(", ")}`}
                    {session.speaker && ` · ${session.speaker} has the microphone`}
                  </p>
                </>
              }
              actions={
                <AdminButton
                  tone="danger"
                  onClick={() =>
                    action.ask({
                      title: "End this session?",
                      message: `${session.ownerName}'s session ends for everyone in it. It cannot be started again.`,
                      confirmLabel: "End session",
                      danger: true,
                      run: () => api.post(`/admin/sessions/${session.code}/end`),
                    })
                  }
                >
                  End session
                </AdminButton>
              }
            />
          ))}
        </Rows>
      )}
      {action.dialog}
    </div>
  );
}
