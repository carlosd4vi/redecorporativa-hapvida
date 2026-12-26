from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.database import get_db
from app.security import get_current_user
from app.models import Post, PostComment, Report, User

router = APIRouter(prefix="/reports", tags=["reports"])


class ReportCreate(BaseModel):
    target_type: Literal["post", "comment", "user"]
    target_id: UUID
    reason: Literal[
        "spam",
        "assedio_ofensa",
        "conteudo_inadequado",
        "desinformacao",
        "outro",
    ]
    details: str = Field(default="", max_length=50)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_report(
    payload: ReportCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    details = payload.details.strip()

    # Valida se o alvo existe e impede autodenúncia
    if payload.target_type == "post":
        target = db.query(Post).filter(Post.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Publicação não encontrada.")
        if target.author_id == current_user.id:
            raise HTTPException(status_code=400, detail="Você não pode denunciar sua própria publicação.")

    elif payload.target_type == "comment":
        target = db.query(PostComment).filter(PostComment.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Comentário não encontrado.")
        if target.author_id == current_user.id:
            raise HTTPException(status_code=400, detail="Você não pode denunciar seu próprio comentário.")

    elif payload.target_type == "user":
        target = db.query(User).filter(User.id == payload.target_id).first()
        if not target:
            raise HTTPException(status_code=404, detail="Usuário não encontrado.")
        if target.id == current_user.id:
            raise HTTPException(status_code=400, detail="Você não pode denunciar seu próprio perfil.")

    report = Report(
        reporter_id=current_user.id,
        target_type=payload.target_type,
        target_id=payload.target_id,
        reason=payload.reason,
        details=details,
    )

    try:
        db.add(report)
        db.commit()
        db.refresh(report)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Você já enviou uma denúncia em aberto para este post.",
        )

    return {"id": str(report.id), "message": "Denúncia enviada com sucesso."}