"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/api";
import { sendChatWsPayload } from "@/components/ChatSocketBridge";
import type {
  ChatMessage as ApiChatMessage,
  ChatWsEvent,
} from "@/lib/chat-types";

export interface ChatContact {
  id: string;
  name: string;
  username?: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  online: boolean;
  presenceStatus?: string;
}

export interface ChatMessage {
  id: string;
  senderId: "me" | string;
  text: string;
  timestamp: string;
  isRead?: boolean;
}

interface DirectChatWidgetProps {
  contact: ChatContact | null;
  messages?: ChatMessage[];
  onSendMessage?: (contactId: string, text: string) => void;
  onClose: () => void;
}

const PRESENCE_DOT: Record<string, string> = {
  Disponível: "bg-emerald-400",
  Ocupado: "bg-red-500",
  Ausente: "bg-amber-400",
  Férias: "bg-sky-400",
};

const QUICK_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉", "🙏", "😍", "🔥"];

function toProfileUsername(name: string, explicitUsername?: string): string {
  if (explicitUsername) return explicitUsername;
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/^(dr\.?|dra\.?)\s+/i, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ".");
}

function mapApiMessage(m: ApiChatMessage): ChatMessage {
  return {
    id: m.id,
    senderId: m.isOwnMessage ? "me" : m.senderUsername,
    text: m.content,
    timestamp: m.timestamp,
    isRead: m.isRead,
  };
}

export function DirectChatWidget({
  contact,
  onSendMessage,
  onClose,
}: DirectChatWidgetProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [presenceStatus, setPresenceStatus] = useState<string>("Disponível");
  const [isLoading, setIsLoading] = useState(false);
  const [messageText, setMessageText] = useState("");
  const [showEmojis, setShowEmojis] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isOnline, setIsOnline] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const targetUsername = contact
    ? toProfileUsername(contact.name, contact.username)
    : "";

  // Rola para a última mensagem sempre que abrir ou receber uma nova
  useEffect(() => {
    if (!isMinimized && contact) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isMinimized, contact]);

  // Reabre e reseta o status ao trocar de contato (o fetch abaixo confirma)
  useEffect(() => {
    if (contact) {
      setIsMinimized(false);
      setShowEmojis(false);
      setIsOnline(false);
    }
  }, [contact?.id]);

  // Confirma status real online e presenceStatus no backend
  useEffect(() => {
    if (!targetUsername) return;
    let cancelled = false;

    fetch(`${API_URL}/chat/status/${encodeURIComponent(targetUsername)}`, {
      credentials: "include",
      cache: "no-store",
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data || cancelled) return;
        setIsOnline(Boolean(data.isOnline));
        if (data.presenceStatus) setPresenceStatus(data.presenceStatus);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [targetUsername]);

  // 1. Carrega o histórico real no FastAPI ao abrir a conversa
  useEffect(() => {
    if (!targetUsername) {
      setMessages([]);
      return;
    }

    let cancelled = false;

    const loadHistory = async () => {
      setIsLoading(true);
      try {
        const res = await fetch(
          `${API_URL}/chat/messages/${encodeURIComponent(targetUsername)}`,
          { credentials: "include" }
        );
        if (!res.ok || cancelled) return;

        const data: ApiChatMessage[] = await res.json();
        if (cancelled) return;

        setMessages(data.map(mapApiMessage));
        window.dispatchEvent(new Event("hapvida:chat-read"));
      } catch {
        // falha silenciosa ao carregar histórico
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    loadHistory();
    return () => {
      cancelled = true;
    };
  }, [targetUsername]);

  // 2. Escuta mensagens, confirmações de leitura e presença via WebSocket
  useEffect(() => {
    if (!targetUsername) return;

    const onChatEvent = (e: Event) => {
      const detail = (e as CustomEvent<ChatWsEvent>).detail;

      if (detail.type === "message") {
        const msg = detail.message;
        const belongsHere =
          msg.senderUsername === targetUsername ||
          msg.receiverUsername === targetUsername;
        if (!belongsHere) return;

        const mapped = mapApiMessage(msg);
        setMessages((prev) =>
          prev.some((m) => m.id === mapped.id) ? prev : [...prev, mapped]
        );

        if (!msg.isOwnMessage && !isMinimized) {
          sendChatWsPayload({ action: "read", username: targetUsername });
          window.dispatchEvent(new Event("hapvida:chat-read"));
        }
      } else if (
        detail.type === "read_receipt" &&
        detail.by === targetUsername
      ) {
        setMessages((prev) =>
          prev.map((m) => (m.senderId === "me" ? { ...m, isRead: true } : m))
        );
      } else if (
        detail.type === "presence" &&
        detail.username === targetUsername
      ) {
        setIsOnline(detail.isOnline);
        if (detail.presenceStatus) setPresenceStatus(detail.presenceStatus);
      }
    };

    window.addEventListener("hapvida:chat-event", onChatEvent);
    return () => window.removeEventListener("hapvida:chat-event", onChatEvent);
  }, [targetUsername, isMinimized]);

  const canSendMessage = presenceStatus === "Disponível";
  if (!contact) return null;

  const profileUrl = `/profile/${targetUsername}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = messageText.trim();
    if (!trimmed || !targetUsername || !canSendMessage) return;

    setMessageText("");
    setShowEmojis(false);

    const sentViaWs = sendChatWsPayload({
      action: "send",
      to: targetUsername,
      content: trimmed,
    });

    if (!sentViaWs) {
      try {
        const res = await fetch(`${API_URL}/chat/messages`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            receiver_username: targetUsername,
            content: trimmed,
          }),
        });
        if (res.ok) {
          const created: ApiChatMessage = await res.json();
          const mapped = mapApiMessage(created);
          setMessages((prev) =>
            prev.some((m) => m.id === mapped.id) ? prev : [...prev, mapped]
          );
        }
      } catch {
        // falha silenciosa no envio fallback
      }
    }

    onSendMessage?.(contact.id, trimmed);
  };

  return (
    <aside
      aria-label={`Conversa com ${contact.name}`}
      className="fixed bottom-0 right-4 sm:right-6 z-40 w-[calc(100vw-2rem)] sm:w-88 rounded-t-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-b-0 border-light-outline-variant dark:border-[#444653] shadow-xl flex flex-col overflow-hidden"
    >
      {/* Cabeçalho da Conversa */}
      <div className="px-3.5 py-2.5 bg-hapvida-blue text-light-on-primary flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <Link
            href={profileUrl}
            className="relative shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary"
          >
            {contact.avatarUrl ? (
              <img
                src={contact.avatarUrl}
                alt={contact.name}
                className="w-9 h-9 rounded-full object-cover border border-white/30"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center font-label text-label-md border border-white/30">
                {contact.initials}
              </div>
            )}
            <span
              className={`absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-hapvida-blue ${
                isOnline
                  ? PRESENCE_DOT[presenceStatus] || "bg-emerald-400"
                  : "bg-slate-400"
              }`}
            />
          </Link>

          <div className="min-w-0">
            <Link
              href={profileUrl}
              className="block font-title text-label-lg text-light-on-primary hover:underline truncate"
            >
              {contact.name}
            </Link>
            <p className="font-body text-[11px] text-light-on-primary/80 truncate">
              {isOnline ? presenceStatus : `Offline · ${contact.role}`}
            </p>
          </div>
        </div>

        {/* Botões Minimizar e Fechar */}
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMinimized((prev) => !prev)}
            aria-label={isMinimized ? "Expandir conversa" : "Minimizar conversa"}
            title={isMinimized ? "Expandir" : "Minimizar"}
            className="p-1 rounded-full text-light-on-primary/90 hover:bg-white/15 transition-colors"
          >
            <span className="material-symbols-outlined text-[19px]">
              {isMinimized ? "expand_less" : "remove"}
            </span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar conversa"
            title="Fechar"
            className="p-1 rounded-full text-light-on-primary/90 hover:bg-white/15 transition-colors"
          >
            <span className="material-symbols-outlined text-[19px]">close</span>
          </button>
        </div>
      </div>

      {/* Corpo da Conversa + Input (escondidos quando minimizado) */}
      {!isMinimized && (
        <>
          <div className="h-72 overflow-y-auto p-3.5 flex flex-col gap-2.5 bg-light-surface-container-low/40 dark:bg-[#14171C]">
            {isLoading ? (
              <div className="my-auto text-center px-4">
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Carregando mensagens...
                </p>
              </div>
            ) : messages.length === 0 ? (
              <div className="my-auto text-center px-4">
                <p className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]">
                  Inicie uma conversa com {contact.name}
                </p>
                <p className="font-body text-[12px] text-light-on-surface-variant dark:text-[#C4C5D5] mt-1">
                  {contact.role}
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === "me";
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col max-w-[82%] ${
                      isMine ? "self-end items-end" : "self-start items-start"
                    }`}
                  >
                    <div
                      className={`px-3.5 py-2 rounded-2xl font-body text-body-md whitespace-pre-line break-words ${
                        isMine
                          ? "bg-light-primary text-light-on-primary rounded-br-xs"
                          : "bg-light-surface-container-lowest dark:bg-[#272A31] text-light-on-surface dark:text-[#E0E2EB] border border-light-outline-variant dark:border-[#444653] rounded-bl-xs"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="font-body text-[10px] text-light-on-surface-variant dark:text-[#C4C5D5] mt-0.5 px-1 tabular-nums flex items-center gap-1">
                      <span>{msg.timestamp}</span>
                      {isMine && (
                        <span
                          aria-label={msg.isRead ? "Lida" : "Enviada"}
                          className={`material-symbols-outlined text-[13px] ${
                            msg.isRead
                              ? "text-sky-500"
                              : "text-light-on-surface-variant/70 dark:text-[#C4C5D5]/70"
                          }`}
                        >
                          {msg.isRead ? "done_all" : "done"}
                        </span>
                      )}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          <div className="px-2.5 py-2 border-t border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026]">
            {!canSendMessage ? (
              <p className="text-center font-body text-[12px] text-light-on-surface-variant dark:text-[#C4C5D5] py-1">
                {contact.name} está <strong>{presenceStatus}</strong> e não está
                recebendo mensagens no momento.
              </p>
            ) : (
              <>
                {showEmojis && (
                  <div className="mb-2 p-1.5 rounded-xl bg-light-surface-container-low dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] flex items-center gap-1 flex-wrap">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setMessageText((prev) => prev + emoji)}
                        className="w-7 h-7 rounded-full hover:bg-light-surface-container dark:hover:bg-[#31353C] flex items-center justify-center text-base transition-transform hover:scale-110"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="flex items-center">
                  <div className="relative flex-1 flex items-center">
                    <input
                      type="text"
                      maxLength={280}
                      value={messageText}
                      onChange={(e) => setMessageText(e.target.value)}
                      placeholder="Escreva uma mensagem..."
                      className="w-full rounded-full bg-light-surface-container-low dark:bg-[#272A31] border border-transparent focus:border-light-outline-variant dark:focus:border-[#444653] pl-3.5 pr-16 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] placeholder:text-light-on-surface-variant dark:placeholder:text-[#C4C5D5] focus:outline-none transition-colors"
                    />

                    <div className="absolute right-2 flex items-center gap-0.5">
                      <button
                        type="button"
                        onClick={() => setShowEmojis((prev) => !prev)}
                        aria-label="Inserir emoji"
                        title="Inserir emoji"
                        className="p-1 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          mood
                        </span>
                      </button>

                      {messageText.trim().length > 0 && (
                        <button
                          type="submit"
                          aria-label="Enviar mensagem"
                          className="p-1 rounded-full text-light-primary dark:text-[#B6C4FF] hover:bg-light-primary-container/50 transition-colors"
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            send
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              </>
            )}
          </div>
        </>
      )}
    </aside>
  );
}