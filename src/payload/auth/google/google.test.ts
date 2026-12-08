// @vitest-environment node
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type JWTPayload,
} from "jose";
import { expect, it } from "vitest";
import { exchangeCode, verifyIdToken } from "@/payload/auth/google/google";

const { publicKey, privateKey } = await generateKeyPair("RS256");
const keys = createLocalJWKSet({ keys: [await exportJWK(publicKey)] });
const claims = {
  iss: "https://accounts.google.com",
  aud: "client",
  exp: Math.floor(Date.now() / 1000) + 600,
  nonce: "nonce",
};

async function verify(overrides: JWTPayload, signingKey = privateKey) {
  const token = await new SignJWT({ ...claims, ...overrides })
    .setProtectedHeader({ alg: "RS256" })
    .sign(signingKey);
  return verifyIdToken(token, "client", "nonce", keys);
}

it.each(["accounts.google.com", "https://accounts.google.com"])(
  "accepts a valid token issued by %s",
  async (iss) => {
    await expect(verify({ iss })).resolves.toMatchObject({ ...claims, iss });
  },
);

it.each([
  { iss: "untrusted" },
  { aud: "another-client" },
  { aud: ["client", "another-client"] },
  { exp: 1 },
  { exp: undefined },
  { nonce: "different" },
  { nonce: undefined },
])("rejects invalid claims %o", async (changes) => {
  await expect(verify(changes)).rejects.toThrow();
});

it("rejects a signature from a different key", async () => {
  const other = await generateKeyPair("RS256");
  await expect(verify({}, other.privateKey)).rejects.toThrow();
});

it("exchanges the code and verifier and takes only the ID token", async () => {
  const config = {
    clientId: "client",
    clientSecret: "secret",
    startUrl: "https://studio.example/start",
    redirectUri: "https://studio.example/callback",
    domain: "studio.example",
  };
  const token = await exchangeCode(
    config,
    "code",
    "verifier",
    async (url, init) => {
      expect(url).toBe("https://oauth2.googleapis.com/token");
      expect(init?.method).toBe("POST");
      expect(Object.fromEntries(init?.body as URLSearchParams)).toEqual({
        grant_type: "authorization_code",
        code: "code",
        code_verifier: "verifier",
        client_id: "client",
        client_secret: "secret",
        redirect_uri: config.redirectUri,
      });
      return Response.json({ id_token: "identity", access_token: "access" });
    },
  );
  expect(token).toBe("identity");
  for (const response of [
    Response.json({}),
    new Response(null, { status: 400 }),
  ]) {
    await expect(
      exchangeCode(config, "code", "verifier", async () => response),
    ).rejects.toThrow();
  }
});
