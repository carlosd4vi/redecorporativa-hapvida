"use client";

import React from "react";

export interface AvisoItem {
  id: string;
  author: string;
  authorUsername: string;
  verified: boolean;
  verifiedType: string;
  roleLine: string;
  unitLine: string;
  initials: string;
  avatarUrl?: string | null;
  content: string;
  imageUrl?: string | null;
  timestamp: string;
  isOwnAviso?: boolean;
}

interface AvisoCardProps {
  aviso: AvisoItem;
  canDelete?: boolean;
  onDelete?: (avisoId: string) => void;
}

export function AvisoCard({ aviso, canDelete = false, onDelete }: AvisoCardProps) {
  return (
    <article className="rounded-xl bg-white dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {aviso.avatarUrl ? (
            <img
              src={aviso.avatarUrl}
              alt={aviso.author}
              className="w-11 h-11 rounded-full object-cover border border-gray-200 dark:border-[#444653] shrink-0"
            />
          ) : (
            <div className="w-11 h-11 rounded-full bg-[#0A36A8] text-white font-semibold text-sm flex items-center justify-center shrink-0">
              {aviso.initials}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold text-gray-900 dark:text-[#E0E2EB] truncate">
                {aviso.author}
              </span>
              {aviso.verified && (
                <span
                  className={`material-symbols-outlined !text-[16px] leading-none shrink-0 ${
                    aviso.verifiedType === "gold"
                      ? "text-[#D4AF37]"
                      : "text-[#1A73E8]"
                  }`}
                  style={{ fontVariationSettings: "'FILL' 1", fontSize: "16px" }}
                  title={
                    aviso.verifiedType === "gold"
                      ? "Conta oficial verificada"
                      : "Perfil verificado"
                  }
                >
                  verified
                </span>
              )}
            </div>
            <p className="text-[11px] uppercase tracking-wide text-gray-500 dark:text-[#9CA3AF] truncate">
              {aviso.roleLine} · {aviso.timestamp}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#0A36A8]/10 dark:bg-[#B6C4FF]/15 text-[#0A36A8] dark:text-[#B6C4FF] px-2.5 py-0.5 text-[11px] font-medium">
            <span className="material-symbols-outlined text-[13px]">campaign</span>
            Aviso
          </span>

          {canDelete && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(aviso.id)}
              title="Excluir aviso"
              aria-label="Excluir aviso"
              className="p-1.5 rounded-full text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
            </button>
          )}
        </div>
      </div>

      {aviso.content && (
        <p className="text-sm text-gray-800 dark:text-[#E0E2EB] whitespace-pre-line leading-relaxed">
          {aviso.content}
        </p>
      )}

      {aviso.imageUrl && (
        <div className="overflow-hidden rounded-lg border border-gray-200 dark:border-[#444653]">
          <img
            src={aviso.imageUrl}
            alt="Imagem do aviso"
            className="w-full max-h-[420px] object-cover"
          />
        </div>
      )}
    </article>
  );
}