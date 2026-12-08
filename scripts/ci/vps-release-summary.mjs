// Render only the deploy script's timestamped release markers. Build and SSH
// output stay in the job log and are never interpolated into Markdown.
import { readFileSync } from "node:fs";

const { OPERATION, OUTCOME, SUPERSEDED_BY, GITHUB_SHA } = process.env;
let log;
try {
  log = readFileSync(process.argv[2], "utf8");
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  log = "";
}

const release = "(\\d{14}-[0-9a-f]{12})";
const stamp = "^\\[\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}Z\\] ";
const event = (message) =>
  log.match(new RegExp(stamp + message + "\\r?$", "m"));
const deployed = event(
  `Deploy complete: ${release} \\(previous: (?:none|releases/${release})\\)`,
);
const restored = event(
  `Rolled back to ${release}; migrations remain applied; retired ${release}\\.rolled-back`,
);
const recovered = event(
  `Automatically rolled back to healthy releases/${release}; failed release: ${release}\\.failed`,
);
const recoveryFailed = event(
  `Automatic rollback to releases/${release} also failed health checks; failed release: ${release}\\.failed`,
);

let liveRelease;
let result;
if (OPERATION === "deploy" && /^[0-9a-f]{40}$/.test(SUPERSEDED_BY ?? "")) {
  result = `Skipped because main advanced to \`${SUPERSEDED_BY.slice(0, 12)}\`.`;
} else if (
  OPERATION === "deploy" &&
  OUTCOME === "success" &&
  deployed?.[1].endsWith("-" + GITHUB_SHA.slice(0, 12))
) {
  liveRelease = deployed[1];
  result = "Deployed successfully.";
} else if (OPERATION === "rollback" && OUTCOME === "success" && restored) {
  liveRelease = restored[1];
  result = `Manual rollback from \`${restored[2]}\` completed. Database migrations remain applied.`;
} else if (OPERATION === "deploy" && OUTCOME === "failure" && recovered) {
  liveRelease = recovered[1];
  result = `Deployment failed. The VPS automatically rolled back from \`${recovered[2]}\`.`;
} else if (OPERATION === "deploy" && recoveryFailed) {
  result =
    "Deployment and automatic rollback both failed health checks. Inspect the service.";
} else {
  result = `The ${OPERATION} step reported ${OUTCOME}. See the job log for the last confirmed server action.`;
}

console.log(`## Production VPS ${OPERATION}\n\n${result}\n`);
if (OPERATION === "deploy")
  console.log(`Requested commit: \`${GITHUB_SHA}\`\n`);
if (liveRelease) {
  console.log(
    `Confirmed live commit: \`${liveRelease.slice(-12)}\` (release \`${liveRelease}\`).\n`,
  );
  console.log(
    "Passed on the VPS: systemd service active, homepage `/`, media API `/api/media?limit=1`.",
  );
} else {
  console.log("This run did not confirm a healthy live commit.");
}
