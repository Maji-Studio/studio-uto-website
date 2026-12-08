import { createHash } from "node:crypto";
import { isIP } from "node:net";
import config from "@payload-config";
import { getPayload } from "payload";
import {
  contactEmail,
  contactFields,
  contactTurnstileAction,
} from "@/lib/contact";
import { getContactConfig } from "@/lib/contact-config";

const allowedHosts = new Set([
  "studiouto.maji.studio",
  "studio-uto.ch",
  "www.studio-uto.ch",
]);
const bodyLimit = 24 * 1024;
const attemptWindow = 10 * 60 * 1000;
const attemptLimit = 8;
const tokenLifetime = 5 * 60 * 1000;
const maxTracked = 4096;

// Next runs as a single process behind Caddy on this VPS. Keep the state bounded.
const attempts = new Map<string, { count: number; expiresAt: number }>();
const usedTokens = new Map<string, { expiresAt: number }>();

const unavailable =
  "Das Formular ist gerade nicht verfügbar. Bitte schreib uns direkt per E-Mail.";
const invalidInput = "Bitte prüfe deine Eingaben und versuche es erneut.";
const invalidChallenge = "Bitte wiederhole die Sicherheitsprüfung.";

function result(status: number, message: string) {
  return Response.json(
    { message },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

function submissionHostname(request: Request) {
  const origin = URL.parse(request.headers.get("origin") ?? "");
  if (!origin) return null;

  if (process.env.NODE_ENV !== "production") {
    return origin.hostname === new URL(request.url).hostname
      ? origin.hostname
      : null;
  }

  return origin.protocol === "https:" && allowedHosts.has(origin.host)
    ? origin.hostname
    : null;
}

function removeExpired<T extends { expiresAt: number }>(
  entries: Map<string, T>,
  now: number,
) {
  for (const [key, entry] of entries) {
    if (entry.expiresAt > now) break;
    entries.delete(key);
  }
}

function allowAttempt(request: Request) {
  // Caddy supplies X-Forwarded-For. It discards client-supplied values at the edge.
  const forwarded =
    request.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "";
  const client = isIP(forwarded) ? forwarded : "unknown";
  const now = Date.now();
  removeExpired(attempts, now);
  const entry = attempts.get(client);
  if (!entry) {
    if (attempts.size >= maxTracked) return false;
    attempts.set(client, { count: 1, expiresAt: now + attemptWindow });
    return true;
  }
  if (entry.count >= attemptLimit) return false;
  entry.count += 1;
  return true;
}

function claimToken(token: string) {
  const now = Date.now();
  removeExpired(usedTokens, now);
  const digest = createHash("sha256").update(token).digest("hex");
  if (usedTokens.has(digest) || usedTokens.size >= maxTracked) return false;
  usedTokens.set(digest, { expiresAt: now + tokenLifetime });
  return true;
}

async function readBody(
  request: Request,
): Promise<Record<string, unknown> | null> {
  const type = request.headers.get("content-type")?.split(";")[0].trim();
  if (
    type !== "application/json" ||
    Number(request.headers.get("content-length")) > bodyLimit
  ) {
    return null;
  }

  const reader = request.body?.getReader();
  if (!reader) return null;

  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let text = "";
    let size = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > bodyLimit) {
        await reader.cancel();
        return null;
      }
      text += decoder.decode(value, { stream: true });
    }
    const body: unknown = JSON.parse(text + decoder.decode());
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

function prepareEmail(body: Record<string, unknown>) {
  const lines: string[] = [];
  let replyTo = "";
  for (const { name, label, limit, required } of contactFields) {
    const raw = body[name] ?? "";
    if (typeof raw !== "string" || raw.length > limit) return null;
    const value = raw.trim();
    if (required && !value) return null;
    if (name === "email") replyTo = value;
    if (value) lines.push(`${label}: ${value}`);
  }

  // Reply-To must be a bare mailbox, with no display name or address-list syntax.
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(
      replyTo,
    )
  ) {
    return null;
  }

  return {
    to: contactEmail,
    replyTo,
    subject: "[Studio Uto] Website-Anfrage",
    text: lines.join("\n\n"),
  };
}

export async function POST(request: Request) {
  const settings = getContactConfig();
  if (!settings) return result(503, unavailable);
  const hostname = submissionHostname(request);
  if (!hostname) return result(403, invalidChallenge);
  if (!allowAttempt(request)) {
    return result(
      429,
      "Zu viele Versuche. Bitte warte kurz oder schreib uns direkt per E-Mail.",
    );
  }

  const body = await readBody(request);
  if (!body) return result(400, invalidInput);
  const success = "Danke, deine Nachricht wurde gesendet.";
  if (typeof body.website === "string" && body.website.trim())
    return result(200, success);
  const email = prepareEmail(body);
  if (!email) return result(400, invalidInput);

  const token = body.turnstileToken;
  if (typeof token !== "string" || !token.trim() || token.length > 2048) {
    return result(403, invalidChallenge);
  }

  try {
    const verification = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: settings.secretKey,
          response: token,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      },
    );
    if (!verification.ok) return result(503, unavailable);
    const check = await verification.json();
    if (
      check?.success !== true ||
      check.hostname !== hostname ||
      check.action !== contactTurnstileAction ||
      !claimToken(token)
    ) {
      return result(403, invalidChallenge);
    }
  } catch {
    return result(503, unavailable);
  }

  try {
    const payload = await getPayload({ config });
    await payload.sendEmail(email);
    return result(200, success);
  } catch {
    // Provider errors may contain message content or addresses.
    console.error("Contact form: mail transport failed");
    return result(502, unavailable);
  }
}
