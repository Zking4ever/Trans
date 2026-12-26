import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as WebBrowser from "expo-web-browser";
import {
  createContext,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { api, API_URL, type ApiError, loginToken, setLogin } from "./api";
import { currentText, type TextKey } from "./i18n";
import { applyAccountSettings, type Settings } from "./settings";
import { createStore } from "./store";

export interface User extends Settings {
  id: string;
  name: string;
  email: string;
}

/** The login itself goes in the phone's encrypted storage; it is as good as a password. */
const TOKEN_KEY = "login";
/** Proves to the server that the app finishing a sign-in is the one that started it. */
const VERIFIER_KEY = "sign_in_verifier";
/** The backend opens this after Google. The scheme is set in app.json. */
const RETURN_URL = "redeemed://auth";

/** Kept so the app opens straight away, even without a connection. */
const userStore = createStore<User | null>("user", null, (value) => value as User);

/** Reads the saved login. Call once, before the first screen shows. */
export async function loadLogin() {
  setLogin(await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null));
}

const ERRORS: Record<string, TextKey> = {
  cancelled: "auth.errorCancelled",
  expired: "auth.errorExpired",
  not_configured: "auth.errorNotConfigured",
};

const toBase64Url = (base64: string) =>
  base64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

interface Auth {
  user: User | null;
  /** Opens Google in the phone's browser. Returns what went wrong, if anything. */
  signIn(): Promise<string | null>;
  /** Finishes a sign-in from the link that opened the app. */
  finishSignIn(params: { code?: string; error?: string }): Promise<string | null>;
  signOut(): Promise<void>;
  /** Removes the login from this phone, for when the server no longer accepts it. */
  forget(): void;
}

const AuthContext = createContext<Auth | null>(null);
export const useAuth = () => use(AuthContext)!;

/**
 * The sign-in being finished. Android delivers the link that opens the app twice,
 * and its code works only once, so both deliveries share one attempt.
 */
let finishing: { link: string; result: Promise<string | null> } | null = null;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(() => loginToken() !== null);
  const saved = userStore.use();

  const forget = useCallback(() => {
    setLogin(null);
    setSignedIn(false);
    userStore.set(null);
    void SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  }, []);

  const loadUser = useCallback(async () => {
    const me = await api.get<User>("/me");
    applyAccountSettings(me);
    userStore.set(me);
  }, []);

  // The saved login is used at once; the server confirms it (and renews it) in the background.
  // Without a connection people stay signed in. Only the server's refusal signs them out.
  useEffect(() => {
    const token = loginToken();
    if (!token) return;
    setLogin(token, forget);
    loadUser().catch(() => {});
  }, [forget, loadUser]);

  const exchange = useCallback<Auth["finishSignIn"]>(
    async ({ code, error }) => {
      const verifier = await SecureStore.getItemAsync(VERIFIER_KEY);
      if (!verifier) return null;
      await SecureStore.deleteItemAsync(VERIFIER_KEY);
      if (!code) return currentText(ERRORS[error ?? "cancelled"] ?? "auth.errorFailed");
      try {
        const { token } = await api.post<{ token: string }>("/auth/app", { code, verifier });
        setLogin(token, forget);
        await loadUser();
        await SecureStore.setItemAsync(TOKEN_KEY, token);
        setSignedIn(true);
        return null;
      } catch (reason) {
        setLogin(null);
        const { status, message } = reason as ApiError;
        return status === 401 ? currentText("auth.errorExpired") : message;
      }
    },
    [forget, loadUser]
  );

  const finishSignIn = useCallback<Auth["finishSignIn"]>(
    (params) => {
      const link = params.code ?? params.error ?? "";
      if (finishing?.link !== link) finishing = { link, result: exchange(params) };
      return finishing.result;
    },
    [exchange]
  );

  const signIn = useCallback(async () => {
    finishing = null;
    const verifier = Crypto.randomUUID() + Crypto.randomUUID();
    await SecureStore.setItemAsync(VERIFIER_KEY, verifier);
    const challenge = toBase64Url(
      await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, verifier, {
        encoding: Crypto.CryptoEncoding.BASE64,
      })
    );
    const result = await WebBrowser.openAuthSessionAsync(
      `${API_URL}/auth/google?app=${challenge}`,
      RETURN_URL
    );
    if (result.type !== "success") return null; // They closed the browser; nothing to explain.
    const { searchParams } = new URL(result.url);
    return finishSignIn({
      code: searchParams.get("code") ?? undefined,
      error: searchParams.get("error") ?? undefined,
    });
  }, [finishSignIn]);

  const signOut = useCallback(async () => {
    // Ends the login on the server too. Without a connection it is still removed from the phone.
    await Promise.race([
      api.post("/auth/logout").catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
    forget();
  }, [forget]);

  const user = signedIn ? saved : null;
  const value = useMemo(
    () => ({ user, signIn, finishSignIn, signOut, forget }),
    [user, signIn, finishSignIn, signOut, forget]
  );
  return <AuthContext value={value}>{children}</AuthContext>;
}
