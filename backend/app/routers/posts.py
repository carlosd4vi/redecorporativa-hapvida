from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Post, PostComment, PostReaction, User
from app.schemas import (
    CommentCreateIn,
    CorporatePostOut,
    PostCommentOut,
    PostReactionOut,
    PostUpdateIn,
    CommentUpdateIn,
    ReactionToggleIn,
    SharedPostSnapshotOut,
    CommentReplyOut,
    PublicOfficialPostOut,
)
from app.security import build_initials, get_current_user
from app.storage import upload_image_to_storage, delete_image_from_storage
from app.routers.notifications import create_notification
from app.rate_limit import enforce_rate_limit

router = APIRouter(prefix="/posts", tags=["Feed e Postagens"])


def _format_relative_time(dt: datetime) -> str:
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    diff = int((now - dt).total_seconds())
    if diff < 60:
        return "AGORA"
    if diff < 3600:
        mins = diff // 60
        return f"HÁ {mins} MIN"
    if diff < 86400:
        hours = diff // 3600
        return f"HÁ {hours} H"
    days = diff // 86400
    return f"HÁ {days} DIA" if days == 1 else f"HÁ {days} DIAS"


def _serialize_post(post: Post, current_user: User) -> CorporatePostOut:
    user_reaction = next(
        (r.reaction_type for r in post.reactions if r.user_id == current_user.id),
        None,
    )

    shared_snapshot = None
    if post.is_share:
        if post.shared_post is None:
            shared_snapshot = SharedPostSnapshotOut(
                id="deleted",
                author="",
                authorUsername="",
                verified=False,
                verifiedType="none",
                roleLine="",
                unitLine="",
                initials="",
                content="",
                timestamp="",
                isDeleted=True,
            )
        else:
            orig = post.shared_post
            shared_snapshot = SharedPostSnapshotOut(
                id=str(orig.id),
                author=orig.author.full_name,
                authorUsername=orig.author.username,
                verified=bool(orig.author.verified),
                verifiedType=orig.author.verified_type or ("blue" if orig.author.verified else "none"),
                roleLine=orig.author.role_line,
                unitLine=orig.author.unit_line,
                avatarUrl=orig.author.avatar_url,
                initials=build_initials(orig.author.full_name),
                content=orig.content,
                imageUrl=orig.image_url,
                timestamp=_format_relative_time(orig.created_at),
                isDeleted=False,
            )
    replies_by_parent: dict[UUID, list[PostComment]] = {}
    top_comments: list[PostComment] = []
    for c in sorted(post.comments, key=lambda x: x.created_at):
        if c.parent_comment_id:
            replies_by_parent.setdefault(c.parent_comment_id, []).append(c)
        else:
            top_comments.append(c)

    return CorporatePostOut(
        id=str(post.id),
        author=post.author.full_name,
        authorUsername=post.author.username,
        verified=bool(post.author.verified),
        verifiedType=post.author.verified_type or ("blue" if post.author.verified else "none"),
        roleLine=post.author.role_line,
        unitLine=post.author.unit_line,
        initials=build_initials(post.author.full_name),
        avatarUrl=post.author.avatar_url,
        content=post.content,
        imageUrl=post.image_url,
        reactionsCount=len(post.reactions),
        commentsCount=len(post.comments),
        timestamp=_format_relative_time(post.created_at),
        userReaction=user_reaction,
        isOwnPost=(post.author_id == current_user.id),
        comments=[
            PostCommentOut(
                id=str(c.id),
                author=c.author.full_name,
                authorUsername=c.author.username,
                verified=bool(c.author.verified),
                verifiedType=c.author.verified_type or ("blue" if c.author.verified else "none"),
                role=c.author.role_line,
                initials=build_initials(c.author.full_name),
                avatarUrl=c.author.avatar_url,
                text=c.text,
                time=_format_relative_time(c.created_at),
                replies=[
                    CommentReplyOut(
                        id=str(r.id),
                        author=r.author.full_name,
                        authorUsername=r.author.username,
                        verified=bool(r.author.verified),
                        verifiedType=r.author.verified_type or ("blue" if r.author.verified else "none"),
                        role=r.author.role_line,
                        initials=build_initials(r.author.full_name),
                        avatarUrl=r.author.avatar_url,
                        text=r.text,
                        time=_format_relative_time(r.created_at),
                    )
                    for r in replies_by_parent.get(c.id, [])
                ],
            )
            for c in top_comments
        ],
        reactionsList=[
            PostReactionOut(
                id=str(r.id),
                name=r.user.full_name,
                username=r.user.username,
                role=f"{r.user.role_line} · {r.user.unit_line}",
                initials=build_initials(r.user.full_name),
                avatarUrl=r.user.avatar_url,
                reaction=r.reaction_type,
            )
            for r in post.reactions
        ],
        sharedPost=shared_snapshot,
    )


def _load_post_or_404(post_id: UUID, db: Session) -> Post:
    post = (
        db.query(Post)
        .options(
            joinedload(Post.author),
            joinedload(Post.shared_post).joinedload(Post.author),
            joinedload(Post.reactions).joinedload(PostReaction.user),
            joinedload(Post.comments).joinedload(PostComment.author),
        )
        .filter(Post.id == post_id)
        .first()
    )
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Postagem não encontrada.")
    return post


@router.get("", response_model=list[CorporatePostOut])
def list_posts(
    author_username: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    query = (
        db.query(Post)
        .options(
            joinedload(Post.author),
            joinedload(Post.shared_post).joinedload(Post.author),
            joinedload(Post.reactions).joinedload(PostReaction.user),
            joinedload(Post.comments).joinedload(PostComment.author),
        )
        .order_by(Post.created_at.desc())
    )
    if author_username:
        query = query.join(Post.author).filter(User.username == author_username.strip().lower())

    posts = query.limit(50).all()
    return [_serialize_post(p, current_user) for p in posts]


@router.post("", response_model=CorporatePostOut, status_code=status.HTTP_201_CREATED)
async def create_post(
    content: str = Form(""),
    shared_post_id: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_content = content.strip()

    if len(clean_content) > 280:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A publicação pode ter no máximo 280 caracteres.",
        )
        
    parsed_shared_uuid: Optional[UUID] = None
    is_share = False

    # Limite diário: 10 postagens por usuário (horário de Fortaleza UTC-3)
    BRT = timezone(timedelta(hours=-3))
    now_brt = datetime.now(BRT)
    start_of_day_utc = now_brt.replace(
        hour=0, minute=0, second=0, microsecond=0
    ).astimezone(timezone.utc)

    posts_today = (
        db.query(Post)
        .filter(
            Post.author_id == current_user.id,
            Post.created_at >= start_of_day_utc,
        )
        .count()
    )
    if posts_today >= 10:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Você atingiu o limite diário de 10 publicações. Tente novamente amanhã.",
        )

    if shared_post_id:
        try:
            parsed_shared_uuid = UUID(shared_post_id)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ID de postagem compartilhada inválido.",
            )

        target_post = db.query(Post).filter(Post.id == parsed_shared_uuid).first()
        if not target_post:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Publicação original não encontrada.",
            )

        if target_post.is_share and target_post.shared_post_id:
            parsed_shared_uuid = target_post.shared_post_id

        is_share = True

    if not clean_content and not file and not is_share:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Escreva um texto ou selecione uma imagem para publicar.",
        )

    image_url = None
    if file and file.filename:
        image_url = await upload_image_to_storage(
            file=file, folder=f"posts/{current_user.username}"
        )

    new_post = Post(
        author_id=current_user.id,
        shared_post_id=parsed_shared_uuid,
        is_share=is_share,
        content=clean_content,
        image_url=image_url,
    )
    db.add(new_post)
    db.flush()
    if is_share and parsed_shared_uuid:
       orig_post = db.query(Post).filter(Post.id == parsed_shared_uuid).first()
       if orig_post:
          create_notification(
            db=db,
            recipient_id=orig_post.author_id,
            actor_id=current_user.id,
            post_id=new_post.id,
            notif_type="share",
            message=f"{current_user.full_name} compartilhou sua publicação.",
            target_tab="comments",
        )
    db.commit()

    saved = _load_post_or_404(new_post.id, db)
    return _serialize_post(saved, current_user)

@router.patch("/{post_id}", response_model=CorporatePostOut)
def update_post(
    post_id: UUID,
    payload: PostUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Postagem não encontrada.")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Você só pode editar suas próprias postagens.")

    clean_content = payload.content.strip()
    if not clean_content and not post.image_url and not post.is_share:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A postagem não pode ficar sem texto e sem imagem.",
        )

    if len(clean_content) > 280:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A publicação pode ter no máximo 280 caracteres.",
        )

    post.content = clean_content
    db.commit()

    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)


@router.patch("/{post_id}", response_model=CorporatePostOut)
def update_post(
    post_id: UUID,
    payload: PostUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(Post).filter(Post.id == post_id).first()
    if not post:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Postagem não encontrada.")
    if post.author_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Você só pode editar suas próprias postagens.")

    clean_content = payload.content.strip()
    if not clean_content and not post.image_url and not post.is_share:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A postagem não pode ficar sem texto e sem imagem.",
        )
    if len(clean_content) > 280:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A publicação pode ter no máximo 280 caracteres.",
        )

    post.content = clean_content
    db.commit()

    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)

REACTION_LABELS = {
    "like": "curtiu",
    "clap": "parabenizou",
    "love": "amou",
    "haha": "riu de",
    "thinking": "reagiu com 🤔 em",
}


@router.post("/{post_id}/reactions", response_model=CorporatePostOut)
def toggle_reaction(
    post_id: UUID,
    payload: ReactionToggleIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = _load_post_or_404(post_id, db)
    existing = (
        db.query(PostReaction)
        .filter(PostReaction.post_id == post_id, PostReaction.user_id == current_user.id)
        .first()
    )

    should_notify = False
    if existing:
        if not payload.reaction or existing.reaction_type == payload.reaction:
            db.delete(existing)
        else:
            existing.reaction_type = payload.reaction
            should_notify = True
    elif payload.reaction:
        db.add(
            PostReaction(
                post_id=post_id,
                user_id=current_user.id,
                reaction_type=payload.reaction,
            )
        )
        should_notify = True

    if should_notify and payload.reaction:
        verb = REACTION_LABELS.get(payload.reaction, "reagiu em")
        create_notification(
            db=db,
            recipient_id=post.author_id,
            actor_id=current_user.id,
            post_id=post.id,
            notif_type="reaction",
            message=f"{current_user.full_name} {verb} sua publicação.",
            target_tab="reactions",
        )

    db.commit()
    db.expire_all()
    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)


@router.post("/{post_id}/comments", response_model=CorporatePostOut, status_code=status.HTTP_201_CREATED)
def add_comment(
    post_id: UUID,
    payload: CommentCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_text = payload.text.strip()
    if not clean_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O comentário não pode ser vazio.",
        )

    if len(clean_text) > 280:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O comentário pode ter no máximo 280 caracteres.",
        )

    enforce_rate_limit(
        user_id=str(current_user.id),
        scope="comment",
        max_requests=3,     # máx. 3 comentários ou respostas...
        window_seconds=5,   # ...a cada 5 segundos (acima disso: 5 min de espera)
        label="publicações de comentários",
    )

    post = _load_post_or_404(post_id, db)

    parent_uuid: Optional[UUID] = None
    parent_comment: Optional[PostComment] = None
    if payload.parentCommentId:
        try:
            parent_uuid = UUID(payload.parentCommentId)
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="ID do comentário pai inválido.",
            )
        parent_comment = (
            db.query(PostComment)
            .filter(
                PostComment.id == parent_uuid,
                PostComment.post_id == post_id,
            )
            .first()
        )
        if not parent_comment:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Comentário original não encontrado.",
            )

    db.add(
        PostComment(
            post_id=post_id,
            author_id=current_user.id,
            parent_comment_id=parent_uuid,
            text=clean_text,
        )
    )

    if parent_comment:
        create_notification(
            db=db,
            recipient_id=parent_comment.author_id,
            actor_id=current_user.id,
            post_id=post.id,
            notif_type="reply",
            message=f"{current_user.full_name} respondeu ao seu comentário.",
            target_tab="comments",
        )
        if post.author_id != parent_comment.author_id:
            create_notification(
                db=db,
                recipient_id=post.author_id,
                actor_id=current_user.id,
                post_id=post.id,
                notif_type="comment",
                message=f"{current_user.full_name} respondeu a um comentário na sua publicação.",
                target_tab="comments",
            )
    else:
        create_notification(
            db=db,
            recipient_id=post.author_id,
            actor_id=current_user.id,
            post_id=post.id,
            notif_type="comment",
            message=f"{current_user.full_name} comentou na sua publicação.",
            target_tab="comments",
        )

    db.commit()
    db.expire_all()
    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)

@router.get("/public/hapvida", response_model=list[PublicOfficialPostOut])
def list_public_hapvida_posts(db: Session = Depends(get_db)):
    posts = (
        db.query(Post)
        .join(Post.author)
        .options(
            joinedload(Post.author),
            joinedload(Post.reactions),
            joinedload(Post.comments),
        )
        .filter(User.username == "hapvida")
        .order_by(Post.created_at.desc())
        .limit(3)
        .all()
    )

    return [
        PublicOfficialPostOut(
            id=str(p.id),
            author=p.author.full_name,
            verified=bool(p.author.verified),
            verifiedType=p.author.verified_type or "gold",
            roleLine=p.author.role_line,
            unitLine=p.author.unit_line,
            avatarUrl=p.author.avatar_url,
            initials=build_initials(p.author.full_name),
            content=p.content,
            imageUrl=p.image_url,
            reactionsCount=len(p.reactions),
            commentsCount=len(p.comments),
            timestamp=_format_relative_time(p.created_at),
        )
        for p in posts
    ]

@router.get("/{post_id}", response_model=CorporatePostOut)
def get_post(
    post_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = _load_post_or_404(post_id, db)
    return _serialize_post(post, current_user)

@router.patch("/{post_id}/comments/{comment_id}", response_model=CorporatePostOut)
def update_comment(
    post_id: UUID,
    comment_id: UUID,
    payload: CommentUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = (
        db.query(PostComment)
        .filter(PostComment.id == comment_id, PostComment.post_id == post_id)
        .first()
    )
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comentário não encontrado.",
        )
    if comment.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode editar seus próprios comentários.",
        )

    clean_text = payload.text.strip()
    if not clean_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O comentário não pode ser vazio.",
        )
    if len(clean_text) > 280:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O comentário pode ter no máximo 280 caracteres.",
        )

    comment.text = clean_text
    db.commit()
    db.expire_all()
    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)


@router.delete("/{post_id}/comments/{comment_id}", response_model=CorporatePostOut)
def delete_comment(
    post_id: UUID,
    comment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = (
        db.query(PostComment)
        .filter(PostComment.id == comment_id, PostComment.post_id == post_id)
        .first()
    )
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comentário não encontrado.",
        )
    if comment.author_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode excluir seus próprios comentários.",
        )

    # Como o FK tem ON DELETE CASCADE, excluir o pai também remove as respostas dele
    db.delete(comment)
    db.commit()
    db.expire_all()
    updated = _load_post_or_404(post_id, db)
    return _serialize_post(updated, current_user)