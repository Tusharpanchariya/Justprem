import type { MetadataRoute } from "next";
import { mockHarmoniums } from "@/lib/data/mockProducts";
import { siteUrl } from "@/lib/siteUrl";

const PAGES = [
  "",
  "/harmoniums",
  "/sound-of-devotion",
  "/sound-of-devotion/recorded-foundation",
  "/sound-of-devotion/level-2",
  "/course-terms",
  "/our-story",
  "/reviews",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return [...PAGES, ...mockHarmoniums.map(({ slug }) => `/harmoniums/${slug}`)].map((path) => ({ url: siteUrl() + path }));
}
