import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import { describe, expect, it, vi } from "vitest";
import { createEmailAdapter } from "./email";

vi.mock("@payloadcms/email-nodemailer", () => ({ nodemailerAdapter: vi.fn() }));

describe("SMTP configuration", () => {
  it.each([
    ["production", "smtp-relay.gmail.com", undefined, 587, true],
    ["development", "localhost", undefined, 1025, false],
    ["test", "localhost", "2525", 2525, false],
  ] as const)(
    "configures %s delivery",
    (mode, host, port, expectedPort, tls) => {
      createEmailAdapter({
        NODE_ENV: mode,
        SMTP_HOST: host,
        SMTP_PORT: port,
        EMAIL_FROM_ADDRESS: "contact@studio-uto.ch",
      });
      expect(nodemailerAdapter).toHaveBeenLastCalledWith({
        defaultFromAddress: "contact@studio-uto.ch",
        defaultFromName: "Studio Uto",
        skipVerify: true,
        transportOptions: {
          host,
          port: expectedPort,
          secure: false,
          requireTLS: tls,
          name: "studio-uto.ch",
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 8000,
        },
      });
    },
  );
  it("requires a transport in production and a sender when SMTP is configured", () => {
    expect(() => createEmailAdapter({ NODE_ENV: "production" })).toThrow(
      /SMTP_HOST/,
    );
    expect(() => createEmailAdapter({ SMTP_HOST: "localhost" })).toThrow(
      /EMAIL_FROM_ADDRESS/,
    );
    expect(createEmailAdapter({ NODE_ENV: "development" })).toBeUndefined();
  });
});
