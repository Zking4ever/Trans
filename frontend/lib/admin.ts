import { useCallback, useEffect, useState } from "react";
import { api, type ApiError } from "./api";

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  lastLoginAt: number;
  blockedAt: number | null;
  isAdmin: boolean;
  /** Sessions they started, and other people's sessions they joined. */
  sessions: number;
  joined: number;
}

export interface AdminSession {
  id: string;
  code: string;
  ownerId: string;
  ownerName: string;
  ownerEmail: string;
  status: "waiting" | "live" | "ended";
  spokenLanguage: string;
  createdAt: number;
  startedAt: number | null;
  endedAt: number | null;
  listeners: number;
  captions: number;
}

export interface OpenSession {
  id: string;
  code: string;
  ownerName: string;
  status: "waiting" | "live";
  spokenLanguage: string;
  startedAt: number | null;
  hostOnline: boolean;
  speaker: string | null;
  listeners: number;
  guests: number;
  languages: string[];
}

export interface AdminEntry {
  email: string;
  name: string | null;
  createdAt: number;
  addedBy: string | null;
  /** The first admin, set on the server. */
  permanent: boolean;
}

export interface DayCount {
  date: string;
  count: number;
}

export interface LanguageCount {
  key: string;
  count: number;
}

export interface Stats {
  days: number;
  totals: Record<"users" | "sessions" | "listeners" | "captions" | "translations", number>;
  recent: Record<"users" | "sessions", number>;
  usersPerDay: DayCount[];
  sessionsPerDay: DayCount[];
  spoken: LanguageCount[];
  listened: LanguageCount[];
}

export interface Page<T> {
  pageSize: number;
  total: number;
  items: T[];
}

/** Loads `path`, keeping the last answer on screen while the next one is on its way. */
export function useAdminData<T>(path: string, refreshMs?: number) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let current = true;
    const load = () =>
      api.get<T>(`/admin${path}`).then(
        (response) => {
          if (!current) return;
          setData(response.data);
          setError(null);
        },
        (reason: ApiError) => {
          if (current) setError(reason.message);
        }
      );
    void load();
    const timer = refreshMs ? window.setInterval(load, refreshMs) : undefined;
    return () => {
      current = false;
      window.clearInterval(timer);
    };
  }, [path, refreshMs, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  return { data, error, reload };
}

export const formatNumber = (value: number) => value.toLocaleString("en-US");

export const formatDate = (time: number) =>
  new Date(time).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });

export const formatDateTime = (time: number) =>
  new Date(time).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

export function formatDuration(milliseconds: number): string {
  const minutes = Math.max(0, Math.round(milliseconds / 60_000));
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const plural = (count: number, one: string, many = `${one}s`) =>
  `${formatNumber(count)} ${count === 1 ? one : many}`;
