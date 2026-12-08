import { googleEndpoints } from "../../auth/google/endpoints";
import type { CollectionConfig } from "payload";
import { adminFieldAccess, admins } from "../../access/admins";
import { adminsAndUser } from "./access/adminsAndUser";
import { checkRole } from "./checkRole";
import {
  RESET_LINK_LIFETIME_MS,
  forgotPasswordHTML,
  forgotPasswordSubject,
} from "./emails/forgotPassword";
import { ensureFirstUserIsAdmin } from "./hooks/ensureFirstUserIsAdmin";

export const Users: CollectionConfig = {
  slug: "users",
  endpoints: googleEndpoints,
  auth: {
    useAPIKey: true,
    tokenExpiration: 172800,
    maxLoginAttempts: 10,
    forgotPassword: {
      expiration: RESET_LINK_LIFETIME_MS,
      generateEmailHTML: forgotPasswordHTML,
      generateEmailSubject: forgotPasswordSubject,
    },
  },
  versions: false,
  access: {
    create: admins,
    delete: admins,
    read: adminsAndUser,
    update: adminsAndUser,
  },
  admin: {
    useAsTitle: "name",
    defaultColumns: ["name", "email", "roles"],
    hidden: ({ user }) => !checkRole(["admin"], user),
  },
  fields: [
    { name: "name", label: "Name", type: "text" },
    {
      name: "roles",
      label: "Rollen",
      type: "select",
      hasMany: true,
      defaultValue: ["editor"],
      saveToJWT: true,
      access: { create: adminFieldAccess, update: adminFieldAccess },
      hooks: { beforeChange: [ensureFirstUserIsAdmin] },
      options: [
        { label: "Admin", value: "admin" },
        { label: "Editor", value: "editor" },
      ],
    },
  ],
};
