"use client";

import React, { useEffect, useRef, useState } from "react";
import { API_URL, AuthenticatedUser, fetchCurrentUser } from "@/lib/api";
import { CreatePostBox } from "@/components/CreatePostBox";
import {
  PostCard,
  CorporatePost,
} from "@/components/PostCard";

export default function UserFeedPage() {
  const [posts, setPosts] = useState<CorporatePost[]>([]);
  const [isLoadingInitial, setIsLoadingInitial] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [currentUserAvatar, setCurrentUserAvatar] = useState("");
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState("");

useEffect(() => {
  document.title = "Feed";
}, []);

  // Sincroniza avatar do usuário logado na sessão
  useEffect(() => {
    const savedAvatar = sessionStorage.getItem("user_avatar_url");
    if (savedAvatar) setCurrentUserAvatar(savedAvatar);

    const handleAvatarUpdated = (event: Event) => {
      const customEvent = event as CustomEvent<string>;
      setCurrentUserAvatar(customEvent.detail || "");
    };

    window.addEventListener("profile-avatar-updated", handleAvatarUpdated);
    return () => {
      window.removeEventListener("profile-avatar-updated", handleAvatarUpdated);
    };
  }, []);

  useEffect(() => {
  if (isLoadingInitial || posts.length === 0) return;

  const key = `scroll:${window.location.pathname}`;
  const savedY = sessionStorage.getItem(key);
  if (!savedY) return;

  const targetY = Number(savedY);
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout>;

  const tryScroll = () => {
    window.scrollTo({ top: targetY, behavior: "instant" });
    attempts += 1;

    const reached = Math.abs(window.scrollY - targetY) < 10;
    const canReach = document.documentElement.scrollHeight >= targetY + window.innerHeight * 0.5;

    if (reached || (canReach && attempts >= 3) || attempts >= 10) {
      sessionStorage.removeItem(key);
      return;
    }

    timer = setTimeout(tryScroll, 80);
  };

  timer = setTimeout(tryScroll, 80);
  return () => clearTimeout(timer);
}, [isLoadingInitial, posts.length]);

  useEffect(() => {
    let active = true;
    setIsLoadingInitial(true);

    Promise.all([
      fetchCurrentUser(),
      fetch(`${API_URL}/posts`, {
        credentials: "include",
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : [])),
    ])
      .then(([user, feedPosts]) => {
        if (!active) return;
        if (user) {
          setCurrentUser(user);
          if (user.avatar_url) {
            setCurrentUserAvatar(user.avatar_url);
          }
        }
        setPosts(feedPosts);
      })
      .finally(() => {
        if (active) setIsLoadingInitial(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handlePublishPost = async ({
  content,
  imageFile,
}: {
  content: string;
  imageUrl?: string;
  imageFile?: File | null;
}) => {
  setIsPublishing(true);
  setPublishError("");
  try {
    const formData = new FormData();
    formData.append("content", content);
    if (imageFile) {
      formData.append("file", imageFile);
    }

    const res = await fetch(`${API_URL}/posts`, {
      method: "POST",
      credentials: "include",
      body: formData,
    });

    if (res.ok) {
      const createdPost: CorporatePost = await res.json();
      setPosts((prev) => [createdPost, ...prev]);
    } else {
      const errData = await res.json().catch(() => null);
      setPublishError(
        errData?.detail || "Não foi possível publicar agora. Tente novamente."
      );
    }
  } finally {
    setIsPublishing(false);
  }
};

  const handleDeletePost = (postId: string) => {
    setPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleSharePost = (createdShare: CorporatePost) => {
  setPosts((prev) => [createdShare, ...prev]);
};

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Caixa de Criação de Publicação */}
    <CreatePostBox
        currentUserName={currentUser?.full_name || "Colaborador"}
        currentUserInitials={currentUser?.initials || "..."}
        currentUserAvatar={
          currentUserAvatar || currentUser?.avatar_url || undefined
        }
        onPublish={handlePublishPost}
      />
    {publishError && (
  <div className="bg-red-50 dark:bg-red-950/40 rounded-lg border border-red-200 dark:border-red-800 px-gutter-lg py-3 text-red-700 dark:text-red-300 font-label text-label-md">
    {publishError}
  </div>
)}  

   {isPublishing && (
     <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-primary/40 dark:border-[#B6C4FF]/40 px-gutter-lg py-3 flex items-center gap-3 text-light-primary dark:text-[#B6C4FF]">
       <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin shrink-0" />
       <span className="font-label text-label-md">
         Publicando sua atualização...
       </span>
     </div>
   )}

      {/* Lista de Publicações */}
      {isLoadingInitial ? (
        <div className="flex flex-col gap-gutter-md animate-pulse">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-44 rounded bg-light-surface-container dark:bg-[#272A31]" />
                  <div className="h-3 w-32 rounded bg-light-surface-container-low dark:bg-[#272A31]/70" />
                </div>
              </div>
              <div className="space-y-2">
                <div className="h-3.5 w-full rounded bg-light-surface-container dark:bg-[#272A31]" />
                <div className="h-3.5 w-4/5 rounded bg-light-surface-container dark:bg-[#272A31]" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {posts.length === 0 ? (
            <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg text-center">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                Nenhuma publicação ainda. Seja o primeiro a compartilhar algo com a equipe!
              </p>
            </div>
          ) : (
            posts.map((post) => (
            <PostCard
             key={post.id}
             post={{
               ...post,
               avatarUrl:
                 currentUser && post.authorUsername === currentUser.username
                   ? currentUserAvatar || post.avatarUrl
                   : post.avatarUrl,
             }}
             currentUserInitial={currentUser?.initials || "..."}
             currentUserName={currentUser?.full_name || "Colaborador"}
             currentUserUsername={currentUser?.username}
             currentUserAvatar={
               currentUserAvatar || currentUser?.avatar_url || undefined
             }
             currentUserVerified={currentUser?.verified}
             currentUserVerifiedType={currentUser?.verified_type}
             currentUserRole={
               currentUser
                 ? `${currentUser.role_line} · ${currentUser.unit_line}`
                 : undefined
             }
             onDelete={handleDeletePost}
             onShare={handleSharePost}
           />
            ))
          )}

          {/* Sentinela da rolagem infinita */}
        </>
      )}
    </div>
  );
}