import React from "react";

export default function ProfileLoadingSkeleton() {
  return (
    <main
      aria-busy="true"
      aria-label="Carregando perfil"
      className="max-w-5xl w-full mx-auto px-gutter-lg py-gutter-lg flex-1 flex flex-col gap-gutter-md animate-pulse"
    >
      {/* Skeleton do Card Superior (Capa + Avatar + Nome + Abas) */}
      <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] shadow-sm overflow-hidden">
        {/* Capa Skeleton */}
        <div className="h-40 sm:h-52 w-full bg-light-surface-container dark:bg-[#272A31]" />

        <div className="px-gutter-lg pb-gutter-md">
          {/* Avatar + Botão */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-16 mb-4">
            <div className="w-24 h-24 sm:w-32 sm:h-32 rounded-full bg-light-surface-container-high dark:bg-[#31353C] border-4 border-light-surface-container-lowest dark:border-[#1C2026]" />
            <div className="h-9 w-32 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
          </div>

          {/* Nome, Cargo e Seguidores */}
          <div className="flex flex-col gap-2.5">
            <div className="h-6 w-64 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
            <div className="h-4 w-48 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
            <div className="flex items-center gap-4 mt-1">
              <div className="h-4 w-24 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
              <div className="h-4 w-24 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
            </div>
          </div>
        </div>

        {/* Abas Skeleton */}
        <div className="px-gutter-lg py-3.5 border-t border-light-outline-variant dark:border-[#444653] flex items-center gap-6">
          <div className="h-4 w-14 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
          <div className="h-4 w-20 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
          <div className="h-4 w-14 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
        </div>
      </section>

      {/* Skeleton dos Blocos de Informação */}
      <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-4">
        <div className="h-5 w-28 rounded-md bg-light-surface-container dark:bg-[#272A31]" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-12 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/60" />
          <div className="h-12 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/60" />
          <div className="md:col-span-2 h-12 rounded-md bg-light-surface-container-low dark:bg-[#272A31]/60" />
        </div>
      </section>
    </main>
  );
}