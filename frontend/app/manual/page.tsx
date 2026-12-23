import Link from "next/link";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";

const MANUAL_STEPS = [
  {
    number: 1,
    title: "Como acessar o sistema",
    description:
      "Abra o navegador no computador ou celular e acesse o endereço oficial da plataforma.",
    tips: [
      "Confira se o link está digitado corretamente na barra de endereço.",
      "No primeiro acesso do dia, o servidor pode levar de 30 a 60 segundos para acordar.",
    ],
    image: "/manual/img-01-tela-inicial.webp",
    imageHint:
      "Print da tela de login aberta no navegador, destacando o endereço e o formulário.",
  },
  {
    number: 2,
    title: "Fazendo login, criando conta ou entrando como visitante",
    description:
      "Se já tem conta, informe seu e-mail e senha e clique em Entrar. No primeiro acesso, clique em Criar conta. Se quiser apenas conhecer, use a opção de visitante (se disponível).",
    tips: [
      "Não compartilhe sua senha com outras pessoas.",
      "Se voltar para a tela de login ao entrar, verifique se cookies de terceiros não estão bloqueados.",
    ],
    image: "/manual/img-02-login-cadastro.webp",
    imageHint:
      "Print dos campos de e-mail, senha e botões Entrar / Criar conta / Visitante.",
  },
  {
    number: 3,
    title: "Conhecendo o Feed",
    description:
      "Após entrar, você verá o menu superior (Início, Perfil e Sair), a caixa para criar novas publicações e a linha do tempo com os posts da equipe.",
    tips: [
      "Use o menu superior para voltar ao início ou abrir o seu perfil a qualquer momento.",
    ],
    image: "/manual/img-03-visao-geral-feed.webp",
    imageHint:
      "Print do feed já logado, mostrando topo, caixa de publicação e pelo menos 1 post.",
  },
  {
    number: 4,
    title: "Como criar uma publicação",
    description:
      "Escreva sua mensagem na caixa do topo do feed. Se colar um link completo (https://...), ele ficará clicável automaticamente. Você também pode anexar uma imagem antes de publicar.",
    tips: [
      "Prefira imagens nítidas e sem dados sensíveis (senhas, e-mails pessoais, chaves).",
    ],
    image: "/manual/img-04-criar-post.webp",
    imageHint:
      "Print da caixa de criação de post preenchida e com o botão Publicar em destaque.",
  },
  {
    number: 5,
    title: "Como interagir com as publicações",
    description:
      "Em cada postagem você pode reagir (passe o mouse sobre Curtir para ver mais emojis), comentar, responder comentários, compartilhar ou clicar na imagem para abri-la em tela cheia.",
    tips: [
      "No menu ⋮ no canto direito do post você pode copiar o link, editar ou excluir (nas suas próprias publicações).",
    ],
    image: "/manual/img-05-interacoes-post.webp",
    imageHint:
      "Print de um post mostrando reações, comentários e o menu ⋮ no canto superior direito.",
  },
  {
    number: 6,
    title: "Acessando o seu perfil",
    description:
      "Clique no seu nome ou foto no menu superior (ou em um post seu) para ver suas informações, foto de perfil e histórico de publicações.",
    tips: [
      "Caso alguma atualização visual não apareça, pressione Ctrl + F5 para recarregar sem cache.",
    ],
    image: "/manual/img-06-perfil.webp",
    imageHint:
      "Print da página /profile/seu-usuario mostrando foto, nome, cargo e publicações.",
  },
];

export default function ManualPage() {
  return (
    <div className="min-h-screen flex flex-col bg-light-surface-container-low dark:bg-[#13161B]">
      <Header />

      <main className="flex-1 py-10 px-4">
        <div className="max-w-3xl mx-auto flex flex-col gap-6">
          {/* Título e botão de voltar */}
          <div className="flex flex-col gap-2">

            <h1 className="font-title text-2xl sm:text-3xl font-semibold text-light-on-surface dark:text-[#E0E2EB]">
              Manual de Acesso
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
              Siga o passo a passo abaixo para acessar e utilizar os principais
              recursos da plataforma.
            </p>
          </div>

          {/* Passos */}
          <div className="flex flex-col gap-5">
            {MANUAL_STEPS.map((step) => (
              <section
                key={step.number}
                className="rounded-xl bg-light-surface-container-lowest dark:bg-[#1C2026] border border-light-outline-variant dark:border-[#444653] p-5 sm:p-6 shadow-sm flex flex-col gap-4"
              >
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 rounded-full bg-light-primary text-light-on-primary font-label text-label-lg flex items-center justify-center shrink-0">
                    {step.number}
                  </span>
                  <div>
                    <h2 className="font-title text-title-md font-semibold text-light-on-surface dark:text-[#E0E2EB]">
                      {step.title}
                    </h2>
                    <p className="mt-1 font-body text-body-md text-light-on-surface-variant dark:text-[#C4C5D5]">
                      {step.description}
                    </p>
                  </div>
                </div>

                {/* Imagem do passo */}
                <figure className="w-full overflow-hidden rounded-lg border border-dashed border-light-outline-variant dark:border-[#444653] bg-light-surface-container-low dark:bg-[#272A31]">
                  <img
                    src={step.image}
                    alt={step.title}
                    className="w-full h-auto max-h-[420px] object-contain mx-auto"
                  />
                  <figcaption className="px-3 py-2 text-[12px] font-body text-light-on-surface-variant dark:text-[#C4C5D5] border-t border-light-outline-variant/60 dark:border-[#444653]/60">
                    <strong>Exemplo ({step.image}):</strong> {step.imageHint}
                  </figcaption>
                </figure>

                {step.tips.length > 0 && (
                  <ul className="list-disc pl-5 flex flex-col gap-1 font-body text-[13px] text-light-on-surface-variant dark:text-[#C4C5D5]">
                    {step.tips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}