"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";

const FOOTER_LINKS = [
  { label: "Trabalhe Conosco", href: "https://hapvidandi.gupy.io", external: true },
  { label: "Nossas Unidades", href: "https://www2.hapvida.com.br/unidades", external: false },
  { label: "Canal de Denúncias", href: "https://www.contatoseguro.com.br/hapvida", external: false },
  { label: "Política de Qualidade", href: "https://www2.hapvida.com.br/noticias/politica-da-qualidade", external: false },
];

export function Footer() {
  const [year, setYear] = useState(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  return (
    <footer className="bg-hapvida-blue text-light-on-primary mt-section shadow-sm">
      <div className="border-b border-light-on-primary/15" />

      <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-lg flex flex-col lg:flex-row items-center justify-between gap-gutter-md">
        {/* Logo */}
        <Link
          href="/"
          className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary shrink-0"
        >
          <Image
            src="/logo.png"
            alt="Hapvida"
            width={184}
            height={41}
            className="h-9 w-auto object-contain"
          />
        </Link>

        {/* Links de Navegação */}
        <nav aria-label="Links institucionais">
          <ul className="flex flex-wrap items-center justify-center gap-x-gutter-lg gap-y-gutter-sm">
            {FOOTER_LINKS.map((link) => (
              <li key={link.label}>
                {link.external ? (
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-label text-label-lg text-light-on-primary/90 hover:text-light-on-primary hover:underline underline-offset-4 transition-colors"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    href={link.href}
                    className="font-label text-label-lg text-light-on-primary/90 hover:text-light-on-primary hover:underline underline-offset-4 transition-colors"
                  >
                    {link.label}
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </nav>

        {/* Copyright */}
        <p className="font-body text-body-md text-light-on-primary/80 text-center lg:text-right shrink-0">
          © {year} Todos os direitos reservados
        </p>
      </div>
    </footer>
  );
}