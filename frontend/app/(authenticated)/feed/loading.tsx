import React from "react";

export function PostCardSkeleton() {
  return (
    <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-gutter-md animate-pulse">
      {/* Cabeçalho do Post */}
      <div className="flex items-center gap-gutter-md">
        <div className="w-12 h-12 rounded-full bg-light-surface-container dark:bg-[#272A31] shrink-0" />
        <div className="flex-1 flex flex-col gap-2">
          <div className="h-4 w-44 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
          <div className="h-3 w-64 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/70" />
        </div>
      </div>

      {/* Corpo do Post */}
      <div className="flex flex-col gap-2">
        <div className="h-3.5 w-full rounded-md bg-light-surface-container dark:bg-[#272A31]" />
        <div className="h-3.5 w-11/12 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
        <div className="h-3.5 w-3/5 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
      </div>

      {/* Barra de Métricas e Ações */}
      <div className="pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60 grid grid-cols-3 gap-2">
        <div className="h-8 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/70" />
        <div className="h-8 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/70" />
        <div className="h-8 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/70" />
      </div>
    </div>
  );
}

export default function FeedLoadingSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Carregando feed"
      className="flex flex-col gap-gutter-md"
    >
      {/* Skeleton do Card "Criar Nova Postagem" */}
      <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-gutter-md animate-pulse">
        <div className="flex items-start gap-gutter-md">
          <div className="w-11 h-11 rounded-full bg-light-surface-container dark:bg-[#272A31] shrink-0" />
          <div className="h-20 w-full rounded-md bg-light-surface-container-low dark:bg-[#272A31]/70" />
        </div>
        <div className="pt-gutter-sm border-t border-light-outline-variant/60 dark:border-[#444653]/60 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-8 w-24 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
            <div className="h-8 w-28 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
          </div>
          <div className="h-9 w-28 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
        </div>
      </div>

      {/* 2 Skeletons de Posts */}
      <PostCardSkeleton />
      <PostCardSkeleton />
    </div>
  );
}