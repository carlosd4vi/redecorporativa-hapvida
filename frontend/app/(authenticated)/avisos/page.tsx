"use client";

import React, { useEffect, useRef, useState } from "react";
import { API_URL, AuthenticatedUser, fetchCurrentUser } from "@/lib/api";
import { AvisoCard, AvisoItem } from "@/components/AvisoCard";

const AVISO_EMOJIS = ["🚨", "⚠️", "📢", "📌", "ℹ️", "✅", "❌"];

export default function AvisosPage() {
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [avisos, setAvisos] = useState<AvisoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [content, setContent] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const canPublish = currentUser?.username?.toLowerCase() === "hapvida";

  useEffect(() => {
    let active = true;

    const loadData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [user, res] = await Promise.all([
          fetchCurrentUser(),
          fetch(`${API_URL}/avisos`, {
            method: "GET",
            credentials: "include",
            cache: "no-store",
          }),
        ]);

        if (!active) return;
        if (user) setCurrentUser(user);

        if (!res.ok) {
          throw new Error("Não foi possível carregar os avisos.");
        }

        const data: AvisoItem[] = await res.json();
        setAvisos(data);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Erro ao carregar avisos."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if ((!trimmed && !selectedFile) || !canPublish) return;

    setIsPublishing(true);
    setPublishError("");

    try {
      const formData = new FormData();
      formData.append("content", trimmed);
      if (selectedFile) {
        formData.append("file", selectedFile);
      }

      const res = await fetch(`${API_URL}/avisos`, {
        method: "POST",
        credentials: "include",
        body: formData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        setPublishError(
          typeof errData?.detail === "string"
            ? errData.detail
            : "Não foi possível publicar o aviso."
        );
        return;
      }

      const created: AvisoItem = await res.json();
      setAvisos((prev) => [created, ...prev]);
      setContent("");
      setSelectedFile(null);
      setShowEmojiPicker(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch {
      setPublishError("Erro de conexão ao publicar aviso.");
    } finally {
      setIsPublishing(false);
    }
  };

  const handleAvisoUpdated = (updated: AvisoItem) => {
    setAvisos((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleDeleteAviso = async (avisoId: string) => {
    try {
      const res = await fetch(`${API_URL}/avisos/${avisoId}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (res.ok) {
        setAvisos((prev) => prev.filter((item) => item.id !== avisoId));
      }
    } catch {
      // mantém o item se falhar
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => (prev + emoji).slice(0, 500));
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const nextValue = (
      content.slice(0, start) +
      emoji +
      content.slice(end)
    ).slice(0, 500);

    setContent(nextValue);

    requestAnimationFrame(() => {
      textarea.focus();
      const cursor = Math.min(start + emoji.length, nextValue.length);
      textarea.setSelectionRange(cursor, cursor);
    });
  };

  return (
    <main className="w-full max-w-4xl mx-auto px-4 py-6 flex flex-col gap-5">
      <header className="flex items-center gap-3">
        <div className="w-11 h-11 rounded-lg bg-[#0A36A8]/10 dark:bg-[#B6C4FF]/15 text-[#0A36A8] dark:text-[#B6C4FF] flex items-center justify-center shrink-0">
          <span className="material-symbols-outlined text-[24px]">campaign</span>
        </div>
        <div>
          <h1 className="text-xl font-semibold text-gray-900 dark:text-[#E0E2EB]">
            Avisos
          </h1>
          <p className="text-sm text-gray-600 dark:text-[#9CA3AF]">
            Comunicados oficiais publicados exclusivamente pela conta @hapvida.
          </p>
        </div>
      </header>

      {canPublish && (
        <form
          onSubmit={handlePublish}
          className="rounded-xl bg-white dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] p-5 shadow-sm flex flex-col gap-3.5"
        >
          <textarea
            ref={textareaRef}
            rows={4}
            maxLength={500}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="Escreva um novo aviso oficial para todos os colaboradores..."
            className="w-full resize-none rounded-lg border border-gray-200 dark:border-[#444653] bg-gray-50 dark:bg-[#272A31] px-3.5 py-2.5 text-sm text-gray-900 dark:text-[#E0E2EB] placeholder:text-gray-500 focus:border-[#0A36A8] focus:outline-none"
          />

          {/* Painel de emojis */}
          {showEmojiPicker && (
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-gray-200 dark:border-[#444653] bg-gray-50 dark:bg-[#272A31] p-2.5">
              {AVISO_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => handleInsertEmoji(emoji)}
                  className="w-10 h-10 rounded-md hover:bg-gray-200/80 dark:hover:bg-[#3A3E47] flex items-center justify-center text-2xl transition-colors"
                  title={`Inserir ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {selectedFile && (
            <p className="text-xs text-gray-600 dark:text-[#9CA3AF] truncate">
              Imagem selecionada: {selectedFile.name}
            </p>
          )}

          {publishError && (
            <p className="text-xs text-red-600 dark:text-red-400">
              {publishError}
            </p>
          )}

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border border-gray-200 dark:border-[#444653] text-xs text-gray-700 dark:text-[#D1D5DB] hover:bg-gray-50 dark:hover:bg-[#272A31] transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  image
                </span>
                <span>{selectedFile ? "Trocar imagem" : "Adicionar imagem"}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowEmojiPicker((prev) => !prev)}
                aria-expanded={showEmojiPicker}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full border text-xs transition-colors ${
                  showEmojiPicker
                    ? "border-[#0A36A8] bg-[#0A36A8]/10 text-[#0A36A8] dark:border-[#B6C4FF] dark:bg-[#B6C4FF]/15 dark:text-[#B6C4FF]"
                    : "border-gray-200 dark:border-[#444653] text-gray-700 dark:text-[#D1D5DB] hover:bg-gray-50 dark:hover:bg-[#272A31]"
                }`}
              >
                <span className="material-symbols-outlined text-[18px]">
                  mood
                </span>
                <span>Emojis</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={isPublishing || (!content.trim() && !selectedFile)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#0A36A8] hover:bg-[#082C8A] text-white text-xs font-medium disabled:opacity-50 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">send</span>
              <span>{isPublishing ? "Publicando..." : "Publicar aviso"}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex flex-col gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-32 rounded-xl bg-gray-100 dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] animate-pulse"
            />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-xl bg-white dark:bg-[#1C2026] border border-red-200 dark:border-red-900/50 p-6 text-center">
          <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
        </div>
      ) : avisos.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#1C2026] border border-gray-200 dark:border-[#444653] p-8 text-center">
          <p className="text-sm text-gray-600 dark:text-[#9CA3AF]">
            Nenhum aviso publicado no momento.
          </p>
        </div>
      ) : (
        <section className="flex flex-col gap-4">
          {avisos.map((aviso) => (
            <AvisoCard
              key={aviso.id}
              aviso={aviso}
              canDelete={canPublish}
              onDelete={handleDeleteAviso}
              onUpdated={handleAvisoUpdated}
            />
          ))}
        </section>
      )}
    </main>
  );
}