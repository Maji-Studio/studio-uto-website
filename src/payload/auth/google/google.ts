import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";
import type { GoogleConfig } from "@/payload/auth/google/config";
import { challenge, type createFlow } from "@/payload/auth/google/flow";

const googleKeys = createRemoteJWKSet(
  new URL("https://www.googleapis.com/oauth2/v3/certs"),
);

export function authorizationUrl(
  config: GoogleConfig,
  flow: ReturnType<typeof createFlow>,
) {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    response_type: "code",
    scope: "openid email",
    state: flow.state,
    nonce: flow.nonce,
    code_challenge: challenge(flow.verifier),
    code_challenge_method: "S256",
    hd: config.domain,
    prompt: "select_account",
  }).toString();
  return url.href;
}

export async function exchangeCode(
  config: GoogleConfig,
  code: string,
  verifier: string,
  send = fetch,
) {
  const response = await send("https://oauth2.googleapis.com/token", {
    method: "POST",
    redirect: "error",
    cache: "no-store",
    // Shorter than the function's own limit, so a stalled Google still ends in
    // the callback's failure redirect.
    signal: AbortSignal.timeout(10_000),
    body: new URLSearchParams({
      grant_type: "authorization_code",
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: config.redirectUri,
      code,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) throw new Error("token-exchange");
  const data = await response.json();
  if (typeof data?.id_token !== "string") throw new Error("missing-id-token");
  return data.id_token as string;
}

export async function verifyIdToken(
  token: string,
  clientId: string,
  nonce: string,
  keys: JWTVerifyGetKey = googleKeys,
) {
  const { payload } = await jwtVerify(token, keys, {
    algorithms: ["RS256"],
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
    requiredClaims: ["exp", "nonce"],
  });
  if (payload.aud !== clientId || payload.nonce !== nonce)
    throw new Error("invalid-id-token");
  return payload;
}
