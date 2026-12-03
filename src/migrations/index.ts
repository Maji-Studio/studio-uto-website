import * as migration_20261029_161534_initial from "./20261029_161534_initial";
import * as migration_20261203_140058_mcp_api_keys from "./20261203_140058_mcp_api_keys";

export const migrations = [
  {
    up: migration_20261029_161534_initial.up,
    down: migration_20261029_161534_initial.down,
    name: "20261029_161534_initial",
  },
  {
    up: migration_20261203_140058_mcp_api_keys.up,
    down: migration_20261203_140058_mcp_api_keys.down,
    name: "20261203_140058_mcp_api_keys",
  },
];
