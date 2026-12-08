import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";
import { GOOGLE_START_PATH } from "@/payload/auth/google/config";

const FLOW_COOKIE = "google-login-flow";
// On https the cookie carries the __Host- prefix: browsers then refuse a copy
// set by a sibling host for the parent domain, which could otherwise swap in a
// flow of its own. The prefix needs Secure and Path=/, so plain http (local
// development) keeps the short name and the narrow path.
export const flowCookieName = (secure: boolean) =>
  (secure ? "__Host-" : "") + FLOW_COOKIE;
const lifetime = 600;
const secretValue = () => randomBytes(32).toString("base64url");

export function createFlow() {
  return {
    state: secretValue(),
    verifier: secretValue(),
    nonce: secretValue(),
  };
}

export function challenge(verifier: string) {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function matches(expected: string, received: string | null) {
  return (
    received !== null &&
    timingSafeEqual(
      createHash("sha256").update(expected).digest(),
      createHash("sha256").update(received).digest(),
    )
  );
}

function signature(value: string, secret: string) {
  return createHmac("sha256", secret)
    .update(FLOW_COOKIE + ":" + value)
    .digest("base64url");
}

const cookie = (secure: boolean, value: string, maxAge: number) =>
  `${flowCookieName(secure)}=${value}; Max-Age=${maxAge}; ${secure ? "Path=/; Secure" : "Path=" + GOOGLE_START_PATH}; HttpOnly; SameSite=Lax`;

export function flowCookie(
  flow: ReturnType<typeof createFlow>,
  secret: string,
  secure: boolean,
) {
  const body = [
    flow.state,
    flow.verifier,
    flow.nonce,
    Date.now() + lifetime * 1000,
  ].join(".");
  return cookie(secure, body + "." + signature(body, secret), lifetime);
}

// Both names, so the cookie goes whichever scheme the start request was seen under.
export const expiredFlowCookies = () => [
  cookie(true, "", 0),
  cookie(false, "", 0),
];

export function readFlow(value: string | undefined, secret: string) {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 5) return null;
  const [state, verifier, nonce, expiry, mac] = parts;
  if (
    !matches(signature(parts.slice(0, 4).join("."), secret), mac) ||
    Number(expiry) <= Date.now()
  )
    return null;
  return { state, verifier, nonce };
}
