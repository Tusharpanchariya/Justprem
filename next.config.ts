import type { NextConfig } from "next";
import { PRACTICE_STUDIO_ENABLED } from "./src/lib/features";

const supabaseUrl = (
  process.env.NEXT_PUBLIC_SUPABASE_URL || "https://wpaqbwnvblvweclqsnld.supabase.co"
).replace(/\/+$/, "");
const supabaseHostname = new URL(supabaseUrl).hostname;

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    "/api/student/certificate": ["./src/assets/certificate/*"],
    "/api/student/pdfs/[key]": ["./src/assets/weekly/*"],
    "/api/student/notebook": ["./src/assets/certificate/text.ttf"],
  },
  serverExternalPackages: ["pdfkit"],
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    // Keep resized pictures for a week, so they are not made again every few hours.
    minimumCacheTTL: 604800,
    remotePatterns: [
      // The photos of the retreats.
      { protocol: "https", hostname: "www.justprem.in", pathname: "/jp/**" },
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
      // Hidden for now; see src/lib/features.ts.
      ...(PRACTICE_STUDIO_ENABLED ? [] : [{ source: "/practice-studio", destination: "/sound-of-devotion", permanent: false }]),
      // Both courses it registered interest for are open now.
      { source: "/sound-of-devotion/register", destination: "/sound-of-devotion", permanent: false },
      { source: "/saved-lessons.html", destination: "/student/saved", permanent: false },
      // The harmonium pages of the lesson PDFs link to the old shop address.
      ...["justprem.shop", "www.justprem.shop"].map((host) => ({
        source: "/harmoniums/:path*",
        has: [{ type: "host" as const, value: host }],
        destination: "https://justpremstore.shop/harmoniums/:path*",
        permanent: false,
      })),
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
