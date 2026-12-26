"use client";

import React, { useEffect, useState } from "react";
import { API_URL } from "@/lib/api";

export type ReportTargetType = "post" | "comment" | "user";

type ReportReason =
  | "spam"
  | "assedio_ofensa"
  | "conteudo_inadequado"
  | "desinformacao"
  | "outro";

const REPORT_REASONS: { value: ReportReason; label: string }[] = [
  { value: "spam", label: "Spam ou conteúdo repetitivo" },
  { value: "assedio_ofensa", label: "Assédio, ofensa ou linguagem inadequada" },
  { value: "conteudo_inadequado", label: "Conteúdo impróprio" },
  { value: "desinformacao", label: "Informação falsa ou enganosa" },
  { value: "outro", label: "Outro motivo" },
];

const TARGET_LABEL: Record<ReportTargetType, string> = {
  post: "publicação",
  comment: "comentário",
  user: "perfil",
};

interface ReportModalProps {
  isOpen: boolean;
  targetType: ReportTargetType;
  targetId: string;
  onClose: () => void;
}

export function ReportModal({
  isOpen,
  targetType,
  targetId,
  onClose,
}: ReportModalProps) {
  const [reason, setReason] = useState<ReportReason>("conteudo_inadequado");
  const [details, setDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    setReason("conteudo_inadequado");
    setDetails("");
    setError("");
    setSuccess(false);

    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const res = await fetch(`${API_URL}/reports`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          target_type: targetType,
          target_id: targetId,
          reason,
          details: details.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(
          typeof data?.detail === "string"
            ? data.detail
            : "Não foi possível enviar a denúncia."
        );
        return;
      }

      setSuccess(true);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
      onClick={() => !isSubmitting && onClose()}
    >
      <div
        className="w-full max-w-md rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2
            id="report-modal-title"
            className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px] text-red-500">
              flag
            </span>
            <span>Denunciar {TARGET_LABEL[targetType]}</span>
          </h2>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-1 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {success ? (
          <div className="flex flex-col items-center text-center gap-3 py-4">
            <span className="material-symbols-outlined text-[40px] text-emerald-500">
              check_circle
            </span>
            <p className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
              Denúncia registrada
            </p>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
              Sua sinalização foi enviada de forma confidencial para análise.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-2 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg"
            >
              Fechar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
            <fieldset className="flex flex-col gap-2">
              <legend className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] mb-1">
                Selecione o motivo
              </legend>
              {REPORT_REASONS.map((item) => (
                <label
                  key={item.value}
                  className="flex items-center gap-2.5 p-2 rounded-md border border-light-outline-variant/70 dark:border-[#444653] hover:bg-light-surface-container-low dark:hover:bg-[#272A31] cursor-pointer"
                >
                  <input
                    type="radio"
                    name="report-reason"
                    value={item.value}
                    checked={reason === item.value}
                    onChange={() => setReason(item.value)}
                    className="accent-red-500"
                  />
                  <span className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB]">
                    {item.label}
                  </span>
                </label>
              ))}
            </fieldset>

            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]">
                Detalhes adicionais (opcional)
              </span>
              <textarea
                rows={3}
                maxLength={50}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Descreva brevemente o ocorrido..."
                className="w-full resize-none rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-red-500 focus:outline-none"
              />
            </label>

            {error && (
              <p
                role="alert"
                className="font-body text-label-md text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-md px-3 py-2"
              >
                {error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isSubmitting}
                onClick={onClose}
                className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-5 py-2 rounded-full bg-red-600 text-white font-label text-label-lg hover:bg-red-700 disabled:opacity-60 transition-colors"
              >
                {isSubmitting ? "Enviando..." : "Enviar denúncia"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}