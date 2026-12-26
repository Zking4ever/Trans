import type { AddressInfo } from "node:net";
import { io, type Socket } from "socket.io-client";
import { buildApp, type Services } from "../src/app.js";
import { loadConfig } from "../src/config.js";

export const ORIGIN = "http://localhost:3000";

export async function startApp(services: Services = {}, env: Record<string, string> = {}) {
  const config = loadConfig({ NODE_ENV: "test", DATABASE_PATH: ":memory:", ...env });
  const { app, users } = await buildApp(
    config,
    { google: null, translationProviders: [], serverEngines: {}, ...services },
    false
  );
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  const sockets: Socket[] = [];

  return {
    app,
    signIn(name: string) {
      const user = users.upsertFromGoogle({
        sub: name,
        name,
        email: `${name}@example.com`,
        picture: null,
      });
      return { id: user.id, cookie: `vox_login=${users.createLogin(user.id).token}` };
    },
    connect(cookie: string, origin = ORIGIN) {
      const socket = io(`http://127.0.0.1:${port}`, {
        path: "/api/realtime",
        addTrailingSlash: false,
        transports: ["websocket"],
        extraHeaders: { cookie, origin },
        reconnection: false,
        forceNew: true,
      });
      sockets.push(socket);
      return socket;
    },
    async stop() {
      for (const socket of sockets) socket.disconnect();
      await app.close();
    },
  };
}

export const next = <T>(socket: Socket, event: string, match: (value: T) => boolean = () => true) =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`No matching "${event}" event`));
    }, 3000);
    const handler = (value: T) => {
      if (!match(value)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(value);
    };
    socket.on(event, handler);
  });
