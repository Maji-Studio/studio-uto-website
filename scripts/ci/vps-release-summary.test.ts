import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, expect, it } from "vitest";

const directory = mkdtempSync(join(tmpdir(), "uto-release-summary-"));
afterAll(() => rmSync(directory, { recursive: true, force: true }));
const sha = "0123456789abcdef0123456789abcdef01234567";
const deployed = "20261208090000-0123456789ab";
const previous = "20261208080000-deadbeefcafe";
function summary(
  message: string,
  outcome: string,
  operation = "deploy",
  superseded = "",
) {
  const log = join(directory, "release.log");
  writeFileSync(log, "[2026-12-08T09:00:00Z] " + message + "\n");
  return execFileSync(
    process.execPath,
    ["scripts/ci/vps-release-summary.mjs", log],
    {
      encoding: "utf8",
      env: {
        ...process.env,
        GITHUB_SHA: sha,
        OPERATION: operation,
        OUTCOME: outcome,
        SUPERSEDED_BY: superseded,
      },
    },
  );
}

it("reports the deployed commit and confirmed health checks", () => {
  const report = summary(
    `Deploy complete: ${deployed} (previous: releases/${previous})`,
    "success",
  );
  expect(report).toContain("Confirmed live commit: `0123456789ab`");
  expect(report).toContain("/api/media?limit=1");
});

it("reports the restored commit after either kind of rollback", () => {
  for (const report of [
    summary(
      `Automatically rolled back to healthy releases/${previous}; failed release: ${deployed}.failed`,
      "failure",
    ),
    summary(
      `Rolled back to ${previous}; migrations remain applied; retired ${deployed}.rolled-back`,
      "success",
      "rollback",
    ),
  ]) {
    expect(report).toContain("Confirmed live commit: `deadbeefcafe`");
    expect(report).toContain("/api/media?limit=1");
  }
});

it("identifies superseded deployments, failed recovery and unconfirmed results", () => {
  const failed = summary(
    `Automatic rollback to releases/${previous} also failed health checks; failed release: ${deployed}.failed`,
    "failure",
  );
  expect(failed).toContain("both failed health checks");
  const skipped = summary("", "success", "deploy", "a".repeat(40));
  expect(skipped).toContain("Skipped because main advanced");
  for (const report of [
    failed,
    skipped,
    summary("private build details", "failure"),
    summary(`Deploy complete: ${previous} (previous: none)`, "success"),
  ]) {
    expect(report).toContain("did not confirm a healthy live commit");
    expect(report).not.toContain("private build details");
  }
});
