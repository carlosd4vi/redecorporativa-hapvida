"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/feed", label: "Home", icon: "home", showChevron: false, disabled: false },
  { href: "/avisos", label: "Avisos", icon: "campaign", showChevron: false, disabled: false },
  {
    href: "/novos-colaboradores",
    label: "Novos Colaboradores",
    icon: "group_add",
    showChevron: false,
    disabled: false,
  },
];

export function HeaderNavMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isHoverCapable = () =>
    typeof window !== "undefined" &&
    window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  const clearCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const handleMouseEnter = () => {
    if (!isHoverCapable()) return;
    clearCloseTimer();
    setOpen(true);
  };

  const handleMouseLeave = () => {
    if (!isHoverCapable()) return;
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      setOpen(false);
    }, 180);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    if (open) {
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      clearCloseTimer();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Abrir menu"
        className="flex items-center justify-center p-2 rounded-md text-white hover:bg-white/15 transition-colors"
      >
        <span className="material-symbols-outlined text-[26px] leading-none">
          menu
        </span>
      </button>

      <div
        onClick={() => setOpen(false)}
        aria-hidden={!open}
        className={`fixed inset-0 z-40 bg-black/35 backdrop-blur-[2px] transition-opacity duration-200 ${
          open
            ? "opacity-100 pointer-events-auto"
            : "opacity-0 pointer-events-none"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Menu Hapvida"
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`fixed inset-y-0 left-0 z-50 w-[78vw] max-w-[320px] bg-white dark:bg-[#1C2026] shadow-2xl flex flex-col transition-transform duration-200 ease-out ${
          open ? "translate-x-0" : "-translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex justify-end px-4 pt-5 pb-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
            className="w-9 h-9 rounded-full border border-[#7E89B4] dark:border-[#6C779E] flex items-center justify-center text-[#0A36A8] dark:text-[#B6C4FF] hover:bg-[#0A36A8]/5 dark:hover:bg-white/10 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        <div className="px-4 pb-6">
          <span className="text-[15px] font-medium tracking-wide text-[#6B7280] dark:text-[#9CA3AF]">
            HAPVIDA
          </span>
        </div>

        <nav className="flex flex-col">
          {NAV_ITEMS.map((item) => {
            if (item.disabled) {
              return (
                <div
                  key={item.href}
                  aria-disabled="true"
                  className="flex items-center justify-between px-4 py-3.5 text-[15px] text-[#9CA3AF] dark:text-[#6B7280] cursor-not-allowed select-none"
                >
                  <span className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[22px]">
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </span>
                  <span className="text-[11px] font-medium uppercase tracking-wide px-2 py-0.5 rounded-full bg-gray-100 dark:bg-[#272A31] text-gray-500 dark:text-[#9CA3AF]">
                    Em breve
                  </span>
                </div>
              );
            }

            const isActive =
              item.href === "/"
                ? pathname === "/"
                : pathname?.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`flex items-center justify-between px-4 py-3.5 text-[15px] transition-colors ${
                  isActive
                    ? "bg-[#0A36A8] text-white font-semibold"
                    : "text-[#4B5563] dark:text-[#D1D5DB] hover:bg-[#F3F4F6] dark:hover:bg-[#272A31]"
                }`}
              >
                <span className="flex items-center gap-3">
                  <span className="material-symbols-outlined text-[22px]">
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </span>

                {item.showChevron && !isActive && (
                  <span className="material-symbols-outlined text-[20px] text-[#6B7280] dark:text-[#9CA3AF]">
                    chevron_right
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </aside>
    </>
  );
}