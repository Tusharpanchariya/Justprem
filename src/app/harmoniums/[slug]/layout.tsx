import type { Metadata } from "next";
import type { ReactNode } from "react";
import { mockHarmoniums } from "@/lib/data/mockProducts";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const product = mockHarmoniums.find((item) => item.slug === slug);
  if (!product) return {};
  const name = product.name.replace(/Just Prem|ON DEMAND|"/g, " ").replace(/\s+/g, " ").trim();
  return { title: `${name} Harmonium | JustPrem`, description: product.shortDescription };
}

export default function HarmoniumLayout({ children }: { children: ReactNode }) {
  return children;
}
