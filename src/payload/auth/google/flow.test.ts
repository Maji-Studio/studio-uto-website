import { afterEach, expect, it, vi } from "vitest";
import {
  challenge,
  createFlow,
  expiredFlowCookies,
  flowCookie,
  matches,
  readFlow,
} from "@/payload/auth/google/flow";

afterEach(() => vi.useRealTimers());

it("creates independent state, nonce and verifier values and derives the RFC 7636 S256 challenge", () => {
  const values = [
    ...Object.values(createFlow()),
    ...Object.values(createFlow()),
  ];
  expect(new Set(values).size).toBe(6);
  for (const value of values) expect(value).toMatch(/^[\w-]{43}$/);
  expect(challenge("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).toBe(
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});

it("matches only the original state", () => {
  const { state } = createFlow();
  expect(matches(state, state)).toBe(true);
  for (const wrong of [null, "", state + "x", createFlow().state])
    expect(matches(state, wrong)).toBe(false);
});

it("authenticates the cookie and enforces its expiry on the server", () => {
  vi.useFakeTimers();
  const flow = createFlow();
  const cookie = flowCookie(flow, "secret", true);
  // On https the browser must refuse a copy set by a sibling host.
  expect(cookie).toMatch(/^__Host-google-login-flow=/);
  expect(cookie).toContain(
    "Max-Age=600; Path=/; Secure; HttpOnly; SameSite=Lax",
  );
  const value = cookie.split(";")[0].split("=")[1];
  expect(readFlow(value, "secret")).toEqual(flow);
  for (const invalid of [
    undefined,
    "bad",
    value.replace(flow.verifier, createFlow().verifier),
  ]) {
    expect(readFlow(invalid, "secret")).toBeNull();
  }
  expect(readFlow(value, "different key")).toBeNull();
  vi.advanceTimersByTime(600_000);
  expect(readFlow(value, "secret")).toBeNull();
  expect(expiredFlowCookies()).toEqual([
    "__Host-google-login-flow=; Max-Age=0; Path=/; Secure; HttpOnly; SameSite=Lax",
    "google-login-flow=; Max-Age=0; Path=/api/users/oauth/google; HttpOnly; SameSite=Lax",
  ]);
});
