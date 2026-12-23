"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { API_URL, fetchCurrentUser } from "@/lib/api";
import { AuthenticatedHeader } from "@/components/AuthenticatedHeader";
import ChatSocketBridge from "@/components/ChatSocketBridge";
import {
  DirectChatWidget,
  ChatContact,
} from "@/components/DirectChatWidget";
import type { ChatWsEvent } from "@/lib/chat-types";

const STATUS_STYLES: Record<string, { dot: string; text: string }> = {
  Disponível: { dot: "bg-emerald-500", text: "text-emerald-600 dark:text-emerald-400" },
  Ocupado: { dot: "bg-red-500", text: "text-red-600 dark:text-red-400" },
  Ausente: { dot: "bg-amber-400", text: "text-amber-600 dark:text-amber-400" },
  Férias: { dot: "bg-sky-400", text: "text-sky-600 dark:text-sky-400" },
};

function ModalScrollLock() {
  const searchParams = useSearchParams();
  const hasOpenPostModal = Boolean(
    searchParams.get("postId") && searchParams.get("tab")
  );

  useEffect(() => {
    if (hasOpenPostModal) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }

    return () => {
      document.body.style.overflow = "";
    };
  }, [hasOpenPostModal]);

  return null;
}

export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<ChatContact[]>([]);
  const [isLoadingChat, setIsLoadingChat] = useState(true);
  const [activeContact, setActiveContact] = useState<ChatContact | null>(null);

  const fetchOnlineUsers = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/chat/online`, {
        credentials: "include",
        cache: "no-store",
      });
      if (!res.ok) return;
      const data: ChatContact[] = await res.json();
      setOnlineUsers(data);
    } catch {
      // falha silenciosa ao carregar usuários online
    } finally {
      setIsLoadingChat(false);
    }
  }, []);

  // 1. Valida sessão antes de renderizar qualquer coisa
  useEffect(() => {
    let active = true;

    fetchCurrentUser()
      .then((user) => {
        if (!active) return;

        if (!user) {
          router.replace("/");
          return;
        }

        setIsAuthorized(true);
      })
      .catch(() => {
        if (active) router.replace("/");
      });

    return () => {
      active = false;
    };
  }, [router]);

  // 2. Só busca usuários online e escuta presença depois de autorizado
  useEffect(() => {
    if (isAuthorized !== true) return;

    fetchOnlineUsers();

    const onChatEvent = (e: Event) => {
      const detail = (e as CustomEvent<ChatWsEvent>).detail;
      if (detail.type === "presence") {
        fetchOnlineUsers();
      }
    };

    window.addEventListener("hapvida:chat-event", onChatEvent);
    return () => {
      window.removeEventListener("hapvida:chat-event", onChatEvent);
    };
  }, [isAuthorized, fetchOnlineUsers]);

  const handleOpenChat = (user: ChatContact) => {
    setActiveContact({
      id: user.username || user.id,
      name: user.name,
      username: user.username || user.id,
      role: user.role,
      initials: user.initials,
      avatarUrl: user.avatarUrl,
      online: true,
    });
  };

  useEffect(() => {
    const handleExternalOpenChat = (event: Event) => {
      const customEvent = event as CustomEvent<ChatContact>;
      if (customEvent.detail) {
        setActiveContact(customEvent.detail);
      }
    };

    window.addEventListener("open-direct-chat", handleExternalOpenChat);
    return () => {
      window.removeEventListener("open-direct-chat", handleExternalOpenChat);
    };
  }, []);

  // 3. Trava a renderização (Header, Feed, Chat e WebSocket) até confirmar login
  if (isAuthorized !== true) {
    return null;
  }

  return (
    <div className="min-h-screen flex flex-col bg-light-surface dark:bg-[#12151A]">
      <Suspense fallback={null}>
        <ModalScrollLock />
      </Suspense>

      <AuthenticatedHeader />

      <main className="max-w-7xl w-full mx-auto px-gutter-lg py-gutter-lg flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* Coluna Principal (Feed / Perfil) */}
          <div className="lg:col-span-8 flex flex-col gap-gutter-md">
            <Suspense fallback={null}>{children}</Suspense>
          </div>

          {/* Coluna Lateral Persistente: Chat / Quem está online */}
          <aside
            aria-label="Colaboradores online"
            className="hidden lg:block lg:col-span-4 lg:sticky lg:top-24"
          >
            <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-[#444653] pb-gutter-sm">
                <h2 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] flex items-center gap-gutter-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                  <span>Quem está online</span>
                </h2>
                {isLoadingChat ? (
                  <div className="h-5 w-7 rounded-full bg-light-surface-container dark:bg-[#272A31] animate-pulse" />
                ) : (
                  <span className="font-label text-label-md px-2 py-0.5 rounded-full bg-light-primary text-light-on-primary tabular-nums">
                    {onlineUsers.length}
                  </span>
                )}
              </div>

              {isLoadingChat ? (
                <ul aria-busy="true" className="flex flex-col gap-gutter-sm animate-pulse">
                  {Array.from({ length: 3 }).map((_, idx) => (
                    <li
                      key={idx}
                      className="flex items-center justify-between gap-gutter-sm p-1.5"
                    >
                      <div className="flex items-center gap-gutter-sm flex-1">
                        <div className="w-9 h-9 rounded-full bg-light-surface-container dark:bg-[#272A31] shrink-0" />
                        <div className="flex-1 flex flex-col gap-1.5">
                          <div className="h-3.5 w-32 rounded bg-light-surface-container dark:bg-[#272A31]" />
                          <div className="h-3 w-24 rounded bg-light-surface-container-low dark:bg-[#272A31]/70" />
                        </div>
                      </div>
                      <div className="w-7 h-7 rounded-full bg-light-surface-container-low dark:bg-[#272A31]/70 shrink-0" />
                    </li>
                  ))}
                </ul>
              ) : onlineUsers.length === 0 ? (
                <p className="py-4 text-center font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Nenhum outro colaborador online no momento.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm">
                  {onlineUsers.map((user) => {
                    const username = user.username || user.id;
const status = user.presenceStatus || "Disponível";
const style = STATUS_STYLES[status] || STATUS_STYLES["Disponível"];
const canMessage = status === "Disponível";

return (
  <li
    key={username}
    className="flex items-center justify-between gap-gutter-sm p-1.5 rounded-md hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
  >
    <Link
      href={`/profile/${username}`}
      className="flex items-center gap-gutter-sm min-w-0 flex-1"
    >
      <div className="relative shrink-0">
        {user.avatarUrl ? (
          <img
            src={user.avatarUrl}
            alt={user.name}
            className="w-9 h-9 rounded-full object-cover"
          />
        ) : (
          <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
            {user.initials}
          </div>
        )}
        <span
          className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#1C2026] ${style.dot}`}
          title={status}
        />
      </div>

      <div className="min-w-0">
        <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] truncate hover:underline">
          {user.name}
        </p>
        <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
          <span className={`font-medium ${style.text}`}>{status}</span>
          {" · "}
          {user.role}
        </p>
      </div>
    </Link>

    <button
      type="button"
      onClick={() => canMessage && handleOpenChat(user)}
      disabled={!canMessage}
      aria-label={
        canMessage
          ? `Enviar mensagem para ${user.name}`
          : `${user.name} está ${status} (mensagens bloqueadas)`
      }
      title={
        canMessage
          ? `Conversar com ${user.name}`
          : `Indisponível para mensagens (${status})`
      }
      className={`p-1.5 rounded-full shrink-0 transition-colors ${
        canMessage
          ? "text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-primary-container hover:text-light-primary"
          : "text-light-on-surface-variant/40 dark:text-[#C4C5D5]/40 cursor-not-allowed"
      }`}
    >
      <span className="material-symbols-outlined text-[18px]">
        {canMessage ? "chat_bubble" : "chat_bubble_off"}
      </span>
    </button>
  </li>
);
                  })}
                </ul>
              )}
            </div>
          </aside>
        </div>
      </main>

      {/* Conexão WebSocket única + Janela Flutuante de Conversa */}
      <ChatSocketBridge />
      <DirectChatWidget
        contact={activeContact}
        onClose={() => setActiveContact(null)}
      />
    </div>
  );
}