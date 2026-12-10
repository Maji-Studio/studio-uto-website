import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contactMinBookingDate } from "@/lib/contact";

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
  vi.setSystemTime(new Date("2027-02-14T11:00:00Z"));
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
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("earliest booking date in Zurich", () => {
  it.each([
    ["2026-12-30T23:00:00Z", "2027-01-01"],
    ["2027-03-27T22:59:59Z", "2027-03-28"],
    ["2027-03-27T23:00:00Z", "2027-03-29"],
    ["2027-03-28T22:00:00Z", "2027-03-30"],
    ["2027-10-30T22:30:00Z", "2027-11-01"],
  ])("uses the next Swiss calendar day at %s", (now, expected) => {
    expect(contactMinBookingDate(new Date(now))).toBe(expected);
  });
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
      dateFields: { terminVon: "2027-02-13", terminBis: "ungueltig" },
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
      expect(text).not.toMatch(/13\.02\.2027|ungueltig/);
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
        terminVonZeit: "09:00",
        mietdauer: "halber-tag",
        alternativVon: "2027-02-18",
        alternativBis: "2027-02-19",
        alternativVonZeit: "08:00",
        firma: "Testproduktion AG",
        telefon: "+41 79 000 00 00",
      }),
    );

    expect(response.status).toBe(200);
    const { text } = sendEmail.mock.calls[0][0];
    expect(text).toContain("Terminwunsch: 15.02.2027 ab 09:00 · Halber Tag");
    expect(text).toContain(
      "Alternativtermin: 18.02.2027, 08:00 bis 19.02.2027 · 2 ganze Miettage",
    );
    expect(text).toContain("Testproduktion AG");
    expect(text).toContain("+41 79 000 00 00");
  });

  it("accepts a full day without an end date or time", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "ein-tag",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text).toContain(
      "Terminwunsch: 15.02.2027 ab 09:00 · Ganzer Tag",
    );
  });

  it.each([
    { now: "2027-03-28T21:59:59Z", status: 200 },
    { now: "2027-03-28T22:00:00Z", status: 400 },
  ])(
    "changes the cutoff at Zurich midnight ($now)",
    async ({ now, status }) => {
      vi.setSystemTime(new Date(now));
      const { POST } = await import("./route");

      const response = await POST(
        contactRequest({
          terminart: "konkret",
          terminVon: "2027-03-29",
          terminVonZeit: "09:00",
          mietdauer: "ein-tag",
        }),
      );

      expect(response.status).toBe(status);
      expect(sendEmail).toHaveBeenCalledTimes(status === 200 ? 1 : 0);
    },
  );

  it.each([
    { from: "00:00", to: "04:00", expected: "Halber Tag" },
    { from: "08:00", to: "12:01", expected: "Ganzer Tag" },
    { from: "08:00", to: "18:00", expected: "Ganzer Tag" },
    {
      from: "08:00",
      to: "18:01",
      expected: "Ganzer Tag plus Zusatzstunden",
    },
  ])("classifies $from to $to as $expected", async ({ from, to, expected }) => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: from,
        terminBisZeit: to,
        mietdauer: "halber-tag",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text.split("\n")[0]).toBe(
      `Terminwunsch: 15.02.2027, ${from} bis ${to} · ${expected}`,
    );
  });

  it("uses the selected rate when the end time is blank", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-15",
        terminVonZeit: "09:00",
        terminBisZeit: "",
        mietdauer: "halber-tag",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text.split("\n")[0]).toBe(
      "Terminwunsch: 15.02.2027 ab 09:00 · Halber Tag",
    );
  });

  it("keeps the times of a multiday request and classifies a timed single-day alternative", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-16",
        terminVonZeit: "16:00",
        terminBisZeit: "09:00",
        alternativVon: "2027-02-18",
        alternativBis: "2027-02-18",
        alternativVonZeit: "09:00",
        alternativBisZeit: "14:00",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text.split("\n").slice(0, 2)).toEqual([
      "Terminwunsch: 15.02.2027, 16:00 bis 16.02.2027, 09:00 · 2 ganze Miettage",
      "Alternativtermin: 18.02.2027, 09:00 bis 14:00 · Ganzer Tag",
    ]);
  });

  it.each([undefined, "2027-02-18"])(
    "includes the half-day choice for a single-day alternative with end %s",
    async (alternativBis) => {
      const { POST } = await import("./route");

      const response = await POST(
        contactRequest({
          terminart: "konkret",
          terminVon: "2027-02-15",
          terminBis: "2027-02-16",
          terminVonZeit: "08:00",
          alternativVon: "2027-02-18",
          alternativBis,
          alternativVonZeit: "09:00",
          alternativMietdauer: "halber-tag",
        }),
      );

      expect(response.status).toBe(200);
      expect(sendEmail.mock.calls[0][0].text).toContain(
        "Terminwunsch: 15.02.2027, 08:00 bis 16.02.2027 · 2 ganze Miettage\nAlternativtermin: 18.02.2027 ab 09:00 · Halber Tag",
      );
    },
  );

  it("counts all the selected calendar dates for a multiday request", async () => {
    const { POST } = await import("./route");

    const response = await POST(
      contactRequest({
        terminart: "konkret",
        terminVon: "2027-07-31",
        terminBis: "2027-08-02",
        terminVonZeit: "08:00",
      }),
    );

    expect(response.status).toBe(200);
    expect(sendEmail.mock.calls[0][0].text.split("\n")[0]).toBe(
      "Terminwunsch: 31.07.2027, 08:00 bis 02.08.2027 · 3 ganze Miettage",
    );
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
      fields: {
        terminart: "konkret",
        terminVonZeit: "09:00",
        mietdauer: "halber-tag",
      },
    },
    {
      reason: "an invalid calendar date",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-29",
        terminVonZeit: "09:00",
        mietdauer: "halber-tag",
      },
    },
    {
      reason: "a concrete date in the past",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-13",
        terminVonZeit: "09:00",
        mietdauer: "halber-tag",
      },
    },
    {
      reason: "a concrete date on the current day",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-14",
        terminVonZeit: "15:00",
        terminBisZeit: "18:00",
      },
    },
    {
      reason: "a past alternative to a valid concrete date",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "ein-tag",
        alternativVon: "2027-02-13",
        alternativVonZeit: "09:00",
        alternativMietdauer: "halber-tag",
      },
    },
    {
      reason: "a flexible range beginning on the current day",
      fields: { ...flexibleDates, terminVon: "2027-02-14" },
    },
    {
      reason:
        "a concrete single-day request with an end time but no start time",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBisZeit: "17:00",
        mietdauer: "ein-tag",
      },
    },
    {
      reason: "a concrete multiday request with a blank start time",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-16",
        terminVonZeit: "",
      },
    },
    {
      reason: "a single-day start time without an end time or manual duration",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
      },
    },
    {
      reason: "an alternative time without its date",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "ein-tag",
        alternativVonZeit: "09:00",
      },
    },
    {
      reason: "an enabled alternative without any values",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "ein-tag",
        alternativVon: "",
        alternativVonZeit: "",
      },
    },
    {
      reason: "a dated alternative without a start time",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "ein-tag",
        alternativVon: "2027-02-18",
        alternativMietdauer: "halber-tag",
      },
    },
    {
      reason: "a multiday duration for a concrete single-day request",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-15",
        terminVonZeit: "09:00",
        mietdauer: "zwei-tage",
      },
    },
    {
      reason: "a missing duration for a single-day alternative",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-16",
        terminVonZeit: "09:00",
        alternativVon: "2027-02-18",
        alternativVonZeit: "09:00",
      },
    },
    {
      reason: "a multiday duration for a single-day alternative",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminBis: "2027-02-16",
        terminVonZeit: "09:00",
        alternativVon: "2027-02-18",
        alternativBis: "2027-02-18",
        alternativVonZeit: "09:00",
        alternativMietdauer: "mehrere-tage",
      },
    },
    {
      reason: "an invalid concrete end time",
      fields: {
        terminart: "konkret",
        terminVon: "2027-02-15",
        terminVonZeit: "09:00",
        terminBisZeit: "25:00",
        mietdauer: "halber-tag",
      },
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

  it.each(["09:00", "08:59"])(
    "rejects an equal or earlier single-day end time %s",
    async (terminBisZeit) => {
      const { POST } = await import("./route");

      const response = await POST(
        contactRequest({
          terminart: "konkret",
          terminVon: "2027-02-15",
          terminVonZeit: "09:00",
          terminBisZeit,
          mietdauer: "halber-tag",
        }),
      );

      expect(response.status).toBe(400);
      expect(verify).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

  it.each(["9:00", "24:00", "09:60", "09:00\n"])(
    "rejects an invalid concrete time %j",
    async (terminVonZeit) => {
      const { POST } = await import("./route");

      const response = await POST(
        contactRequest({
          terminart: "konkret",
          terminVon: "2027-02-15",
          terminVonZeit,
          mietdauer: "halber-tag",
        }),
      );

      expect(response.status).toBe(400);
      expect(verify).not.toHaveBeenCalled();
      expect(sendEmail).not.toHaveBeenCalled();
    },
  );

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
