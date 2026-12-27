import type { NextConfig } from "next";

const supabaseUrl = (
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wpaqbwnvblvweclqsnld.supabase.co"
).replace(/\/+$/, "");
const supabaseHostname = new URL(supabaseUrl).hostname;

const nextConfig: NextConfig = {
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // Keep resized pictures for a week, so they are not made again every few hours.
    minimumCacheTTL: 604800,
    remotePatterns: [
      {
        protocol: "https",
        hostname: supabaseHostname,
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  outputFileTracingExcludes: {
    "*": ["./course/**/*", "./Course meterials/**/*"],
  },
  async redirects() {
    return [
      {
        source: "/harmonium-images/royalerose/:path*",
        destination: `${supabaseUrl}/storage/v1/object/public/harmonium-images/radhaprema/:path*`,
        permanent: false,
      },
      {
        source: "/harmonium-images/royal-rose/:path*",
        destination: `${supabaseUrl}/storage/v1/object/public/harmonium-images/radhaprema/:path*`,
        permanent: false,
      },
      {
        source: "/harmonium-images/agni/:path*",
        destination: `${supabaseUrl}/storage/v1/object/public/harmonium-images/premagni/:path*`,
        permanent: false,
      },
      {
        source: "/harmonium-images/:path*",
        destination: `${supabaseUrl}/storage/v1/object/public/harmonium-images/:path*`,
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
