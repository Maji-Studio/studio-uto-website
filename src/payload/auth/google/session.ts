import { randomUUID } from "node:crypto";
import {
  generatePayloadCookie,
  getFieldsToSign,
  jwtSign,
  type PayloadRequest,
} from "payload";
import { LoginRefusal } from "./policy";

export async function finishLogin(
  req: PayloadRequest,
  email: string,
  headers: Headers,
) {
  const { payload } = req;
  const collection = payload.collections.users.config;
  const db = payload.db.drizzle.$client;
  const sid = randomUUID();
  const now = new Date();
  const expiresAt = new Date(
    now.getTime() + collection.auth.tokenExpiration * 1000,
  );

  // SQLite stores Payload's sessions as child rows. Check the account and
  // append one row in the same write, preserving other active sessions.
  const [inserted] = await db.batch(
    [
      {
        sql: `INSERT INTO users_sessions (id, _parent_id, _order, created_at, expires_at)
            SELECT ?, users.id,
                   (SELECT COALESCE(MAX(_order), 0) + 1 FROM users_sessions WHERE _parent_id = users.id),
                   ?, ?
            FROM users WHERE email = ? AND (lock_until IS NULL OR lock_until <= ?)
            RETURNING _parent_id`,
        args: [
          sid,
          now.toISOString(),
          expiresAt.toISOString(),
          email,
          now.toISOString(),
        ],
      },
      {
        sql: `DELETE FROM users_sessions WHERE expires_at <= ?
            AND _parent_id = (SELECT _parent_id FROM users_sessions WHERE id = ?)`,
        args: [now.toISOString(), sid],
      },
    ],
    "write",
  );
  const row = inserted.rows[0];
  if (!row) throw new LoginRefusal("unavailable-user");

  try {
    let user = await payload.findByID({
      collection: "users",
      id: Number(row._parent_id),
      depth: 0,
      overrideAccess: true,
      req,
    });
    const fieldsToSign = getFieldsToSign({
      collectionConfig: collection,
      user,
      email,
      sid,
    });
    for (const hook of collection.hooks.beforeLogin ?? []) {
      user =
        (await hook({ collection, context: req.context, req, user })) || user;
    }
    const { token } = await jwtSign({
      fieldsToSign,
      secret: payload.secret,
      tokenExpiration: collection.auth.tokenExpiration,
    });
    req.user = { ...user, collection: "users" };
    for (const hook of collection.hooks.afterLogin ?? []) {
      user =
        (await hook({ collection, context: req.context, req, token, user })) ||
        user;
    }

    headers.set("Location", payload.config.routes.admin + "/");
    headers.append(
      "Set-Cookie",
      generatePayloadCookie({
        collectionAuthConfig: collection.auth,
        cookiePrefix: payload.config.cookiePrefix,
        token,
      }),
    );
    return new Response(null, { status: 302, headers });
  } catch (error) {
    await db.execute({
      sql: "DELETE FROM users_sessions WHERE id = ?",
      args: [sid],
    });
    throw error;
  }
}
