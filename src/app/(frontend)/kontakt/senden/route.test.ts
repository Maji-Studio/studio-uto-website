import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { getPayload, sendEmail } = vi.hoisted(() => ({
  getPayload: vi.fn(),
  sendEmail: vi.fn(),
}));

vi.mock("payload", () => ({ getPayload }));
vi.mock("@payload-config", () => ({ default: {} }));

const previewHost = "studiouto.maji.studio";
const previewOrigin = `https://${previewHost}`;
const challenge = {
  success: true,
  hostname: previewHost,
  action: "contact",
};
const verify = vi.fn();

function contactRequest(
  fields: Record<string, string> = {},
  origin = previewOrigin,
) {
  return new Request(`${previewOrigin}/kontakt/senden/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Host: previewHost,
      Origin: origin,
      "X-Forwarded-For": "192.0.2.10",
    },
    body: JSON.stringify({
      name: "Testanfrage Studio Uto",
      firma: "",
      adresse: "",
      email: "visitor@example.test",
      telefon: "",
      nachricht: "Ich möchte das Studio mieten.",
      website: "",
      turnstileToken: "test-challenge-token",
      ...fields,
    }),
  });
}

beforeEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("TURNSTILE_SITE_KEY", "test-site-key");
  vi.stubEnv("TURNSTILE_SECRET_KEY", "test-secret-key");
  vi.stubEnv("RESEND_API_KEY", "re_test_key");
  vi.stubEnv("EMAIL_FROM_ADDRESS", "website@example.test");
  verify.mockImplementation(async () => Response.json(challenge));
  vi.stubGlobal("fetch", verify);
  getPayload.mockResolvedValue({ sendEmail });
  sendEmail.mockResolvedValue({ id: "test-message" });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("contact submission", () => {
  it("sends verified requests to the group with the visitor as reply address", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({ to: "other@example.test", from: "spoof@example.test" }),
    );

    expect(response.status).toBe(200);
    expect(verify).toHaveBeenCalledExactlyOnceWith(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      expect.objectContaining({
        method: "POST",
        body: new URLSearchParams({
          secret: "test-secret-key",
          response: "test-challenge-token",
        }),
      }),
    );
    expect(sendEmail).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        to: "contact@studio-uto.ch",
        replyTo: "visitor@example.test",
        text: expect.stringContaining("Ich möchte das Studio mieten."),
      }),
    );
    expect(sendEmail.mock.calls[0][0].from).not.toBe("spoof@example.test");
  });

  it.each([
    ["multiple addresses", "visitor@example.test, other@example.test"],
    ["a line break", "visitor@example.test\r\nBcc: other@example.test"],
  ])("rejects %s in the reply address", async (_description, email) => {
    const { POST } = await import("./route");

    expect((await POST(contactRequest({ email }))).status).toBe(400);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("rejects submissions from another origin", async () => {
    const { POST } = await import("./route");

    expect(
      (await POST(contactRequest({}, "https://other.example.test"))).status,
    ).toBe(403);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it.each([{ hostname: "other.example.test" }, { action: "other-form" }])(
    "rejects a challenge intended for a different host or action",
    async (mismatch) => {
      verify.mockResolvedValueOnce(
        Response.json({ ...challenge, ...mismatch }),
      );
      const { POST } = await import("./route");

      expect((await POST(contactRequest())).status).toBe(403);
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it("does not send another mail even if Turnstile accepts a replayed token", async () => {
    const { POST } = await import("./route");

    expect((await POST(contactRequest())).status).toBe(200);
    expect((await POST(contactRequest())).status).toBe(403);
    expect(sendEmail).toHaveBeenCalledOnce();
  });

  it("limits one client's attempts before calling Turnstile again", async () => {
    const { POST } = await import("./route");

    for (let attempt = 0; attempt < 8; attempt += 1) {
      const response = await POST(
        contactRequest({ turnstileToken: `test-challenge-token-${attempt}` }),
      );
      expect(response.status).toBe(200);
    }
    const response = await POST(
      contactRequest({ turnstileToken: "test-challenge-token-over-limit" }),
    );

    expect(response.status).toBe(429);
    expect(verify).toHaveBeenCalledTimes(8);
    expect(sendEmail).toHaveBeenCalledTimes(8);
  });

  it("silently drops honeypot submissions", async () => {
    const { POST } = await import("./route");

    expect(
      (await POST(contactRequest({ website: "https://spam.example.test" })))
        .status,
    ).toBe(200);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("keeps delivery unavailable without the Turnstile secret", async () => {
    vi.stubEnv("TURNSTILE_SECRET_KEY", "");
    const { POST } = await import("./route");

    expect((await POST(contactRequest())).status).toBe(503);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("reports a provider failure instead of confirming delivery", async () => {
    sendEmail.mockRejectedValueOnce(new Error("Rejected by mail provider"));
    const { POST } = await import("./route");

    expect((await POST(contactRequest())).status).toBe(502);
    expect(sendEmail).toHaveBeenCalledOnce();
  });
});
