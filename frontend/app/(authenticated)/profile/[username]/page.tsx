"use client";

import Link from "next/link";
import React, { useEffect, useRef, useState } from "react";
import { API_URL, AuthenticatedUser, fetchCurrentUser } from "@/lib/api";
import { useParams, usePathname } from "next/navigation";
import { PostCard, CorporatePost, SharedPostSnapshot } from "@/components/PostCard";
import { AvatarPreviewModal } from "@/components/AvatarPreviewModal";
import { ChatContact } from "@/components/DirectChatWidget";
import ProfileLoadingSkeleton from "./loading";

type ProfileTab = "perfil" | "postagens" | "sobre";

interface UserProfileData {
  username: string;
  name: string;
  verified: boolean;
  verifiedType?: string;
  roleLine: string;
  initials: string;
  avatarUrl?: string;
  coverUrl?: string;
  followersCount: number;
  followingCount: number;
  isOwnProfile?: boolean;
  // Aba: Perfil (Dados corporativos fixos)
  empresa: string;
  unidade: string;
  departamento: string;
  aniversario: string;
  // Aba: Perfil (Campos editáveis)
  sobreMim: string;
  reconhecimentos: string[];
  instituicao: string;
  ensinos: string;
  cursos: string;
  dataFormacao: string;
  competencias: string;
  ferramentas: string;
  cursosComplementares: string;
  certificacoes: string;
  idiomas: string;
  experiencias: string;
  experienciasAnteriores: string;
  interessesCarreira: string;
  // Aba: Sobre
  dataEntrada: string;
  estado: string;
}

interface EditableProfileFields {
  avatarUrl: string;
  sobreMim: string;
  instituicao: string;
  ensinos: string;
  cursos: string;
  dataFormacao: string;
  competencias: string;
  ferramentas: string;
  cursosComplementares: string;
  certificacoes: string;
  idiomas: string;
  experiencias: string;
  experienciasAnteriores: string;
  interessesCarreira: string;
}

interface FollowListUser {
  id: string;
  username: string;
  full_name: string;
  role_line: string;
  unit_line: string;
  avatar_url?: string | null;
  verified: boolean;
  verified_type?: string;
  initials: string;
}

const DEFAULT_COVER = "/cover_default.jpg";

const MOCK_PROFILES: Record<string, UserProfileData> = {
  "carlos.davi": {
    username: "carlos.davi",
    name: "Carlos Davi Ribeiro Matias",
    verified: true,
    roleLine: "NDI - JOVEM APRENDIZ (2371)",
    initials: "CD",
    avatarUrl: "",
    coverUrl: DEFAULT_COVER,
    followersCount: 142,
    followingCount: 89,
    empresa: "NDI NOTRE DAME INTERMEDICA SAUDE S.A.",
    unidade: "RJ - Hncr - Hosp Notre Care RJ",
    departamento:
      "Ndi - Hncr - Supply Chain - Almoxarifado - Farmacia Central - Equipe (2263) (249)",
    aniversario: "01/dez.",
    sobreMim: "",
    reconhecimentos: [],
    instituicao: "",
    ensinos: "",
    cursos: "",
    dataFormacao: "",
    competencias: "",
    ferramentas: "",
    cursosComplementares: "",
    certificacoes: "",
    idiomas: "",
    experiencias: "",
    experienciasAnteriores: "",
    interessesCarreira: "",
    dataEntrada: "12/12/2026",
    estado: "CE",
  },
};

const MOCK_USER_POSTS: CorporatePost[] = [
  {
    id: "profile-post-1",
    author: "Carlos Davi Ribeiro Matias",
    verified: true,
    roleLine: "NDI - JOVEM APRENDIZ (2371)",
    unitLine: "RJ - HNCR - HOSP NOTRE CARE RJ",
    initials: "CD",
    content:
      "Iniciando a jornada na equipe de Supply Chain e Farmácia Central! Muito animado para contribuir com a organização e eficiência dos processos da unidade.",
    reactionsCount: 14,
    commentsCount: 2,
    timestamp: "HÁ 2 DIAS",
    comments: [
      {
        id: "pc-1",
        author: "Mariana Silva",
        role: "Enfermeira Coordenadora",
        initials: "MS",
        text: "Seja muito bem-vindo à equipe, Carlos! Sucesso nessa etapa 👏",
        time: "Há 2 dias",
      },
      {
        id: "pc-2",
        author: "Lucas Ferreira",
        role: "Infraestrutura TI",
        initials: "LF",
        text: "Bem-vindo ao time!",
        time: "Há 1 dia",
      },
    ],
    reactionsList: [
      {
        id: "pr-1",
        name: "Mariana Silva",
        role: "Enfermagem · Aldeota",
        initials: "MS",
        reaction: "clap",
      },
      {
        id: "pr-2",
        name: "Lucas Ferreira",
        role: "Infraestrutura TI",
        initials: "LF",
        reaction: "like",
      },
    ],
  },
];

export default function UserProfilePage() {
  const params = useParams<{ username: string }>();
  const pathname = usePathname();
  const rawUsername = decodeURIComponent(params?.username || "carlos.davi");

  const [isLoadingProfile, setIsLoadingProfile] = useState(true);
  const [profile, setProfile] = useState<UserProfileData | null>(null);
  const [isAvatarPreviewOpen, setIsAvatarPreviewOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>("perfil");
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [isTogglingFollow, setIsTogglingFollow] = useState(false);
  const [followModalTab, setFollowModalTab] = useState<"followers" | "following" | null>(null);
  const [followList, setFollowList] = useState<FollowListUser[]>([]);
  const [isLoadingFollowList, setIsLoadingFollowList] = useState(false);
  const [userPosts, setUserPosts] = useState<CorporatePost[]>([]);
  const [isLoadingUserPosts, setIsLoadingUserPosts] = useState(true);
  const [currentUser, setCurrentUser] = useState<AuthenticatedUser | null>(null);

  // Estados do Modal de Edição
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [selectedAvatarFile, setSelectedAvatarFile] = useState<File | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (profile?.username) {
      document.title = profile.username;
    } else {
      document.title = "Perfil";
    }
  }, [profile?.username]);

  const [formData, setFormData] = useState<EditableProfileFields>({
    avatarUrl: "",
    sobreMim: "",
    instituicao: "",
    ensinos: "",
    cursos: "",
    dataFormacao: "",
    competencias: "",
    ferramentas: "",
    cursosComplementares: "",
    certificacoes: "",
    idiomas: "",
    experiencias: "",
    experienciasAnteriores: "",
    interessesCarreira: "",
  });

  // Simula carregamento SPA isolado do perfil (mantendo Header e Chat vivos)
  useEffect(() => {
    if (!rawUsername) return;
    let active = true;
    setIsLoadingProfile(true);

    fetch(`${API_URL}/users/${encodeURIComponent(rawUsername)}`, {
      method: "GET",
      credentials: "include",
      cache: "no-store",
    })
      .then(async (res) => {
        if (!active) return;

        if (!res.ok) {
          setProfile(null);
          setIsLoadingProfile(false);
          return;
        }

        const data = await res.json();
        const formattedEntrada = data.data_entrada
          ? String(data.data_entrada).split("-").reverse().join("/")
          : "Não informado";

        const mapped: UserProfileData = {
          username: data.username,
          name: data.full_name,
          verified: Boolean(data.verified),
          verifiedType: data.verified_type || (data.verified ? "blue" : "none"),
          roleLine: data.role_line,
          initials: data.initials,
          avatarUrl: data.avatar_url || "",
          coverUrl: DEFAULT_COVER,
          followersCount: data.followers_count ?? 0,
          followingCount: data.following_count ?? 0,
          isOwnProfile: Boolean(data.is_own_profile),
          empresa: data.empresa || "",
          unidade: data.unidade || data.unit_line || "",
          departamento: data.departamento || "",
          aniversario: data.aniversario || "Não informado",
          sobreMim: data.sobre_mim ?? "",
          reconhecimentos: [],
          instituicao: data.instituicao ?? "",
          ensinos: data.ensinos ?? "",
          cursos: data.cursos ?? "",
          dataFormacao: data.data_formacao ?? "",
          competencias: data.competencias ?? "",
          ferramentas: data.ferramentas ?? "",
          cursosComplementares: data.cursos_complementares ?? "",
          certificacoes: data.certificacoes ?? "",
          idiomas: data.idiomas ?? "",
          experiencias: data.experiencias ?? "",
          experienciasAnteriores: data.experiencias_anteriores ?? "",
          interessesCarreira: data.interesses_carreira ?? "",
          dataEntrada: formattedEntrada,
          estado: data.estado || "Não informado",
        };

        setProfile(mapped);
        setFollowersCount(mapped.followersCount);
        setIsFollowing(Boolean(data.is_following));
        setIsLoadingProfile(false);
      })
      .catch(() => {
        if (active) {
          setProfile(null);
          setIsLoadingProfile(false);
        }
      });

    return () => {
      active = false;
    };
  }, [rawUsername]);

  useEffect(() => {
    if (!rawUsername) return;
    let active = true;
    setIsLoadingUserPosts(true);

    fetch(
      `${API_URL}/posts?author_username=${encodeURIComponent(
        rawUsername.trim().toLowerCase()
      )}`,
      {
        credentials: "include",
        cache: "no-store",
      }
    )
      .then((res) => (res.ok ? res.json() : []))
      .then((data: CorporatePost[]) => {
        if (!active) return;
        setUserPosts(data);
      })
      .finally(() => {
        if (active) setIsLoadingUserPosts(false);
      });

    return () => {
      active = false;
    };
  }, [rawUsername]);

  useEffect(() => {
    let active = true;
    fetchCurrentUser().then((user) => {
      if (active && user) {
        setCurrentUser(user);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Trava o scroll da página enquanto o modal de edição estiver aberto
  useEffect(() => {
    if (isEditModalOpen || followModalTab) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isEditModalOpen, followModalTab]);

  useEffect(() => {
    const savedTab = sessionStorage.getItem(`profileTab:${pathname}`) as ProfileTab | null;
    if (savedTab === "postagens" || savedTab === "perfil" || savedTab === "sobre") {
      setActiveTab(savedTab);
    }
  }, [pathname]);

  useEffect(() => {
    if (isLoadingProfile || isLoadingUserPosts || userPosts.length === 0) return;

    const key = `scroll:${pathname}`;
    const savedY = sessionStorage.getItem(key);
    if (!savedY) return;

    const targetY = Number(savedY);
    const timer = setTimeout(() => {
      window.scrollTo({ top: targetY, behavior: "instant" });
      sessionStorage.removeItem(key);
    }, 80);

    return () => clearTimeout(timer);
  }, [isLoadingProfile, isLoadingUserPosts, userPosts.length, activeTab, pathname]);

  if (isLoadingProfile) {
    return <ProfileLoadingSkeleton />;
  }

  if (!profile) {
    return (
      <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg text-center">
        <p className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
          Colaborador não encontrado.
        </p>
      </div>
    );
  }

  const isOwnProfile = Boolean(profile.isOwnProfile);

  const handleOpenEditModal = () => {
    setAvatarError("");
    setSelectedAvatarFile(null);
    setFormData({
      avatarUrl: profile.avatarUrl || "",
      sobreMim: profile.sobreMim,
      instituicao: profile.instituicao,
      ensinos: profile.ensinos,
      cursos: profile.cursos,
      dataFormacao: profile.dataFormacao,
      competencias: profile.competencias,
      ferramentas: profile.ferramentas,
      cursosComplementares: profile.cursosComplementares,
      certificacoes: profile.certificacoes,
      idiomas: profile.idiomas,
      experiencias: profile.experiencias,
      experienciasAnteriores: profile.experienciasAnteriores,
      interessesCarreira: profile.interessesCarreira,
    });
    setIsEditModalOpen(true);
  };

  const handleAvatarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setAvatarError("Envie uma imagem JPG, PNG ou WebP.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setAvatarError("A imagem deve ter no máximo 5 MB.");
      return;
    }

    setAvatarError("");
    setSelectedAvatarFile(file);

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFormData((prev) => ({ ...prev, avatarUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = () => {
    setSelectedAvatarFile(null);
    setAvatarError("");
    setFormData((prev) => ({ ...prev, avatarUrl: "" }));
    if (avatarInputRef.current) {
      avatarInputRef.current.value = "";
    }
  };

  const handleFieldChange = (
    field: keyof EditableProfileFields,
    value: string
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setAvatarError("");

    const cleanedData: EditableProfileFields = {
      avatarUrl: formData.avatarUrl,
      sobreMim: formData.sobreMim.trim(),
      instituicao: formData.instituicao.trim(),
      ensinos: formData.ensinos.trim(),
      cursos: formData.cursos.trim(),
      dataFormacao: formData.dataFormacao.trim(),
      competencias: formData.competencias.trim(),
      ferramentas: formData.ferramentas.trim(),
      cursosComplementares: formData.cursosComplementares.trim(),
      certificacoes: formData.certificacoes.trim(),
      idiomas: formData.idiomas.trim(),
      experiencias: formData.experiencias.trim(),
      experienciasAnteriores: formData.experienciasAnteriores.trim(),
      interessesCarreira: formData.interessesCarreira.trim(),
    };

    try {
      const encodedUser = encodeURIComponent(profile.username);

      // 1. Se selecionou um arquivo novo, faz upload no Object Storage
      if (selectedAvatarFile) {
        const uploadData = new FormData();
        uploadData.append("file", selectedAvatarFile);

        const resAvatar = await fetch(
          `${API_URL}/users/${encodedUser}/avatar`,
          {
            method: "POST",
            credentials: "include",
            body: uploadData,
          }
        );

        const avatarJson = await resAvatar.json().catch(() => ({}));
        if (!resAvatar.ok) {
          setAvatarError(
            typeof avatarJson?.detail === "string"
              ? avatarJson.detail
              : "Não foi possível enviar a foto."
          );
          setIsSavingProfile(false);
          return;
        }

        cleanedData.avatarUrl = avatarJson.avatar_url || "";
      } else if (!cleanedData.avatarUrl && profile.avatarUrl) {
        // 2. Se tinha foto e o usuário clicou em "Remover"
        await fetch(`${API_URL}/users/${encodedUser}/avatar`, {
          method: "DELETE",
          credentials: "include",
        });
      }

      // 3. Salva os campos textuais do perfil no PostgreSQL
      const res = await fetch(`${API_URL}/users/${encodedUser}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          sobre_mim: cleanedData.sobreMim,
          instituicao: cleanedData.instituicao,
          ensinos: cleanedData.ensinos,
          cursos: cleanedData.cursos,
          data_formacao: cleanedData.dataFormacao,
          competencias: cleanedData.competencias,
          ferramentas: cleanedData.ferramentas,
          cursos_complementares: cleanedData.cursosComplementares,
          certificacoes: cleanedData.certificacoes,
          idiomas: cleanedData.idiomas,
          experiencias: cleanedData.experiencias,
          experiencias_anteriores: cleanedData.experienciasAnteriores,
          interesses_carreira: cleanedData.interessesCarreira,
        }),
      });

      if (!res.ok) {
        setIsSavingProfile(false);
        return;
      }

      setProfile((prev) => (prev ? { ...prev, ...cleanedData } : prev));

      if (cleanedData.avatarUrl) {
        sessionStorage.setItem("user_avatar_url", cleanedData.avatarUrl);
      } else {
        sessionStorage.removeItem("user_avatar_url");
      }
      window.dispatchEvent(
        new CustomEvent("profile-avatar-updated", {
          detail: cleanedData.avatarUrl,
        })
      );

      setSelectedAvatarFile(null);
      setIsEditModalOpen(false);
      setActiveTab("perfil");
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleToggleFollow = async () => {
    if (!profile || isTogglingFollow) return;
    setIsTogglingFollow(true);

    const prevFollowing = isFollowing;
    const prevCount = followersCount;
    const nextFollowing = !prevFollowing;

    // Atualização otimista fora do updater (evita o +2 do Strict Mode)
    setIsFollowing(nextFollowing);
    setFollowersCount(nextFollowing ? prevCount + 1 : Math.max(0, prevCount - 1));

    try {
      const res = await fetch(
        `${API_URL}/users/${encodeURIComponent(profile.username)}/follow`,
        {
          method: "POST",
          credentials: "include",
        }
      );

      if (!res.ok) {
        setIsFollowing(prevFollowing);
        setFollowersCount(prevCount);
        return;
      }

      const data = await res.json();
      setIsFollowing(Boolean(data.is_following));
      setFollowersCount(data.followers_count);
    } catch {
      setIsFollowing(prevFollowing);
      setFollowersCount(prevCount);
    } finally {
      setIsTogglingFollow(false);
    }
  };
  const openFollowModal = async (tab: "followers" | "following") => {
    if (!profile) return;
    setFollowModalTab(tab);
    setIsLoadingFollowList(true);
    setFollowList([]);

    try {
      const res = await fetch(
        `${API_URL}/users/${encodeURIComponent(profile.username)}/${tab}`,
        {
          credentials: "include",
          cache: "no-store",
        }
      );
      if (res.ok) {
        const data: FollowListUser[] = await res.json();
        setFollowList(data);
      }
    } finally {
      setIsLoadingFollowList(false);
    }
  };



  const handleOpenDirectChat = () => {
    const contactPayload: ChatContact = {
      id: profile.username,
      name: profile.name,
      username: profile.username,
      role: profile.roleLine,
      initials: profile.initials,
      avatarUrl: profile.avatarUrl,
      online: true,
    };

    window.dispatchEvent(
      new CustomEvent<ChatContact>("open-direct-chat", {
        detail: contactPayload,
      })
    );
  };

  const handleDeleteUserPost = (postId: string) => {
    setUserPosts((prev) => prev.filter((p) => p.id !== postId));
  };

  const handleShareUserPost = (createdShare: CorporatePost) => {
    if (currentUser && currentUser.username === profile?.username) {
      setUserPosts((prev) => [createdShare, ...prev]);
    }
  };

  const curriculumSections: { label: string; value: string; emptyText: string }[] = [
    {
      label: "Instituição",
      value: profile.instituicao,
      emptyText: "Este usuário ainda não incluiu Instituição em seu perfil",
    },
    {
      label: "Ensinos",
      value: profile.ensinos,
      emptyText: "Este usuário ainda não incluiu Ensinos em seu perfil",
    },
    {
      label: "Cursos",
      value: profile.cursos,
      emptyText: "Este usuário ainda não incluiu Cursos em seu perfil",
    },
    {
      label: "Data de Formação",
      value: profile.dataFormacao,
      emptyText: "Este usuário ainda não incluiu Data de Formação em seu perfil",
    },
    {
      label: "Competências",
      value: profile.competencias,
      emptyText: "Este usuário ainda não incluiu Competências em seu perfil",
    },
    {
      label: "Ferramentas",
      value: profile.ferramentas,
      emptyText: "Este usuário ainda não incluiu Ferramentas em seu perfil",
    },
    {
      label: "Cursos Complementares",
      value: profile.cursosComplementares,
      emptyText: "Este usuário ainda não incluiu Cursos Complementares em seu perfil",
    },
    {
      label: "Certificações",
      value: profile.certificacoes,
      emptyText: "Este usuário ainda não incluiu Certificações em seu perfil",
    },
    {
      label: "Idiomas",
      value: profile.idiomas,
      emptyText: "Este usuário ainda não incluiu Idiomas em seu perfil",
    },
    {
      label: "Experiências",
      value: profile.experiencias,
      emptyText: "Este usuário ainda não incluiu Experiências em seu perfil",
    },
    {
      label: "Experiências Anteriores",
      value: profile.experienciasAnteriores,
      emptyText: "Este usuário ainda não incluiu Experiências Anteriores em seu perfil",
    },
    {
      label: "Interesses de carreira",
      value: profile.interessesCarreira,
      emptyText: "Este usuário ainda não incluiu Interesses de carreira em seu perfil",
    },
  ];

  return (
    <>
      <div className="flex flex-col gap-gutter-md">
        {/* CARD SUPERIOR DO PERFIL */}
        <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] shadow-sm overflow-hidden">
          {/* Foto de Capa Padrão (public/cover_default.jpg) */}
          <div className="relative h-40 sm:h-52 w-full bg-light-surface-container dark:bg-[#272A31]">
            <img
              src={profile.coverUrl || DEFAULT_COVER}
              alt={`Capa de ${profile.name}`}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Informações Principais abaixo da Capa */}
          <div className="px-gutter-lg pb-gutter-md">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 -mt-12 sm:-mt-16 mb-4">
              {/* Foto de Perfil */}
              <div className="relative shrink-0">
                {profile.avatarUrl ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.name}
                    onClick={() => setIsAvatarPreviewOpen(true)}
                    className="w-28 h-28 rounded-full object-cover border-4 border-light-surface-container-lowest dark:border-[#1C2026] cursor-zoom-in hover:opacity-95 transition-opacity"
                  />
                ) : (
                  <div className="w-28 h-28 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-2xl">
                    {profile.initials}
                  </div>
                )}
              </div>

              {/* Ação à direita */}
              {/* Ação à direita */}
              <div className="flex flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto sm:justify-end">
                {isOwnProfile ? (
                  <button
                    type="button"
                    onClick={handleOpenEditModal}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-full border border-light-outline-variant dark:border-[#444653] font-label text-label-md sm:text-label-lg whitespace-nowrap text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
                  >
                    <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                      edit
                    </span>
                    <span>Editar perfil</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={isTogglingFollow}
                      onClick={handleToggleFollow}
                      className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-5 sm:py-2 rounded-full font-label text-label-md sm:text-label-lg whitespace-nowrap transition-colors disabled:opacity-70 ${isFollowing
                          ? "border border-light-outline-variant dark:border-[#444653] text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
                          : "bg-light-primary text-light-on-primary hover:bg-light-on-primary-container"
                        }`}
                    >
                      <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                        {isFollowing ? "check" : "person_add"}
                      </span>
                      <span>{isFollowing ? "Seguindo" : "Seguir"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleOpenDirectChat}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#272A31] font-label text-label-md sm:text-label-lg whitespace-nowrap text-light-on-surface dark:text-[#E0E2EB] hover:bg-light-surface-container dark:hover:bg-[#31353C] transition-colors"
                    >
                      <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                        chat_bubble
                      </span>
                      <span>Enviar mensagem</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Nome, Cargo e Seguidores/Seguindo */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center gap-1.5">
                <h1 className="font-title text-xl sm:text-2xl text-light-on-surface dark:text-[#E0E2EB]">
                  {profile.name}
                </h1>
                {profile.verified && (
                  <span
                    className={`material-symbols-outlined !text-[20px] leading-none shrink-0 ${profile.verifiedType === "gold"
                        ? "text-[#D4AF37]" // Selo dourado (conta oficial)
                        : "text-[#1A73E8]" // Selo azul padrão
                      }`}
                    style={{ fontVariationSettings: "'FILL' 1", fontSize: "20px" }}
                    title={
                      profile.verifiedType === "gold"
                        ? "Conta oficial verificada"
                        : "Perfil verificado"
                    }
                    aria-label={
                      profile.verifiedType === "gold"
                        ? "Conta oficial verificada"
                        : "Perfil verificado"
                    }
                  >
                    verified
                  </span>
                )}
              </div>

              <p className="font-label text-label-lg uppercase tracking-wide text-light-on-surface-variant dark:text-[#C4C5D5]">
                {profile.roleLine}
              </p>

              <div className="flex items-center gap-4 mt-2 text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                <button
                  type="button"
                  onClick={() => openFollowModal("followers")}
                  className="hover:underline focus-visible:outline-none"
                >
                  <strong className="font-label text-light-on-surface dark:text-[#E0E2EB] tabular-nums">
                    {followersCount}
                  </strong>{" "}
                  seguidores
                </button>
                <span>·</span>
                <button
                  type="button"
                  onClick={() => openFollowModal("following")}
                  className="hover:underline focus-visible:outline-none"
                >
                  <strong className="font-label text-light-on-surface dark:text-[#E0E2EB] tabular-nums">
                    {profile.followingCount}
                  </strong>{" "}
                  seguindo
                </button>
              </div>
            </div>
          </div>

          {/* Abas: Perfil | Postagens | Sobre */}
          <div
            role="tablist"
            aria-label="Seções do perfil"
            className="px-gutter-lg border-t border-light-outline-variant dark:border-[#444653] flex items-center gap-6"
          >
            {(
              [
                { id: "perfil", label: "Perfil" },
                { id: "postagens", label: "Postagens" },
                { id: "sobre", label: "Sobre" },
              ] as { id: ProfileTab; label: string }[]
            ).map((tab) => {
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => {
                    setActiveTab(tab.id);
                    sessionStorage.setItem(`profileTab:${pathname}`, tab.id);
                  }}
                  className={`py-3.5 font-label text-label-lg border-b-2 transition-colors ${isSelected
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5] hover:text-light-on-surface dark:hover:text-[#E0E2EB]"
                    }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* ABA 1: PERFIL */}
        {activeTab === "perfil" && (
          <div className="flex flex-col gap-gutter-md">
            <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
              <h2 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] border-b border-light-outline-variant dark:border-[#444653] pb-2">
                Perfil
              </h2>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
                <div>
                  <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                    Empresa
                  </p>
                  <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                    {profile.empresa}
                  </p>
                </div>

                <div>
                  <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                    Unidade
                  </p>
                  <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                    {profile.unidade}
                  </p>
                </div>

                <div className="md:col-span-2">
                  <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                    Departamento
                  </p>
                  <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                    {profile.departamento}
                  </p>
                </div>

                <div>
                  <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                    Aniversário
                  </p>
                  <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                    {profile.aniversario}
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60">
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Sobre mim
                </p>
                <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5 whitespace-pre-line">
                  {profile.sobreMim || "Não Informado"}
                </p>
              </div>
            </section>

            <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                Reconhecimentos
              </h3>
              {profile.reconhecimentos.length === 0 ? (
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] mt-1">
                  Esse usuário não recebeu reconhecimentos
                </p>
              ) : (
                <ul className="mt-2 flex flex-col gap-2">
                  {profile.reconhecimentos.map((rec, i) => (
                    <li
                      key={i}
                      className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      {rec}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
              {curriculumSections.map((sec) => (
                <section
                  key={sec.label}
                  className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm"
                >
                  <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                    {sec.label}
                  </h3>
                  <p
                    className={`font-body text-body-md mt-1 whitespace-pre-line ${sec.value
                        ? "text-light-on-surface dark:text-[#E0E2EB]"
                        : "text-light-on-surface-variant dark:text-[#C4C5D5]"
                      }`}
                  >
                    {sec.value || sec.emptyText}
                  </p>
                </section>
              ))}
            </div>
          </div>
        )}

        {/* ABA 2: POSTAGENS */}
        {activeTab === "postagens" && (
          <div className="flex flex-col gap-gutter-md">
            {isLoadingUserPosts ? (
              <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg space-y-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-44 rounded bg-light-surface-container dark:bg-[#272A31]" />
                    <div className="h-3 w-32 rounded bg-light-surface-container-low dark:bg-[#272A31]/70" />
                  </div>
                </div>
                <div className="h-3.5 w-full rounded bg-light-surface-container dark:bg-[#272A31]" />
              </div>
            ) : userPosts.length === 0 ? (
              <div className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg text-center">
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  {profile?.name || "Este colaborador"} ainda não possui publicações.
                </p>
              </div>
            ) : (
              userPosts.map((post) => (
                <PostCard
                  key={post.id}
                  post={{
                    ...post,
                    avatarUrl: profile.avatarUrl || post.avatarUrl,
                  }}
                  currentUserInitial={currentUser?.initials || "CD"}
                  currentUserName={currentUser?.full_name || "Colaborador"}
                  currentUserAvatar={currentUser?.avatar_url || undefined}
                  currentUserRole={
                    currentUser
                      ? `${currentUser.role_line} · ${currentUser.unit_line}`
                      : undefined
                  }
                  onDelete={handleDeleteUserPost}
                  onShare={handleShareUserPost}
                />
              ))
            )}
          </div>
        )}

        {/* ABA 3: SOBRE */}
        {activeTab === "sobre" && (
          <section className="bg-light-surface-container-lowest dark:bg-[#1C2026] rounded-lg border border-light-outline-variant dark:border-[#444653] p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB] border-b border-light-outline-variant dark:border-[#444653] pb-2">
              Sobre
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Data de Entrada
                </p>
                <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                  {profile.dataEntrada}
                </p>
              </div>

              <div>
                <p className="font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Estado
                </p>
                <p className="font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] mt-0.5">
                  {profile.estado}
                </p>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* MODAL DE EDIÇÃO DO PERFIL */}
      {isEditModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-profile-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setIsEditModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho Fixo do Modal */}
            <div className="px-gutter-lg py-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
              <div>
                <h2
                  id="edit-profile-modal-title"
                  className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]"
                >
                  Editar perfil
                </h2>
                <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                  Atualize sua foto de perfil, apresentação e informações acadêmicas
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                aria-label="Fechar modal de edição"
                className="p-1.5 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Formulário Rolável */}
            <form
              id="edit-profile-form"
              onSubmit={handleSaveProfile}
              className="flex-1 overflow-y-auto p-gutter-lg flex flex-col gap-gutter-lg"
            >
              {/* Seção 0: Foto de Perfil */}
              <div className="flex flex-col sm:flex-row items-center gap-gutter-md pb-gutter-md border-b border-light-outline-variant/60 dark:border-[#444653]/60">
                <div className="relative shrink-0">
                  {formData.avatarUrl ? (
                    <img
                      src={formData.avatarUrl}
                      alt="Prévia da foto de perfil"
                      className="w-20 h-20 rounded-full object-cover border-2 border-light-outline-variant dark:border-[#444653]"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-title text-2xl">
                      {profile.initials}
                    </div>
                  )}
                </div>

                <div className="flex-1 flex flex-col items-center sm:items-start gap-2 text-center sm:text-left">
                  <div>
                    <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB]">
                      Foto de perfil
                    </p>
                    <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                      JPG, PNG ou WebP · Tamanho máximo de 5 MB
                    </p>
                  </div>

                  <input
                    ref={avatarInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleAvatarFileChange}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <button
                      type="button"
                      onClick={() => avatarInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-md hover:opacity-90 transition-opacity"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        photo_camera
                      </span>
                      <span>
                        {formData.avatarUrl ? "Alterar foto" : "Adicionar foto"}
                      </span>
                    </button>

                    {formData.avatarUrl && (
                      <button
                        type="button"
                        onClick={handleRemoveAvatar}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-light-outline-variant dark:border-[#444653] font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          delete
                        </span>
                        <span>Remover</span>
                      </button>
                    )}
                  </div>

                  {avatarError && (
                    <p className="font-body text-label-md text-red-600 dark:text-red-400">
                      {avatarError}
                    </p>
                  )}
                </div>
              </div>

              {/* Seção 1: Apresentação */}
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="edit-sobre-mim"
                  className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB]"
                >
                  Sobre mim
                </label>
                <textarea
                  id="edit-sobre-mim"
                  rows={3}
                  value={formData.sobreMim}
                  onChange={(e) => handleFieldChange("sobreMim", e.target.value)}
                  placeholder="Conte um pouco sobre sua trajetória, área de atuação e objetivos profissionais..."
                  className="w-full resize-none rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] placeholder:text-light-on-surface-variant focus:border-light-primary focus:outline-none"
                />
              </div>

              {/* Seção 2: Formação Acadêmica */}
              <div className="flex flex-col gap-gutter-md pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                  Formação Acadêmica
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-instituicao"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Instituição
                    </label>
                    <input
                      id="edit-instituicao"
                      type="text"
                      value={formData.instituicao}
                      onChange={(e) =>
                        handleFieldChange("instituicao", e.target.value)
                      }
                      placeholder="Ex: Faculdade / Universidade"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-ensinos"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Ensinos (Nível)
                    </label>
                    <input
                      id="edit-ensinos"
                      type="text"
                      value={formData.ensinos}
                      onChange={(e) =>
                        handleFieldChange("ensinos", e.target.value)
                      }
                      placeholder="Ex: Ensino Superior Cursando"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-cursos"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Cursos
                    </label>
                    <input
                      id="edit-cursos"
                      type="text"
                      value={formData.cursos}
                      onChange={(e) =>
                        handleFieldChange("cursos", e.target.value)
                      }
                      placeholder="Ex: Administração"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-data-formacao"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Data de Formação
                    </label>
                    <input
                      id="edit-data-formacao"
                      type="text"
                      value={formData.dataFormacao}
                      onChange={(e) =>
                        handleFieldChange("dataFormacao", e.target.value)
                      }
                      placeholder="Ex: Jan/2028 ou Concluído em 2026"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Seção 3: Competências e Qualificações */}
              <div className="flex flex-col gap-gutter-md pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                  Competências e Qualificações
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
                  <div className="sm:col-span-2 flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-competencias"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Competências
                    </label>
                    <input
                      id="edit-competencias"
                      type="text"
                      value={formData.competencias}
                      onChange={(e) =>
                        handleFieldChange("competencias", e.target.value)
                      }
                      placeholder="Ex: Organização de processos, Atendimento, Desenvolvimento Web..."
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-ferramentas"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Ferramentas
                    </label>
                    <input
                      id="edit-ferramentas"
                      type="text"
                      value={formData.ferramentas}
                      onChange={(e) =>
                        handleFieldChange("ferramentas", e.target.value)
                      }
                      placeholder="Ex: ERP, Pacote Office, Trello..."
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-idiomas"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Idiomas
                    </label>
                    <input
                      id="edit-idiomas"
                      type="text"
                      value={formData.idiomas}
                      onChange={(e) =>
                        handleFieldChange("idiomas", e.target.value)
                      }
                      placeholder="Ex: Português (Nativo), Inglês (Intermediário)"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-cursos-comp"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Cursos Complementares
                    </label>
                    <input
                      id="edit-cursos-comp"
                      type="text"
                      value={formData.cursosComplementares}
                      onChange={(e) =>
                        handleFieldChange("cursosComplementares", e.target.value)
                      }
                      placeholder="Ex: Cursos de especialização, workshops, treinamentos..."
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-certificacoes"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Certificações
                    </label>
                    <input
                      id="edit-certificacoes"
                      type="text"
                      value={formData.certificacoes}
                      onChange={(e) =>
                        handleFieldChange("certificacoes", e.target.value)
                      }
                      placeholder="Ex: Certificações técnicas ou institucionais"
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Seção 4: Experiências e Interesses */}
              <div className="flex flex-col gap-gutter-md pt-2 border-t border-light-outline-variant/60 dark:border-[#444653]/60">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-[#E0E2EB]">
                  Experiências e Interesses
                </h3>

                <div className="grid grid-cols-1 gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-experiencias"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Experiências
                    </label>
                    <textarea
                      id="edit-experiencias"
                      rows={2}
                      value={formData.experiencias}
                      onChange={(e) =>
                        handleFieldChange("experiencias", e.target.value)
                      }
                      placeholder="Atividades e projetos atuais na empresa..."
                      className="w-full resize-none rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-experiencias-ant"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Experiências Anteriores
                    </label>
                    <textarea
                      id="edit-experiencias-ant"
                      rows={2}
                      value={formData.experienciasAnteriores}
                      onChange={(e) =>
                        handleFieldChange(
                          "experienciasAnteriores",
                          e.target.value
                        )
                      }
                      placeholder="Histórico profissional anterior..."
                      className="w-full resize-none rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label
                      htmlFor="edit-interesses"
                      className="font-label text-label-md text-light-on-surface dark:text-[#E0E2EB]"
                    >
                      Interesses de carreira
                    </label>
                    <input
                      id="edit-interesses"
                      type="text"
                      value={formData.interessesCarreira}
                      onChange={(e) =>
                        handleFieldChange("interessesCarreira", e.target.value)
                      }
                      placeholder="Ex: Produto & UX/UI, Mídia & Conteúdo técnico..."
                      className="w-full rounded-md border border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31] px-3 py-2 font-body text-body-md text-light-on-surface dark:text-[#E0E2EB] focus:border-light-primary focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </form>

            {/* Rodapé Fixo com Botões */}
            <div className="px-gutter-lg py-gutter-md border-t border-light-outline-variant dark:border-[#444653] bg-light-surface-container-lowest dark:bg-[#1C2026] flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditModalOpen(false)}
                disabled={isSavingProfile}
                className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="edit-profile-form"
                disabled={isSavingProfile}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container disabled:opacity-50 transition-colors"
              >
                <span className="material-symbols-outlined text-[18px]">
                  check
                </span>
                <span>
                  {isSavingProfile ? "Salvando..." : "Salvar alterações"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* MODAL: Lista de Seguidores e Seguindo */}
      {followModalTab && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Seguidores e seguindo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setFollowModalTab(null)}
        >
          <div
            className="w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Cabeçalho com Abas */}
            <div className="px-gutter-lg pt-gutter-md border-b border-light-outline-variant dark:border-[#444653] flex items-center justify-between">
              <div className="flex items-center gap-gutter-md">
                <button
                  type="button"
                  onClick={() => openFollowModal("followers")}
                  className={`pb-3 font-label text-label-lg border-b-2 transition-colors ${followModalTab === "followers"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                    }`}
                >
                  Seguidores ({followersCount})
                </button>

                <button
                  type="button"
                  onClick={() => openFollowModal("following")}
                  className={`pb-3 font-label text-label-lg border-b-2 transition-colors ${followModalTab === "following"
                      ? "border-light-primary text-light-primary dark:border-[#B6C4FF] dark:text-[#B6C4FF]"
                      : "border-transparent text-light-on-surface-variant dark:text-[#C4C5D5]"
                    }`}
                >
                  Seguindo ({profile.followingCount})
                </button>
              </div>

              <button
                type="button"
                onClick={() => setFollowModalTab(null)}
                aria-label="Fechar modal"
                className="p-1.5 mb-2 rounded-full text-light-on-surface-variant dark:text-[#C4C5D5] hover:bg-light-surface-container dark:hover:bg-[#272A31]"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            {/* Corpo Rolável */}
            <div className="flex-1 overflow-y-auto p-gutter-lg">
              {isLoadingFollowList ? (
                <div className="flex flex-col gap-3 animate-pulse">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="flex items-center gap-3 py-1.5">
                      <div className="w-10 h-10 rounded-full bg-light-surface-container dark:bg-[#272A31]" />
                      <div className="flex-1 space-y-2">
                        <div className="h-3.5 w-40 rounded bg-light-surface-container dark:bg-[#272A31]" />
                        <div className="h-3 w-28 rounded bg-light-surface-container-low dark:bg-[#272A31]/70" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : followList.length === 0 ? (
                <p className="text-center font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5] py-6">
                  {followModalTab === "followers"
                    ? "Nenhum seguidor ainda."
                    : "Ainda não segue nenhum colaborador."}
                </p>
              ) : (
                <div className="flex flex-col gap-gutter-sm">
                  {followList.map((item) => (
                    <Link
                      key={item.id}
                      href={`/profile/${item.username}`}
                      onClick={() => setFollowModalTab(null)}
                      className="flex items-center gap-3 py-1.5 rounded-lg px-2 -mx-2 hover:bg-light-surface-container-low dark:hover:bg-[#272A31] transition-colors"
                    >
                      {item.avatar_url ? (
                        <img
                          src={item.avatar_url}
                          alt={item.full_name}
                          className="w-10 h-10 rounded-full object-cover border border-light-outline-variant shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-light-primary text-light-on-primary flex items-center justify-center font-label text-label-md shrink-0">
                          {item.initials}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1">
                          <p className="font-label text-label-lg text-light-on-surface dark:text-[#E0E2EB] hover:underline truncate">
                            {item.full_name}
                          </p>
                          {item.verified && (
                            <span
                              className={`material-symbols-outlined !text-[14px] leading-none shrink-0 ${item.verified_type === "gold"
                                  ? "text-[#D4AF37]"
                                  : "text-[#1A73E8]"
                                }`}
                              style={{ fontVariationSettings: "'FILL' 1", fontSize: "14px" }}
                              title={
                                item.verified_type === "gold"
                                  ? "Conta oficial verificada"
                                  : "Perfil verificado"
                              }
                            >
                              verified
                            </span>
                          )}
                        </div>
                        <p className="font-body text-label-md text-light-on-surface-variant dark:text-[#C4C5D5] truncate">
                          {item.role_line} · {item.unit_line}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      <AvatarPreviewModal
  src={isAvatarPreviewOpen ? profile.avatarUrl : null}
  alt={profile.name}
  onClose={() => setIsAvatarPreviewOpen(false)}
/>
    </>
  );
};