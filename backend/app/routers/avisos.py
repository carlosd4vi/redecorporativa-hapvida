from datetime import datetime, timezone
from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Aviso, User
from app.schemas import AvisoOut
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


def _serialize_aviso(aviso: Aviso, current_user: User) -> AvisoOut:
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
        .options(joinedload(Aviso.author))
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
        image_url = await upload_image_to_storage(
            file=file,
            folder="avisos",
        )

    new_aviso = Aviso(
        author_id=current_user.id,
        content=clean_content,
        image_url=image_url,
    )
    db.add(new_aviso)
    db.commit()

    saved = (
        db.query(Aviso)
        .options(joinedload(Aviso.author))
        .filter(Aviso.id == new_aviso.id)
        .first()
    )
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