"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { API_URL, AuthenticatedUser, fetchCurrentUser } from "@/lib/api";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChatContact } from "@/components/DirectChatWidget";
import { HeaderNavMenu } from "@/components/HeaderNavMenu";
import type { ChatWsEvent, ConversationSummary } from "@/lib/chat-types";

type UserStatus = "Disponível" | "Ocupado" | "Ausente" | "Férias";
type NotificationType = "reaction" | "comment" | "share" | "reply" | "follow";

interface HeaderChatPreview {
  username: string;
  name: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  online: boolean;
  lastMessage: string;
  timestamp: string;
  unread: boolean;
  unreadCount: number;
}

interface HeaderNotification {
  id: string;
  type: NotificationType;
  actorName: string;
  actorUsername: string;
  actorInitials: string;
  actorAvatarUrl?: string | null;
  message: string;
  time: string;
  isRead: boolean;
  postId?: string | null;
  targetTab: string;
}

const STATUS_COLORS: Record<UserStatus, string> = {
  Disponível: "bg-emerald-500",
  Ocupado: "bg-red-500",
  Ausente: "bg-amber-400",
  Férias: "bg-sky-400",
};

export function AuthenticatedHeader() {
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [messagesOpen, setMessagesOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [recentChats, setRecentChats] = useState<HeaderChatPreview[]>([]);
  const [notifications, setNotifications] = useState<HeaderNotification[]>([]);

  const [status, setStatus] = useState<UserStatus>("Disponível");
  const [darkMode, setDarkMode] = useState(false);
  const [avatarUrl, setAvatarUrl] = useState<string>("");

  const dropdownRef = useRef<HTMLDivElement>(null);
  const messagesDropdownRef = useRef<HTMLDivElement>(null);
  const notificationsDropdownRef = useRef<HTMLDivElement>(null);

  const unreadMessagesCount = recentChats.reduce(
    (sum, c) => sum + c.unreadCount,
    0
  );
  const unreadNotificationsCount = notifications.filter((n) => !n.isRead).length;

  const fetchConversations = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/chat/conversations`, {
        credentials: "include",
      });
      if (!res.ok) return;
      const data: ConversationSummary[] = await res.json();
      setRecentChats(
        data.map((c) => ({
          username: c.username,
          name: c.fullName,
          role: `${c.roleLine} · ${c.unitLine}`,
          initials: c.initials,
          avatarUrl: c.avatarUrl || undefined,
          online: c.isOnline,
          lastMessage: c.lastMessage,
          timestamp: c.lastTimestamp,
          unread: c.unreadCount > 0,
          unreadCount: c.unreadCount,
        }))
      );
    } catch {
      // falha silenciosa no header
    }
  }, []);

  // Sincroniza modo escuro e avatar salvo na sessão
  useEffect(() => {
    const isDark = document.documentElement.classList.contains("dark");
    setDarkMode(isDark);

    let active = true;
    fetchCurrentUser().then((user) => {
      if (!active) return;
      if (!user) {
        router.replace("/");
        return;
      }

      setCurrentUser(user);
      setStatus(user.presence_status || "Disponível");

      const resolvedAvatar =
        user.avatar_url || sessionStorage.getItem("user_avatar_url") || "";
      setAvatarUrl(resolvedAvatar);

      fetchConversations();
    });

    const handleAvatarUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      setAvatarUrl(customEvent.detail || "");
    };

    window.addEventListener("profile-avatar-updated", handleAvatarUpdated);
    return () => {
      active = false;
      window.removeEventListener("profile-avatar-updated", handleAvatarUpdated);
    };
  }, [router, fetchConversations]);

  // Escuta eventos do WebSocket (ChatSocketBridge) em tempo real
  useEffect(() => {
    const onChatEvent = (e: Event) => {
      const detail = (e as CustomEvent<ChatWsEvent>).detail;
      if (detail.type === "message") {
        fetchConversations();
      } else if (detail.type === "presence") {
        setRecentChats((prev) =>
          prev.map((c) =>
            c.username === detail.username
              ? { ...c, online: detail.isOnline }
              : c
          )
        );
      }
    };

    window.addEventListener("hapvida:chat-event", onChatEvent);
    window.addEventListener("hapvida:chat-read", fetchConversations);
    return () => {
      window.removeEventListener("hapvida:chat-event", onChatEvent);
      window.removeEventListener("hapvida:chat-read", fetchConversations);
    };
  }, [fetchConversations]);

  // Fecha os dropdowns ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setMenuOpen(false);
      }
      if (
        messagesDropdownRef.current &&
        !messagesDropdownRef.current.contains(target)
      ) {
        setMessagesOpen(false);
      }
      if (
        notificationsDropdownRef.current &&
        !notificationsDropdownRef.current.contains(target)
      ) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    if (next) {
      document.documentElement.classList.add("dark");
    } else {
      document.documentElement.classList.remove("dark");
    }
  };

  const handleSelectConversation = (chat: HeaderChatPreview) => {
    setRecentChats((prev) =>
      prev.map((item) =>
        item.username === chat.username
          ? { ...item, unread: false, unreadCount: 0 }
          : item
      )
    );
    setMessagesOpen(false);

    const contactPayload: ChatContact = {
      id: chat.username,
      name: chat.name,
      username: chat.username,
      role: chat.role,
      initials: chat.initials,
      avatarUrl: chat.avatarUrl,
      online: chat.online,
    };

    window.dispatchEvent(
      new CustomEvent<ChatContact>("open-direct-chat", {
        detail: contactPayload,
      })
    );
  };

  const handleMarkAllMessagesRead = async () => {
    const unreadUsernames = recentChats
      .filter((item) => item.unread)
      .map((item) => item.username);

    setRecentChats((prev) =>
      prev.map((item) => ({ ...item, unread: false, unreadCount: 0 }))
    );

    await Promise.allSettled(
      unreadUsernames.map((username) =>
        fetch(`${API_URL}/chat/messages/${encodeURIComponent(username)}/read`, {
          method: "POST",
          credentials: "include",
        })
      )
    );
  };

  const handleChangeStatus = async (nextStatus: UserStatus) => {
    const previous = status;
    setStatus(nextStatus);
    try {
      const res = await fetch(`${API_URL}/chat/presence`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ presence_status: nextStatus }),
      });
      if (!res.ok) setStatus(previous);
    } catch {
      setStatus(previous);
    }
  };
  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/notifications`, {
        credentials: "include",
        cache: "no-store",
      });
      if (res.ok) {
        const data: HeaderNotification[] = await res.json();
        setNotifications(data);
      }
    } catch {
      // falha silenciosa
    }
  }, []);

  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 15000);
    return () => clearInterval(interval);
  }, [loadNotifications]);

  const handleSelectNotification = async (notif: HeaderNotification) => {
    if (!notif.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
      );
      try {
        await fetch(`${API_URL}/notifications/${notif.id}/read`, {
          method: "PATCH",
          credentials: "include",
        });
      } catch {
        // falha silenciosa
      }
    }

    sessionStorage.setItem(
      `scroll:${window.location.pathname}`,
      String(window.scrollY)
    );
    setNotificationsOpen(false);

    if (notif.type === "follow") {
      router.push(`/profile/${notif.actorUsername}`);
      return;
    }

    router.push(
      notif.targetTab === "reactions"
        ? `/post/${notif.postId}?postId=${notif.postId}&tab=reactions`
        : `/post/${notif.postId}`
    );
  };

  const handleMarkAllNotificationsRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    try {
      await fetch(`${API_URL}/notifications/read-all`, {
        method: "PATCH",
        credentials: "include",
      });
    } catch {
      // falha silenciosa
    }
  };


  const handleLogout = async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      sessionStorage.clear();
      window.location.replace("/");
    }
  };

  const renderNotificationBadge = (notif: HeaderNotification) => {
    if (notif.type === "follow") {
      return (
        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-hapvida-blue text-white ring-2 ring-white dark:ring-[#1C2026] flex items-center justify-center">
          <span className="material-symbols-outlined text-[12px]">
            person_add
          </span>
        </span>
      );
    }
    if (notif.type === "reaction") {
      return (
        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#1C2026] shadow-xs flex items-center justify-center text-xs">
          👍
        </span>
      );
    }

    if (notif.type === "share") {
      return (
        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-emerald-600 text-white ring-2 ring-white dark:ring-[#1C2026] flex items-center justify-center">
          <span className="material-symbols-outlined text-[12px]">share</span>
        </span>
      );
    }

    return (
      <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-light-primary text-light-on-primary ring-2 ring-white dark:ring-[#1C2026] flex items-center justify-center">
        <span className="material-symbols-outlined text-[12px]">
          chat_bubble
        </span>
      </span>
    );
  };

  return (
    <header className="bg-hapvida-blue text-light-on-primary sticky top-0 z-30 shadow-sm">
      <div className="border-b border-light-on-primary/15" />
      <div className="max-w-7xl mx-auto px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
        {/* Logo */}
        <HeaderNavMenu />
        <Link
          href="/feed"
          className="inline-flex items-center rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary"
        >
          <Image
            src="/logo.png"
            alt="Hapvida"
            width={184}
            height={41}
            priority
            className="h-9 w-auto object-contain"
          />
        </Link>

        {/* Ações à Direita: Notificações, Mensagens e Perfil */}
        <div className="flex items-center gap-gutter-sm sm:gap-gutter-md">
          {/* Dropdown de Notificações */}
          <div className="relative" ref={notificationsDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setNotificationsOpen((prev) => !prev);
                setMessagesOpen(false);
                setMenuOpen(false);
              }}
              aria-expanded={notificationsOpen}
              aria-haspopup="menu"
              aria-label="Notificações"
              className="relative p-2 rounded-full text-light-on-primary hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary transition-colors"
            >
              <span
                className="material-symbols-outlined text-[24px]"
                aria-hidden="true"
              >
                notifications
              </span>
              {unreadNotificationsCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-hapvida-orange text-white font-label text-[11px] flex items-center justify-center tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {notificationsOpen && (
              <>
                {/* Fundo invisível para fechar ao tocar fora no celular */}
                <div
                  className="fixed inset-0 z-40 sm:hidden"
                  onClick={() => setNotificationsOpen(false)}
                />

                <div
                  role="menu"
                  aria-label="Alertas e notificações"
                  className="fixed inset-x-3 top-[68px] sm:inset-x-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:absolute sm:w-96 max-h-[75vh] sm:max-h-none flex flex-col rounded-lg bg-light-surface-container-lowest dark:bg-[#1C2026] text-light-on-surface dark:text-[#E0E2EB] border border-light-outline-variant dark:border-[#444653] shadow-lg overflow-hidden z-50"
                >
                  <div className="px-gutter-md py-2.5 border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
                    <h3 className="font-title text-title-md">Notificações</h3>
                    {unreadNotificationsCount > 0 && (
                      <button
                        type="button"
                        onClick={handleMarkAllNotificationsRead}
                        className="font-label text-label-md text-light-primary dark:text-[#B6C4FF] hover:underline"
                      >
                        Marcar todas como lidas
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <p className="p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                      Nenhuma notificação no momento.
                    </p>
                  ) : (
                    <ul className="max-h-80 overflow-y-auto divide-y divide-light-outline-variant/50 dark:divide-[#444653]/50">
                      {notifications.map((notif) => (
                        <li key={notif.id}>
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => handleSelectNotification(notif)}
                            className={`w-full px-gutter-md py-3 flex items-start gap-3 text-left hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors ${!notif.isRead
                              ? "bg-light-primary-container/20 dark:bg-[#272A31]/50"
                              : ""
                              }`}
                          >
                            <div className="relative shrink-0 mt-0.5">
                              {notif.actorAvatarUrl ? (
                                <img
                                  src={notif.actorAvatarUrl}
                                  alt={notif.actorName}
                                  className="w-10 h-10 rounded-full object-cover"
                                />
                              ) : (
                                <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
                                  {notif.actorInitials}
                                </div>
                              )}
                              {renderNotificationBadge(notif)}
                            </div>

                            <div className="min-w-0 flex-1">
                              <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] line-clamp-2">
                                {notif.message}
                              </p>
                              <span className="block font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5] mt-1 tabular-nums">
                                {notif.time}
                              </span>
                            </div>

                            {!notif.isRead && (
                              <span
                                className="w-2 h-2 rounded-full bg-hapvida-orange shrink-0 mt-2"
                                aria-label="Não lida"
                              />
                            )}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </>
            )}
          </div>

            {/* Dropdown de Mensagens */}
            <div className="relative" ref={messagesDropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setMessagesOpen((prev) => !prev);
                  setNotificationsOpen(false);
                  setMenuOpen(false);
                }}
                aria-expanded={messagesOpen}
                aria-haspopup="menu"
                aria-label="Mensagens"
                className="relative p-2 rounded-full text-light-on-primary hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary transition-colors"
              >
                <span
                  className="material-symbols-outlined text-[24px]"
                  aria-hidden="true"
                >
                  chat
                </span>
                {unreadMessagesCount > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-hapvida-orange text-white font-label text-[11px] flex items-center justify-center tabular-nums">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>

              {messagesOpen && (
  <>
    {/* Fundo invisível para fechar ao tocar fora no celular */}
    <div
      className="fixed inset-0 z-40 sm:hidden"
      onClick={() => setMessagesOpen(false)}
    />

    <div
      role="menu"
      aria-label="Conversas recentes"
      className="fixed inset-x-3 top-[68px] sm:inset-x-auto sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:absolute sm:w-96 max-h-[75vh] sm:max-h-none flex flex-col rounded-lg bg-light-surface-container-lowest dark:bg-[#1C2026] text-light-on-surface dark:text-[#E0E2EB] border border-light-outline-variant dark:border-[#444653] shadow-lg overflow-hidden z-50"
    >
      <div className="px-gutter-md py-2.5 border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
        <h3 className="font-title text-title-md">Mensagens</h3>
        {unreadMessagesCount > 0 && (
          <button
            type="button"
            onClick={handleMarkAllMessagesRead}
            className="font-label text-label-md text-light-primary dark:text-[#B6C4FF] hover:underline"
          >
            Marcar todas como lidas
          </button>
        )}
      </div>

      {recentChats.length === 0 ? (
        <p className="p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
          Nenhuma conversa recente.
        </p>
      ) : (
        <ul className="max-h-80 overflow-y-auto divide-y divide-light-outline-variant/50 dark:divide-[#444653]/50">
          {recentChats.map((chat) => (
            <li key={chat.username}>
              <button
                type="button"
                role="menuitem"
                onClick={() => handleSelectConversation(chat)}
                className={`w-full px-gutter-md py-3 flex items-start gap-3 text-left hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors ${
                  chat.unread
                    ? "bg-light-primary-container/20 dark:bg-[#272A31]/50"
                    : ""
                }`}
              >
                <div className="relative shrink-0 mt-0.5">
                  {chat.avatarUrl ? (
                    <img
                      src={chat.avatarUrl}
                      alt={chat.name}
                      className="w-10 h-10 rounded-full object-cover"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
                      {chat.initials}
                    </div>
                  )}
                  {chat.online && (
                    <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white dark:ring-[#1C2026]" />
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-label text-label-lg truncate">
                      {chat.name}
                    </p>
                    <span className="font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5] shrink-0 tabular-nums">
                      {chat.timestamp}
                    </span>
                  </div>
                  <p
                    className={`font-body text-body-md truncate mt-0.5 ${
                      chat.unread
                        ? "font-medium text-light-on-surface dark:text-[#E0E2EB]"
                        : "text-light-on-surface-variant dark:text-[#C4C5D5]"
                    }`}
                  >
                    {chat.lastMessage}
                  </p>
                </div>

                {chat.unread && (
                  <span
                    className="w-2 h-2 rounded-full bg-hapvida-orange shrink-0 mt-2"
                    aria-label="Não lida"
                  />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  </>
)}
</div>

            {/* Dropdown de Perfil */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen((prev) => !prev);
                  setNotificationsOpen(false);
                  setMessagesOpen(false);
                }}
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                aria-label="Menu do perfil"
                className="relative inline-flex items-center gap-gutter-xs p-1 rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-on-primary transition-colors"
              >
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={currentUser?.full_name || "Colaborador"}
                    className="w-9 h-9 rounded-full object-cover border border-white/30"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-light-primary-container text-light-on-primary-container flex items-center justify-center font-label text-label-md border border-white/30">
                    {currentUser?.initials || ""}
                  </div>
                )}

                <span
                  className={`absolute bottom-1 left-7 w-2.5 h-2.5 rounded-full ring-2 ring-hapvida-blue ${STATUS_COLORS[status]}`}
                  title={`Status: ${status}`}
                />
                <span
                  className="material-symbols-outlined text-[20px] hidden sm:inline-block"
                  aria-hidden="true"
                >
                  expand_more
                </span>
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 rounded-lg bg-light-surface-container-lowest dark:bg-[#1C2026] text-light-on-surface dark:text-[#E0E2EB] border border-light-outline-variant dark:border-[#444653] shadow-lg py-gutter-sm z-50"
                >
                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-[#444653]">
                    <p className="font-title text-title-md truncate">
                      {currentUser?.full_name || "Carregando..."}
                    </p>
                    <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                      {currentUser
                        ? `${currentUser.role_line} · ${currentUser.unit_line}`
                        : ""}
                    </p>
                  </div>

                  <div className="px-gutter-md py-gutter-sm border-b border-light-outline-variant dark:border-[#444653]">
                    <label
                      htmlFor="user-status-select"
                      className="block font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] mb-1"
                    >
                      Status de presença
                    </label>
                    <div className="relative flex items-center">
                      <span
                        className={`w-2.5 h-2.5 rounded-full mr-2 shrink-0 ${STATUS_COLORS[status]}`}
                      />
                      <select
                        id="user-status-select"
                        value={status}
                        onChange={(e) => handleChangeStatus(e.target.value as UserStatus)}
                        className="w-full rounded-sm border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-2 py-1.5 font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                      >
                        <option value="Disponível">Disponível</option>
                        <option value="Ocupado">Ocupado</option>
                        <option value="Ausente">Ausente</option>
                        <option value="Férias">Férias</option>
                      </select>
                    </div>
                  </div>

                  <div className="py-1">
                    <Link
                      href={
                        currentUser ? `/profile/${currentUser.username}` : "/feed"
                      }
                      onClick={() => setMenuOpen(false)}
                      role="menuitem"
                      className="flex items-center gap-gutter-sm px-gutter-md py-2 font-body text-body-md hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
                    >
                      <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-[#B6C4FF]">
                        person
                      </span>
                      <span>Meu Perfil</span>
                    </Link>

                    {/* <Link
                    href="/alterar-senha"
                    onClick={() => setMenuOpen(false)}
                    role="menuitem"
                    className="flex items-center gap-gutter-sm px-gutter-md py-2 font-body text-body-md hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
                  >
                    <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-[#B6C4FF]">
                      lock_reset
                    </span>
                    <span>Alterar senha</span>
                  </Link> */}

                    <button
                      type="button"
                      onClick={toggleDarkMode}
                      role="menuitem"
                      className="w-full flex items-center justify-between px-gutter-md py-2 font-body text-body-md hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
                    >
                      <span className="flex items-center gap-gutter-sm">
                        <span className="material-symbols-outlined text-[20px] text-light-primary dark:text-[#B6C4FF]">
                          {darkMode ? "light_mode" : "dark_mode"}
                        </span>
                        <span>Modo Escuro</span>
                      </span>
                      <span className="font-label text-label-md px-2 py-0.5 rounded-full bg-light-surface-container dark:bg-[#31353C]">
                        {darkMode ? "On" : "Off"}
                      </span>
                    </button>
                  </div>

                  <div className="pt-1 border-t border-light-outline-variant dark:border-[#444653]">
                    <button
                      type="button"
                      onClick={handleLogout}
                      role="menuitem"
                      className="w-full flex items-center gap-gutter-sm px-gutter-md py-2 font-label text-label-lg text-light-error dark:text-[#FFB4AB] hover:bg-light-error-container/40 dark:hover:bg-[#93000A]/30 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[20px]">
                        logout
                      </span>
                      <span>Sair</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
    </header>
  );
}