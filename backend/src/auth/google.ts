import { CodeChallengeMethod, OAuth2Client } from "google-auth-library";
import type { Config } from "../config.js";
import type { GoogleProfile } from "./users.js";

/** The part of Google sign-in the routes depend on, so tests can replace it. */
export interface GoogleSignIn {
  authUrl(input: { state: string; nonce: string; codeChallenge: string }): string;
  exchange(input: { code: string; nonce: string; codeVerifier: string }): Promise<GoogleProfile>;
}

export function createGoogleSignIn(config: Config): GoogleSignIn | null {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret } = config;
  if (!clientId || !clientSecret) return null;

  const client = new OAuth2Client({
    clientId,
    clientSecret,
    redirectUri: `${config.publicOrigin}/api/auth/google/callback`,
  });

  return {
    authUrl: ({ state, nonce, codeChallenge }) =>
      client.generateAuthUrl({
        scope: ["openid", "email", "profile"],
        prompt: "select_account",
        state,
        nonce,
        code_challenge: codeChallenge,
        code_challenge_method: CodeChallengeMethod.S256,
      }),

    async exchange({ code, nonce, codeVerifier }) {
      const { tokens } = await client.getToken({ code, codeVerifier });
      if (!tokens.id_token) throw new Error("Google returned no ID token");
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const claims = ticket.getPayload();
      if (!claims?.email || !claims.email_verified) throw new Error("Google email is not verified");
      if (claims.nonce !== nonce) throw new Error("ID token nonce does not match");
      return {
        sub: claims.sub,
        email: claims.email,
        name: claims.name ?? claims.email.split("@")[0]!,
        picture: claims.picture ?? null,
      };
    },
  };
}
