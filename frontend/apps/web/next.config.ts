import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@pkka/api", "@pkka/domain", "@pkka/icons"],
  // Links in e-mails sent before the dashboard lost its /dashboard prefix.
  async redirects() {
    return [
      // On its own: "/:path*" with nothing to fill in gives an empty Location header.
      { source: "/dashboard", destination: "/", permanent: true },
      { source: "/dashboard/:path+", destination: "/:path+", permanent: true },
    ];
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [
      {
        source: "/api/:path*",
        destination: "http://localhost:8080/api/:path*",
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "api.dicebear.com",
      },
      {
        protocol: "https",
        hostname: "img.youtube.com",
      },
      // Deliberately no object storage (Cloudflare R2) host here. The bucket is private and its
      // files are reached through signed URLs that die after an hour; the image optimizer would
      // re-serve a copy as public and cacheable for hours. Such images use `unoptimized`.
    ],
  },
};

export default nextConfig;
