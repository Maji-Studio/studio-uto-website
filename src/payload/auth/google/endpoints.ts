import { parseCookies, type Endpoint } from "payload";
import { getGoogleLoginConfig } from "@/payload/auth/google/config";
import {
  createFlow,
  expiredFlowCookies,
  flowCookie,
  flowCookieName,
  matches,
  readFlow,
} from "@/payload/auth/google/flow";
import {
  authorizationUrl,
  exchangeCode,
  verifyIdToken,
} from "@/payload/auth/google/google";
import { checkGoogleClaims, LoginRefusal } from "@/payload/auth/google/policy";
import { finishLogin } from "@/payload/auth/google/session";

// Only fixed words reach the log. Our own errors carry one as their message and
// jose names the failed check in `code`. Anything else could quote the request.
const ownFailures = new Set([
  "invalid-callback",
  "token-exchange",
  "missing-id-token",
  "invalid-id-token",
]);
function failureLabel(error: unknown) {
  if (!(error instanceof Error)) return "unexpected";
  if (ownFailures.has(error.message)) return error.message;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" && /^ERR_J[A-Z_]+$/.test(code)
    ? code
    : "unexpected";
}

export const googleEndpoints: Endpoint[] = [
  {
    path: "/oauth/google",
    method: "get",
    handler: (req) => {
      const config = getGoogleLoginConfig();
      if (!config) return new Response(null, { status: 404 });
      const flow = createFlow();
      return new Response(null, {
        status: 302,
        headers: {
          "Cache-Control": "no-store",
          Location: authorizationUrl(config, flow),
          "Set-Cookie": flowCookie(
            flow,
            req.payload.secret,
            config.redirectUri.startsWith("https://"),
          ),
        },
      });
    },
  },
  {
    path: "/oauth/google/callback",
    method: "get",
    handler: async (req) => {
      const config = getGoogleLoginConfig();
      const headers = new Headers({
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
      });
      for (const expired of expiredFlowCookies())
        headers.append("Set-Cookie", expired);
      if (!config) return new Response(null, { status: 404, headers });
      const secure = config.redirectUri.startsWith("https://");
      try {
        const params = new URL(req.url!).searchParams;
        const flow = readFlow(
          parseCookies(req.headers).get(flowCookieName(secure)),
          req.payload.secret,
        );
        const code = params.get("code");
        if (
          !flow ||
          !matches(flow.state, params.get("state")) ||
          params.has("error") ||
          !code
        ) {
          throw new Error("invalid-callback");
        }
        const token = await exchangeCode(config, code, flow.verifier);
        const claims = await verifyIdToken(token, config.clientId, flow.nonce);
        const policy = checkGoogleClaims(claims, config.domain);
        if (policy.refusal) throw new LoginRefusal(policy.refusal);
        return await finishLogin(req, policy.email, headers);
      } catch (error) {
        const refusal = error instanceof LoginRefusal;
        req.payload.logger.warn(
          refusal
            ? "[google-login] refused: " + error.message
            : "[google-login] failed: " + failureLabel(error),
        );
        headers.set(
          "Location",
          req.payload.config.routes.admin +
            "/login/?google=" +
            (refusal ? "no-access" : "failed"),
        );
        return new Response(null, { status: 302, headers });
      }
    },
  },
];
