import React from "react";

const URL_REGEX = /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi;

export function renderTextWithLinks(text: string): React.ReactNode[] {
  const parts = text.split(URL_REGEX);

  return parts.map((part, index) => {
    if (!part) return null;

    if (URL_REGEX.test(part)) {
      // Remove pontuação comum no final da frase (ex.: "veja https://site.com.")
      const cleanUrl = part.replace(/[.,!?;:)\]]+$/, "");
      const trailing = part.slice(cleanUrl.length);
      const href = cleanUrl.startsWith("http")
        ? cleanUrl
        : `https://${cleanUrl}`;

      // Garante que só protocolos seguros virem link
      if (!/^https?:\/\//i.test(href)) {
        return part;
      }

      return (
        <React.Fragment key={index}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()} // evita abrir o modal do post ao clicar no link
            className="text-light-primary underline break-all hover:opacity-80"
          >
            {cleanUrl}
          </a>
          {trailing}
        </React.Fragment>
      );
    }

    return part;
  });
}