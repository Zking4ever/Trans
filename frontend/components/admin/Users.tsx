"use client";

import { useCallback, useState } from "react";
import { api } from "@/lib/api";
import { type AdminUser, formatDate, type Page, plural, useAdminData } from "@/lib/admin";
import { AdminButton, Badge, Message, Pager, Row, Rows, Search, useAction } from "./ui";

export function Users({ onShowSessions }: { onShowSessions(user: AdminUser): void }) {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const { data, error, reload } = useAdminData<Page<AdminUser>>(
    `/users?${new URLSearchParams({ search, page: String(page) })}`
  );
  const action = useAction(reload);

  const onSearch = useCallback((text: string) => {
    setSearch(text);
    setPage(1);
  }, []);

  const promote = (user: AdminUser) =>
    action.ask({
      title: `Make ${user.name} an admin?`,
      message: "They will be able to manage every account and session, and add other admins.",
      confirmLabel: "Make admin",
      run: () => api.put(`/admin/admins/${encodeURIComponent(user.email)}`),
    });

  const block = (user: AdminUser) =>
    action.ask({
      title: `Block ${user.name}?`,
      message:
        "They are signed out everywhere, their open sessions end, and they cannot sign in until you unblock them.",
      confirmLabel: "Block",
      danger: true,
      run: () => api.patch(`/admin/users/${user.id}`, { blocked: true }),
    });

  const unblock = (user: AdminUser) =>
    action.ask({
      title: `Unblock ${user.name}?`,
      message: "They will be able to sign in again.",
      confirmLabel: "Unblock",
      run: () => api.patch(`/admin/users/${user.id}`, { blocked: false }),
    });

  const remove = (user: AdminUser) =>
    action.ask({
      title: `Delete ${user.name}'s account?`,
      message:
        "Their account, their sessions with all captions, and what they said in other sessions are deleted. This cannot be undone. They could sign up again; to keep them out, block them instead.",
      confirmLabel: "Delete account",
      danger: true,
      run: () => api.delete(`/admin/users/${user.id}`),
    });

  return (
    <div className="flex flex-col gap-4">
      <Search label="Search by name or email" onSearch={onSearch} />
      {(error ?? action.error) && <Message isError>{error ?? action.error}</Message>}
      {!data ? (
        !error && <Message>Loading…</Message>
      ) : data.items.length === 0 ? (
        <Message>Nobody matches.</Message>
      ) : (
        <Rows>
          {data.items.map((user) => (
            <Row
              key={user.id}
              title={user.name}
              badges={
                <>
                  {user.isAdmin && <Badge tone="accent">Admin</Badge>}
                  {user.blockedAt && <Badge tone="warning">Blocked</Badge>}
                </>
              }
              details={
                <>
                  <p>{user.email}</p>
                  <p>
                    Joined {formatDate(user.createdAt)} · last sign-in {formatDate(user.lastLoginAt)} ·
                    started {plural(user.sessions, "session")}, joined {plural(user.joined, "other")}
                  </p>
                </>
              }
              actions={
                <>
                  {user.sessions > 0 && (
                    <AdminButton onClick={() => onShowSessions(user)}>Sessions</AdminButton>
                  )}
                  {user.blockedAt ? (
                    <AdminButton onClick={() => unblock(user)}>Unblock</AdminButton>
                  ) : (
                    !user.isAdmin && (
                      <>
                        <AdminButton onClick={() => promote(user)}>Make admin</AdminButton>
                        <AdminButton tone="danger" onClick={() => block(user)}>
                          Block
                        </AdminButton>
                      </>
                    )
                  )}
                  {!user.isAdmin && (
                    <AdminButton tone="danger" onClick={() => remove(user)}>
                      Delete
                    </AdminButton>
                  )}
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
