/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // @dukkanify/core ships as TS/ESM; let Next transpile it from the workspace.
  transpilePackages: ["@dukkanify/core"],
};

export default nextConfig;
