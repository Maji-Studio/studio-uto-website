import { mcpPlugin } from "@payloadcms/plugin-mcp";
import { definePlugin, type PayloadHandler } from "payload";

/**
 * MCP at /api/mcp/: content collections and globals for signed-in CMS users
 * (API key or session). Users stay out of MCP.
 */
export const mcp = mcpPlugin({
  collections: {
    users: {
      tools: {
        count: false,
        countVersions: false,
        create: false,
        delete: false,
        duplicate: false,
        find: false,
        findDistinct: false,
        findVersionByID: false,
        findVersions: false,
        getCollectionSchema: false,
        getUploadInstructions: false,
        restoreVersion: false,
        update: false,
      },
    },
  },
});

/**
 * In development the plugin lets any HTTP caller skip access checks with
 * `?overrideAccess=true`, and `next dev` listens on the whole network. Only
 * the local stdio server may skip access checks, so HTTP refuses the flag.
 */
export const mcpHttpGuard = definePlugin({
  slug: "studio-uto/mcp-http-guard",
  order: 20, // after the MCP plugin (10) has added its endpoint
  plugin: ({ config }) => ({
    ...config,
    endpoints: (config.endpoints ?? []).map((endpoint) => {
      if (endpoint.path !== "/mcp" || endpoint.method !== "post") {
        return endpoint;
      }
      const handler: PayloadHandler = (req) =>
        req.url && new URL(req.url).searchParams.has("overrideAccess")
          ? Response.json(
              { error: "overrideAccess is not available over HTTP." },
              { status: 403 },
            )
          : endpoint.handler(req);
      return { ...endpoint, handler };
    }),
  }),
});
