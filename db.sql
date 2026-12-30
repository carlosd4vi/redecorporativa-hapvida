-- Extensão para geração de UUIDs
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. Usuários e Perfis
-- ---------------------------------------------------------------------
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(60) NOT NULL UNIQUE,
    email VARCHAR(150) UNIQUE,
    password_hash TEXT NOT NULL,

    -- Identidade e cabeçalho
    full_name VARCHAR(150) NOT NULL,
    initials VARCHAR(4) NOT NULL,
    role_line VARCHAR(150) NOT NULL,
    unit_line VARCHAR(150) NOT NULL,
    avatar_url TEXT,
    cover_url TEXT,

    -- Verificação e presença em tempo real
    verified BOOLEAN NOT NULL DEFAULT FALSE,
    verified_type VARCHAR(10) NOT NULL DEFAULT 'none'
        CHECK (verified_type IN ('none', 'blue', 'gold')),
    presence_status VARCHAR(20) NOT NULL DEFAULT 'Disponível'
        CHECK (presence_status IN ('Disponível', 'Ocupado', 'Ausente', 'Férias')),

    -- Dados corporativos (aba Perfil / Sobre)
    empresa VARCHAR(150) DEFAULT '',
    unidade VARCHAR(150) DEFAULT '',
    departamento VARCHAR(255) DEFAULT '',
    aniversario VARCHAR(20) DEFAULT '',
    data_entrada DATE,
    estado CHAR(2) DEFAULT '',

    -- Campos editáveis do perfil
    sobre_mim TEXT DEFAULT '',
    instituicao VARCHAR(150) DEFAULT '',
    ensinos VARCHAR(150) DEFAULT '',
    cursos VARCHAR(150) DEFAULT '',
    data_formacao VARCHAR(80) DEFAULT '',
    competencias TEXT DEFAULT '',
    ferramentas TEXT DEFAULT '',
    cursos_complementares TEXT DEFAULT '',
    certificacoes TEXT DEFAULT '',
    idiomas VARCHAR(200) DEFAULT '',
    experiencias TEXT DEFAULT '',
    experiencias_anteriores TEXT DEFAULT '',
    interesses_carreira TEXT DEFAULT '',

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 2. Seguidores / Seguindo
-- ---------------------------------------------------------------------
CREATE TABLE follows (
    follower_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    following_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (follower_id, following_id),
    CHECK (follower_id <> following_id)
);

-- ---------------------------------------------------------------------
-- 3. Publicações (com suporte a compartilhamento)
-- ---------------------------------------------------------------------
CREATE TABLE posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content VARCHAR(280) NOT NULL DEFAULT '',
    image_url TEXT,
    image_alt VARCHAR(255),
    shared_post_id UUID REFERENCES posts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 4. Reações em Publicações
-- ---------------------------------------------------------------------
CREATE TABLE post_reactions (
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction VARCHAR(16) NOT NULL
        CHECK (reaction IN ('like', 'clap', 'love', 'haha', 'thinking')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (post_id, user_id)
);

-- ---------------------------------------------------------------------
-- 5. Comentários e Respostas
-- ---------------------------------------------------------------------
CREATE TABLE post_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    parent_comment_id UUID REFERENCES post_comments(id) ON DELETE CASCADE,
    content VARCHAR(280) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 6. Reações em Comentários
-- ---------------------------------------------------------------------
CREATE TABLE comment_reactions (
    comment_id UUID NOT NULL REFERENCES post_comments(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reaction VARCHAR(16) NOT NULL
        CHECK (reaction IN ('like', 'clap', 'love', 'haha', 'thinking')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (comment_id, user_id)
);

-- ---------------------------------------------------------------------
-- 7. Mensagens Diretas (Chat)
-- ---------------------------------------------------------------------
CREATE TABLE chat_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    receiver_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content VARCHAR(280) NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ---------------------------------------------------------------------
-- 8. Notificações
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    actor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type VARCHAR(20) NOT NULL
        CHECK (type IN ('reaction', 'comment', 'share', 'reply', 'follow')),
    post_id UUID REFERENCES posts(id) ON DELETE CASCADE,
    target_tab VARCHAR(20) NOT NULL DEFAULT 'comments'
        CHECK (target_tab IN ('comments', 'reactions')),
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- ---------------------------------------------------------------------
-- 9. Report
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_type VARCHAR(20) NOT NULL
        CHECK (target_type IN ('post', 'comment', 'user')),
    target_id UUID NOT NULL,
    reason VARCHAR(60) NOT NULL
        CHECK (reason IN (
            'spam',
            'assedio_ofensa',
            'conteudo_inadequado',
            'desinformacao',
            'outro'
        )),
    details VARCHAR(50) NOT NULL DEFAULT '',
    status VARCHAR(20) NOT NULL DEFAULT 'open'
        CHECK (status IN ('open', 'reviewing', 'resolved', 'dismissed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- ---------------------------------------------------------------------
-- 10. Avisos
-- ---------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS avisos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL DEFAULT '',
    image_url TEXT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS aviso_likes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aviso_id UUID NOT NULL REFERENCES avisos(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_aviso_like_user UNIQUE (aviso_id, user_id)
);

CREATE TABLE IF NOT EXISTS aviso_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aviso_id UUID NOT NULL REFERENCES avisos(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS aviso_views (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    aviso_id UUID NOT NULL REFERENCES avisos(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_aviso_view_user UNIQUE (aviso_id, user_id)
);

-- ---------------------------------------------------------------------
-- Índices para consultas frequentes
-- ---------------------------------------------------------------------
CREATE INDEX idx_posts_author_created ON posts (author_id, created_at DESC);
CREATE INDEX idx_posts_created ON posts (created_at DESC);
CREATE INDEX idx_post_comments_post ON post_comments (post_id, created_at ASC);
CREATE INDEX idx_post_comments_parent ON post_comments (parent_comment_id);
CREATE INDEX idx_follows_following ON follows (following_id);
CREATE INDEX idx_chat_messages_pair ON chat_messages (sender_id, receiver_id, created_at ASC);
CREATE INDEX idx_chat_messages_unread ON chat_messages (receiver_id, is_read) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_recipient ON notifications (recipient_id, created_at DESC);
CREATE INDEX idx_notifications_unread ON notifications (recipient_id, is_read) WHERE is_read = FALSE;
CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_unique_open ON reports (reporter_id, target_type, target_id) WHERE status = 'open'
CREATE INDEX IF NOT EXISTS idx_avisos_created_at ON avisos(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_avisos_author_id ON avisos(author_id);
CREATE INDEX IF NOT EXISTS idx_aviso_likes_aviso_id ON aviso_likes(aviso_id);
CREATE INDEX IF NOT EXISTS idx_aviso_comments_aviso_id ON aviso_comments(aviso_id);
CREATE INDEX IF NOT EXISTS idx_aviso_views_aviso_id ON aviso_views(aviso_id);