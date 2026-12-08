export function checkGoogleClaims(
  claims: Record<string, unknown>,
  domain: string,
) {
  if (claims.email_verified !== true)
    return { refusal: "unverified-email" } as const;
  if (
    !domain ||
    domain === "*" ||
    typeof claims.hd !== "string" ||
    claims.hd.toLowerCase() !== domain.toLowerCase()
  ) {
    return { refusal: "wrong-domain" } as const;
  }
  const email =
    typeof claims.email === "string" && claims.email.trim().toLowerCase();
  if (!email) return { refusal: "missing-email" } as const;
  return { email } as const;
}

export class LoginRefusal extends Error {
  constructor(
    reason:
      | NonNullable<ReturnType<typeof checkGoogleClaims>["refusal"]>
      | "unavailable-user",
  ) {
    super(reason);
  }
}
