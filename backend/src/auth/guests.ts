import { createHash } from "node:crypto";

/** Someone in a session: a signed-in user, or a guest who only listens. */
export interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  isGuest?: boolean;
}

/** Carries the guest's key on ordinary requests. The live connection sends it when connecting. */
export const GUEST_HEADER = "x-guest";

/**
 * A guest is known by a random key that their browser or phone makes up. Only its
 * hash is used here, because the host sees the ids of the people in a session.
 */
export function guestFromKey(key: unknown): Person | undefined {
  if (typeof key !== "string" || !/^[\w-]{32,64}$/.test(key)) return undefined;
  const id = `guest:${createHash("sha256").update(key).digest("base64url")}`;
  return { id, name: "Guest", avatarUrl: null, isGuest: true };
}
