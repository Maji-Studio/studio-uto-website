export function getContactConfig() {
  const siteKey = process.env.TURNSTILE_SITE_KEY?.trim();
  const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim();
  const { EMAIL_FROM_ADDRESS, RESEND_API_KEY, SMTP_HOST } = process.env;

  if (
    !siteKey ||
    !secretKey ||
    !EMAIL_FROM_ADDRESS ||
    !(RESEND_API_KEY || SMTP_HOST)
  ) {
    return null;
  }

  return { siteKey, secretKey };
}
