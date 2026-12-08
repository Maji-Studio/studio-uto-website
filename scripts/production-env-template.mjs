// Emit only template references and literals. op inject resolves them in the setup script.
import { readFileSync } from "node:fs";
import {
  fetchItemFieldNames,
  filterTemplateToItem,
  REQUIRED_PRODUCTION_VARS,
} from "./env-tpl-utils.ts";

const { filtered, missingRequired } = filterTemplateToItem(
  readFileSync(".env.tpl", "utf8"),
  fetchItemFieldNames("production"),
  REQUIRED_PRODUCTION_VARS,
);
if (missingRequired.length) {
  throw new Error(
    "Missing production environment fields: " + missingRequired.join(", "),
  );
}
process.stdout.write(filtered);
