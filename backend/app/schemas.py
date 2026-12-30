from datetime import date
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field

class AvisoViewUserOut(BaseModel):
    id: str
    name: str
    username: str
    role: str
    initials: str
    avatarUrl: Optional[str] = None
    verified: bool = False
    verifiedType: str = "none"
    viewedAt: str

class AvisoCommentCreateIn(BaseModel):
    text: str


class AvisoCommentOut(BaseModel):
    id: str
    author: str
    authorUsername: str
    verified: bool = False
    verifiedType: str = "none"
    roleLine: str
    initials: str
    avatarUrl: Optional[str] = None
    text: str
    time: str
    canDelete: bool = False


class AvisoLikeOut(BaseModel):
    id: str
    name: str
    username: str
    role: str
    initials: str
    avatarUrl: Optional[str] = None
    verified: bool = False
    verifiedType: str = "none"


class AvisoOut(BaseModel):
    id: str
    author: str
    authorUsername: str
    verified: bool
    verifiedType: str
    roleLine: str
    unitLine: str
    initials: str
    avatarUrl: Optional[str] = None
    content: str
    imageUrl: Optional[str] = None
    timestamp: str
    isOwnAviso: bool = False
    likesCount: int = 0
    isLiked: bool = False
    commentsCount: int = 0
    viewsCount: int = 0
    likesList: list[AvisoLikeOut] = []
    viewsList: list[AvisoViewUserOut] = []
    comments: list[AvisoCommentOut] = []

class NewCollaboratorOut(BaseModel):
    id: str
    username: str
    full_name: str
    role_line: str
    unit_line: str
    avatar_url: Optional[str] = None
    verified: bool = False
    verified_type: str = "none"
    initials: str
    joined_at: str

class GuestLoginIn(BaseModel):
    full_name: str

class NotificationOut(BaseModel):
    id: str
    type: str
    message: str
    postId: str
    targetTab: str
    actorName: str
    actorUsername: str
    actorInitials: str
    actorAvatarUrl: Optional[str] = None
    isRead: bool
    time: str

class MessageCreateIn(BaseModel):
    receiver_username: str
    content: str


class MessageOut(BaseModel):
    id: str
    senderUsername: str
    receiverUsername: str
    content: str
    isRead: bool
    isOwnMessage: bool
    createdAt: str
    timestamp: str


class ConversationSummaryOut(BaseModel):
    username: str
    fullName: str
    roleLine: str
    unitLine: str
    avatarUrl: Optional[str] = None
    initials: str
    lastMessage: str
    lastTimestamp: str
    unreadCount: int
    isOnline: bool

class UserProfileUpdate(BaseModel):
    sobre_mim: Optional[str] = None
    instituicao: Optional[str] = None
    ensinos: Optional[str] = None
    cursos: Optional[str] = None
    data_formacao: Optional[str] = None
    competencias: Optional[str] = None
    ferramentas: Optional[str] = None
    cursos_complementares: Optional[str] = None
    certificacoes: Optional[str] = None
    idiomas: Optional[str] = None
    experiencias: Optional[str] = None
    experiencias_anteriores: Optional[str] = None
    interesses_carreira: Optional[str] = None


class UserProfileFullOut(BaseModel):
    id: UUID
    username: str
    email: str
    full_name: str
    role_line: str
    followers_count: int = 0
    following_count: int = 0
    is_following: bool = False
    unit_line: str
    avatar_url: Optional[str] = None
    verified: bool
    verified_type: str = "none"
    presence_status: str
    initials: str
    is_own_profile: bool
    # Dados do user_profiles
    empresa: str
    unidade: str
    departamento: str
    aniversario: Optional[str] = None
    estado: Optional[str] = None
    data_entrada: Optional[date] = None
    sobre_mim: str = ""
    instituicao: str = ""
    ensinos: str = ""
    cursos: str = ""
    data_formacao: str = ""
    competencias: str = ""
    ferramentas: str = ""
    cursos_complementares: str = ""
    certificacoes: str = ""
    idiomas: str = ""
    experiencias: str = ""
    experiencias_anteriores: str = ""
    interesses_carreira: str = ""


class LoginRequest(BaseModel):
    identifier: str = Field(..., description="E-mail corporativo ou username")
    password: str = Field(..., min_length=4)


class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=4, max_length=80)
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str
    role_line: str
    unit_line: str
    empresa: str = "NDI NOTRE DAME INTERMEDICA SAUDE S.A."
    unidade: str
    departamento: str
    aniversario: Optional[str] = None
    estado: Optional[str] = "CE"
    data_entrada: Optional[date] = None


class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str = Field(..., min_length=6)


class UserAuthenticatedOut(BaseModel):
    id: UUID
    username: str
    email: str
    full_name: str
    role_line: str
    unit_line: str
    avatar_url: Optional[str] = None
    verified: bool
    verified_type: str = "none"
    presence_status: str
    initials: str

    class Config:
        from_attributes = True

class CommentUpdateIn(BaseModel):
    text: str = Field(max_length=280)

class CommentReplyOut(BaseModel):
    id: str
    author: str
    authorUsername: Optional[str] = None
    verified: bool = False
    verifiedType: str = "none"
    role: str
    initials: str
    avatarUrl: Optional[str] = None
    text: str
    time: str

class ReactionToggleIn(BaseModel):
    reaction: Optional[str] = "like"


class CommentCreateIn(BaseModel):
    text: str = Field(max_length=280)
    parentCommentId: Optional[str] = None


class PostReactionOut(BaseModel):
    id: str
    name: str
    username: Optional[str] = None
    role: str
    initials: str
    avatarUrl: Optional[str] = None
    reaction: str
    verified: bool = False
    verifiedType: str = "none"


class PostCommentOut(BaseModel):
    id: str
    author: str
    authorUsername: Optional[str] = None
    verified: bool = False
    verifiedType: str = "none"
    role: str
    initials: str
    avatarUrl: Optional[str] = None
    text: str
    time: str
    replies: list[CommentReplyOut] = []


class PostUpdateIn(BaseModel):
    content: str = Field(max_length=280)


class SharedPostSnapshotOut(BaseModel):
    id: str
    author: str
    authorUsername: str
    verified: bool
    verifiedType: str = "none"
    roleLine: str
    unitLine: str
    avatarUrl: Optional[str] = None
    initials: str
    content: str
    imageUrl: Optional[str] = None
    timestamp: str
    isDeleted: bool = False


class CorporatePostOut(BaseModel):
    id: str
    author: str
    authorUsername: str
    verified: bool
    verifiedType: str = "none"
    roleLine: str
    unitLine: str
    initials: str
    avatarUrl: Optional[str] = None
    content: str
    imageUrl: Optional[str] = None
    reactionsCount: int
    commentsCount: int
    timestamp: str
    userReaction: Optional[str] = None
    isOwnPost: bool
    comments: list[PostCommentOut]
    reactionsList: list[PostReactionOut]
    sharedPost: Optional[SharedPostSnapshotOut] = None

class PublicOfficialPostOut(BaseModel):
    id: str
    author: str
    verified: bool = True
    verifiedType: str = "gold"
    roleLine: str
    unitLine: str
    avatarUrl: Optional[str] = None
    initials: str
    content: str
    imageUrl: Optional[str] = None
    reactionsCount: int = 0
    commentsCount: int = 0
    timestamp: str