import path from "node:path";
import { fileURLToPath } from "node:url";

// Sent with every page and API response.
const securityHeaders = [
  // Don't let other sites show Pennywise inside a frame (stops clickjacking).
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
  // Browsers must not guess file types (e.g. treat an upload as a script).
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Don't leak full page addresses to other sites.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // The app never needs these.
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // This folder is the project root (stops Next.js picking up an unrelated
  // package-lock.json in a parent folder).
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  // Don't advertise the framework in an "X-Powered-By" header.
  poweredByHeader: false,
  images: {
    // Serve images as they are. The built-in optimizer is where several serious
    // Next.js security bugs were found, and Vercel's free plan limits its use.
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "res.cloudinary.com",
      },
      {
        protocol: "https",
        hostname: "media.zenfs.com",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
