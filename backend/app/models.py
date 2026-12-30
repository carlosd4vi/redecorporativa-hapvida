import uuid
from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, Date, DateTime, ForeignKey, String, Text, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from sqlalchemy import UniqueConstraint
from app.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String(80), unique=True, nullable=False, index=True)
    email = Column(String(150), unique=True, nullable=False, index=True)
    password_hash = Column(Text, nullable=False)
    full_name = Column(String(150), nullable=False)
    role_line = Column(String(150), nullable=False)
    unit_line = Column(String(150), nullable=False)
    avatar_url = Column(Text, nullable=True)
    verified = Column(Boolean, nullable=False, default=False)
    verified_type = Column(String(20), nullable=False, default="none")
    presence_status = Column(String(20), nullable=False, default="Disponível")
    last_seen_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    profile = relationship(
        "UserProfile", back_populates="user", uselist=False, cascade="all, delete-orphan"
    )


class UserProfile(Base):
    __tablename__ = "user_profiles"

    user_id = Column(
        UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    empresa = Column(String(180), nullable=False)
    unidade = Column(String(180), nullable=False)
    departamento = Column(String(220), nullable=False)
    aniversario = Column(String(20), nullable=True)
    estado = Column(String(2), nullable=True)
    data_entrada = Column(Date, nullable=True)

    sobre_mim = Column(Text, default="")
    instituicao = Column(String(180), default="")
    ensinos = Column(String(150), default="")
    cursos = Column(String(180), default="")
    data_formacao = Column(String(80), default="")
    competencias = Column(Text, default="")
    ferramentas = Column(Text, default="")
    cursos_complementares = Column(Text, default="")
    certificacoes = Column(Text, default="")
    idiomas = Column(String(180), default="")
    experiencias = Column(Text, default="")
    experiencias_anteriores = Column(Text, default="")
    interesses_carreira = Column(Text, default="")
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    user = relationship("User", back_populates="profile")

class PostReaction(Base):
    __tablename__ = "post_reactions"
    __table_args__ = (UniqueConstraint("post_id", "user_id", name="uq_post_user_reaction"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id = Column(UUID(as_uuid=True), ForeignKey("posts.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    reaction_type = Column(String(30), nullable=False, default="like")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    post = relationship("Post", back_populates="reactions")
    user = relationship("User")


class PostComment(Base):
    __tablename__ = "post_comments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    post_id = Column(UUID(as_uuid=True), ForeignKey("posts.id", ondelete="CASCADE"), nullable=False, index=True)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    text = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    post = relationship("Post", back_populates="comments")
    author = relationship("User")

    parent_comment_id = Column(
    UUID(as_uuid=True),
    ForeignKey("post_comments.id", ondelete="CASCADE"),
    nullable=True,
    index=True,
)

class Post(Base):
    __tablename__ = "posts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    shared_post_id = Column(UUID(as_uuid=True), ForeignKey("posts.id", ondelete="SET NULL"), nullable=True, index=True)
    is_share = Column(Boolean, default=False, nullable=False)
    content = Column(Text, nullable=False, default="")
    image_url = Column(String(500), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    author = relationship("User")
    shared_post = relationship("Post", remote_side=[id], foreign_keys=[shared_post_id])
    reactions = relationship("PostReaction", back_populates="post", cascade="all, delete-orphan")
    comments = relationship("PostComment", back_populates="post", cascade="all, delete-orphan", order_by="PostComment.created_at.asc()")
    
class Message(Base):
    __tablename__ = "messages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    sender_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    receiver_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    content = Column(Text, nullable=False)
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    sender = relationship("User", foreign_keys=[sender_id])
    receiver = relationship("User", foreign_keys=[receiver_id])

class Notification(Base):
    __tablename__ = "notifications"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    actor_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    post_id = Column(UUID(as_uuid=True), ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
    type = Column(String(30), nullable=False)  # reaction | comment | share | reply
    message = Column(Text, nullable=False)
    target_tab = Column(String(20), nullable=False, default="comments")
    is_read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    actor = relationship("User", foreign_keys=[actor_id])
    recipient = relationship("User", foreign_keys=[recipient_id])

class Report(Base):
    __tablename__ = "reports"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    reporter_id = Column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    target_type = Column(String(20), nullable=False)
    target_id = Column(UUID(as_uuid=True), nullable=False)
    reason = Column(String(60), nullable=False)
    details = Column(String(50), nullable=False, default="")
    status = Column(String(20), nullable=False, default="open")
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

class Aviso(Base):
    __tablename__ = "avisos"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False, default="")
    image_url = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    author = relationship("User")
    likes = relationship("AvisoLike", back_populates="aviso", cascade="all, delete-orphan")
    comments = relationship("AvisoComment", back_populates="aviso", cascade="all, delete-orphan")
    views = relationship("AvisoView", back_populates="aviso", cascade="all, delete-orphan")


class AvisoLike(Base):
    __tablename__ = "aviso_likes"
    __table_args__ = (UniqueConstraint("aviso_id", "user_id", name="uq_aviso_like_user"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    aviso_id = Column(UUID(as_uuid=True), ForeignKey("avisos.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    aviso = relationship("Aviso", back_populates="likes")
    user = relationship("User")


class AvisoComment(Base):
    __tablename__ = "aviso_comments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    aviso_id = Column(UUID(as_uuid=True), ForeignKey("avisos.id", ondelete="CASCADE"), nullable=False)
    author_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    text = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    aviso = relationship("Aviso", back_populates="comments")
    author = relationship("User")


class AvisoView(Base):
    __tablename__ = "aviso_views"
    __table_args__ = (UniqueConstraint("aviso_id", "user_id", name="uq_aviso_view_user"),)

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    aviso_id = Column(UUID(as_uuid=True), ForeignKey("avisos.id", ondelete="CASCADE"), nullable=False)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    viewed_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    aviso = relationship("Aviso", back_populates="views")
    user = relationship("User")
