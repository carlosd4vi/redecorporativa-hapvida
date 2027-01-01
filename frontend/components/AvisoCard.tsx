"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";

export interface AvisoViewUser {
  id: string;
  name: string;
  username: string;
  role: string;
  initials: string;
  avatarUrl?: string | null;
  verified: boolean;
  verifiedType: string;
  viewedAt: string;
}

export interface AvisoLikeUser {
  id: string;
  name: string;
  username: string;
  role: string;
  initials: string;
  avatarUrl?: string | null;
  verified: boolean;
  verifiedType: string;
}

export interface AvisoComment {
  id: string;
  author: string;
  authorUsername: string;
  verified: boolean;
  verifiedType: string;
  roleLine: string;
  initials: string;
  avatarUrl?: string | null;
  text: string;
  time: string;
  canDelete: boolean;
}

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
  likesCount: number;
  isLiked: boolean;
  commentsCount: number;
  viewsCount: number;
  likesList: AvisoLikeUser[];
  viewsList: AvisoViewUser[];
  comments: AvisoComment[];
}

interface AvisoCardProps {
  aviso: AvisoItem;
  canDelete?: boolean;
  onDelete?: (avisoId: string) => void;
  onUpdated?: (updated: AvisoItem) => void;
}

type ModalTab = "comments" | "likes" | "views" | null;

const URL_REGEX = /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi;
const QUICK_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉", "🙏", "😍", "🔥"];

function renderTextWithLinks(text: string): React.ReactNode[] {
  const parts = text.split(URL_REGEX);

  return parts.map((part, index) => {
    if (!part) return null;

    if (/^(https?:\/\/|www\.)/i.test(part)) {
      const cleanUrl = part.replace(/[.,!?;:)\]]+$/, "");
      const trailing = part.slice(cleanUrl.length);
      const href = cleanUrl.startsWith("http")
        ? cleanUrl
        : `https://${cleanUrl}`;

      if (!/^https?:\/\//i.test(href)) return part;

      return (
        <React.Fragment key={index}>
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="text-light-primary dark:text-[#B6C4FF] underline break-all hover:opacity-80"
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

export function AvisoCard({
  aviso,
  canDelete = false,
  onDelete,
  onUpdated,
}: AvisoCardProps) {
  const cardRef = useRef<HTMLElement | null>(null);
  const viewSentRef = useRef(false);

  const [viewsCount, setViewsCount] = useState(aviso.viewsCount);
  const [viewsList, setViewsList] = useState<AvisoViewUser[]>(
    aviso.viewsList ?? []
  );
  const [modalTab, setModalTab] = useState<ModalTab>(null);
  const [modalCommentText, setModalCommentText] = useState("");
  const [showModalEmojis, setShowModalEmojis] = useState(false);
  const [isLiking, setIsLiking] = useState(false);
  const [isCommenting, setIsCommenting] = useState(false);
  const [confirmDeleteAviso, setConfirmDeleteAviso] = useState(false);
  const [isDeletingAviso, setIsDeletingAviso] = useState(false);
  const [previewImage, setPreviewImage] = useState<{
    src: string;
    alt: string;
  } | null>(null);

  const authorProfileUrl = `/profile/${aviso.authorUsername}`;

  useEffect(() => {
    setViewsCount(aviso.viewsCount);
    setViewsList(aviso.viewsList ?? []);
  }, [aviso.viewsCount, aviso.viewsList]);

  // Trava scroll e fecha com ESC nos modais
  useEffect(() => {
    if (!modalTab && !confirmDeleteAviso && !previewImage) return;

    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (previewImage) setPreviewImage(null);
        else if (confirmDeleteAviso && !isDeletingAviso) setConfirmDeleteAviso(false);
        else setModalTab(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [modalTab, confirmDeleteAviso, isDeletingAviso, previewImage]);
  
  useEffect(() => {
    const el = cardRef.current;
    if (!el || viewSentRef.current) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const sendView = () => {
      if (viewSentRef.current) return;
      viewSentRef.current = true;
      observer.disconnect();

      fetch(`${API_URL}/avisos/${aviso.id}/view`, {
        method: "POST",
        credentials: "include",
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data.viewsCount === "number") {
            setViewsCount(data.viewsCount);
          }
          if (data && Array.isArray(data.viewsList)) {
            setViewsList(data.viewsList);
          }
        })
        .catch(() => {});
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || viewSentRef.current) return;

        // Se o aviso for mais alto que a tela, aceita se pelo menos 30% dele estiver visível
        const isTallCard = entry.boundingClientRect.height > window.innerHeight * 0.8;
        const isEnoughVisible = isTallCard
          ? entry.isIntersecting && entry.intersectionRatio >= 0.3
          : entry.isIntersecting && entry.intersectionRatio >= 0.6;

        if (isEnoughVisible) {
          if (!timer) {
            timer = setTimeout(() => {
              if (document.visibilityState === "visible") {
                sendView();
              }
            }, 2000);
          }
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: [0.3, 0.6] }
    );

    observer.observe(el);

    return () => {
      if (timer) clearTimeout(timer);
      observer.disconnect();
    };
  }, [aviso.id]);

  const handleToggleLike = async () => {
    if (isLiking) return;
    setIsLiking(true);

    const prevAviso = aviso;
    const nextLiked = !aviso.isLiked;
    const nextCount = nextLiked
      ? aviso.likesCount + 1
      : Math.max(0, aviso.likesCount - 1);

    onUpdated?.({
      ...aviso,
      isLiked: nextLiked,
      likesCount: nextCount,
    });

    try {
      const res = await fetch(`${API_URL}/avisos/${aviso.id}/like`, {
        method: "POST",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Erro ao curtir");

      const updated: AvisoItem = await res.json();
      onUpdated?.(updated);
    } catch {
      onUpdated?.(prevAviso);
    } finally {
      setIsLiking(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = modalCommentText.trim();
    if (!trimmed || isCommenting) return;

    setIsCommenting(true);
    try {
      const res = await fetch(`${API_URL}/avisos/${aviso.id}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ text: trimmed }),
      });

      if (res.ok) {
        const updated: AvisoItem = await res.json();
        onUpdated?.(updated);
        setModalCommentText("");
        setShowModalEmojis(false);
      }
    } finally {
      setIsCommenting(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await fetch(
      `${API_URL}/avisos/${aviso.id}/comments/${commentId}`,
      {
        method: "DELETE",
        credentials: "include",
      }
    );
    if (res.ok) {
      const updated: AvisoItem = await res.json();
      onUpdated?.(updated);
    }
  };

  const handleConfirmDeleteAviso = async () => {
    if (!onDelete || isDeletingAviso) return;
    setIsDeletingAviso(true);
    try {
      await onDelete(aviso.id);
      setConfirmDeleteAviso(false);
    } finally {
      setIsDeletingAviso(false);
    }
  };

  return (
    <>
      <article
        ref={cardRef}
        className="w-full bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] shadow-sm"
      >
        {/* 1. Cabeçalho (mesmo padrão do PostCard) */}
        <div className="p-gutter-lg pb-gutter-md flex items-start justify-between gap-gutter-sm">
          <div className="flex items-start gap-gutter-md min-w-0">
            <Link
              href={authorProfileUrl}
              className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {aviso.avatarUrl ? (
                <img
                  src={aviso.avatarUrl}
                  alt={aviso.author}
                  className="w-12 h-12 rounded-full object-cover border border-light-outline-variant hover:opacity-90 transition-opacity"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-title-md hover:opacity-90 transition-opacity">
                  {aviso.initials}
                </div>
              )}
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <Link
                  href={authorProfileUrl}
                  className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate"
                >
                  {aviso.author}
                </Link>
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
                    aria-label={
                      aviso.verifiedType === "gold"
                        ? "Conta oficial verificada"
                        : "Perfil verificado"
                    }
                  >
                    verified
                  </span>
                )}
              </div>

              <p className="font-body text-[11px] leading-4 uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                {aviso.roleLine}
              </p>
              <p className="font-body text-[11px] leading-4 uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                {aviso.unitLine}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 rounded-full bg-light-primary-container/50 dark:bg-[#B6C4FF]/15 text-light-primary dark:text-[#B6C4FF] px-2.5 py-0.5 font-label text-[11px]">
              <span className="material-symbols-outlined text-[14px]">
                campaign
              </span>
              Aviso
            </span>

            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => setConfirmDeleteAviso(true)}
                title="Excluir aviso"
                aria-label="Excluir aviso"
                className="p-1.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
              >
                <span className="material-symbols-outlined text-[20px]">
                  delete
                </span>
              </button>
            )}
          </div>
        </div>

        {/* 2. Conteúdo do Aviso */}
        <div className="px-gutter-lg pb-gutter-md">
          {aviso.content && (
            <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] whitespace-pre-line text-pretty break-words">
              {renderTextWithLinks(aviso.content)}
            </p>
          )}

          {aviso.imageUrl && (
            <div className="w-full overflow-hidden rounded-lg bg-light-surface-container mt-2">
              <img
                src={aviso.imageUrl}
                alt="Imagem do aviso"
                onClick={() =>
                  setPreviewImage({
                    src: aviso.imageUrl!,
                    alt: "Imagem do aviso",
                  })
                }
                className="w-full h-auto max-h-[520px] object-contain mx-auto cursor-zoom-in hover:opacity-95 transition-opacity"
              />
            </div>
          )}
        </div>

        {/* 3. Barra de Métricas (igual ao PostCard + olho de visualizações) */}
        <div className="px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm text-light-on-surface-variant dark:text-[#C4C5D5]">
          <div className="flex items-center gap-2">
            {aviso.likesCount === 0 ? (
              <button
                type="button"
                onClick={handleToggleLike}
                className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:text-light-primary dark:hover:text-[#B6C4FF] hover:underline focus-visible:outline-none"
              >
                Seja o Primeiro a Curtir
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setModalTab("likes")}
                className="inline-flex items-center gap-1.5 hover:underline focus-visible:outline-none"
                title="Ver quem curtiu"
              >
                <span className="w-5 h-5 rounded-full bg-blue-100 ring-1 ring-white dark:ring-[#1C2026] flex items-center justify-center text-[11px]">
                  👍
                </span>
                <span className="font-body text-label-md tabular-nums">
                  {aviso.likesCount}
                </span>
              </button>
            )}

            <span aria-hidden="true">·</span>

            <button
              type="button"
              onClick={() => setModalTab("comments")}
              className="font-body text-[11px] uppercase tracking-wide tabular-nums hover:underline focus-visible:outline-none"
            >
              {aviso.commentsCount}{" "}
              {aviso.commentsCount === 1 ? "COMENTÁRIO" : "COMENTÁRIOS"}
            </button>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setModalTab("views")}
              title={`Ver quem visualizou (${viewsCount})`}
              className="inline-flex items-center gap-1 font-body text-[11px] tabular-nums hover:underline hover:text-light-on-surface dark:hover:text-[#E0E2EB] focus-visible:outline-none"
            >
              <span className="material-symbols-outlined text-[16px]">
                visibility
              </span>
              {viewsCount}
            </button>

            <time className="font-body text-[11px] uppercase tracking-wide tabular-nums">
              {aviso.timestamp}
            </time>
          </div>
        </div>

        {/* 4. Barra de Ações (somente Curtir com joinha e Comentar) */}
        <div className="mx-gutter-lg border-t border-light-outline-variant dark:border-[#444653] py-1 grid grid-cols-2 gap-1 mb-1">
          <button
            type="button"
            disabled={isLiking}
            onClick={handleToggleLike}
            aria-pressed={aviso.isLiked}
            className={`w-full py-2 rounded-md inline-flex items-center justify-center gap-2 font-label text-label-lg transition-colors select-none ${
              aviso.isLiked
                ? "text-light-primary dark:text-[#B6C4FF] bg-light-primary-container/30"
                : "text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
            }`}
          >
            <span
              className="material-symbols-outlined text-[20px]"
              style={
                aviso.isLiked ? { fontVariationSettings: "'FILL' 1" } : undefined
              }
            >
              thumb_up
            </span>
            <span>{aviso.isLiked ? "Curtido" : "Curtir"}</span>
          </button>

          <button
            type="button"
            onClick={() => setModalTab("comments")}
            className="w-full py-2 rounded-md inline-flex items-center justify-center gap-2 font-label text-label-lg text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">
              chat_bubble_outline
            </span>
            <span>Comentar</span>
          </button>
        </div>
      </article>

      {/* MODAL: Comentários e Curtidas (mesmo estilo do PostCard) */}
      {modalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes do aviso"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setModalTab(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho com Abas */}
            {/* Cabeçalho com Abas */}
            <div className="px-gutter-lg pt-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 sm:gap-4 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setModalTab("comments")}
                  className={`pb-3 font-label text-label-lg border-b-2 whitespace-nowrap transition-colors ${
                    modalTab === "comments"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                  }`}
                >
                  Comentários ({aviso.commentsCount})
                </button>

                <button
                  type="button"
                  onClick={() => setModalTab("likes")}
                  className={`pb-3 font-label text-label-lg border-b-2 whitespace-nowrap transition-colors ${
                    modalTab === "likes"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                  }`}
                >
                  Curtidas ({aviso.likesCount})
                </button>

                <button
                  type="button"
                  onClick={() => setModalTab("views")}
                  className={`pb-3 font-label text-label-lg border-b-2 whitespace-nowrap transition-colors ${
                    modalTab === "views"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                  }`}
                >
                  Visualizações ({viewsCount})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setModalTab(null)}
                aria-label="Fechar modal"
                className="p-1.5 mb-2 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Corpo do Modal */}
            <div className="flex-1 overflow-y-auto p-gutter-lg">
             {modalTab === "comments" ? (
                <div className="flex flex-col gap-gutter-md">
                  {aviso.comments.length === 0 ? (
                    <p className="text-center font-body text-body-md text-light-on-surface-variant py-6">
                      Nenhum comentário ainda. Seja o primeiro a comentar!
                    </p>
                  ) : (
                    aviso.comments.map((c) => {
                      const commentAuthorUrl = `/profile/${c.authorUsername}`;
                      return (
                        <div key={c.id} className="flex items-start gap-2.5">
                          <Link
                            href={commentAuthorUrl}
                            onClick={() => setModalTab(null)}
                            className="shrink-0 mt-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
                          >
                            {c.avatarUrl ? (
                              <img
                                src={c.avatarUrl}
                                alt={c.author}
                                className="w-8 h-8 rounded-full object-cover border border-light-outline-variant hover:opacity-90 transition-opacity"
                              />
                            ) : (
                              <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-[11px] hover:opacity-90 transition-opacity">
                                {c.initials}
                              </div>
                            )}
                          </Link>

                          <div className="flex-1 min-w-0">
                            <div className="rounded-2xl bg-light-surface-container-low dark:bg-[#272A31] px-3.5 py-2">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-1">
                                    <Link
                                      href={commentAuthorUrl}
                                      onClick={() => setModalTab(null)}
                                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:underline"
                                    >
                                      {c.author}
                                    </Link>
                                    {c.verified && (
                                      <span
                                        className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
                                          c.verifiedType === "gold"
                                            ? "text-[#D4AF37]"
                                            : "text-[#1A73E8]"
                                        }`}
                                        style={{
                                          fontVariationSettings: "'FILL' 1",
                                          fontSize: "14px",
                                        }}
                                        title={
                                          c.verifiedType === "gold"
                                            ? "Conta oficial verificada"
                                            : "Perfil verificado"
                                        }
                                      >
                                        verified
                                      </span>
                                    )}
                                  </div>
                                  <p className="font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                                    {c.roleLine}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  <span className="font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                                    {c.time}
                                  </span>

                                  {c.canDelete && (
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteComment(c.id)}
                                      title="Excluir comentário"
                                      aria-label="Excluir comentário"
                                      className="p-0.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:text-red-600 hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                                    >
                                      <span className="material-symbols-outlined text-[16px] block">
                                        delete
                                      </span>
                                    </button>
                                  )}
                                </div>
                              </div>

                              <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                                {renderTextWithLinks(c.text)}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : modalTab === "likes" ? (
                <div className="flex flex-col gap-gutter-sm">
                  {aviso.likesList.length === 0 ? (
                    <p className="text-center font-body text-body-md text-light-on-surface-variant py-6">
                      Nenhuma curtida registrada ainda.
                    </p>
                  ) : (
                    aviso.likesList.map((item) => (
                      <Link
                        key={item.id}
                        href={`/profile/${item.username}`}
                        onClick={() => setModalTab(null)}
                        className="flex items-center justify-between gap-3 py-1.5 rounded-lg px-2 -mx-2 hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="relative shrink-0">
                            {item.avatarUrl ? (
                              <img
                                src={item.avatarUrl}
                                alt={item.name}
                                className="w-10 h-10 rounded-full object-cover border border-light-outline-variant"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
                                {item.initials}
                              </div>
                            )}
                            <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#1C2026] shadow-xs flex items-center justify-center text-xs">
                              👍
                            </span>
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1 min-w-0">
                              <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate">
                                {item.name}
                              </p>
                              {item.verified && (
                                <span
                                  className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
                                    item.verifiedType === "gold"
                                      ? "text-[#D4AF37]"
                                      : "text-[#1A73E8]"
                                  }`}
                                  style={{
                                    fontVariationSettings: "'FILL' 1",
                                    fontSize: "14px",
                                  }}
                                  title={
                                    item.verifiedType === "gold"
                                      ? "Conta oficial verificada"
                                      : "Perfil verificado"
                                  }
                                >
                                  verified
                                </span>
                              )}
                            </div>
                            <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                              {item.role}
                            </p>
                          </div>
                        </div>
                      </Link>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {viewsList.length === 0 ? (
                    <p className="text-center font-body text-body-md text-light-on-surface-variant py-6">
                      Nenhuma visualização registrada ainda.
                    </p>
                  ) : (
                    viewsList.map((item) => (
                      <Link
                        key={item.id}
                        href={`/profile/${item.username}`}
                        onClick={() => setModalTab(null)}
                        className="flex items-center justify-between gap-3 py-1.5 rounded-lg px-2 -mx-2 hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {item.avatarUrl ? (
                            <img
                              src={item.avatarUrl}
                              alt={item.name}
                              className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
                              {item.initials}
                            </div>
                          )}

                          <div className="min-w-0">
                            <div className="flex items-center gap-1 min-w-0">
                              <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate">
                                {item.name}
                              </p>
                              {item.verified && (
                                <span
                                  className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
                                    item.verifiedType === "gold"
                                      ? "text-[#D4AF37]"
                                      : "text-[#1A73E8]"
                                  }`}
                                  style={{
                                    fontVariationSettings: "'FILL' 1",
                                    fontSize: "14px",
                                  }}
                                  title={
                                    item.verifiedType === "gold"
                                      ? "Conta oficial verificada"
                                      : "Perfil verificado"
                                  }
                                >
                                  verified
                                </span>
                              )}
                            </div>
                            <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                              {item.role}
                            </p>
                          </div>
                        </div>

                        <span className="font-body text-[11px] uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] shrink-0">
                          {item.viewedAt}
                        </span>
                      </Link>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Rodapé do Modal (apenas na aba Comentários, com emojis) */}
            {modalTab === "comments" && (
              <div className="relative border-t border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026]">
                {showModalEmojis && (
                  <div className="px-gutter-md pt-2 pb-1 flex items-center gap-1.5 flex-wrap border-b border-light-outline-variant/50 dark:border-[#444653]/50">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() =>
                          setModalCommentText((prev) =>
                            (prev + emoji).slice(0, 280)
                          )
                        }
                        className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-[#272A31] flex items-center justify-center text-lg transition-transform hover:scale-110"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={handleAddComment}
                  className="p-gutter-md flex items-center gap-2.5"
                >
                  <div className="relative flex-1 flex items-center">
                    <input
                      type="text"
                      autoFocus
                      value={modalCommentText}
                      maxLength={280}
                      onChange={(e) => setModalCommentText(e.target.value)}
                      placeholder="Adicione um comentário..."
                      className="w-full rounded-full bg-light-surface-container-low dark:bg-[#272A31] pl-4 pr-10 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowModalEmojis((prev) => !prev)}
                      aria-label="Inserir emoji"
                      title="Inserir emoji"
                      className="absolute right-2 p-1 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        mood
                      </span>
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={isCommenting || !modalCommentText.trim()}
                    className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50"
                  >
                    {isCommenting ? "Enviando..." : "Enviar"}
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Confirmação de exclusão do aviso */}
      {confirmDeleteAviso && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => !isDeletingAviso && setConfirmDeleteAviso(false)}
        >
          <div
            className="w-full max-w-sm rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl p-gutter-lg flex flex-col gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[22px]">
                  delete
                </span>
              </div>
              <div>
                <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                  Excluir aviso?
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] mt-1">
                  Essa ação não pode ser desfeita. O aviso, as curtidas e os
                  comentários serão removidos.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeletingAviso}
                onClick={() => setConfirmDeleteAviso(false)}
                className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingAviso}
                onClick={handleConfirmDeleteAviso}
                className="px-5 py-2 rounded-full bg-red-600 text-white font-label text-label-md hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {isDeletingAviso ? "Excluindo..." : "Excluir"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Preview da imagem em tela cheia */}
      {previewImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Visualizar imagem"
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xs"
          onClick={() => setPreviewImage(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewImage(null)}
            aria-label="Fechar visualização"
            className="absolute top-4 right-4 p-2 rounded-full bg-black/50 text-white hover:bg-black/70 transition-colors"
          >
            <span className="material-symbols-outlined text-[24px] block">
              close
            </span>
          </button>

          <img
            src={previewImage.src}
            alt={previewImage.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-[95vw] max-h-[90vh] w-auto h-auto object-contain rounded-lg shadow-2xl"
          />
        </div>
      )}
    </>
  );
}