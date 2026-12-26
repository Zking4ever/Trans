import { createHash, randomBytes } from "node:crypto";

/** Where the phone app is opened again after Google. The scheme is set in mobile/app.json. */
export const APP_RETURN_URL = "redeemed://auth";

const CODE_VALID_MS = 60_000;

/**
 * Hands a sign-in over from the phone's browser to the app. The link that opens
 * the app carries a code that works once, for a minute, and only together with a
 * secret the app never sent, so another app that catches the link gains nothing.
 */
export class AppSignIn {
  private readonly codes = new Map<string, { userId: string; challenge: string; until: number }>();

  /** `challenge` is the SHA-256 of the app's secret, in base64url. */
  createCode(userId: string, challenge: string): string {
    const now = Date.now();
    for (const [code, { until }] of this.codes) if (until < now) this.codes.delete(code);
    const code = randomBytes(32).toString("base64url");
    this.codes.set(code, { userId, challenge, until: now + CODE_VALID_MS });
    return code;
  }

  /** Returns the user's id, or undefined when the code or the secret is wrong. */
  redeem(code: string, verifier: string): string | undefined {
    const entry = this.codes.get(code);
    this.codes.delete(code);
    if (!entry || entry.until < Date.now()) return undefined;
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    return challenge === entry.challenge ? entry.userId : undefined;
  }
}
