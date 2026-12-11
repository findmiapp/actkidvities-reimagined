import type { NextConfig } from "next";
import { assertDevelopmentEnvironment } from "./lib/workspace-isolation.mjs";

assertDevelopmentEnvironment(process.env);

const config: NextConfig = {
  poweredByHeader: false,
  agentRules: false,
  experimental: { useTypeScriptCli: false, agentUpgrade: false },
};

export default config;
