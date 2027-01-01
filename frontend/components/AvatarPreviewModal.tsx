"use client";

import React, { useEffect } from "react";

interface AvatarPreviewModalProps {
  src: string | null | undefined;
  alt: string;
  onClose: () => void;
}

export function AvatarPreviewModal({
  src,
  alt,
  onClose,
}: AvatarPreviewModalProps) {
  useEffect(() => {
    if (!src) return;

    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de perfil de ${alt}`}
      className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Fechar visualização"
        className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
      >
        <span className="material-symbols-outlined text-[24px] block">
          close
        </span>
      </button>

      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        className="w-72 h-72 sm:w-96 sm:h-96 max-w-[90vw] max-h-[85vh] object-cover rounded-full shadow-2xl border-2 border-white/20"
      />
    </div>
  );
}