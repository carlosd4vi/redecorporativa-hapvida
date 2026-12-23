import React from "react";
import Image from "next/image";
import Link from "next/link";

export function Header() {
  return (
    <header className="bg-hapvida-blue text-light-on-primary sticky top-0 z-30 shadow-sm">
      <div className="border-b border-light-on-primary/15" />
      <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        <Link
          href="/"
          className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary"
        >
          <Image
            src="/logo.png"
            alt="Hapvida"
            width={184}
            height={41}
            priority
            className="h-9 w-auto object-contain"
          />
        </Link>
      </div>
    </header>
  );
}