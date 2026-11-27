import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

function readDevTunnelHost() {
  const host = process.env.ARABTESTERS_DEV_TUNNEL_HOST?.trim().toLowerCase();
  if (!host) return undefined;

  // Next.js treats wildcard entries as patterns. Accept one exact Dev Tunnels DNS name.
  const devTunnelHostname = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+devtunnels\.ms$/;
  if (host.length > 253 || !devTunnelHostname.test(host)) {
    throw new Error("ARABTESTERS_DEV_TUNNEL_HOST must specify one exact subdomain of devtunnels.ms without a scheme, port, path, or wildcard.");
  }
  return host;
}

export default function nextConfig(phase: string): NextConfig {
  const tunnelHost = phase === PHASE_DEVELOPMENT_SERVER ? readDevTunnelHost() : undefined;
  return {
    ...(tunnelHost && {
      allowedDevOrigins: [tunnelHost],
      experimental: { serverActions: { allowedOrigins: [tunnelHost] } },
    }),
    cacheComponents: true,
    partialPrefetching: true,
    turbopack: {
      rules: {
        "*.css": {
          loaders: ["@tailwindcss/turbopack"],
          as: "*.css",
        },
      },
    },
  };
}
