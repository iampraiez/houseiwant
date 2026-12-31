"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Logo } from "@/components/ui/logo";
import { LiquidMetalButton } from "@/components/ui/liquid-metal-button";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useHouseIWant } from "@/lib/store/houseiwant-store";

const LINKS = [
  { label: "Buy", href: "#buy" },
  { label: "Rent", href: "#rent" },
  { label: "Sell", href: "#sell" },
  { label: "How it Works", href: "#how-it-works" },
  { label: "Pricing", href: "#pricing" },
];

export function Navbar() {
  const { hydrated, isAuthenticated, user } = useHouseIWant();
  const [open, setOpen] = useState(false);
  const [atTop, setAtTop] = useState(true);
  const workspaceHref = user.isAdmin ? "/admin" : "/dashboard";
  const workspaceLabel = user.isAdmin ? "Admin Console" : "Dashboard";

  useEffect(() => {
    const syncScroll = () => setAtTop(window.scrollY <= 12);
    syncScroll();
    window.addEventListener("scroll", syncScroll, { passive: true });
    return () => window.removeEventListener("scroll", syncScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 768 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <>
      <div
        aria-hidden
        className={`pointer-events-none fixed inset-x-0 top-0 z-40 h-28 bg-gradient-to-b from-background via-background/90 to-transparent transition-opacity duration-300 sm:hidden ${
          atTop ? "opacity-100" : "opacity-0"
        }`}
      />
      <header className="absolute inset-x-0 top-0 z-50">
        <nav
          aria-label="Primary"
          className="relative mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8 md:h-[72px]"
        >
          <a href="#top" aria-label="HOUSEIWANT home" className="rounded-md">
            <Logo />
          </a>

          <ul className="hidden items-center gap-8 md:flex lg:gap-10">
            {LINKS.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  className="link-fill text-sm font-medium"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          <div className="flex items-center gap-3 sm:gap-4">
            {hydrated && isAuthenticated ? (
              <Link
                href={workspaceHref}
                className="inline-flex items-center gap-2 rounded-full bg-white/90 py-1 pl-1.5 pr-3.5 text-xs font-medium text-foreground shadow-sm ring-1 ring-black/[0.08] transition-colors hover:bg-[#EAF4FF] hover:text-[#1f74d1]"
              >
                <UserAvatar
                  name={user.name}
                  avatarUrl={user.avatarUrl}
                  isPlus={!user.isAdmin && user.subscription?.plan === "plus"}
                  size="sm"
                />
                <span>{workspaceLabel} →</span>
              </Link>
            ) : (
              <>
                <Link
                  href="/login"
                  className="link-fill text-sm font-medium"
                >
                  Log in
                </Link>
                <LiquidMetalButton href="/signup" size="sm" className="hidden md:inline-flex">
                  Get Started
                </LiquidMetalButton>
              </>
            )}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              className="-mr-2 flex h-10 w-10 items-center justify-center rounded-full text-foreground md:hidden"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.5}
                strokeLinecap="round"
                aria-hidden
              >
                {open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 9h16M4 15h16" />}
              </svg>
            </button>
          </div>
        </nav>
      </header>
      <AnimatePresence>
        {open && (
          <div className="fixed inset-0 z-[60] md:hidden">
            <motion.button
              type="button"
              aria-label="Close menu"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => setOpen(false)}
              className="absolute inset-0 h-full w-full bg-foreground/30 backdrop-blur-[2px]"
            />
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 z-[1] h-28 bg-gradient-to-b from-background via-background/90 to-transparent"
            />
            <motion.aside
              id="mobile-menu"
              role="dialog"
              aria-modal="true"
              aria-label="Mobile navigation"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
              className="absolute right-3 top-3 bottom-auto z-[2] flex max-h-[calc(100dvh-1.5rem)] w-[min(85vw,22rem)] flex-col overflow-y-auto rounded-2xl border border-border bg-background px-5 py-4 shadow-2xl"
            >
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-medium uppercase tracking-[0.2em] text-muted-foreground">
                  Menu
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close menu"
                  className="-mr-1.5 flex h-9 w-9 items-center justify-center rounded-full text-foreground/70 transition-colors hover:bg-muted hover:text-foreground"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={1.75}
                    strokeLinecap="round"
                    aria-hidden
                  >
                    <path d="M6 6l12 12M18 6 6 18" />
                  </svg>
                </button>
              </div>
              <ul className="flex flex-col">
                {LINKS.map((link) => (
                  <li key={link.href} className="border-b border-border">
                    <a
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="block py-3 text-xl tracking-tight text-foreground/80 transition-colors hover:text-foreground"
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
              <div className="mt-4">
                <LiquidMetalButton
                  href={hydrated && isAuthenticated ? workspaceHref : "/signup"}
                  size="sm"
                  fullWidth
                  onClick={() => setOpen(false)}
                >
                  {hydrated && isAuthenticated ? `Open ${workspaceLabel}` : "Get Started"}
                </LiquidMetalButton>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
