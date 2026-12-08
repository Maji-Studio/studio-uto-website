import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GoogleLogin } from "./GoogleLogin";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SERVER_URL", "https://uto.example");
  vi.stubEnv("GOOGLE_CLIENT_ID", "client");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "secret");
  vi.stubEnv("AUTH_GOOGLE_WORKSPACE_DOMAIN", "workspace.test");
});
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["de", "Mit Google anmelden", "Dieses Google-Konto hat keinen Zugriff"],
  ["en", "Sign in with Google", "This Google account has no access"],
])(
  "shows the %s login link and explains a refused account",
  (language, label, refusal) => {
    const html = renderToStaticMarkup(
      <GoogleLogin
        i18n={{ language }}
        searchParams={{ google: "no-access" }}
      />,
    );
    expect(html).toContain(
      'href="https://uto.example/api/users/oauth/google/"',
    );
    expect(html).toContain(label);
    expect(html).toContain(refusal);
  },
);

it("hides the button when Google sign-in is disabled", () => {
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
  expect(renderToStaticMarkup(<GoogleLogin i18n={{ language: "de" }} />)).toBe(
    "",
  );
});
