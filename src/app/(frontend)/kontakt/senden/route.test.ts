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

const flexibleDates = {
  terminart: "flexibel",
  terminVon: "2027-02-15",
  terminBis: "2027-02-19",
  mietdauer: "zwei-tage",
};

function contactRequest(
  fields: Record<string, string | undefined> = {},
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
      email: "visitor@example.test",
      strasse: "Badenerstrasse",
      hausnummer: "33a",
      plz: "8004",
      ort: "Zürich",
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
  vi.stubEnv("SMTP_HOST", "smtp-relay.gmail.com");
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
    { scenario: "without any date fields", dateFields: {} },
    {
      scenario: "with stale date fields",
      dateFields: { terminVon: "2027-02-15", terminBis: "ungueltig" },
    },
  ])(
    "accepts an open date $scenario and with no optional contact details",
    async ({ dateFields }) => {
      const { POST } = await import("./route");

      const response = await POST(
        contactRequest({ ...dateFields, terminart: "offen" }),
      );

      expect(response.status).toBe(200);
      const { text } = sendEmail.mock.calls[0][0];
      expect(text).toContain("Terminwunsch: Noch offen");
      expect(text).toContain("Rechnungsanschrift");
      expect(text).toContain("Badenerstrasse 33a");
      expect(text).toContain("8004 Zürich");
      expect(text).not.toContain("Hair and Makeup Room");
      expect(text).not.toMatch(/15\.02\.2027|ungueltig/);
    },
  );

  it.each(["strasse", "hausnummer", "plz", "ort"])(
    "requires the billing address field %s before checking the challenge",
    async (field) => {
      const { POST } = await import("./route");

      expect((await POST(contactRequest({ [field]: "  " }))).status).toBe(400);
      expect(verify).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it.each([undefined, "", " \n "])(
    "requires a non-blank message before checking the challenge",
    async (nachricht) => {
      const { POST } = await import("./route");

      expect((await POST(contactRequest({ nachricht }))).status).toBe(400);
      expect(verify).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it("includes the Hair and Makeup Room when requested", async () => {
    const { POST } = await import("./route");

    expect((await POST(contactRequest({ hairMakeupRoom: "ja" }))).status).toBe(
      200,
    );
    expect(sendEmail.mock.calls[0][0].text).toContain(
      "Zusatzraum: Hair and Makeup Room",
    );
  });

  it("rejects an unrecognized Hair and Makeup Room choice", async () => {
    const { POST } = await import("./route");

    expect(
      (await POST(contactRequest({ hairMakeupRoom: "unexpected" }))).status,
    ).toBe(400);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
  });

  it("includes the concrete dates, alternate block, company and mobile number", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-15",
        alternativVon: "2027-02-18",
        alternativBis: "2027-02-19",
        firma: "Testproduktion AG",
        telefon: "+41 79 000 00 00",
      }),
    );

    expect(response.status).toBe(200);
    const { text } = sendEmail.mock.calls[0][0];
    expect(text).toContain("15.02.2027");
    expect(text).toContain("18.02.2027");
    expect(text).toContain("19.02.2027");
    expect(text).toContain("Testproduktion AG");
    expect(text).toContain("+41 79 000 00 00");
  });

  it("includes the flexible window and the requested consecutive duration separately", async () => {
    const { POST } = await import("./route");

    expect((await POST(contactRequest(flexibleDates))).status).toBe(200);
    const { text } = sendEmail.mock.calls[0][0];
    expect(text).toContain("15.02.2027");
    expect(text).toContain("19.02.2027");
    expect(text).toContain("Dauer: 2 Tage am Stück");
  });

  it("accepts the requested number of consecutive days when it fits the window", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        ...flexibleDates,
        mietdauer: "mehrere-tage",
        anzahlTage: "5",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text).toContain("Dauer: 5 Tage am Stück");
  });

  it.each([
    {
      reason: "an unrecognized date mode",
      fields: { terminart: "irgendwann" },
    },
    {
      reason: "a concrete request without a date",
      fields: { terminart: "konkret" },
    },
    {
      reason: "an invalid calendar date",
      fields: { terminart: "konkret", terminVon: "2027-02-29" },
    },
    {
      reason: "a reversed flexible range",
      fields: { ...flexibleDates, terminBis: "2027-02-14" },
    },
    {
      reason: "a range that cannot fit the requested duration",
      fields: { ...flexibleDates, terminBis: "2027-02-15" },
    },
    {
      reason: "a missing number of days for a multi-day request",
      fields: { ...flexibleDates, mietdauer: "mehrere-tage" },
    },
  ])("rejects $reason before checking the challenge", async ({ fields }) => {
    const { POST } = await import("./route");

    expect((await POST(contactRequest(fields))).status).toBe(400);
    expect(verify).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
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

  it("keeps delivery unavailable without an SMTP host, even with a Resend key", async () => {
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("RESEND_API_KEY", "re_test_key");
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
