"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { API_URL, fetchCurrentUser } from "@/lib/api";
import Image from "next/image";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { PublicHapvidaPosts } from "@/components/PublicHapvidaPosts";

export default function HomePage() {
  const [cpf, setCpf] = useState("");
  const [password, setPassword] = useState("");
  const [loginFeedback, setLoginFeedback] = useState<string | null>(null);

  const router = useRouter();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [isGuestModalOpen, setIsGuestModalOpen] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [isCreatingGuest, setIsCreatingGuest] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [isRegisterModalOpen, setIsRegisterModalOpen] = useState(false);

  useEffect(() => {
    fetchCurrentUser().then((user) => {
      if (user) router.replace("/feed");
    });
  }, [router]);

  useEffect(() => {
  document.title = "Início";
}, []);

  useEffect(() => {
    // 1. Garante que o formulário comece limpo e com o botão destravado
    setIsSubmitting(false);
    setLoginError(null);
    setLoginFeedback(null);

    fetchCurrentUser().then((user) => {
      if (user) router.replace("/feed");
    });
  }, [router]);

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginFeedback(null);

    if (!cpf.trim() || !password) {
      setLoginError("Preencha seu Usuário ou e-mail e a senha.");
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          identifier: cpf.trim(),
          password,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setLoginError(
          typeof data?.detail === "string"
            ? data.detail
            : "Credenciais inválidas."
        );
        setIsSubmitting(false);
        return;
      }

      if (data?.avatar_url) {
        sessionStorage.setItem("user_avatar_url", data.avatar_url);
      } else {
        sessionStorage.removeItem("user_avatar_url");
      }

      // 2. Limpa os campos e destrava o botão ANTES de redirecionar
      setCpf("");
      setPassword("");
      setIsSubmitting(false);
      router.replace("/feed");
    } catch {
      setLoginError("Erro ao conectar com a API. Verifique se o backend está ativo.");
      setIsSubmitting(false);
    }
  };
  const handleGuestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestError(null);

    if (guestName.trim().length < 2) {
      setGuestError("Digite seu nome para continuar.");
      return;
    }

    setIsCreatingGuest(true);
    try {
      const res = await fetch(`${API_URL}/auth/guest`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ full_name: guestName.trim() }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setGuestError(
          typeof data?.detail === "string"
            ? data.detail
            : "Não foi possível entrar como convidado."
        );
        setIsCreatingGuest(false);
        return;
      }

      sessionStorage.removeItem("user_avatar_url");
      setGuestName("");
      setIsCreatingGuest(false);
      setIsGuestModalOpen(false);
      router.replace("/feed");
    } catch {
      setGuestError("Erro ao conectar com a API. Verifique se o backend está ativo.");
      setIsCreatingGuest(false);
    }
  };

  return (
    <>
      <Header />
      {/* Main Content */}
      <main id="inicio" className="max-w-7xl mx-auto px-gutter-lg py-gutter-lg">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
          {/* COLUNA DE LOGIN: order-1 no mobile (aparece primeiro), lg:order-2 no desktop (direita) */}
          <aside
            id="acesso-colaborador"
            aria-label="Acesso do colaborador"
            className="order-1 lg:order-2 lg:col-span-5 flex flex-col gap-gutter-md lg:sticky lg:top-gutter-lg"
          >
            <div className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant p-gutter-xl shadow-sm flex flex-col gap-gutter-lg">
              <div className="flex items-center justify-between gap-gutter-sm">
                <Image
                  src="/logo2.png"
                  alt="Hapvida"
                  width={170}
                  height={46}
                  priority
                  className="h-8 w-auto object-contain"
                />
              </div>

              {/* Help Banner */}
              <div className="bg-light-surface-container-low rounded-md p-gutter-md flex items-start gap-gutter-sm border border-light-outline-variant/60">
                <span
                  className="material-symbols-outlined text-light-primary text-title-lg shrink-0"
                  aria-hidden="true"
                >
                  help
                </span>
                <div className="flex flex-col gap-gutter-xs">
                  <p className="font-body text-body-md text-light-on-surface">
                    Dúvidas no acesso? Veja o passo a passo.
                  </p>
                  <Link
                    href="/manual"
                    className="font-label text-label-md text-light-primary underline hover:text-light-on-primary-container"
                  >
                    Acessar manual
                  </Link>
                </div>
              </div>

              {/* Login Form */}
              <form
                onSubmit={handleLoginSubmit}
                className="flex flex-col gap-gutter-md"
                noValidate
              >
                <label className="flex flex-col gap-gutter-xs w-full">
                  <span className="font-label text-label-lg text-light-primary">
                    Email ou Username
                  </span>
                  <input
                    type="text"
                    name="cpf"
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value)}
                    autoComplete="username"
                    placeholder="Digite seu CPF ou matrícula"
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors"
                  />
                </label>

                <div className="flex flex-col gap-gutter-xs w-full">
                  <div className="flex items-center justify-between gap-gutter-sm">
                    <label
                      htmlFor="login-password"
                      className="font-label text-label-lg text-light-primary"
                    >
                      Senha
                    </label>
                   {/* <a
                      href="#esqueci-senha"
                      className="font-label text-label-md text-light-primary underline hover:text-light-on-primary-container"
                    >
                      Esqueci minha senha
                    </a> */}
                  </div>
                  <input
                    id="login-password"
                    type="password"
                    name="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    placeholder="Digite sua senha"
                    className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors"
                >
                  <span>{isSubmitting ? "Acessando..." : "Acessar conta"}</span>
                  <span
                    className="material-symbols-outlined text-title-md"
                    aria-hidden="true"
                  >
                    login
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGuestError(null);
                    setIsGuestModalOpen(true);
                  }}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface-container-low text-light-on-surface border border-light-outline-variant font-label text-label-lg hover:bg-light-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors"
                >
                  <span
                    className="material-symbols-outlined text-title-md"
                    aria-hidden="true"
                  >
                    person
                  </span>
                  <span>Entrar como convidado</span>
                </button>

                {loginError && (
                  <p
                    className="font-body text-body-md text-light-error bg-light-error-container/40 rounded-md px-gutter-md py-gutter-sm"
                    role="alert"
                  >
                    {loginError}
                  </p>
                )}

                {loginFeedback && (
                  <p
                    className="font-body text-body-md text-success bg-light-surface-container-low rounded-md px-gutter-md py-gutter-sm"
                    role="status"
                  >
                    {loginFeedback}
                  </p>
                )}
              </form>

              {/* Registration CTA */}
              <div className="pt-gutter-md border-t border-light-outline-variant flex flex-col gap-gutter-sm">
                <p className="font-body text-body-md text-light-on-surface-variant text-center">
                  Ainda não é cadastrado?
                </p>
                <button
                  type="button"
                  onClick={() => setIsRegisterModalOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-3 rounded-full bg-light-surface-container-lowest text-light-primary border border-light-primary font-label text-label-lg hover:bg-light-primary-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-light-primary focus-visible:ring-offset-2 transition-colors"
                >
                  <span>Fazer cadastro</span>
                </button>
                <p className="font-label text-label-md text-light-on-surface-variant text-center">
                  Ao se cadastrar ou acessar uma conta, você concorda com as
                  diretrizes internas de comunicação.
                </p>
              </div>
            </div>
          </aside>

          {/* COLUNA DE POSTAGENS: order-2 no mobile (fica abaixo do login), lg:order-1 no desktop (esquerda) */}
          <section
            aria-labelledby="feed-heading"
            className="order-2 lg:order-1 lg:col-span-7 flex flex-col gap-gutter-md"
          >
            <h1 id="feed-heading" className="sr-only">
              Publicações no Início
            </h1>

            <PublicHapvidaPosts />
            {isGuestModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => !isCreatingGuest && setIsGuestModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2
                id="guest-modal-title"
                className="font-title text-title-md text-light-primary"
              >
                Entrar como convidado
              </h2>
              <button
                type="button"
                disabled={isCreatingGuest}
                onClick={() => setIsGuestModalOpen(false)}
                aria-label="Fechar modal"
                className="p-1 rounded-full text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant">
              Informe seu nome para acessar rapidamente. Seu usuário e acesso expira em 30 dias.
            </p>

            <form onSubmit={handleGuestSubmit} className="flex flex-col gap-gutter-md">
              <label className="flex flex-col gap-gutter-xs w-full">
                <span className="font-label text-label-lg text-light-primary">
                  Seu nome
                </span>
                <input
                  type="text"
                  autoFocus
                  maxLength={30}
                  value={guestName}
                  onChange={(e) => setGuestName(e.target.value)}
                  placeholder="Ex: Maria Souza"
                  className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-3 font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:border-light-primary focus:ring-2 focus:ring-light-primary-container focus:outline-none transition-colors"
                />
              </label>

              {guestError && (
                <p
                  className="font-body text-body-md text-light-error bg-light-error-container/40 rounded-md px-gutter-md py-gutter-sm"
                  role="alert"
                >
                  {guestError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isCreatingGuest}
                  onClick={() => setIsGuestModalOpen(false)}
                  className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isCreatingGuest}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container disabled:opacity-60 transition-colors"
                >
                  <span>{isCreatingGuest ? "Entrando..." : "Continuar"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {isRegisterModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="register-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-md backdrop-blur-xs"
          onClick={() => setIsRegisterModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-xl bg-light-surface-container-lowest border border-light-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span
                  className="material-symbols-outlined text-light-primary text-title-lg"
                  aria-hidden="true"
                >
                  info
                </span>
                <h2
                  id="register-modal-title"
                  className="font-title text-title-md text-light-primary"
                >
                  Cadastro indisponível
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                aria-label="Fechar modal"
                className="p-1 rounded-full text-light-on-surface-variant hover:bg-light-surface-container"
              >
                <span className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            </div>

            <p className="font-body text-body-md text-light-on-surface-variant">
              No momento, a criação de novas contas está temporariamente
              indisponível. Para acessar a plataforma, utilize a opção{" "}
              <strong className="text-light-on-surface">
                Entrar como convidado
              </strong>
              .
            </p>

            <div className="flex items-center justify-end gap-2 pt-gutter-xs">
              <button
                type="button"
                onClick={() => setIsRegisterModalOpen(false)}
                className="px-4 py-2 rounded-full font-label text-label-md text-light-on-surface-variant hover:bg-light-surface-container transition-colors"
              >
                Fechar
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsRegisterModalOpen(false);
                  setGuestError(null);
                  setIsGuestModalOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg hover:bg-light-on-primary-container transition-colors"
              >
                <span>Entrar como convidado</span>
              </button>
            </div>
          </div>
        </div>
      )}
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}