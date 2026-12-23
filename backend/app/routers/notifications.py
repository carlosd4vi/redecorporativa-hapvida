from datetime import datetime, timezone
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session, joinedload
from app.database import get_db
from app.models import Notification, User
from app.schemas import NotificationOut
from app.security import build_initials, get_current_user

router = APIRouter(prefix="/notifications", tags=["Notificações"])


def _relative_time(dt: datetime) -> str:
    now = datetime.now(timezone.utc)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    diff = int((now - dt).total_seconds())
    if diff < 60:
        return "Agora"
    if diff < 3600:
        return f"Há {diff // 60} min"
    if diff < 86400:
        return f"Há {diff // 3600} h"
    days = diff // 86400
    return f"Há {days} dia" if days == 1 else f"Há {days} dias"


def create_notification(
    db: Session,
    recipient_id: UUID,
    actor_id: UUID,
    post_id: UUID,
    notif_type: str,
    message: str,
    target_tab: str = "comments",
) -> None:
    # Nunca notifica o usuário sobre a própria ação
    if recipient_id == actor_id:
        return

    db.add(
        Notification(
            recipient_id=recipient_id,
            actor_id=actor_id,
            post_id=post_id,
            type=notif_type,
            message=message,
            target_tab=target_tab,
        )
    )


@router.get("", response_model=list[NotificationOut])
def list_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = (
        db.query(Notification)
        .options(joinedload(Notification.actor))
        .filter(Notification.recipient_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(30)
        .all()
    )
    return [
        NotificationOut(
            id=str(n.id),
            type=n.type,
            message=n.message,
            postId=str(n.post_id),
            targetTab=n.target_tab,
            actorName=n.actor.full_name,
            actorUsername=n.actor.username,
            actorInitials=build_initials(n.actor.full_name),
            actorAvatarUrl=n.actor.avatar_url,
            isRead=n.is_read,
            time=_relative_time(n.created_at),
        )
        for n in rows
    ]


@router.patch("/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_as_read(
    notification_id: UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    notif = (
        db.query(Notification)
        .filter(
            Notification.id == notification_id,
            Notification.recipient_id == current_user.id,
        )
        .first()
    )
    if not notif:
        raise HTTPException(status_code=404, detail="Notificação não encontrada.")
    notif.is_read = True
    db.commit()


@router.patch("/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    (
        db.query(Notification)
        .filter(
            Notification.recipient_id == current_user.id,
            Notification.is_read.is_(False),
        )
        .update({"is_read": True})
    )
    db.commit()