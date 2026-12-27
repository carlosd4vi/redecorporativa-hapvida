"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { API_URL, AuthenticatedUser, fetchCurrentUser } from "@/lib/api";
import { CorporatePost, PostCard } from "@/components/PostCard";

export default function PostViewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const postId = params?.id;

  const [post, setPost] = useState<CorporatePost | null>(null);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState(false);

  useEffect(() => {
    if (!postId) return;
    let active = true;

    async function load() {
      setLoading(true);
      setNotFoundError(false);

      const user = await fetchCurrentUser();
      if (!active) return;
      if (!user) {
        router.replace("/");
        return;
      }
      setCurrentUser(user);

      try {
        const res = await fetch(`${API_URL}/posts/${postId}`, {
          credentials: "include",
          cache: "no-store",
        });
        if (!res.ok) {
          if (active) setNotFoundError(true);
          return;
        }
        const data: CorporatePost = await res.json();
        if (active) setPost(data);
      } catch {
        if (active) setNotFoundError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [postId, router]);

  return (
    <div className="flex flex-col gap-gutter-lg">
      {loading ? (
        <div className="rounded-lg border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026] p-gutter-lg text-center font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
          Carregando publicação...
        </div>
      ) : notFoundError || !post ? (
        <div className="rounded-lg border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026] p-gutter-lg text-center flex flex-col items-center gap-3">
          <span className="material-symbols-outlined text-[32px] text-light-on-surface-variant dark:text-[#C4C5D5]">
            article
          </span>
          <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB]">
            Esta publicação não foi encontrada ou foi excluída.
          </p>
          <Link
            href="/feed"
            className="px-4 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-md"
          >
            Ir para o feed
          </Link>
        </div>
      ) : (
        <PostCard
          post={post}
          isFullView
          currentUserInitial={currentUser?.initials}
          currentUserName={currentUser?.full_name}
          currentUserUsername={currentUser?.username}
          currentUserVerified={currentUser?.verified}
          currentUserVerifiedType={currentUser?.verified_type}
          currentUserRole={
            currentUser
              ? `${currentUser.role_line} · ${currentUser.unit_line}`
              : undefined
          }
          currentUserAvatar={currentUser?.avatar_url || undefined}
          onDelete={() => router.replace("/feed")}
          onEdit={(_, newContent) =>
            setPost((prev) => (prev ? { ...prev, content: newContent } : prev))
          }
          onShare={(createdShare) => router.push(`/post/${createdShare.id}`)}
        />
      )}
    </div>
  );
}