"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MODULES } from "@/lib/registry";

export function SiteNav() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const link = (href: string, label: string, extra?: React.ReactNode) => {
    const active = pathname === href;
    return (
      <Link
        key={href}
        href={href}
        onClick={() => setOpen(false)}
        className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm transition ${
          active ? "bg-white/10 text-foreground" : "text-muted hover:text-foreground"
        }`}
      >
        {extra}
        {label}
      </Link>
    );
  };

  return (
    <>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label="Toggle navigation"
        className="fixed left-3 top-3 z-50 flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-panel text-sm lg:hidden"
      >
        ☰
      </button>

      <nav
        className={`fixed inset-y-0 left-0 z-40 w-60 transform border-r border-line bg-panel/95 backdrop-blur transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col gap-1 overflow-y-auto p-3 pt-4">
          <Link
            href="/"
            onClick={() => setOpen(false)}
            className="mb-2 flex items-center gap-2 px-3 pt-8 lg:pt-0"
          >
            <span className="text-lg" aria-hidden>
              ⬢
            </span>
            <span className="text-sm font-semibold tracking-wide">DOM Explorer</span>
          </Link>

          {link("/", "Lobby")}
          {link("/tour", "Guided Tour")}
          {link("/learn", "Course")}

          <p className="mt-3 px-3 text-[10px] font-semibold uppercase tracking-widest text-muted/70">
            Exhibits
          </p>
          {MODULES.map((m) =>
            link(
              `/modules/${m.slug}`,
              m.title,
              <span
                className="w-5 shrink-0 text-center font-mono text-xs"
                style={{ color: m.accent }}
                aria-hidden
              >
                {m.glyph}
              </span>,
            ),
          )}

          <p className="mt-auto px-3 pt-4 text-[10px] text-muted/60">
            An interactive museum of browser internals.
          </p>
        </div>
      </nav>

      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setOpen(false)}
        />
      )}
    </>
  );
}
