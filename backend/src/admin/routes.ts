import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { requireUser } from "../auth/routes.js";
import type { User, UserStore } from "../auth/users.js";
import { AppError } from "../errors.js";
import type { SessionHub } from "../realtime/hub.js";
import type { SessionStore } from "../sessions/store.js";
import { PAGE_SIZE, type AdminStore, type AdminUser } from "./store.js";

const search = z.string().trim().max(100).default("");
const page = z.coerce.number().int().min(1).max(100_000).default(1);
const usersQuery = z.object({ search, page });
const sessionsQuery = z.object({
  search,
  page,
  status: z.enum(["waiting", "live", "ended"]).optional(),
  ownerId: z.string().max(64).optional(),
});
const statsQuery = z.object({
  days: z.coerce.number().int().min(7).max(90).default(30),
  utcOffset: z.coerce.number().int().min(-840).max(840).default(0),
});
const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));
const blockSchema = z.object({ blocked: z.boolean() });

interface Dependencies {
  users: UserStore;
  sessions: SessionStore;
  admin: AdminStore;
  hub: SessionHub;
  /** From ADMIN_EMAIL. Always an admin, so nobody can lock everyone out. */
  firstAdmin: string | undefined;
}

export function registerAdminRoutes(
  app: FastifyInstance,
  { users, sessions, admin, hub, firstAdmin }: Dependencies
) {
  const requireAdmin = (request: FastifyRequest): User => {
    const user = requireUser(request, users);
    if (!user.isAdmin) throw new AppError(403, "not_admin", "Only administrators can do that.");
    return user;
  };

  const findUser = (id: string): AdminUser => {
    const user = admin.findUser(id);
    if (!user) throw new AppError(404, "no_user", "This person no longer has an account.");
    return user;
  };

  /** Someone whose account may be blocked or deleted. */
  const manageable = (id: string): AdminUser => {
    const user = findUser(id);
    if (user.isAdmin) {
      throw new AppError(409, "is_admin", "Remove this person's admin access first.");
    }
    return user;
  };

  const findSession = (code: string) => {
    const session = sessions.findByCode(code);
    if (!session) throw new AppError(404, "not_found", "This session no longer exists.");
    return session;
  };

  const endSession = (code: string) => {
    const session = sessions.findByCode(code);
    if (session && session.status !== "ended") hub.endSession(session);
  };

  const closeAccount = (user: AdminUser) => {
    for (const code of admin.openSessionsOf(user.id)) endSession(code);
    hub.disconnect(user.id);
  };

  app.get("/api/admin/stats", async (request) => {
    requireAdmin(request);
    const { days, utcOffset } = statsQuery.parse(request.query);
    return { days, ...admin.stats(days, utcOffset) };
  });

  app.get("/api/admin/live", async (request) => {
    requireAdmin(request);
    return { sessions: hub.overview() };
  });

  app.get("/api/admin/users", async (request) => {
    requireAdmin(request);
    const query = usersQuery.parse(request.query);
    return { pageSize: PAGE_SIZE, ...admin.listUsers(query.search, query.page) };
  });

  app.patch<{ Params: { id: string } }>("/api/admin/users/:id", async (request) => {
    requireAdmin(request);
    const { blocked } = blockSchema.parse(request.body);
    const user = (blocked ? manageable : findUser)(request.params.id);
    admin.setBlocked(user.id, blocked);
    if (blocked) closeAccount(user);
    return admin.findUser(user.id);
  });

  app.delete<{ Params: { id: string } }>("/api/admin/users/:id", async (request) => {
    requireAdmin(request);
    const user = manageable(request.params.id);
    closeAccount(user);
    admin.deleteUser(user.id);
    return { ok: true };
  });

  const adminList = () =>
    admin.listAdmins().map((entry) => ({ ...entry, permanent: entry.email === firstAdmin }));

  app.get("/api/admin/admins", async (request) => {
    requireAdmin(request);
    return { admins: adminList() };
  });

  app.put<{ Params: { email: string } }>("/api/admin/admins/:email", async (request) => {
    const me = requireAdmin(request);
    admin.addAdmin(email.parse(request.params.email), me.email);
    return { admins: adminList() };
  });

  app.delete<{ Params: { email: string } }>("/api/admin/admins/:email", async (request) => {
    const me = requireAdmin(request);
    const target = email.parse(request.params.email);
    if (target === firstAdmin) {
      throw new AppError(409, "first_admin", "The first admin is set on the server and always stays.");
    }
    if (target === me.email.toLowerCase()) {
      throw new AppError(409, "own_admin", "Another admin has to remove your access.");
    }
    admin.removeAdmin(target);
    return { admins: adminList() };
  });

  app.get("/api/admin/sessions", async (request) => {
    requireAdmin(request);
    return { pageSize: PAGE_SIZE, ...admin.listSessions(sessionsQuery.parse(request.query)) };
  });

  app.post<{ Params: { code: string } }>("/api/admin/sessions/:code/end", async (request) => {
    requireAdmin(request);
    endSession(findSession(request.params.code).code);
    return { ok: true };
  });

  app.delete<{ Params: { code: string } }>("/api/admin/sessions/:code", async (request) => {
    requireAdmin(request);
    const session = findSession(request.params.code);
    endSession(session.code);
    admin.deleteSession(session.id);
    return { ok: true };
  });
}
