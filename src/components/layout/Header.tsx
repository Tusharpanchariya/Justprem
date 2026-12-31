"use client";

import { LanguageMenu } from "@/components/i18n/LanguageMenu";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LogoHeart } from "@/components/layout/Logo";
import { useState, useEffect, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, ShoppingBag, User } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useCart } from "@/lib/context/CartContext";
import { PRACTICE_STUDIO_ENABLED } from "@/lib/features";

// Where "Retreats" in the menu goes. For now the Nepal retreat; for all retreats use "https://www.justprem.in/retreats/".
const RETREATS_LINK = "https://www.justprem.in/retreats/nepal/";

const navLinks = [
  { name: "Collection", href: "/harmoniums" },
  { name: "Course", href: "/sound-of-devotion" },
  ...(PRACTICE_STUDIO_ENABLED ? [{ name: "Practice Studio", href: "/practice-studio" }] : []),
  { name: "Retreats", href: RETREATS_LINK },
  { name: "Our Story", href: "/our-story" },
  { name: "Reviews", href: "/reviews" },
];

const noSubscription = () => () => {};

export function Header() {
  const { open: languages } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { itemCount, setIsCartOpen } = useCart();
  const pathname = usePathname();
  // When Vercel draws the home page again after a release, its path there may be "/index".
  const useLightHeader = (pathname === "/" || pathname === "/index") && !isScrolled;
  // React keeps the server's class when it differs from the browser's. The class changes once here, so the right one is always set.
  const hydrated = useSyncExternalStore(noSubscription, () => true, () => false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-40 ${hydrated ? "transition-all duration-500" : ""} ${
        useLightHeader
          ? "bg-transparent py-6 text-ivory"
          : "bg-ivory/90 backdrop-blur-md shadow-sm py-4 text-charcoal"
      } ${mobileMenuOpen ? "max-md:!text-ivory" : ""}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 md:px-12 flex items-center justify-between">
        {/* Logo */}
        <Link
          href="/"
          className="relative z-50 inline-flex items-center gap-2.5 font-serif text-xl tracking-widest sm:text-2xl"
        >
          <LogoHeart className="h-8 sm:h-9" />
          JustPrem
        </Link>

        {/* Desktop Navigation */}
        <nav className="hidden md:flex items-center space-x-4 whitespace-nowrap text-sm tracking-wide lg:space-x-8">
          {navLinks.map((link) => (
            <Link
              key={link.name}
              href={link.href}
              className="hover:opacity-70 transition-opacity"
            >
              {link.name}
            </Link>
          ))}
        </nav>

        {/* Icons */}
        <div className="hidden md:flex items-center space-x-4 lg:space-x-6 relative z-50">
          {languages ? (
            <LanguageMenu className="inline-flex min-h-11 cursor-pointer items-center text-sm tracking-wider uppercase hover:opacity-70 transition-opacity" />
          ) : (
            <button className="text-sm tracking-wider uppercase hover:opacity-70 transition-opacity">
              EN
            </button>
          )}
          <Link href="/student" prefetch={false} aria-label="Student sign in and my course" className="inline-flex min-h-11 items-center hover:opacity-70 transition-opacity">
            <User className="w-5 h-5" strokeWidth={1.5} />
          </Link>
          <button 
            onClick={() => setIsCartOpen(true)}
            className="hover:opacity-70 transition-opacity relative"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={1.5} />
            {itemCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-saffron text-ivory text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </button>
        </div>

        {/* Mobile Toggle */}
        <div className="flex md:hidden items-center space-x-4 relative z-50">
          <Link href="/student" prefetch={false} aria-label="Student sign in and my course" className="inline-flex min-h-11 items-center hover:opacity-70 transition-opacity">
            <User className="w-5 h-5" strokeWidth={1.5} />
          </Link>
          <button 
            onClick={() => setIsCartOpen(true)}
            className="hover:opacity-70 transition-opacity relative"
          >
            <ShoppingBag className="w-5 h-5" strokeWidth={1.5} />
            {itemCount > 0 && (
              <span className="absolute -top-2 -right-2 bg-saffron text-ivory text-[10px] w-4 h-4 rounded-full flex items-center justify-center">
                {itemCount}
              </span>
            )}
          </button>
          <button
            type="button"
            aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="inline-flex h-11 w-11 items-center justify-center hover:opacity-70 transition-opacity -mr-2"
          >
            {mobileMenuOpen ? (
              <X className="w-6 h-6" strokeWidth={1.5} />
            ) : (
              <Menu className="w-6 h-6" strokeWidth={1.5} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay. Its height comes from the screen: the blur of the header makes "fixed" measure from the header. */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.4, ease: "easeInOut" }}
            className="absolute inset-x-0 top-0 z-40 flex h-dvh flex-col overflow-y-auto bg-forest px-6 pt-28 text-ivory md:hidden"
          >
            <nav className="flex flex-col space-y-6 text-3xl font-serif">
              {navLinks.map((link) => (
                <Link
                  key={link.name}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="hover:text-saffron transition-colors"
                >
                  {link.name}
                </Link>
              ))}
            </nav>
            <div className="mt-auto pb-12 flex justify-between items-center border-t border-white/10 pt-8">
              {languages ? (
                <LanguageMenu up className="inline-flex min-h-11 cursor-pointer items-center text-sm tracking-wider uppercase hover:text-saffron transition-colors" />
              ) : (
                <button className="text-sm tracking-wider uppercase hover:text-saffron transition-colors">
                  EN / Language
                </button>
              )}
              <div className="flex space-x-4">
                {/* Socials can go here */}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
