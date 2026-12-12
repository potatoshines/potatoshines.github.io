"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { nav } from "@/content/site";
import { ThemeToggle } from "./theme-toggle";
import { Wordmark } from "./wordmark";

/**
 * Fixed, transparent top bar. Content dissolves under it through a blurred,
 * masked layer, so there is no visible edge. Tabs brighten for the current
 * page; on Home they also follow the section in view (sections that teaser a
 * tab carry `data-nav="/experience"` etc).
 */
export function SiteHeader() {
  const pathname = usePathname();
  const spied = useSectionSpy(pathname === "/");
  const active = pathname === "/" ? spied : `/${pathname.split("/")[1]}`;

  return (
    <header className="fixed inset-x-0 top-0 z-40">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-36 backdrop-blur-md sm:h-28 [mask-image:linear-gradient(to_bottom,black_45%,transparent)]"
        style={{
          background: "linear-gradient(to bottom, color-mix(in srgb, var(--bg) 78%, transparent), transparent)",
        }}
      />
      <nav
        aria-label="Main"
        className="relative mx-auto flex max-w-3xl flex-wrap items-center gap-x-4 gap-y-2 px-5 py-5 sm:flex-nowrap sm:gap-8 sm:px-8"
      >
        <span className="mr-auto">
          <Wordmark />
        </span>
        {/* On phones the tabs get their own row under the wordmark, so all four fit */}
        <div className="order-last flex w-full gap-6 sm:order-none sm:w-auto sm:gap-8">
          {nav.map(({ href, label }) => {
            const on = active === href;
            return (
              <Link
                key={href}
                href={href}
                aria-current={on ? "page" : undefined}
                className={`text-[0.9375rem] font-medium transition-colors duration-300 hover:text-text ${
                  on ? "text-text" : "text-muted"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </div>
        <ThemeToggle />
      </nav>
    </header>
  );
}

function useSectionSpy(enabled: boolean) {
  const [active, setActive] = useState("/");
  useEffect(() => {
    if (!enabled) return;
    const sections = [...document.querySelectorAll<HTMLElement>("[data-nav]")];
    const visible = new Map<Element, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) visible.set(e.target, e.isIntersecting);
        const hit = sections.findLast((s) => visible.get(s));
        setActive(hit?.dataset.nav ?? "/");
      },
      // A section counts once it reaches the middle band of the screen.
      { rootMargin: "-45% 0px -45% 0px" },
    );
    sections.forEach((s) => io.observe(s));
    return () => {
      io.disconnect();
      setActive("/");
    };
  }, [enabled]);
  return active;
}
