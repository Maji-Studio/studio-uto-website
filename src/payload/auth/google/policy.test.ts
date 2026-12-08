import { expect, it } from "vitest";
import { checkGoogleClaims } from "@/payload/auth/google/policy";

const domain = "studio.example";
const claims = {
  email: " Editor@Studio.Example ",
  email_verified: true,
  hd: "STUDIO.EXAMPLE",
};

it("accepts a verified Workspace mailbox and normalizes its email", () => {
  expect(checkGoogleClaims(claims, domain)).toEqual({
    email: "editor@studio.example",
  });
});

it.each([
  [{ hd: undefined }, "wrong-domain"],
  [{ hd: "sub.studio.example" }, "wrong-domain"],
  [{ email_verified: false }, "unverified-email"],
  [{ email_verified: "true" }, "unverified-email"],
  [{ email: " " }, "missing-email"],
] as const)("refuses %o", (changes, reason) => {
  expect(checkGoogleClaims({ ...claims, ...changes }, domain)).toEqual({
    refusal: reason,
  });
});
