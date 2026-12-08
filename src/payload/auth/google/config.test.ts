import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getGoogleLoginConfig } from "@/payload/auth/google/config";

const env = {
  GOOGLE_CLIENT_ID: "client",
  GOOGLE_CLIENT_SECRET: "secret",
  AUTH_GOOGLE_WORKSPACE_DOMAIN: " Workspace.Example ",
  NEXT_PUBLIC_SERVER_URL: "https://studio.example/",
};

beforeEach(() => {
  for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
});
afterEach(() => vi.unstubAllEnvs());

it("reads the current settings and builds the registered callback", () => {
  expect(getGoogleLoginConfig()).toEqual({
    clientId: "client",
    clientSecret: "secret",
    domain: "workspace.example",
    startUrl: "https://studio.example/api/users/oauth/google/",
    redirectUri: "https://studio.example/api/users/oauth/google/callback/",
  });
});

it.each(Object.keys(env))(
  "disables Google login for a missing or blank %s",
  (key) => {
    for (const value of [undefined, "  "]) {
      vi.stubEnv(key, value);
      expect(getGoogleLoginConfig()).toBeNull();
    }
  },
);

it("disables the wildcard Workspace hint", () => {
  vi.stubEnv("AUTH_GOOGLE_WORKSPACE_DOMAIN", " * ");
  expect(getGoogleLoginConfig()).toBeNull();
});

it("disables sign-in on previews with inherited Google credentials", () => {
  vi.stubEnv("VERCEL_ENV", "preview");
  expect(getGoogleLoginConfig()).toBeNull();
});
