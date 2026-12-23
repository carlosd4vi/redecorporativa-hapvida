"use client";

import React, { useEffect, useRef, useState } from "react";

interface NewPostPayload {
  content: string;
  imageUrl?: string;
  imageFile?: File | null;
}

interface CreatePostBoxProps {
  currentUserName?: string;
  currentUserInitials?: string;
  currentUserAvatar?: string;
  onPublish: (payload: NewPostPayload) => void;
}

const QUICK_EMOJIS = [
  "👍",
  "👏",
  "❤️",
  "😂",
  "🎉",
  "🙏",
  "🔥",
];

export function CreatePostBox({
  currentUserName = "Carlos Davi Ribeiro Matias",
  currentUserInitials = "CD",
  currentUserAvatar,
  onPublish,
}: CreatePostBoxProps) {
  const [content, setContent] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedImagePreview, setSelectedImagePreview] = useState("");
  const [selectedImageFile, setSelectedImageFile] = useState<File | null>(null);
  const [imageError, setImageError] = useState("");
  const [showEmojis, setShowEmojis] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const effectiveAvatarUrl = currentUserAvatar || avatarUrl;

  // Sincroniza avatar do usuário caso tenha sido alterado no perfil
  useEffect(() => {
    const savedAvatar = sessionStorage.getItem("user_avatar_url");
    if (savedAvatar) {
      setAvatarUrl(savedAvatar);
    }

    const handleAvatarUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      setAvatarUrl(customEvent.detail || "");
    };

    window.addEventListener("profile-avatar-updated", handleAvatarUpdated);
    return () => {
      window.removeEventListener("profile-avatar-updated", handleAvatarUpdated);
    };
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
    if (!allowedTypes.includes(file.type)) {
      setImageError("Envie uma imagem JPG, PNG, WebP ou GIF.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setImageError("A imagem deve ter no máximo 5 MB.");
      return;
    }

    setImageError("");
    setSelectedImageFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSelectedImagePreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveImage = () => {
    setSelectedImagePreview("");
    setSelectedImageFile(null);
    setImageError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleInsertEmoji = (emoji: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => prev + emoji);
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const updated =
      content.slice(0, start) + emoji + content.slice(end);

    setContent(updated);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextCursor = start + emoji.length;
      textarea.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = content.trim();
    if (!trimmed && !selectedImagePreview) return;

    onPublish({
      content: trimmed,
      imageUrl: selectedImagePreview || undefined,
      imageFile: selectedImageFile,
    });

    setContent("");
    handleRemoveImage();
    setShowEmojis(false);
  };

  const canSubmit = content.trim().length > 0 || Boolean(selectedImagePreview);

  return (
    <section
      aria-label="Criar publicação"
      className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
        {/* Linha Superior: Avatar + Campo de Texto */}
        <div className="flex items-start gap-3">
          {effectiveAvatarUrl ? (
            <img
              src={effectiveAvatarUrl}
              alt={currentUserName}
              className="w-10 h-10 rounded-full object-cover shrink-0 border border-light-outline-variant dark:border-[#444653]"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
              {currentUserInitials}
            </div>
          )}

          <div className="flex-1 min-w-0">
            <textarea
              ref={textareaRef}
              rows={3}
              maxLength={280}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Compartilhe uma atualização, conquista ou novidade com a equipe..."
              className="w-full resize-none rounded-xl bg-light-surface-container-low dark:bg-[#272A31] border border-transparent focus:border-light-outline-variant dark:focus:border-[#444653] px-3.5 py-2.5 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] placeholder:text-light-on-surface-variant dark:placeholder:text-[#C4C5D5] focus:outline-none transition-colors"
            />
          </div>
        </div>
        <span className={`text-[11px] tabular-nums ${content.length >= 260 ? "text-red-500" : "text-light-on-surface-variant"}`}>
          {content.length}/280
          </span>

        {/* Pré-visualização da Foto Anexada */}
        {selectedImagePreview && (
          <div className="relative rounded-xl overflow-hidden border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31]">
            <img
              src={selectedImagePreview}
              alt="Pré-visualização da imagem anexada"
              className="w-full max-h-80 object-cover"
            />
            <button
              type="button"
              onClick={handleRemoveImage}
              aria-label="Remover foto anexada"
              title="Remover foto"
              className="absolute top-2.5 right-2.5 p-1.5 rounded-full bg-black/65 text-white hover:bg-black/80 transition-colors"
            >
              <span className="material-symbols-outlined text-[18px]">
                close
              </span>
            </button>
          </div>
        )}

        {imageError && (
          <p className="font-body text-label-md text-red-600 dark:text-red-400">
            {imageError}
          </p>
        )}

        {/* Painel Rápido de Emojis */}
        {showEmojis && (
          <div className="p-2 rounded-xl bg-light-surface-container-low dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] flex items-center gap-1 flex-wrap">
            {QUICK_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => handleInsertEmoji(emoji)}
                className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-[#31353C] flex items-center justify-center text-lg transition-transform hover:scale-110"
              >
                {emoji}
              </button>
            ))}
          </div>
        )}

        {/* Rodapé: Apenas Anexar Foto + Emojis à esquerda e Publicar à direita */}
        <div className="pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleImageChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
            >
              <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-[#B6C4FF]">
                image
              </span>
              <span>Foto</span>
            </button>

            <button
              type="button"
              onClick={() => setShowEmojis((prev) => !prev)}
              aria-expanded={showEmojis}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full font-label text-label-md transition-colors ${
                showEmojis
                  ? "bg-light-primary-container text-light-on-primary-container"
                  : "text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              }`}
            >
              <span className="material-symbols-outlined text-[20px] text-amber-500">
                mood
              </span>
              <span>Emoji</span>
            </button>
          </div>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <span>Publicar</span>
            <span className="material-symbols-outlined text-[18px]">send</span>
          </button>
        </div>
      </form>
    </section>
  );
}