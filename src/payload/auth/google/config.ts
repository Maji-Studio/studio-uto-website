export const GOOGLE_START_PATH = "/api/users/oauth/google";

export function getGoogleLoginConfig() {
  // Read through a variable so this is the running server's URL and not a value
  // Next inlined at build time.
  const env = process.env;
  if (env.VERCEL_ENV === "preview") return null;
  const clientId = env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = env.GOOGLE_CLIENT_SECRET?.trim();
  const domain = env.AUTH_GOOGLE_WORKSPACE_DOMAIN?.trim().toLowerCase();
  const serverUrl = env.NEXT_PUBLIC_SERVER_URL?.trim().replace(/\/+$/, "");
  if (!clientId || !clientSecret || !domain || domain === "*" || !serverUrl)
    return null;
  return {
    clientId,
    clientSecret,
    domain,
    // The flow cookie belongs to one host. Starting on the host Google returns
    // to keeps a visit through another name (apex, 127.0.0.1) from losing it.
    startUrl: serverUrl + GOOGLE_START_PATH + "/",
    redirectUri: serverUrl + GOOGLE_START_PATH + "/callback/",
  };
}

export type GoogleConfig = NonNullable<ReturnType<typeof getGoogleLoginConfig>>;
