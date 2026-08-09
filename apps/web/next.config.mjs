/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @dukkanify/core ships as TS/ESM; let Next transpile it from the workspace.
  transpilePackages: ["@dukkanify/core"],
  // Standalone traces exactly the files the server needs and copies them into
  // .next/standalone, so the runtime image carries no pnpm store and no
  // workspace symlinks — both of which break when the build context is gone.
  output: "standalone",
};

export default nextConfig;
