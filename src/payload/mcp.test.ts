import type { Config, PayloadRequest } from "payload";

import { mcpHttpGuard } from "./mcp";

async function guardedHandler() {
  const inner = vi.fn(() => new Response("ok"));
  const config = (await mcpHttpGuard()({
    endpoints: [{ path: "/mcp", method: "post", handler: inner }],
  } as unknown as Config)) as Config;
  const handler = config.endpoints![0].handler;
  const call = (url: string) => handler({ url } as PayloadRequest);
  return { call, inner };
}

describe("mcpHttpGuard", () => {
  it("refuses access overrides over HTTP", async () => {
    const { call, inner } = await guardedHandler();
    const response = await call(
      "http://localhost/api/mcp/?overrideAccess=true",
    );
    expect(response.status).toBe(403);
    expect(inner).not.toHaveBeenCalled();
  });

  it("passes other requests to the MCP endpoint", async () => {
    const { call, inner } = await guardedHandler();
    const response = await call("http://localhost/api/mcp/");
    expect(await response.text()).toBe("ok");
    expect(inner).toHaveBeenCalledOnce();
  });
});
