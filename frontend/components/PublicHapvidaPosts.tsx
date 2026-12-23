"use client";

import React, { useEffect, useState } from "react";
import { renderTextWithLinks } from "@/lib/renderTextWithLinks";
import { API_URL } from "@/lib/api";

interface PublicPost {
  id: string;
  author: string;
  verified: boolean;
  verifiedType: string;
  roleLine: string;
  unitLine: string;
  avatarUrl?: string | null;
  initials: string;
  content: string;
  imageUrl?: string | null;
  reactionsCount: number;
  commentsCount: number;
  timestamp: string;
}

export function PublicHapvidaPosts() {
  const [posts, setPosts] = useState<PublicPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;

    fetch(`${API_URL}/posts/public/hapvida`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((data: PublicPost[]) => {
        if (active) setPosts(data);
      })
      .catch(() => {
        if (active) setPosts([]);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-gutter-md animate-pulse">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg space-y-3"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-32 rounded bg-light-surface-container dark:bg-[#272A31]" />
                <div className="h-2.5 w-24 rounded bg-light-surface-container-low dark:bg-[#272A31]/70" />
              </div>
            </div>
            <div className="h-3 w-full rounded bg-light-surface-container dark:bg-[#272A31]" />
            <div className="h-3 w-3/4 rounded bg-light-surface-container dark:bg-[#272A31]" />
          </div>
        ))}
      </div>
    );
  }

  if (posts.length === 0) return null;

  return (
    <div className="flex flex-col gap-gutter-md">
      {posts.map((post) => (
        <article
          key={post.id}
          className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] shadow-sm"
        >
          {/* Cabeçalho (sem link para o perfil) */}
          <div className="p-gutter-md flex items-start gap-3">
            {post.avatarUrl ? (
              <img
                src={post.avatarUrl}
                alt={post.author}
                className="w-11 h-11 rounded-full object-cover border border-light-outline-variant shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-lg shrink-0">
                {post.initials}
              </div>
            )}

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <span className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] truncate">
                  {post.author}
                </span>
                {post.verified && (
                  <span
                    className={`material-symbols-outlined !text-[16px] leading-none shrink-0 ${
                      post.verifiedType === "gold"
                        ? "text-[#D4AF37]"
                        : "text-[#1A73E8]"
                    }`}
                    style={{ fontVariationSettings: "'FILL' 1", fontSize: "16px" }}
                    title="Conta oficial verificada"
                    aria-label="Conta oficial verificada"
                  >
                    verified
                  </span>
                )}
              </div>
              <p className="font-body text-[11px] uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                {post.roleLine} · {post.unitLine}
              </p>
            </div>
          </div>

          {/* Conteúdo */}
          <div className="px-gutter-md pb-gutter-sm">
            <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] whitespace-pre-line text-pretty">
              {renderTextWithLinks(post.content)}
            </p>

            {post.imageUrl && (
              <div className="w-full overflow-hidden rounded-lg bg-light-surface-container">
                <img
                src={post.imageUrl}
                alt="Imagem da postagem"
                className="w-full h-auto max-h-[520px] object-contain mx-auto"
                />
                </div>
            )}
          </div>

          {/* Contagens apenas */}
          <div className="px-gutter-md py-2 flex items-center justify-between text-light-on-surface-variant dark:text-[#C4C5D5] text-[12px]">
            <div className="flex items-center gap-2 tabular-nums">
              <span>
                {post.reactionsCount}{" "}
                {post.reactionsCount === 1 ? "curtida" : "curtidas"}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {post.commentsCount}{" "}
                {post.commentsCount === 1 ? "comentário" : "comentários"}
              </span>
            </div>
            <time className="text-[11px] uppercase tracking-wide tabular-nums">
              {post.timestamp}
            </time>
          </div>

          {/* Ações bloqueadas */}
          <div
            className="mx-gutter-md mb-2 border-t border-light-outline-variant dark:border-[#444653] pt-1 grid grid-cols-3 gap-1"
            title="Faça login para interagir com esta publicação"
          >
            <button
              type="button"
              disabled
              aria-disabled="true"
              className="py-2 rounded-md inline-flex items-center justify-center gap-1.5 font-label text-label-md text-light-on-surface-variant/50 dark:text-[#C4C5D5]/40 cursor-not-allowed select-none"
            >
              <span className="material-symbols-outlined text-[18px]">lock</span>
              <span>Curtir</span>
            </button>

            <button
              type="button"
              disabled
              aria-disabled="true"
              className="py-2 rounded-md inline-flex items-center justify-center gap-1.5 font-label text-label-md text-light-on-surface-variant/50 dark:text-[#C4C5D5]/40 cursor-not-allowed select-none"
            >
              <span className="material-symbols-outlined text-[18px]">lock</span>
              <span>Comentar</span>
            </button>

            <button
              type="button"
              disabled
              aria-disabled="true"
              className="py-2 rounded-md inline-flex items-center justify-center gap-1.5 font-label text-label-md text-light-on-surface-variant/50 dark:text-[#C4C5D5]/40 cursor-not-allowed select-none"
            >
              <span className="material-symbols-outlined text-[18px]">lock</span>
              <span>Compartilhar</span>
            </button>
          </div>
        </article>
      ))}
    </div>
  );
}