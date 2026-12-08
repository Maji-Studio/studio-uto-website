import { nodemailerAdapter } from "@payloadcms/email-nodemailer";
import type { Config } from "payload";

export function createEmailAdapter(
  env: Record<string, string | undefined> = process.env,
): Config["email"] {
  const { SMTP_HOST, EMAIL_FROM_ADDRESS } = env;
  const production = env.NODE_ENV === "production";
  if (!SMTP_HOST) {
    if (production) throw new Error("SMTP_HOST is required in production");
    return undefined;
  }
  if (!EMAIL_FROM_ADDRESS) {
    throw new Error("EMAIL_FROM_ADDRESS is required when email is configured");
  }
  return nodemailerAdapter({
    defaultFromAddress: EMAIL_FROM_ADDRESS,
    defaultFromName: env.EMAIL_FROM_NAME || "Studio Uto",
    skipVerify: true,
    transportOptions: {
      host: SMTP_HOST,
      port: Number(env.SMTP_PORT || (production ? 587 : 1025)),
      secure: false,
      requireTLS: production,
    },
  });
}
