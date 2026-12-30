from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Aviso, AvisoComment, AvisoLike, AvisoView, User
from app.schemas import AvisoCommentCreateIn, AvisoCommentOut, AvisoOut, AvisoLikeOut, AvisoViewUserOut
from app.security import build_initials, get_current_user
from app.storage import delete_image_from_storage, upload_image_to_storage

router = APIRouter(prefix="/avisos", tags=["Avisos"])


def _format_relative_time(dt: datetime) -> str:
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    diff = int((now - dt).total_seconds())
    if diff < 60:
        return "AGORA"
    if diff < 3600:
        return f"HÁ {diff // 60} MIN"
    if diff < 86400:
        return f"HÁ {diff // 3600} H"
    days = diff // 86400
    return f"HÁ {days} DIA" if days == 1 else f"HÁ {days} DIAS"


def _load_aviso_or_404(aviso_id: UUID, db: Session) -> Aviso:
    aviso = (
        db.query(Aviso)
        .options(
            joinedload(Aviso.author),
            joinedload(Aviso.likes).joinedload(AvisoLike.user),
            joinedload(Aviso.views).joinedload(AvisoView.user),
            joinedload(Aviso.comments).joinedload(AvisoComment.author),
        )
        .filter(Aviso.id == aviso_id)
        .first()
    )
    if not aviso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aviso não encontrado.",
        )
    return aviso


def _serialize_aviso(aviso: Aviso, current_user: User) -> AvisoOut:
    is_hapvida = current_user.username.strip().lower() == "hapvida"
    sorted_comments = sorted(aviso.comments, key=lambda c: c.created_at)
    filtered_views = [
        v for v in aviso.views
        if v.user.username.strip().lower() != "hapvida"
    ]

    return AvisoOut(
        id=str(aviso.id),
        author=aviso.author.full_name,
        authorUsername=aviso.author.username,
        verified=bool(aviso.author.verified),
        verifiedType=aviso.author.verified_type or ("gold" if aviso.author.verified else "none"),
        roleLine=aviso.author.role_line,
        unitLine=aviso.author.unit_line,
        initials=build_initials(aviso.author.full_name),
        avatarUrl=aviso.author.avatar_url,
        content=aviso.content,
        imageUrl=aviso.image_url,
        timestamp=_format_relative_time(aviso.created_at),
        isOwnAviso=(aviso.author_id == current_user.id),
        likesCount=len(aviso.likes),
        isLiked=any(l.user_id == current_user.id for l in aviso.likes),
        commentsCount=len(sorted_comments),
        viewsCount=len(filtered_views),
        likesList=[
            AvisoLikeOut(
                id=str(l.id),
                name=l.user.full_name,
                username=l.user.username,
                role=f"{l.user.role_line} · {l.user.unit_line}",
                initials=build_initials(l.user.full_name),
                avatarUrl=l.user.avatar_url,
                verified=bool(l.user.verified),
                verifiedType=l.user.verified_type or ("blue" if l.user.verified else "none"),
            )
            for l in sorted(aviso.likes, key=lambda x: x.created_at, reverse=True)
        ],
        comments=[
            AvisoCommentOut(
                id=str(c.id),
                author=c.author.full_name,
                authorUsername=c.author.username,
                verified=bool(c.author.verified),
                verifiedType=c.author.verified_type or ("blue" if c.author.verified else "none"),
                roleLine=c.author.role_line,
                initials=build_initials(c.author.full_name),
                avatarUrl=c.author.avatar_url,
                text=c.text,
                time=_format_relative_time(c.created_at),
                canDelete=(c.author_id == current_user.id or is_hapvida),
            )
            for c in sorted_comments
        ],
        viewsList=[
            AvisoViewUserOut(
                id=str(v.id),
                name=v.user.full_name,
                username=v.user.username,
                role=f"{v.user.role_line} · {v.user.unit_line}",
                initials=build_initials(v.user.full_name),
                avatarUrl=v.user.avatar_url,
                verified=bool(v.user.verified),
                verifiedType=v.user.verified_type or ("blue" if v.user.verified else "none"),
                viewedAt=_format_relative_time(v.viewed_at),
            )
            for v in sorted(filtered_views, key=lambda x: x.viewed_at, reverse=True)
        ],
    )


def _require_hapvida(current_user: User) -> None:
    if current_user.username.strip().lower() != "hapvida":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Apenas a conta @hapvida pode gerenciar avisos.",
        )


@router.get("", response_model=list[AvisoOut])
def list_avisos(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    avisos = (
        db.query(Aviso)
        .options(
            joinedload(Aviso.author),
            joinedload(Aviso.likes).joinedload(AvisoLike.user),
            joinedload(Aviso.views).joinedload(AvisoView.user),
            joinedload(Aviso.comments).joinedload(AvisoComment.author),
        )
        .order_by(Aviso.created_at.desc())
        .limit(50)
        .all()
    )
    return [_serialize_aviso(a, current_user) for a in avisos]


@router.post("", response_model=AvisoOut, status_code=status.HTTP_201_CREATED)
async def create_aviso(
    content: str = Form(""),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_hapvida(current_user)

    clean_content = content.strip()
    if len(clean_content) > 500:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="O aviso pode ter no máximo 500 caracteres.",
        )
    if not clean_content and not file:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Escreva um texto ou selecione uma imagem para publicar o aviso.",
        )

    image_url = None
    if file and file.filename:
        image_url = await upload_image_to_storage(file=file, folder="avisos")

    new_aviso = Aviso(
        author_id=current_user.id,
        content=clean_content,
        image_url=image_url,
    )
    db.add(new_aviso)
    db.commit()

    saved = _load_aviso_or_404(new_aviso.id, db)
    return _serialize_aviso(saved, current_user)


@router.delete("/{aviso_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_aviso(
    aviso_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _require_hapvida(current_user)

    aviso = db.query(Aviso).filter(Aviso.id == aviso_id).first()
    if not aviso:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Aviso não encontrado.",
        )

    if aviso.image_url:
        delete_image_from_storage(aviso.image_url)

    db.delete(aviso)
    db.commit()
    return None


@router.post("/{aviso_id}/like", response_model=AvisoOut)
def toggle_aviso_like(
    aviso_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    _load_aviso_or_404(aviso_id, db)

    existing = (
        db.query(AvisoLike)
        .filter(AvisoLike.aviso_id == aviso_id, AvisoLike.user_id == current_user.id)
        .first()
    )
    if existing:
        db.delete(existing)
    else:
        db.add(AvisoLike(aviso_id=aviso_id, user_id=current_user.id))

    db.commit()
    db.expire_all()
    return _serialize_aviso(_load_aviso_or_404(aviso_id, db), current_user)


@router.post("/{aviso_id}/comments", response_model=AvisoOut, status_code=status.HTTP_201_CREATED)
def add_aviso_comment(
    aviso_id: UUID,
    payload: AvisoCommentCreateIn,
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

    _load_aviso_or_404(aviso_id, db)
    db.add(AvisoComment(aviso_id=aviso_id, author_id=current_user.id, text=clean_text))
    db.commit()
    db.expire_all()
    return _serialize_aviso(_load_aviso_or_404(aviso_id, db), current_user)


@router.delete("/{aviso_id}/comments/{comment_id}", response_model=AvisoOut)
def delete_aviso_comment(
    aviso_id: UUID,
    comment_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    comment = (
        db.query(AvisoComment)
        .filter(AvisoComment.id == comment_id, AvisoComment.aviso_id == aviso_id)
        .first()
    )
    if not comment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Comentário não encontrado.",
        )

    is_hapvida = current_user.username.strip().lower() == "hapvida"
    if comment.author_id != current_user.id and not is_hapvida:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode excluir seus próprios comentários.",
        )

    db.delete(comment)
    db.commit()
    db.expire_all()
    return _serialize_aviso(_load_aviso_or_404(aviso_id, db), current_user)


@router.post("/{aviso_id}/view")
def register_aviso_view(
    aviso_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.username.strip().lower() != "hapvida":
        stmt = (
            pg_insert(AvisoView)
            .values(aviso_id=aviso_id, user_id=current_user.id)
            .on_conflict_do_nothing(index_elements=["aviso_id", "user_id"])
        )
        db.execute(stmt)
        db.commit()

    aviso = _load_aviso_or_404(aviso_id, db)
    serialized = _serialize_aviso(aviso, current_user)
    return {
        "viewsCount": serialized.viewsCount,
        "viewsList": serialized.viewsList,
    }