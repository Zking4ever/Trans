"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import {
  type AdminSession,
  formatDateTime,
  formatDuration,
  type Page,
  plural,
  useAdminData,
} from "@/lib/admin";
import { AdminButton, Message, Pager, Row, Rows, Search, StatusBadge, useAction } from "./ui";

export function Sessions({
  languageName,
  owner,
  onClearOwner,
}: {
  languageName(code: string): string;
  /** Shows only this person's sessions. */
  owner: { id: string; name: string } | null;
  onClearOwner(): void;
}) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const query = new URLSearchParams({ search, page: String(page) });
  if (status) query.set("status", status);
  if (owner) query.set("ownerId", owner.id);
  const { data, error, reload } = useAdminData<Page<AdminSession>>(`/sessions?${query}`);
  const action = useAction(reload);

  const onSearch = useCallback((text: string) => {
    setSearch(text);
    setPage(1);
  }, []);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <Search label="Search by code or host" onSearch={onSearch} />
        <select
          aria-label="Status"
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="h-11 rounded-full border border-outline bg-surface-container-lowest px-4 font-body text-[16px] text-on-surface focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="">Every status</option>
          <option value="live">Live</option>
          <option value="waiting">Not started</option>
          <option value="ended">Ended</option>
        </select>
        {owner && (
          <AdminButton onClick={onClearOwner}>Only {owner.name} · Show everyone</AdminButton>
        )}
      </div>
      {(error ?? action.error) && <Message isError>{error ?? action.error}</Message>}
      {!data ? (
        !error && <Message>Loading…</Message>
      ) : data.items.length === 0 ? (
        <Message>No sessions match.</Message>
      ) : (
        <Rows>
          {data.items.map((session) => (
            <Row
              key={session.id}
              title={<span className="font-mono">{session.code}</span>}
              badges={<StatusBadge status={session.status} />}
              details={
                <>
                  <p>
                    {session.ownerName} · {session.ownerEmail}
                  </p>
                  <p>
                    {formatDateTime(session.createdAt)}
                    {session.startedAt &&
                      session.endedAt &&
                      ` · lasted ${formatDuration(session.endedAt - session.startedAt)}`}
                    {` · ${languageName(session.spokenLanguage)} · ${plural(session.listeners, "listener")} · ${plural(session.captions, "caption")}`}
                  </p>
                </>
              }
              actions={
                <>
                  {session.status !== "ended" && (
                    <AdminButton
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
                      End
                    </AdminButton>
                  )}
                  <AdminButton
                    tone="danger"
                    onClick={() =>
                      action.ask({
                        title: "Delete this session?",
                        message:
                          "Its captions and translations are deleted for everyone who was there. This cannot be undone.",
                        confirmLabel: "Delete session",
                        danger: true,
                        run: () => api.delete(`/admin/sessions/${session.code}`),
                      })
                    }
                  >
                    Delete
                  </AdminButton>
                </>
              }
            />
          ))}
        </Rows>
      )}
      {data && <Pager page={page} pageSize={data.pageSize} total={data.total} onPage={setPage} />}
      {action.dialog}
    </div>
  );
}
