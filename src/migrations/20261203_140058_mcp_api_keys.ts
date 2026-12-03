import {
  sql,
  type MigrateDownArgs,
  type MigrateUpArgs,
} from "@payloadcms/db-sqlite";

// SQLite migrations here run without a transaction, so each step checks the
// columns first: a deploy interrupted halfway can then simply run again.
async function userColumns(db: MigrateUpArgs["db"]): Promise<Set<string>> {
  const { rows } = await db.run(sql`PRAGMA table_info(\`users\`);`);
  return new Set(rows.map((row) => String(row.name)));
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  const columns = await userColumns(db);
  if (!columns.has("api_key"))
    await db.run(sql`ALTER TABLE \`users\` ADD \`api_key\` text;`);
  if (!columns.has("api_key_last4"))
    await db.run(sql`ALTER TABLE \`users\` ADD \`api_key_last4\` text;`);
  if (!columns.has("api_key_index"))
    await db.run(sql`ALTER TABLE \`users\` ADD \`api_key_index\` text;`);
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  const columns = await userColumns(db);
  if (columns.has("api_key"))
    await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`api_key\`;`);
  if (columns.has("api_key_last4"))
    await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`api_key_last4\`;`);
  if (columns.has("api_key_index"))
    await db.run(sql`ALTER TABLE \`users\` DROP COLUMN \`api_key_index\`;`);
}
