"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { CartDrawer } from "@/components/commerce/CartDrawer";
import { rememberVisitSource } from "@/lib/visitSource";

export function SiteChrome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isStudentPortal = pathname?.startsWith("/student");
  useEffect(() => rememberVisitSource(window.location.search), []);

  if (isStudentPortal) {
    return (
      <>
        <main className="flex-grow">{children}</main>
        <CartDrawer />
      </>
    );
  }

  return (
    <>
      <Header />
      <main className="flex-grow">{children}</main>
      <Footer />
      <CartDrawer />
    </>
  );
}
