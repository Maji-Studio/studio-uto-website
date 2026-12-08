// @vitest-environment node
import type { PayloadRequest } from "payload";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { googleEndpoints } from "@/payload/auth/google/endpoints";

const [start, callback] = googleEndpoints;
const base = "http://localhost:3000/api/users/oauth/google";

// The handlers use only these parts of the request.
function request(url: string, cookie?: string) {
  return {
    url,
    headers: new Headers(cookie ? { cookie } : {}),
    payload: {
      secret: "secret",
      config: { routes: { admin: "/admin" } },
      logger: { warn: vi.fn() },
    },
  } as unknown as PayloadRequest;
}

async function begin() {
  const response = await start.handler(request(base));
  const cookie = response.headers.get("set-cookie")!.split(";")[0];
  const state = new URL(response.headers.get("location")!).searchParams.get(
    "state",
  )!;
  return { cookie, state };
}

const exchange = vi.fn(() => Promise.reject(new Error("no network in tests")));

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("AUTH_GOOGLE_WORKSPACE_DOMAIN", "studio.example");
  vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "http://localhost:3000");
  vi.stubGlobal("fetch", exchange);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  exchange.mockClear();
});

it("answers 404 on both endpoints while Google sign-in is off", async () => {
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  expect((await start.handler(request(base))).status).toBe(404);
  expect(
    (await callback.handler(request(base + "/callback?state=a&code=b"))).status,
  ).toBe(404);
});

it.each([
  [
    "a missing flow cookie",
    (flow: { cookie: string; state: string }) => [undefined, flow.state],
  ],
  [
    "a state that is not the one in the cookie",
    (flow: { cookie: string; state: string }) => [flow.cookie, "wrong"],
  ],
  [
    "a cookie that was tampered with",
    (flow: { cookie: string; state: string }) => [
      flow.cookie + "x",
      flow.state,
    ],
  ],
] as const)("never sends the code to Google with %s", async (_name, pick) => {
  const [cookie, state] = pick(await begin());
  const response = await callback.handler(
    request(`${base}/callback?state=${state}&code=code`, cookie),
  );
  expect(exchange).not.toHaveBeenCalled();
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe("/admin/login/?google=failed");
  expect(response.headers.getSetCookie().map((c) => c.split(";")[0])).toEqual([
    "__Host-google-login-flow=",
    "google-login-flow=",
  ]);
});

it("sends the code to Google only when the state matches the cookie", async () => {
  const { cookie, state } = await begin();
  const response = await callback.handler(
    request(`${base}/callback?state=${state}&code=code`, cookie),
  );
  expect(exchange).toHaveBeenCalledOnce();
  // The exchange fails here, so the visitor still ends on the login page without a session.
  expect(response.headers.get("location")).toBe("/admin/login/?google=failed");
  expect(response.headers.get("set-cookie")).not.toContain("payload-token");
});

it("treats an error from Google as a failure without an exchange", async () => {
  const { cookie, state } = await begin();
  const response = await callback.handler(
    request(`${base}/callback?state=${state}&error=access_denied`, cookie),
  );
  expect(exchange).not.toHaveBeenCalled();
  expect(response.headers.get("location")).toBe("/admin/login/?google=failed");
});
