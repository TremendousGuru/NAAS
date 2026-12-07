import type { NextConfig } from "next";
const developmentOrigins = process.env.NODE_ENV === "development"
  ? [`localhost:${process.env.PORT ?? "3000"}`, `127.0.0.1:${process.env.PORT ?? "3000"}`]
  : [];
const nextConfig: NextConfig = {
  reactStrictMode: true,
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
      ...(developmentOrigins.length > 0 ? { allowedOrigins: developmentOrigins } : {}),
    },
  },
};
export default nextConfig;
