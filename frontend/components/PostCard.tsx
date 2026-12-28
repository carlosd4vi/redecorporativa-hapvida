"use client";

import React, { useEffect, useRef, useState } from "react";
import { API_URL } from "@/lib/api";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ReportModal } from "@/components/ReportModal";

export type ReactionType = "like" | "clap" | "love" | "haha" | "thinking";

export interface SharedPostSnapshot {
  id: string;
  author: string;
  authorUsername?: string;
  verified?: boolean;
  verifiedType?: string;
  roleLine: string;
  unitLine: string;
  avatarUrl?: string;
  initials: string;
  content: string;
  imageUrl?: string;
  imageAlt?: string;
  timestamp: string;
  isDeleted?: boolean;
}

export interface CommentReply {
  id: string;
  author: string;
  authorUsername?: string;
  verified?: boolean;
  verifiedType?: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  text: string;
  time: string;
  status?: "sending" | "error";
}

export interface PostComment {
  id: string;
  author: string;
  authorUsername?: string;
  verified?: boolean;
  verifiedType?: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  text: string;
  time: string;
  reactionsCount?: number;
  userReaction?: ReactionType | null;
  reactionsList?: PostReactionUser[];
  replies?: CommentReply[];
  status?: "sending" | "error";
}

export interface PostReactionUser {
  id: string;
  name: string;
  username?: string;
  role: string;
  initials: string;
  avatarUrl?: string;
  reaction: ReactionType;
  verified?: boolean;
  verifiedType?: string;
}

export interface CorporatePost {
  id: string;
  author: string;
  authorUsername?: string;
  verified?: boolean;
  verifiedType?: string;
  roleLine: string;
  unitLine: string;
  avatarUrl?: string;
  initials: string;
  content: string;
  imageUrl?: string;
  imageAlt?: string;
  reactionsCount: number;
  commentsCount: number;
  timestamp: string;
  userReaction?: ReactionType | null;
  following?: boolean;
  comments?: PostComment[];
  reactionsList?: PostReactionUser[];
  sharedPost?: SharedPostSnapshot | null;
}

interface PostCardProps {
  post: CorporatePost;
  currentUserInitial?: string;
  currentUserName?: string;
  currentUserUsername?: string; // <- adicione esta linha
  currentUserRole?: string;
  currentUserAvatar?: string;
  currentUserVerified?: boolean;
  currentUserVerifiedType?: string;
  isFullView?: boolean;
  onDelete?: (postId: string) => void;
  onEdit?: (postId: string, newContent: string) => void;
  onShare?: (createdSharePost: CorporatePost) => void;
}

const REACTIONS_CONFIG: Record<
  ReactionType,
  { emoji: string; label: string; colorClass: string; badgeBg: string }
> = {
  like: { emoji: "👍", label: "Curtir", colorClass: "text-light-primary dark:text-[#B6C4FF]", badgeBg: "bg-blue-100" },
  clap: { emoji: "👏", label: "Parabéns", colorClass: "text-indigo-600 dark:text-indigo-300", badgeBg: "bg-indigo-100" },
  love: { emoji: "❤️", label: "Amei", colorClass: "text-rose-600 dark:text-rose-400", badgeBg: "bg-rose-100" },
  haha: { emoji: "😆", label: "Haha", colorClass: "text-amber-600 dark:text-amber-300", badgeBg: "bg-amber-100" },
  thinking: { emoji: "🤔", label: "Pensando", colorClass: "text-emerald-600 dark:text-emerald-300", badgeBg: "bg-emerald-100" },
};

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

const URL_REGEX = /(https?:\/\/[^\s<]+|www\.[^\s<]+)/gi;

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

export function PostCard({
  post,
  currentUserInitial = "CD",
  currentUserName = "Carlos Davi",
  currentUserUsername, // <- adicione esta linha
  currentUserRole = "TI · Sede Fortaleza",
  currentUserAvatar,
  currentUserVerified = false,
  currentUserVerifiedType = "none",
  isFullView = false,
  onDelete,
  onEdit,
  onShare,
}: PostCardProps) {
  const [userReaction, setUserReaction] = useState<ReactionType | null>(
    post.userReaction ?? null
  );
  const [reactionsCount, setReactionsCount] = useState(post.reactionsCount);
  const [reactionsList, setReactionsList] = useState<PostReactionUser[]>(
    post.reactionsList ?? []
  );
  const [showReactionPicker, setShowReactionPicker] = useState(false);

  const closeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleMouseEnterPicker = () => {
    if (closeTimeoutRef.current) {
      clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
    setShowReactionPicker(true);
  };

  const handleMouseLeavePicker = () => {
    closeTimeoutRef.current = setTimeout(() => {
      setShowReactionPicker(false);
    }, 400);
  };
const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
const didLongPressRef = useRef(false);

const handleTouchStartReaction = () => {
  didLongPressRef.current = false;
  longPressTimerRef.current = setTimeout(() => {
    didLongPressRef.current = true;
    setShowReactionPicker(true);
  }, 400);
};

const handleTouchEndReaction = () => {
  if (longPressTimerRef.current) {
    clearTimeout(longPressTimerRef.current);
    longPressTimerRef.current = null;
  }
};

const handleReactionClick = () => {
  // Se acabou de segurar para abrir o menu, não executa o curtir/descurtir
  if (didLongPressRef.current) {
    didLongPressRef.current = false;
    return;
  }
  handleSelectReaction(userReaction ?? "like");
};

  const [comments, setComments] = useState<PostComment[]>(post.comments ?? []);
  const [commentsCount, setCommentsCount] = useState(
    Math.max(post.commentsCount, (post.comments ?? []).length)
  );
  const [commentText, setCommentText] = useState("");
  const [modalCommentText, setModalCommentText] = useState("");

  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [openCommentMenuId, setOpenCommentMenuId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<{
    type: "post" | "comment" | "reply";
    id: string;
  } | null>(null);
  const [previewImage, setPreviewImage] = useState<{
  src: string;
  alt: string;
} | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [showModalEmojis, setShowModalEmojis] = useState(false);
  const [showCardEmojis, setShowCardEmojis] = useState(false);

  const [hoveredCommentId, setHoveredCommentId] = useState<string | null>(null);
  const commentHoverTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [viewingReactionsComment, setViewingReactionsComment] = useState<PostComment | null>(null);

  const isMyPost = post.author === currentUserName;
  const postAuthorUrl = `/profile/${toProfileUsername(post.author, post.authorUsername)}`;

  const [showPostMenu, setShowPostMenu] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [isEditingPost, setIsEditingPost] = useState(false);
  const [editedContent, setEditedContent] = useState(post.content);
  const [postContent, setPostContent] = useState(post.content);

  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [shareComment, setShareComment] = useState("");
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);

  const handleCopyPostUrl = () => {
  const url = `${window.location.origin}/post/${post.id}`;
  navigator.clipboard.writeText(url);
  setCopiedUrl(true);
  setTimeout(() => {
    setCopiedUrl(false);
    setShowPostMenu(false);
  }, 1200);
};

  const handleSaveEdit = async (e: React.FormEvent) => {
  e.preventDefault();
  const trimmed = editedContent.trim();
  if (!trimmed && !post.imageUrl && !post.sharedPost) return;

  const res = await fetch(`${API_URL}/posts/${post.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ content: trimmed }),
  });

  if (res.ok) {
    const updated: CorporatePost = await res.json();
    setPostContent(updated.content);
    setIsEditingPost(false);
    if (onEdit) onEdit(post.id, updated.content);
  }
};

  const handleReportPost = () => {
  setShowPostMenu(false);
  setIsReportModalOpen(true);
};

  const handleConfirmShare = async (e: React.FormEvent) => {
  e.preventDefault();

  const targetId = post.sharedPost ? post.sharedPost.id : post.id;
  const formData = new FormData();
  formData.append("content", shareComment.trim());
  formData.append("shared_post_id", targetId);

  const res = await fetch(`${API_URL}/posts`, {
    method: "POST",
    credentials: "include",
    body: formData,
  });

  if (res.ok) {
    const createdShare: CorporatePost = await res.json();
    if (onShare) {
      onShare(createdShare);
    }
    setShareComment("");
    setIsShareModalOpen(false);
  }
};

  const handleCommentMouseEnter = (commentId: string) => {
    if (commentHoverTimeoutRef.current) {
      clearTimeout(commentHoverTimeoutRef.current);
      commentHoverTimeoutRef.current = null;
    }
    setHoveredCommentId(commentId);
  };

  const handleCommentMouseLeave = () => {
    commentHoverTimeoutRef.current = setTimeout(() => {
      setHoveredCommentId(null);
    }, 400);
  };

  const QUICK_EMOJIS = ["👍", "👏", "❤️", "😂", "🎉", "🙏", "😍", "🔥"];

  // Controle do Modal sincronizado com a URL (?postId=...&tab=comments|reactions)
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const isThisPostModalOpen = searchParams.get("postId") === post.id;
  const urlTab = searchParams.get("tab");
  const activeModalTab: "comments" | "reactions" | null =
    isThisPostModalOpen && (urlTab === "comments" || urlTab === "reactions")
      ? urlTab
      : null;

  const setActiveModalTab = (tab: "comments" | "reactions" | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (tab) {
      params.set("postId", post.id);
      params.set("tab", tab);
    } else {
      params.delete("postId");
      params.delete("tab");
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  // Trava o scroll apenas para os sub-modais locais sem conflitar com o ModalScrollLock do layout
  useEffect(() => {
    const isLocalModalOpen = Boolean(
      viewingReactionsComment || isShareModalOpen || confirmDelete || previewImage
    );

    if (isLocalModalOpen) {
      document.body.style.overflow = "hidden";
    } else if (!activeModalTab && !searchParams.get("postId")) {
      document.body.style.overflow = "";
    }

    return () => {
      if (!activeModalTab && !searchParams.get("postId")) {
        document.body.style.overflow = "";
      }
    };
  }, [
    viewingReactionsComment,
    isShareModalOpen,
    confirmDelete,
    activeModalTab,
    searchParams,
    previewImage,
  ]);
  
  useEffect(() => {
  if (!previewImage) return;
  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") setPreviewImage(null);
  };
  window.addEventListener("keydown", handleKeyDown);
  return () => window.removeEventListener("keydown", handleKeyDown);
}, [previewImage]);

  const handleSelectReaction = async (reaction: ReactionType) => {
  setShowReactionPicker(false);

  // Salva o estado anterior para reverter caso dê erro
  const prevReaction = userReaction;
  const prevCount = reactionsCount;
  const prevList = reactionsList;

  const isSame = userReaction === reaction;
  const nextReaction: ReactionType | null = isSame ? null : reaction;

  const meUsername = currentUserUsername || toProfileUsername(currentUserName);
  const withoutMe = reactionsList.filter(
    (item) =>
      item.id !== "temp-me" &&
      (item.username
        ? item.username !== meUsername
        : item.name !== currentUserName)
  );

  // 1. Atualiza a interface IMEDIATAMENTE
  setUserReaction(nextReaction);
  setReactionsCount(
    isSame
      ? Math.max(0, reactionsCount - 1)
      : userReaction
      ? reactionsCount
      : reactionsCount + 1
  );
  setReactionsList(
    isSame
      ? withoutMe
      : [
          {
            id: "temp-me",
            name: currentUserName,
            username: meUsername,
            role: currentUserRole,
            initials: currentUserInitial,
            avatarUrl: currentUserAvatar,
            reaction,
            verified: currentUserVerified,
            verifiedType: currentUserVerifiedType,
          },
          ...withoutMe,
        ]
  );
  try {
    const res = await fetch(`${API_URL}/posts/${post.id}/reactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ reaction }),
    });

    if (!res.ok) throw new Error("Erro ao reagir");

    const updated: CorporatePost = await res.json();
    setUserReaction(updated.userReaction ?? null);
    setReactionsCount(updated.reactionsCount);
    setReactionsList(updated.reactionsList ?? []);
  } catch {
    // 3. Reverte se falhar
    setUserReaction(prevReaction);
    setReactionsCount(prevCount);
    setReactionsList(prevList);
  }
};

  const handleAddComment = async (
  text: string,
  clearFn: (v: string) => void
) => {
  const trimmed = text.trim();
  if (!trimmed) return;

  const tempId = `temp-${Date.now()}`;
  const optimisticComment: PostComment = {
    id: tempId,
    author: currentUserName,
    authorUsername: currentUserUsername,
    role: currentUserRole,
    initials: currentUserInitial,
    avatarUrl: currentUserAvatar,
    text: trimmed,
    time: "Agora",
    reactionsCount: 0,
    reactionsList: [],
    replies: [],
    status: "sending",
  };

  // 1. Mostra na tela e limpa o input imediatamente
  setComments((prev) => [...prev, optimisticComment]);
  setCommentsCount((prev) => prev + 1);
  clearFn("");

  try {
    const res = await fetch(`${API_URL}/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ text: trimmed }),
    });

    if (!res.ok) throw new Error("Erro ao comentar");

    // 2. Deu certo: substitui pelos dados reais (sem status)
    const updated: CorporatePost = await res.json();
    setComments(updated.comments ?? []);
    setCommentsCount(updated.commentsCount);
  } catch {
    // 3. Deu errado: marca "Erro ao enviar" e volta o contador
    setComments((prev) =>
      prev.map((c) => (c.id === tempId ? { ...c, status: "error" } : c))
    );
    setCommentsCount((prev) => Math.max(0, prev - 1));
  }
};

  const handleCommentReaction = (commentId: string, reaction: ReactionType) => {
    setHoveredCommentId(null);
    setComments((prev) =>
      prev.map((c) => {
        if (c.id !== commentId) return c;
        const isSame = c.userReaction === reaction;
        const currentCount = c.reactionsCount ?? 0;
        const currentList = c.reactionsList ?? [];
        const withoutMe = currentList.filter((item) => item.id !== "me");

        return {
          ...c,
          userReaction: isSame ? null : reaction,
          reactionsCount: isSame
            ? Math.max(0, currentCount - 1)
            : c.userReaction
            ? currentCount
            : currentCount + 1,
          reactionsList: isSame
            ? withoutMe
            : [
                {
                  id: "me",
                  name: currentUserName,
                  role: currentUserRole,
                  initials: currentUserInitial,
                  reaction,
                  verified: currentUserVerified,
                  verifiedType: currentUserVerifiedType,
                },
                ...withoutMe,
              ],
        };
      })
    );
  };

  const handleAddReply = async (commentId: string) => {
  const trimmed = replyText.trim();
  if (!trimmed) return;

  const tempId = `temp-reply-${Date.now()}`;
  const optimisticReply: CommentReply = {
    id: tempId,
    author: currentUserName,
    authorUsername: currentUserUsername,
    role: currentUserRole,
    initials: currentUserInitial,
    avatarUrl: currentUserAvatar,
    text: trimmed,
    time: "Agora",
    status: "sending",
  };

  setComments((prev) =>
    prev.map((c) =>
      c.id === commentId
        ? { ...c, replies: [...(c.replies ?? []), optimisticReply] }
        : c
    )
  );
  setCommentsCount((prev) => prev + 1);
  setReplyText("");
  setReplyingToId(null);

  try {
    const res = await fetch(`${API_URL}/posts/${post.id}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        text: trimmed,
        parentCommentId: commentId,
      }),
    });

    if (!res.ok) throw new Error("Erro ao responder");

    const updated: CorporatePost = await res.json();
    setComments(updated.comments ?? []);
    setCommentsCount(updated.commentsCount);
  } catch {
    setComments((prev) =>
      prev.map((c) =>
        c.id === commentId
          ? {
              ...c,
              replies: (c.replies ?? []).map((rep) =>
                rep.id === tempId ? { ...rep, status: "error" } : rep
              ),
            }
          : c
      )
    );
    setCommentsCount((prev) => Math.max(0, prev - 1));
  }
};

const handleUpdateComment = async (commentId: string) => {
    const trimmed = editingCommentText.trim();
    if (!trimmed) return;

    const res = await fetch(`${API_URL}/posts/${post.id}/comments/${commentId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ text: trimmed }),
    });

    if (res.ok) {
      const updated: CorporatePost = await res.json();
      setComments(updated.comments ?? []);
      setCommentsCount(updated.commentsCount);
      setEditingCommentId(null);
      setEditingCommentText("");
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    const res = await fetch(`${API_URL}/posts/${post.id}/comments/${commentId}`, {
      method: "DELETE",
      credentials: "include",
    });

    if (res.ok) {
      const updated: CorporatePost = await res.json();
      setComments(updated.comments ?? []);
      setCommentsCount(updated.commentsCount);
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || isDeleting) return;
    setIsDeleting(true);

    try {
      if (confirmDelete.type === "post") {
        const res = await fetch(`${API_URL}/posts/${post.id}`, {
          method: "DELETE",
          credentials: "include",
        });
        if (res.ok && onDelete) {
          onDelete(post.id);
        }
      } else {
        await handleDeleteComment(confirmDelete.id);
      }
      setConfirmDelete(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const activeReactionTypes: ReactionType[] = React.useMemo(() => {
    if (reactionsCount === 0) return [];

    const uniqueTypes = new Set<ReactionType>();

    if (userReaction) {
      uniqueTypes.add(userReaction);
    }

    reactionsList.forEach((item) => {
      uniqueTypes.add(item.reaction);
    });

    if (uniqueTypes.size === 0) {
      uniqueTypes.add("like");
    }

    return Array.from(uniqueTypes);
  }, [reactionsCount, reactionsList, userReaction]);

  const visibleComments = isFullView ? comments : comments.slice(0, 2);
  const totalCommentsDisplay = Math.max(commentsCount, comments.length);
  const hasMoreComments = !isFullView && totalCommentsDisplay >= 3;

  const saveScrollPosition = () => {
    sessionStorage.setItem(`scroll:${pathname}`, String(window.scrollY));
  };

  const renderCommentItem = (comment: PostComment, isPreview = false) => {
    const hoverKey = isPreview ? `preview-${comment.id}` : `modal-${comment.id}`;
    const commentAuthorUrl = `/profile/${toProfileUsername(
      comment.author,
      comment.authorUsername
    )}`;

    const commentAvatar =
      comment.author === currentUserName
        ? currentUserAvatar || comment.avatarUrl
        : comment.avatarUrl;

    const isMyComment = currentUserUsername
      ? comment.authorUsername === currentUserUsername
      : comment.author === currentUserName;

    return (
      <div key={comment.id} className="flex flex-col gap-2">
        {/* Comentário Principal */}
        {/* Comentário Principal */}
        <div className="flex items-start gap-2.5">
          {/* Avatar (sem o selo aqui dentro) */}
          <Link
            href={commentAuthorUrl}
            onClick={saveScrollPosition}
            className="shrink-0 mt-0.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
          >
            {commentAvatar ? (
              <img
                src={commentAvatar}
                alt={comment.author}
                className="w-8 h-8 rounded-full object-cover border border-light-outline-variant hover:opacity-90 transition-opacity"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-[11px] hover:opacity-90 transition-opacity">
                {comment.initials}
              </div>
            )}
          </Link>

          <div className="flex-1 min-w-0">
            <div className="rounded-2xl bg-light-surface-container-low dark:bg-[#272A31] px-3.5 py-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  {/* Selo ao lado do nome */}
                  <div className="flex items-center gap-1">
                    <Link
                      href={commentAuthorUrl}
                      onClick={saveScrollPosition}
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:underline"
                    >
                      {comment.author}
                    </Link>
                    {comment.verified && (
                      <span
                        className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
                          comment.verifiedType === "gold"
                            ? "text-[#D4AF37]"
                            : "text-[#1A73E8]"
                        }`}
                        style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
                        title={
                          comment.verifiedType === "gold"
                            ? "Conta oficial verificada"
                            : "Perfil verificado"
                        }
                        aria-label={
                          comment.verifiedType === "gold"
                            ? "Conta oficial verificada"
                            : "Perfil verificado"
                        }
                      >
                        verified
                      </span>
                    )}
                  </div>
                  {!isPreview && (
                    <p className="font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                      {comment.role}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <span className="font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                    {comment.time}
                  </span>

                  {isMyComment && (
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() =>
                          setOpenCommentMenuId(
                            openCommentMenuId === hoverKey ? null : hoverKey
                          )
                        }
                        aria-label="Opções do comentário"
                        className="p-0.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px] block">
                          more_vert
                        </span>
                      </button>

                      {openCommentMenuId === hoverKey && (
                        <>
                          <div
                            className="fixed inset-0 z-20"
                            onClick={() => setOpenCommentMenuId(null)}
                          />
                          <div
                            role="menu"
                            className="absolute right-0 mt-1 w-36 rounded-lg bg-light-surface-container-lowest dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] shadow-lg py-1 z-30 flex flex-col"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setEditingCommentId(comment.id);
                                setEditingCommentText(comment.text);
                                setOpenCommentMenuId(null);
                              }}
                              className="px-3 py-1.5 text-left font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                edit
                              </span>
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => {
                                setOpenCommentMenuId(null);
                                setConfirmDelete({ type: "comment", id: comment.id });
                              }}
                              className="px-3 py-1.5 text-left font-label text-label-md text-red-600 dark:text-red-400 hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                            >
                              <span className="material-symbols-outlined text-[16px]">
                                delete
                              </span>
                              <span>Excluir</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {editingCommentId === comment.id ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleUpdateComment(comment.id);
                  }}
                  className="mt-1.5 flex items-center gap-2"
                >
                  <input
                    type="text"
                    autoFocus
                    maxLength={280}
                    value={editingCommentText}
                    onChange={(e) => setEditingCommentText(e.target.value)}
                    className="flex-1 rounded-full bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-primary px-3 py-1 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingCommentId(null)}
                    className="font-label text-[11px] text-light-on-surface-variant hover:underline"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={!editingCommentText.trim()}
                    className="px-2.5 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-[11px] disabled:opacity-50"
                  >
                    Salvar
                  </button>
                </form>
              ) : (
                <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                  {renderTextWithLinks(comment.text)}
                </p>
              )}
            </div>
            {comment.status === "sending" && (
  <span className="block px-2 mt-1 font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
    Enviando...
  </span>
)}
{comment.status === "error" && (
  <span className="block px-2 mt-1 font-body text-[11px] text-red-600 dark:text-red-400">
    Erro ao enviar
  </span>
)}

            {/* Barra de Ações do Comentário */}
            <div className="flex items-center justify-between px-2 mt-1 text-[12px] font-label text-light-on-surface-variant dark:text-[#C4C5D5]">
              <div className="flex items-center gap-3">
                <div
                  className="relative"
                  onMouseEnter={() => handleCommentMouseEnter(hoverKey)}
                  onMouseLeave={handleCommentMouseLeave}
                >
                  {hoveredCommentId === hoverKey && (
                    <div
                      role="toolbar"
                      aria-label="Reagir ao comentário"
                      className="absolute bottom-full left-0 mb-1 flex items-center gap-1 bg-light-surface-container-lowest dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] rounded-full px-2 py-1 shadow-lg z-30"
                    >
                      {(Object.keys(REACTIONS_CONFIG) as ReactionType[]).map((rType) => (
                        <button
                          key={rType}
                          type="button"
                          onClick={() => handleCommentReaction(comment.id, rType)}
                          title={REACTIONS_CONFIG[rType].label}
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-base hover:scale-125 hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-transform ${
                            comment.userReaction === rType
                              ? "bg-light-primary-container/60 scale-110"
                              : ""
                          }`}
                        >
                          {REACTIONS_CONFIG[rType].emoji}
                        </button>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      handleCommentReaction(
                        comment.id,
                        comment.userReaction ?? "like"
                      )
                    }
                    className={`inline-flex items-center gap-1 hover:underline ${
                      comment.userReaction
                        ? REACTIONS_CONFIG[comment.userReaction].colorClass
                        : ""
                    }`}
                  >
                    {comment.userReaction ? (
                      <>
                        <span>{REACTIONS_CONFIG[comment.userReaction].emoji}</span>
                        <span>{REACTIONS_CONFIG[comment.userReaction].label}</span>
                      </>
                    ) : (
                      <span>Curtir</span>
                    )}
                  </button>
                </div>

                <span>·</span>

                <button
                  type="button"
                  onClick={() => {
                    setReplyingToId(
                      replyingToId === hoverKey ? null : hoverKey
                    );
                    setReplyText("");
                  }}
                  className="hover:underline text-light-primary dark:text-[#B6C4FF]"
                >
                  Responder
                </button>
              </div>

              {(comment.reactionsCount ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => setViewingReactionsComment(comment)}
                  title="Ver quem reagiu a este comentário"
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-light-surface-container-low dark:bg-[#272A31] hover:underline tabular-nums"
                >
                  <span>
                    {comment.userReaction
                      ? REACTIONS_CONFIG[comment.userReaction].emoji
                      : "👍"}
                  </span>
                  <span>{comment.reactionsCount}</span>
                </button>
              )}
            </div>
            {/* Respostas (Replies) do Comentário */}
            {comment.replies && comment.replies.length > 0 && (
              <div className="mt-2 pl-3 border-l-2 border-light-outline-variant dark:border-[#444653] flex flex-col gap-2">
                {comment.replies.map((rep) => {
                  const replyAuthorUrl = `/profile/${toProfileUsername(
                    rep.author,
                    rep.authorUsername
                  )}`;
                  const replyMenuKey = `${hoverKey}-rep-${rep.id}`;
                  const isMyReply = currentUserUsername
                    ? rep.authorUsername === currentUserUsername
                    : rep.author === currentUserName;

                  return (
                    <div key={rep.id} className="flex items-start gap-2">
                      <Link href={replyAuthorUrl} onClick={saveScrollPosition} className="shrink-0 rounded-full">
                        {rep.avatarUrl ? (
                          <img
                            src={rep.avatarUrl}
                            alt={rep.author}
                            className="w-7 h-7 rounded-full object-cover border border-light-outline-variant hover:opacity-90 transition-opacity"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-[10px] hover:opacity-90 transition-opacity">
                            {rep.initials}
                          </div>
                        )}
                      </Link>

                      <div className="flex-1 rounded-xl bg-light-surface-container-low/70 dark:bg-[#272A31]/70 px-3 py-2">
                      {rep.status === "sending" && (
  <span className="block px-1 mt-1 font-body text-[11px] text-light-on-surface-variant dark:text-[#C4C5D5]">
    Enviando...
  </span>
)}
{rep.status === "error" && (
  <span className="block px-1 mt-1 font-body text-[11px] text-red-600 dark:text-red-400">
    Erro ao enviar
  </span>
)}
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1 min-w-0">
                            <Link
                              href={replyAuthorUrl}
                              onClick={saveScrollPosition}
                              className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate"
                            >
                              {rep.author}
                            </Link>
                            {rep.verified && (
                              <span
                                className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
                                  rep.verifiedType === "gold"
                                    ? "text-[#D4AF37]"
                                    : "text-[#1A73E8]"
                                }`}
                                style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
                                title={
                                  rep.verifiedType === "gold"
                                    ? "Conta oficial verificada"
                                    : "Perfil verificado"
                                }
                                aria-label={
                                  rep.verifiedType === "gold"
                                    ? "Conta oficial verificada"
                                    : "Perfil verificado"
                                }
                              >
                                verified
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <span className="font-body text-[10px] text-light-on-surface-variant">
                              {rep.time}
                            </span>

                            {isMyReply && (
                              <div className="relative">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenCommentMenuId(
                                      openCommentMenuId === replyMenuKey
                                        ? null
                                        : replyMenuKey
                                    )
                                  }
                                  aria-label="Opções da resposta"
                                  className="p-0.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                                >
                                  <span className="material-symbols-outlined text-[15px] block">
                                    more_vert
                                  </span>
                                </button>

                                {openCommentMenuId === replyMenuKey && (
                                  <>
                                    <div
                                      className="fixed inset-0 z-20"
                                      onClick={() => setOpenCommentMenuId(null)}
                                    />
                                    <div
                                      role="menu"
                                      className="absolute right-0 mt-1 w-36 rounded-lg bg-light-surface-container-lowest dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] shadow-lg py-1 z-30 flex flex-col"
                                    >
                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setEditingCommentId(rep.id);
                                          setEditingCommentText(rep.text);
                                          setOpenCommentMenuId(null);
                                        }}
                                        className="px-3 py-1.5 text-left font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          edit
                                        </span>
                                        <span>Editar</span>
                                      </button>

                                      <button
                                        type="button"
                                        role="menuitem"
                                        onClick={() => {
                                          setOpenCommentMenuId(null);
                                          setConfirmDelete({ type: "reply", id: rep.id });
                                        }}
                                        className="px-3 py-1.5 text-left font-label text-label-md text-red-600 dark:text-red-400 hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                                      >
                                        <span className="material-symbols-outlined text-[16px]">
                                          delete
                                        </span>
                                        <span>Excluir</span>
                                      </button>
                                    </div>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {editingCommentId === rep.id ? (
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              handleUpdateComment(rep.id);
                            }}
                            className="mt-1.5 flex items-center gap-2"
                          >
                            <input
                              type="text"
                              autoFocus
                              maxLength={280}
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              className="flex-1 rounded-full bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-primary px-3 py-1 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingCommentId(null)}
                              className="font-label text-[11px] text-light-on-surface-variant hover:underline"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={!editingCommentText.trim()}
                              className="px-2.5 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-[11px] disabled:opacity-50"
                            >
                              Salvar
                            </button>
                          </form>
                        ) : (
                          <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                            {renderTextWithLinks(rep.text)}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Campo inline para responder este comentário */}
            {replyingToId === hoverKey && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleAddReply(comment.id);
                }}
                className="mt-2 flex items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  maxLength={280}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Responder ${comment.author}...`}
                  className="flex-1 rounded-full bg-light-surface-container-low dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] px-3 py-1.5 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!replyText.trim()}
                  className="px-3 py-1.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50"
                >
                  Responder
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <>
      <article className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] shadow-sm">
        {/* 1. Cabeçalho do Post */}
        <div className="p-gutter-lg pb-gutter-md flex items-start justify-between gap-gutter-sm">
          <div className="flex items-start gap-gutter-md min-w-0">
            <Link
              href={postAuthorUrl}
              onClick={saveScrollPosition}
              className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {post.avatarUrl ? (
                <img
                  src={post.avatarUrl}
                  alt={post.author}
                  className="w-12 h-12 rounded-full object-cover border border-light-outline-variant hover:opacity-90 transition-opacity"
                />
              ) : (
                <div className="w-12 h-12 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-title-md hover:opacity-90 transition-opacity">
                  {post.initials}
                </div>
              )}
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-1">
                <Link
                  href={postAuthorUrl}
                  onClick={saveScrollPosition}
                  className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate"
                >
                  {post.author}
                </Link>
                {post.verified && (
  <span
    className={`material-symbols-outlined !text-[16px] leading-none shrink-0 ${
      post.verifiedType === "gold"
        ? "text-[#D4AF37]"
        : "text-[#1A73E8]"
    }`}
    style={{ fontVariationSettings: "'FILL' 1", fontSize: "16px" }}
    title={
      post.verifiedType === "gold"
        ? "Conta oficial verificada"
        : "Perfil verificado"
    }
    aria-label={
      post.verifiedType === "gold"
        ? "Conta oficial verificada"
        : "Perfil verificado"
    }
  >
    verified
  </span>
)}
              </div>

              <p className="font-body text-[11px] leading-4 uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                {post.roleLine}
              </p>
              <p className="font-body text-[11px] leading-4 uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                {post.unitLine}
              </p>
            </div>
          </div>

          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowPostMenu((prev) => !prev)}
              aria-label="Mais opções da publicação"
              aria-expanded={showPostMenu}
              className="p-1.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">
                more_vert
              </span>
            </button>

            {showPostMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  onClick={() => setShowPostMenu(false)}
                />

                <div
                  role="menu"
                  className="absolute right-0 mt-1 w-44 rounded-lg bg-light-surface-container-lowest dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] shadow-lg py-1 z-30 flex flex-col"
                >
                  {isMyPost ? (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setEditedContent(postContent);
                          setIsEditingPost(true);
                          setShowPostMenu(false);
                        }}
                        className="px-3.5 py-2 text-left font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          edit
                        </span>
                        <span>Editar</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={async () => {
                          setShowPostMenu(false);
                          setConfirmDelete({ type: "post", id: post.id });
                        }}
                        className="px-3.5 py-2 text-left font-label text-label-md text-red-600 dark:text-red-400 hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          delete
                        </span>
                        <span>Excluir</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyPostUrl}
                        className="px-3.5 py-2 text-left font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {copiedUrl ? "check" : "link"}
                        </span>
                        <span>{copiedUrl ? "URL Copiada!" : "Copiar URL"}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleCopyPostUrl}
                        className="px-3.5 py-2 text-left font-label text-label-md text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {copiedUrl ? "check" : "link"}
                        </span>
                        <span>{copiedUrl ? "URL Copiada!" : "Copiar URL"}</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={handleReportPost}
                        className="px-3.5 py-2 text-left font-label text-label-md text-red-600 dark:text-red-400 hover:bg-light-surface-container dark:hover:bg-[#31353C] inline-flex items-center gap-2"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          flag
                        </span>
                        <span>Denunciar</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* 2. Conteúdo do Post */}
        <div className="px-gutter-lg pb-gutter-md">
          {isEditingPost ? (
            <form onSubmit={handleSaveEdit} className="flex flex-col gap-2">
              <textarea
                rows={3}
                autoFocus
                maxLength={280}
                value={editedContent}
                onChange={(e) => setEditedContent(e.target.value)}
                className="w-full resize-none rounded-md border border-light-primary bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:outline-none"
              />
              <span className={`text-[11px] tabular-nums ${editedContent.length >= 260 ? "text-red-500" : "text-light-on-surface-variant"}`}>
                {editedContent.length}/280
                </span>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditingPost(false)}
                  className="px-3 py-1 rounded-full font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-[#272A31]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!editedContent.trim()}
                  className="px-4 py-1 rounded-full bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50"
                >
                  Salvar
                </button>
              </div>
            </form>
            ) : isFullView ? (
            <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] whitespace-pre-line text-pretty break-words">
              {renderTextWithLinks(postContent)}
            </p>
          ) : (
            <div
              role="link"
              tabIndex={0}
              onClick={() => {
                saveScrollPosition();
                router.push(`/post/${post.id}`);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  saveScrollPosition();
                  router.push(`/post/${post.id}`);
                }
              }}
              className="block group cursor-pointer"
            >
              <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] whitespace-pre-line text-pretty break-words group-hover:opacity-90 transition-opacity">
                {renderTextWithLinks(postContent)}
              </p>
            </div>
          )}

          {/* Bloco do Post Original Compartilhado (se houver) */}
          {post.sharedPost && (
            <div className="mt-gutter-md rounded-lg border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low/50 dark:bg-[#272A31]/40 p-gutter-md">
              {post.sharedPost.isDeleted ? (
                <p className="font-body text-body-md italic text-light-on-surface-variant dark:text-[#C4C5D5] flex items-center gap-2">
                  <span className="material-symbols-outlined text-[18px]">
                    info
                  </span>
                  <span>Esta publicação original não está mais disponível.</span>
                </p>
              ) : (
                <>
                  <div className="flex items-center gap-2.5">
                    <Link
                      href={`/profile/${toProfileUsername(
                        post.sharedPost.author,
                        post.sharedPost.authorUsername
                      )}`}
                      onClick={saveScrollPosition}
                      className="shrink-0 rounded-full"
                    >
                      {post.sharedPost.avatarUrl ? (
                        <img
                          src={post.sharedPost.avatarUrl}
                          alt={post.sharedPost.author}
                          className="w-9 h-9 rounded-full object-cover hover:opacity-90 transition-opacity"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md hover:opacity-90 transition-opacity">
                          {post.sharedPost.initials}
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/profile/${toProfileUsername(
                            post.sharedPost.author,
                            post.sharedPost.authorUsername
                          )}`}
                          onClick={saveScrollPosition}
                          className="font-title text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate"
                        >
                          {post.sharedPost.author}
                        </Link>
                        {post.sharedPost.verified && (
  <span
    className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${
      post.sharedPost.verifiedType === "gold"
        ? "text-[#D4AF37]"
        : "text-[#1A73E8]"
    }`}
    style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
    title={
      post.sharedPost.verifiedType === "gold"
        ? "Conta oficial verificada"
        : "Perfil verificado"
    }
    aria-label={
      post.sharedPost.verifiedType === "gold"
        ? "Conta oficial verificada"
        : "Perfil verificado"
    }
  >
    verified
  </span>
)}
                      </div>
                      <p className="font-body text-[10px] leading-3.5 uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                        {post.sharedPost.roleLine} · {post.sharedPost.timestamp}
                      </p>
                    </div>
                  </div>

                  <p className="mt-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] whitespace-pre-line text-pretty">
                    {renderTextWithLinks(post.sharedPost.content)}
                  </p>

                  {post.sharedPost.imageUrl && (
                    <img
                    src={post.sharedPost.imageUrl}
                    alt={post.sharedPost.imageAlt || `Publicação de ${post.sharedPost.author}`}
                    onClick={() =>
                      setPreviewImage({
                        src: post.sharedPost!.imageUrl!,
                        alt: post.sharedPost!.imageAlt || `Publicação de ${post.sharedPost!.author}`,
                      })
                    }
                    className="mt-2 w-full aspect-video object-cover rounded-md border border-light-outline-variant dark:border-[#444653] cursor-zoom-in hover:opacity-95 transition-opacity"
                    />
                    )}
                </>
              )}
            </div>
          )}

          {post.imageUrl && (
  <div className="w-full overflow-hidden rounded-lg bg-light-surface-container mt-2">
    <img
      src={post.imageUrl}
      alt={post.imageAlt || "Imagem da postagem"}
      onClick={() =>
        setPreviewImage({
          src: post.imageUrl!,
          alt: post.imageAlt || "Imagem da postagem",
        })
      }
      className="w-full h-auto max-h-[520px] object-contain mx-auto cursor-zoom-in hover:opacity-95 transition-opacity"
    />
  </div>
)}
        </div>

        {/* 3. Barra de Métricas */}
        <div className="px-gutter-lg py-gutter-sm flex flex-wrap items-center justify-between gap-gutter-sm text-light-on-surface-variant dark:text-[#C4C5D5]">
          <div className="flex items-center gap-2">
            {reactionsCount === 0 ? (
              <button
                type="button"
                onClick={() => handleSelectReaction("like")}
                className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:text-light-primary dark:hover:text-[#B6C4FF] hover:underline focus-visible:outline-none"
              >
                Seja o Primeiro a Curtir
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveModalTab("reactions")}
                className="inline-flex items-center gap-2 hover:underline focus-visible:outline-none"
                title="Ver quem reagiu"
              >
                <div className="flex items-center -space-x-1.5" aria-hidden="true">
                  {activeReactionTypes.map((rType) => (
                    <span
                      key={rType}
                      className={`w-5 h-5 rounded-full ${REACTIONS_CONFIG[rType].badgeBg} ring-1 ring-white dark:ring-[#1C2026] flex items-center justify-center text-[11px]`}
                    >
                      {REACTIONS_CONFIG[rType].emoji}
                    </span>
                  ))}
                </div>
                <span className="font-body text-label-md tabular-nums">
                  {reactionsCount}
                </span>
              </button>
            )}

            <span aria-hidden="true">·</span>

            <button
              type="button"
              onClick={() => setActiveModalTab("comments")}
              className="font-body text-[11px] uppercase tracking-wide tabular-nums hover:underline focus-visible:outline-none"
            >
              {commentsCount} {commentsCount === 1 ? "COMENTÁRIO" : "COMENTÁRIOS"}
            </button>
          </div>

          {isFullView ? (
            <time className="font-body text-[11px] uppercase tracking-wide tabular-nums">
              {post.timestamp}
              </time>
              ) : (
              <Link
              href={`/post/${post.id}`}
              onClick={saveScrollPosition}
              title="Ver publicação completa"
              className="font-body text-[11px] uppercase tracking-wide tabular-nums hover:underline hover:text-light-primary dark:hover:text-[#B6C4FF]"
              >
                {post.timestamp}
                </Link>
              )}
        </div>

        {/* 4. Barra de Ações */}
        <div className="mx-gutter-lg border-y border-light-outline-variant dark:border-[#444653] py-1 grid grid-cols-3 gap-1">
          <div
            className="relative"
            onMouseEnter={handleMouseEnterPicker}
            onMouseLeave={handleMouseLeavePicker}
          >
            {showReactionPicker && (
              <>
              <div
              className="fixed inset-0 z-10 sm:hidden"
              onClick={() => setShowReactionPicker(false)}
              />
              <div
                role="toolbar"
                aria-label="Escolha uma reação"
                className="absolute bottom-full left-0 mb-1 flex items-center gap-1 bg-light-surface-container-lowest dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] rounded-full px-2 py-1.5 shadow-lg z-20"
              >
                {(Object.keys(REACTIONS_CONFIG) as ReactionType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => handleSelectReaction(type)}
                    title={REACTIONS_CONFIG[type].label}
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-lg hover:scale-125 hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-transform ${
                      userReaction === type ? "bg-light-primary-container/60 scale-110" : ""
                    }`}
                  >
                    {REACTIONS_CONFIG[type].emoji}
                  </button>
                ))}
              </div>
              </>
            )}

            <button
            type="button"
            onClick={handleReactionClick}
            onTouchStart={handleTouchStartReaction}
            onTouchEnd={handleTouchEndReaction}
            onTouchMove={handleTouchEndReaction}
            onTouchCancel={handleTouchEndReaction}
            onContextMenu={(e) => e.preventDefault()}
            aria-pressed={Boolean(userReaction)}
            className={`w-full py-2 rounded-md inline-flex items-center justify-center gap-2 font-label text-label-lg transition-colors select-none ${
              userReaction
              ? `${REACTIONS_CONFIG[userReaction].colorClass} bg-light-primary-container/30`
              : "text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              }`}
              >
              {userReaction ? (
                <>
                  <span className="text-[18px] leading-none">
                    {REACTIONS_CONFIG[userReaction].emoji}
                  </span>
                  <span>{REACTIONS_CONFIG[userReaction].label}</span>
                </>
              ) : (
                <>
                  <span className="material-symbols-outlined text-[20px]">
                    thumb_up
                  </span>
                  <span>Curtir</span>
                </>
              )}
            </button>
          </div>

          <label
            htmlFor={`comment-input-${post.id}`}
            className="cursor-pointer py-2 rounded-md inline-flex items-center justify-center gap-2 font-label text-label-lg text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">
              chat_bubble_outline
            </span>
            <span>Comentar</span>
          </label>

          <button
            type="button"
            onClick={() => setIsShareModalOpen(true)}
            className="py-2 rounded-md inline-flex items-center justify-center gap-2 font-label text-label-lg text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">share</span>
            <span>Compartilhar</span>
          </button>
        </div>

        {/* 5. Prévia de até 2 Comentários */}
        {visibleComments.length > 0 && (
          <div className="px-gutter-lg pt-gutter-md flex flex-col gap-gutter-sm">
            {visibleComments.map((comment) => renderCommentItem(comment, true))}

            {hasMoreComments && (
              <Link
              href={`/post/${post.id}`}
              onClick={saveScrollPosition}
              className="self-start font-label text-label-md text-light-primary dark:text-[#B6C4FF] hover:underline mt-0.5">
                Ver todos os {totalCommentsDisplay} comentários
                </Link>
              )}
          </div>
        )}

        {/* 6. Campo "Adicione um comentário..." */}
        <div className="relative px-gutter-lg py-gutter-md">
          {showCardEmojis && (
            <div className="mb-2 p-1.5 rounded-xl bg-light-surface-container-low dark:bg-[#272A31] border border-light-outline-variant dark:border-[#444653] flex items-center gap-1 flex-wrap">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setCommentText((prev) => prev + emoji)}
                  className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-[#31353C] flex items-center justify-center text-lg transition-transform hover:scale-110"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAddComment(commentText, setCommentText);
              setShowCardEmojis(false);
            }}
            className="flex items-center gap-gutter-md"
          >
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0"
            >
              {currentUserAvatar ? (
            <img
              src={currentUserAvatar}
              alt={currentUserName}
              className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0"
            >
              {currentUserInitial}
            </div>
          )}
            </div>

            <div className="relative flex-1 flex items-center">
              <input
                id={`comment-input-${post.id}`}
                type="text"
                maxLength={280}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Adicione um comentário..."
                className="w-full rounded-full bg-light-surface-container-low dark:bg-[#272A31] border border-transparent focus:border-light-outline-variant dark:focus:border-[#444653] pl-gutter-md pr-20 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] placeholder:text-light-on-surface-variant dark:placeholder:text-[#C4C5D5] focus:outline-none transition-colors"
              />

              <div className="absolute right-2 flex items-center gap-0.5">
                <button
                  type="button"
                  onClick={() => setShowCardEmojis((prev) => !prev)}
                  aria-label="Inserir emoji"
                  title="Inserir emoji"
                  className="p-1 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px]">
                    mood
                  </span>
                </button>

                {commentText.trim().length > 0 && (
                  <button
                    type="submit"
                    aria-label="Enviar comentário"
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
        </div>
      </article>

      {/* MODAL: Ver todos os comentários e quem curtiu/reagiu */}
      {activeModalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Detalhes da publicação"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setActiveModalTab(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho do Modal com Abas */}
            <div className="px-gutter-lg pt-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
              <div className="flex items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => setActiveModalTab("comments")}
                  className={`pb-3 font-label text-label-lg border-b-2 transition-colors ${
                    activeModalTab === "comments"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                  }`}
                >
                  Comentários ({commentsCount})
                </button>

                <button
                  type="button"
                  onClick={() => setActiveModalTab("reactions")}
                  className={`pb-3 font-label text-label-lg border-b-2 transition-colors ${
                    activeModalTab === "reactions"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                  }`}
                >
                  Reações ({reactionsCount})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setActiveModalTab(null)}
                aria-label="Fechar modal"
                className="p-1.5 mb-2 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Corpo do Modal */}
            <div className="flex-1 overflow-y-auto p-gutter-lg">
              {activeModalTab === "comments" ? (
                <div className="flex flex-col gap-gutter-md">
                  {comments.length === 0 ? (
                    <p className="text-center font-body text-body-md text-light-on-surface-variant py-6">
                      Nenhum comentário ainda. Seja o primeiro a comentar!
                    </p>
                  ) : (
                    comments.map((comment) => renderCommentItem(comment, false))
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {reactionsList.length === 0 ? (
                    <p className="text-center font-body text-body-md text-light-on-surface-variant py-6">
                      Nenhuma reação registrada ainda.
                    </p>
                  ) : (
                    reactionsList.map((item) => {
                      const reactionUserUrl = `/profile/${toProfileUsername(
                        item.name,
                        item.username
                      )}`;

                      return (
                        <Link
                          key={item.id}
                          href={reactionUserUrl}
                          onClick={saveScrollPosition}
                          className="flex items-center justify-between gap-3 py-1.5 rounded-lg px-2 -mx-2 hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="relative shrink-0">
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
                                {REACTIONS_CONFIG[item.reaction].emoji}
                              </span>
                            </div>
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1 min-w-0">
                                <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate">
                                  {item.name}
                                </p>
                                {item.verified && (
                                  <span
                                    className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${item.verifiedType === "gold"
                                        ? "text-[#D4AF37]"
                                        : "text-[#1A73E8]"
                                      }`}
                                    style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
                                    title={
                                      item.verifiedType === "gold"
                                        ? "Conta oficial verificada"
                                        : "Perfil verificado"
                                    }
                                    aria-label={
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
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Rodapé do Modal */}
            {activeModalTab === "comments" && (
              <div className="relative border-t border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026]">
                {showModalEmojis && (
                  <div className="px-gutter-md pt-2 pb-1 flex items-center gap-1.5 flex-wrap border-b border-light-outline-variant/50 dark:border-[#444653]/50">
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() =>
                          setModalCommentText((prev) => prev + emoji)
                        }
                        className="w-8 h-8 rounded-full hover:bg-light-surface-container dark:hover:bg-[#272A31] flex items-center justify-center text-lg transition-transform hover:scale-110"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleAddComment(modalCommentText, setModalCommentText);
                    setShowModalEmojis(false);
                  }}
                  className="p-gutter-md flex items-center gap-2.5"
                >
                  <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0">
                    {currentUserAvatar ? (
                  <img
                    src={currentUserAvatar}
                    alt={currentUserName}
                    className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0">
                    {currentUserInitial}
                  </div>
                )}
                  </div>

                  <div className="relative flex-1 flex items-center">
                    <input
                      type="text"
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
                    disabled={!modalCommentText.trim()}
                    className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md disabled:opacity-50"
                  >
                    Enviar
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SUB-MODAL: Ver quem reagiu a um comentário específico */}
      {viewingReactionsComment && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reações do comentário"
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-gutter-md"
          onClick={() => setViewingReactionsComment(null)}
        >
          <div
            className="w-full max-w-sm max-h-[70vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                Reações ({viewingReactionsComment.reactionsCount ?? 0})
              </h3>
              <button
                type="button"
                onClick={() => setViewingReactionsComment(null)}
                aria-label="Fechar"
                className="p-1 rounded-full text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-sm">
              {(viewingReactionsComment.reactionsList ?? []).length === 0 ? (
                <p className="text-center font-body text-body-md text-light-on-surface-variant py-4">
                  Nenhuma reação detalhada disponível.
                </p>
              ) : (
                viewingReactionsComment.reactionsList!.map((item) => {
                  const commentReactionUserUrl = `/profile/${toProfileUsername(
                    item.name,
                    item.username
                  )}`;

                  return (
                    <Link
                      key={item.id}
                      href={commentReactionUserUrl}
                      onClick={() => {
                        saveScrollPosition();
                        setViewingReactionsComment(null);
                      }}
                      className="flex items-center gap-3 py-1.5 px-2 -mx-2 rounded-lg hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
                    >
                      <div className="relative shrink-0">
                        <div className="relative shrink-0">
                        {item.avatarUrl ? (
                          <img
                            src={item.avatarUrl}
                            alt={item.name}
                            className="w-9 h-9 rounded-full object-cover border border-light-outline-variant"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md">
                            {item.initials}
                          </div>
                        )}
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white dark:bg-[#1C2026] shadow-xs flex items-center justify-center text-xs">
                          {REACTIONS_CONFIG[item.reaction].emoji}
                        </span>
                      </div>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1 min-w-0">
                          <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate">
                            {item.name}
                          </p>
                          {item.verified && (
                            <span
                              className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${item.verifiedType === "gold"
                                  ? "text-[#D4AF37]"
                                  : "text-[#1A73E8]"
                                }`}
                              style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
                              title={
                                item.verifiedType === "gold"
                                  ? "Conta oficial verificada"
                                  : "Perfil verificado"
                              }
                              aria-label={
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
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Compartilhar publicação com comentário */}
      {isShareModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Compartilhar publicação"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setIsShareModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                Compartilhar publicação
              </h3>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                aria-label="Fechar"
                className="p-1 rounded-full text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <form onSubmit={handleConfirmShare} className="p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0">
                  {currentUserAvatar ? (
            <img
              src={currentUserAvatar}
              alt={currentUserName}
              className="w-9 h-9 rounded-full object-cover border border-light-outline-variant shrink-0"
            />
          ) : (
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0"
            >
              {currentUserInitial}
            </div>
          )}
                </div>
                <textarea
                  rows={3}
                  autoFocus
                  maxLength={280}
                  value={shareComment}
                  onChange={(e) => setShareComment(e.target.value)}
                  placeholder="Escreva algo sobre esta publicação (opcional)..."
                  className="w-full resize-none rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                />
              </div>

              <div className="rounded-lg border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low/60 dark:bg-[#272A31]/50 p-3 text-sm">
                <p className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]">
                  {(post.sharedPost ?? post).author}
                </p>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] line-clamp-3 mt-1">
                  {post.sharedPost ? post.sharedPost.content : postContent}
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(false)}
                  className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container dark:hover:bg-[#272A31]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container transition-colors"
                >
                  <span>Publicar compartilhamento</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* MODAL: Confirmação de exclusão */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão"
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => !isDeleting && setConfirmDelete(null)}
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
                  {confirmDelete.type === "post"
                    ? "Excluir publicação?"
                    : confirmDelete.type === "comment"
                    ? "Excluir comentário?"
                    : "Excluir resposta?"}
                </h3>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] mt-1">
                  {confirmDelete.type === "post"
                    ? "Essa ação não pode ser desfeita. A publicação e os comentários serão removidos."
                    : confirmDelete.type === "comment"
                    ? "Essa ação não pode ser desfeita. O comentário e as respostas dele serão removidos."
                    : "Essa ação não pode ser desfeita."}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-full bg-red-600 text-white font-label text-label-md hover:bg-red-700 disabled:opacity-50 transition-colors"
              >
                {isDeleting ? "Excluindo..." : "Excluir"}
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
<ReportModal
        isOpen={isReportModalOpen}
        targetType="post"
        targetId={post.id}
        onClose={() => setIsReportModalOpen(false)}
      />
    </>
  );
}