import { sqliteAdapter } from "@payloadcms/db-sqlite";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import {
  buildConfig,
  getPayload,
  handleEndpoints,
  type Payload,
} from "payload";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { Users } from "@/payload/collections/Users";
import { verifyIdToken } from "./google";

vi.mock(import("./google"), async (original) => ({
  ...(await original()),
  exchangeCode: vi.fn(async () => "google-test-token"),
  verifyIdToken: vi.fn(),
}));

let payload: Payload;
let directory: string;
const origin = "http://localhost:3060";
const email = "editor@workspace.test";

beforeAll(async () => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("AUTH_GOOGLE_WORKSPACE_DOMAIN", "workspace.test");
  vi.stubEnv("NEXT_PUBLIC_SERVER_URL", origin);
  directory = await mkdtemp(join(tmpdir(), "uto-google-login-"));
  payload = await getPayload({
    key: directory,
    config: buildConfig({
      collections: [Users],
      secret: "local-test-payload-secret",
      db: sqliteAdapter({
        client: { url: pathToFileURL(join(directory, "cms.db")).href },
      }),
      typescript: { autoGenerate: false },
      telemetry: false,
    }),
  });
  for (const address of ["admin@workspace.test", email]) {
    await payload.create({
      overrideAccess: true,
      collection: "users",
      data: { email: address, password: "test-password" },
    });
  }
});

afterAll(async () => {
  vi.unstubAllEnvs();
  await payload?.destroy();
  if (directory) await rm(directory, { recursive: true, force: true });
});

const request = (url: string, init?: RequestInit) =>
  handleEndpoints({
    config: payload.config,
    payloadInstanceCacheKey: directory,
    request: new Request(url, init),
  });

async function signIn(address: string) {
  const start = await request(origin + "/api/users/oauth/google/");
  const authorization = new URL(start.headers.get("Location")!);
  const callback = new URL(authorization.searchParams.get("redirect_uri")!);
  callback.searchParams.set("state", authorization.searchParams.get("state")!);
  callback.searchParams.set("code", "google-test-code");
  vi.mocked(verifyIdToken).mockResolvedValueOnce({
    email: address,
    email_verified: true,
    hd: "workspace.test",
  });
  return request(callback.href, {
    headers: { cookie: start.headers.getSetCookie()[0].split(";")[0] },
  });
}

it("issues a revocable Payload session with the existing editor role", async () => {
  const response = await signIn(email);
  expect(response.headers.get("Location")).toBe("/admin/");
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("payload-token="))!
    .split(";")[0];
  const headers = { cookie };
  expect(
    (await payload.auth({ headers: new Headers(headers) })).user,
  ).toMatchObject({ email, roles: ["editor"] });
  expect(
    (await request(origin + "/api/users/logout/", { headers, method: "POST" }))
      .ok,
  ).toBe(true);
  expect(
    (await payload.auth({ headers: new Headers(headers) })).user,
  ).toBeNull();
});

it("denies unknown and locked accounts without issuing a session", async () => {
  await payload.db.updateOne({
    collection: "users",
    where: { email: { equals: email } },
    data: { lockUntil: new Date(Date.now() + 60_000).toISOString() },
  });
  for (const address of [email, "unknown@workspace.test"]) {
    const response = await signIn(address);
    expect(response.headers.get("Location")).toBe(
      "/admin/login/?google=no-access",
    );
    expect(
      response.headers
        .getSetCookie()
        .some((value) => value.startsWith("payload-token=")),
    ).toBe(false);
  }
  expect(
    (await payload.count({ collection: "users", overrideAccess: true }))
      .totalDocs,
  ).toBe(2);
});
