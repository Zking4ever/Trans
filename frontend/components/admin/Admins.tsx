"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { type AdminEntry, formatDate, useAdminData } from "@/lib/admin";
import { AdminButton, Badge, Message, Row, Rows, useAction } from "./ui";

export function Admins({ myEmail }: { myEmail: string }) {
  const { data, error, reload } = useAdminData<{ admins: AdminEntry[] }>("/admins");
  const action = useAction(reload);
  const [email, setEmail] = useState("");

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    const address = email.trim();
    action.ask({
      title: "Add this admin?",
      message: `Whoever signs in with Google as ${address} will be able to manage every account and session, and add other admins.`,
      confirmLabel: "Add admin",
      run: async () => {
        await api.put(`/admin/admins/${encodeURIComponent(address)}`);
        setEmail("");
      },
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <form onSubmit={add} className="flex flex-wrap items-end gap-3">
        <label className="flex w-full flex-col gap-1.5 font-body text-label-lg text-on-surface sm:w-80">
          Google email of the new admin
          <input
            type="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="h-11 rounded-full border border-outline bg-surface-container-lowest px-4 text-[16px] font-normal focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </label>
        <AdminButton type="submit" tone="strong">
          Add admin
        </AdminButton>
      </form>
      {(error ?? action.error) && <Message isError>{error ?? action.error}</Message>}
      {!data ? (
        !error && <Message>Loading…</Message>
      ) : (
        <Rows>
          {data.admins.map((admin) => {
            const isMe = admin.email === myEmail.toLowerCase();
            return (
              <Row
                key={admin.email}
                title={admin.name ?? admin.email}
                badges={
                  <>
                    {admin.permanent && <Badge tone="accent">First admin</Badge>}
                    {isMe && <Badge tone="quiet">You</Badge>}
                    {!admin.name && <Badge tone="warning">Has not signed in yet</Badge>}
                  </>
                }
                details={
                  <p>
                    {admin.name && `${admin.email} · `}
                    {admin.addedBy
                      ? `added ${formatDate(admin.createdAt)} by ${admin.addedBy}`
                      : "set on the server"}
                  </p>
                }
                actions={
                  !admin.permanent &&
                  !isMe && (
                    <AdminButton
                      tone="danger"
                      onClick={() =>
                        action.ask({
                          title: "Remove admin access?",
                          message: `${admin.name ?? admin.email} keeps their account but can no longer open this dashboard.`,
                          confirmLabel: "Remove access",
                          danger: true,
                          run: () => api.delete(`/admin/admins/${encodeURIComponent(admin.email)}`),
                        })
                      }
                    >
                      Remove access
                    </AdminButton>
                  )
                }
              />
            );
          })}
        </Rows>
      )}
      {action.dialog}
    </div>
  );
}
