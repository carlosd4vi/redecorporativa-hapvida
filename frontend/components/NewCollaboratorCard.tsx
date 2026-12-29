"use client";

import React from "react";
import Link from "next/link";

export interface NewCollaborator {
  id: string;
  username: string;
  full_name: string;
  role_line: string;
  unit_line: string;
  avatar_url?: string | null;
  verified: boolean;
  verified_type: string;
  initials: string;
  joined_at: string;
}

interface NewCollaboratorCardProps {
  collaborator: NewCollaborator;
}

export function NewCollaboratorCard({
  collaborator,
}: NewCollaboratorCardProps) {
  return (
    <article className="rounded-xl bg-white dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] p-5 shadow-sm hover:shadow-md transition-shadow flex flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5 min-w-0">
          {collaborator.avatar_url ? (
            <img
              src={collaborator.avatar_url}
              alt={collaborator.full_name}
              className="w-14 h-14 rounded-full object-cover border border-gray-200 dark:border-[#444653] shrink-0"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[#0A36A8] text-white font-semibold text-lg flex items-center justify-center shrink-0">
              {collaborator.initials}
            </div>
          )}

          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="text-[15px] font-semibold text-gray-900 dark:text-[#E0E2EB] truncate">
                {collaborator.full_name}
              </h2>
              {collaborator.verified && (
                <span
                  className={`material-symbols-outlined !text-[16px] leading-none shrink-0 ${
                    collaborator.verified_type === "gold"
                      ? "text-[#D4AF37]" // Selo dourado (conta oficial)
                      : "text-[#1A73E8]" // Selo azul padrão
                  }`}
                  style={{ fontVariationSettings: "'FILL' 1", fontSize: "16px" }}
                  title={
                    collaborator.verified_type === "gold"
                      ? "Conta oficial verificada"
                      : "Perfil verificado"
                  }
                  aria-label={
                    collaborator.verified_type === "gold"
                      ? "Conta oficial verificada"
                      : "Perfil verificado"
                  }
                >
                  verified
                </span>
              )}
            </div>
            <p className="text-xs text-gray-500 dark:text-[#9CA3AF] truncate">
              @{collaborator.username}
            </p>
            <p className="text-xs font-medium text-[#0A36A8] dark:text-[#B6C4FF] mt-0.5 truncate">
              {collaborator.role_line}
            </p>
          </div>
        </div>

        <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#0A36A8]/10 dark:bg-[#B6C4FF]/15 text-[#0A36A8] dark:text-[#B6C4FF] px-2.5 py-1 text-[11px] font-medium whitespace-nowrap">
          <span className="material-symbols-outlined text-[14px]">
            waving_hand
          </span>
          Novo(a)
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600 dark:text-[#D1D5DB]">
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px] text-gray-400">
            apartment
          </span>
          {collaborator.unit_line}
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="material-symbols-outlined text-[16px] text-gray-400">
            calendar_today
          </span>
          Entrou em {collaborator.joined_at}
        </span>
      </div>

      <div className="pt-2 border-t border-gray-100 dark:border-[#2E323B] flex items-center justify-end">
        <Link
          href={`/profile/${collaborator.username}`}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0A36A8] hover:bg-[#082C8A] text-white text-xs font-medium transition-colors"
        >
          <span>Ver perfil</span>
          <span className="material-symbols-outlined text-[16px]">
            arrow_forward
          </span>
        </Link>
      </div>
    </article>
  );
}