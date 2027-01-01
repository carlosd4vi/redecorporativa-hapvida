from datetime import datetime, timezone
from typing import Optional
from uuid import UUID

from fastapi import (
    APIRouter,
    Depends,
    HTTPException,
    WebSocket,
    WebSocketDisconnect,
    status,
)
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session, joinedload

from app.database import SessionLocal, get_db
from app.models import Message, User
from app.schemas import ConversationSummaryOut, MessageCreateIn, MessageOut
from app.security import build_initials, get_current_user
from pydantic import BaseModel
from app.rate_limit import check_rate_limit, enforce_rate_limit

router = APIRouter(prefix="/chat", tags=["Chat e Mensagens"])

ALLOWED_PRESENCE_STATUSES = {"Disponível", "Ocupado", "Ausente", "Férias"}


class PresenceUpdateIn(BaseModel):
    presence_status: str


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


def _serialize_message(msg: Message, viewer_id: UUID) -> dict:
    created = msg.created_at
    if created.tzinfo is None:
        created = created.replace(tzinfo=timezone.utc)
    return {
        "id": str(msg.id),
        "senderUsername": msg.sender.username,
        "receiverUsername": msg.receiver.username,
        "content": msg.content,
        "isRead": bool(msg.is_read),
        "isOwnMessage": msg.sender_id == viewer_id,
        "createdAt": created.isoformat(),
        "timestamp": _format_relative_time(created),
    }


class ConnectionManager:
    def __init__(self) -> None:
        self.active: dict[UUID, set[WebSocket]] = {}

    async def connect(self, user_id: UUID, ws: WebSocket) -> bool:
        await ws.accept()
        was_offline = user_id not in self.active
        self.active.setdefault(user_id, set()).add(ws)
        return was_offline

    def disconnect(self, user_id: UUID, ws: WebSocket) -> bool:
        sockets = self.active.get(user_id)
        if not sockets:
            return False
        sockets.discard(ws)
        if not sockets:
            del self.active[user_id]
            return True
        return False

    def is_online(self, user_id: UUID) -> bool:
        return bool(self.active.get(user_id))

    async def send_to_user(self, user_id: UUID, payload: dict) -> None:
        for ws in list(self.active.get(user_id, ())):
            try:
                await ws.send_json(payload)
            except Exception:
                self.disconnect(user_id, ws)

    async def broadcast_presence(
        self, username: str, is_online: bool, presence_status: str = "Disponível"
    ) -> None:
        payload = {
            "type": "presence",
            "username": username,
            "isOnline": is_online,
            "presenceStatus": presence_status,
        }
        for uid, sockets in list(self.active.items()):
            for ws in list(sockets):
                try:
                    await ws.send_json(payload)
                except Exception:
                    self.disconnect(uid, ws)


manager = ConnectionManager()

def _authenticate_ws_user(websocket: WebSocket) -> Optional[User]:
    token = websocket.cookies.get("hapvida_access_token")
    if not token:
        print("[WS] Sem cookie hapvida_access_token")
        return None

    import jwt
    from app.config import settings

    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,        
            algorithms=[settings.ALGORITHM],
        )
        subject = payload.get("sub")
        if not subject:
            print("[WS] Token sem 'sub'")
            return None
    except Exception as exc:
        print("[WS] ERRO AO VALIDAR JWT:", repr(exc))
        return None

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.id == UUID(str(subject))).first()
        if not user:
            print("[WS] Usuário não encontrado para sub:", subject)
        return user
    except Exception as exc:
        print("[WS] ERRO NO BANCO:", repr(exc))
        return None
    finally:
        db.close()


@router.get("/online")
def list_online_users(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    online_ids = [uid for uid in manager.active.keys() if uid != current_user.id]
    if not online_ids:
        return []

    users = db.query(User).filter(User.id.in_(online_ids)).all()
    return [
        {
            "id": u.username,
            "username": u.username,
            "name": u.full_name,
            "role": f"{u.role_line} · {u.unit_line}",
            "initials": build_initials(u.full_name),
            "avatarUrl": u.avatar_url,
            "online": True,
            "presenceStatus": u.presence_status,
        }
        for u in users
    ]

@router.get("/status/{username}")
def get_user_chat_status(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = db.query(User).filter(User.username == username.strip().lower()).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )
    return {
        "username": user.username,
        "isOnline": manager.is_online(user.id),
        "presenceStatus": user.presence_status,
    }


@router.patch("/presence")
async def update_my_presence(
    payload: PresenceUpdateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.presence_status not in ALLOWED_PRESENCE_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Status inválido.",
        )

    # Evita gastar tentativa se o usuário clicar no mesmo status que já está ativo
    if current_user.presence_status == payload.presence_status:
        return {"presence_status": current_user.presence_status}

    enforce_rate_limit(
        user_id=str(current_user.id),
        scope="presence",
        max_requests=3,     # máx. 3 alterações...
        window_seconds=60,  # ...a cada 1 minuto (acima disso: 5 min de espera)
        label="alterações de status",
    )

    current_user.presence_status = payload.presence_status
    db.commit()
    db.refresh(current_user)

    await manager.broadcast_presence(
        current_user.username,
        manager.is_online(current_user.id),
        current_user.presence_status,
    )
    return {"presence_status": current_user.presence_status}


@router.get("/conversations", response_model=list[ConversationSummaryOut])
def list_conversations(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    msgs = (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receiver))
        .filter(
            or_(
                Message.sender_id == current_user.id,
                Message.receiver_id == current_user.id,
            )
        )
        .order_by(Message.created_at.desc())
        .all()
    )

    latest_by_partner: dict[UUID, tuple[User, Message]] = {}
    unread_by_partner: dict[UUID, int] = {}

    for m in msgs:
        partner = m.receiver if m.sender_id == current_user.id else m.sender
        if partner.id not in latest_by_partner:
            latest_by_partner[partner.id] = (partner, m)
        if m.receiver_id == current_user.id and not m.is_read:
            unread_by_partner[partner.id] = unread_by_partner.get(partner.id, 0) + 1

    return [
        ConversationSummaryOut(
            username=partner.username,
            fullName=partner.full_name,
            roleLine=partner.role_line,
            unitLine=partner.unit_line,
            avatarUrl=partner.avatar_url,
            initials=build_initials(partner.full_name),
            lastMessage=last_msg.content,
            lastTimestamp=_format_relative_time(last_msg.created_at),
            unreadCount=unread_by_partner.get(partner.id, 0),
            isOnline=manager.is_online(partner.id),
        )
        for partner, last_msg in latest_by_partner.values()
    ]


@router.get("/messages/{username}", response_model=list[MessageOut])
def get_messages(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    partner = (
        db.query(User).filter(User.username == username.strip().lower()).first()
    )
    if not partner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )

    db.query(Message).filter(
        Message.sender_id == partner.id,
        Message.receiver_id == current_user.id,
        Message.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()

    rows = (
        db.query(Message)
        .options(joinedload(Message.sender), joinedload(Message.receiver))
        .filter(
            or_(
                and_(
                    Message.sender_id == current_user.id,
                    Message.receiver_id == partner.id,
                ),
                and_(
                    Message.sender_id == partner.id,
                    Message.receiver_id == current_user.id,
                ),
            )
        )
        .order_by(Message.created_at.asc())
        .limit(100)
        .all()
    )
    return [MessageOut(**_serialize_message(m, current_user.id)) for m in rows]


@router.post("/messages/{username}/read", status_code=status.HTTP_204_NO_CONTENT)
async def mark_as_read(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    partner = (
        db.query(User).filter(User.username == username.strip().lower()).first()
    )
    if not partner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )

    db.query(Message).filter(
        Message.sender_id == partner.id,
        Message.receiver_id == current_user.id,
        Message.is_read.is_(False),
    ).update({"is_read": True}, synchronize_session=False)
    db.commit()

    await manager.send_to_user(
        partner.id,
        {"type": "read_receipt", "by": current_user.username},
    )


@router.post("/messages", response_model=MessageOut, status_code=status.HTTP_201_CREATED)
async def send_message_rest(
    payload: MessageCreateIn,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    clean_content = payload.content.strip()
    if not clean_content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A mensagem não pode ser vazia.",
        )
    if len(clean_content) > 280:  # corrigido: era clean_text
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A mensagem pode ter no máximo 280 caracteres.",
        )

    enforce_rate_limit(
        user_id=str(current_user.id),
        scope="message",
        max_requests=4,     # máx. 4 mensagens...
        window_seconds=4,   # ...a cada 4 segundos (acima disso: 5 min de espera)
        label="mensagens",
    )

    partner = (
        db.query(User)
        .filter(User.username == payload.receiver_username.strip().lower())
        .first()
    )
    if not partner:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )
    if partner.presence_status != "Disponível":
       raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail=f"{partner.full_name} está {partner.presence_status} e não está recebendo mensagens.",
    )

    msg = Message(
        sender_id=current_user.id,
        receiver_id=partner.id,
        content=clean_content,
    )
    db.add(msg)
    db.commit()
    db.refresh(msg)
    msg.sender = current_user
    msg.receiver = partner

    sender_data = _serialize_message(msg, current_user.id)
    receiver_data = _serialize_message(msg, partner.id)

    await manager.send_to_user(partner.id, {"type": "message", "message": receiver_data})
    await manager.send_to_user(current_user.id, {"type": "message", "message": sender_data})

    return MessageOut(**sender_data)


@router.websocket("/ws")
async def chat_websocket(websocket: WebSocket):
    current_user = _authenticate_ws_user(websocket)
    if not current_user:
        await websocket.close(code=1008)
        return
    became_online = await manager.connect(current_user.id, websocket)
    if became_online:
        await manager.broadcast_presence(
            current_user.username, True, current_user.presence_status
        )

    try:
        while True:
            data = await websocket.receive_json()
            action = data.get("action")

            if action == "send":
                to_username = str(data.get("to") or "").strip().lower()
                content = str(data.get("content") or "").strip()
                if not to_username or not content:
                    continue

                if len(content) > 280:
                    await websocket.send_json({
                        "type": "error",
                        "detail": "A mensagem pode ter no máximo 280 caracteres.",
                    })
                    continue

                allowed, remaining = check_rate_limit(
                    user_id=str(current_user.id),
                    scope="message",
                    max_requests=4,     # máx. 4 mensagens...
                    window_seconds=4,   # ...a cada 4 segundos (acima disso: 5 min)
                )
                if not allowed:
                    mins, secs = divmod(max(1, remaining), 60)
                    tempo = f"{mins}m {secs}s" if mins > 0 and secs > 0 else (f"{mins} min" if mins > 0 else f"{secs}s")
                    await websocket.send_json({
                        "type": "rate_limit",
                        "detail": f"Muitas mensagens enviadas em sequência. Aguarde {tempo} para enviar novamente.",
                        "retryAfter": remaining,
                    })
                    continue

                db = SessionLocal()
                try:
                    partner = (
                        db.query(User).filter(User.username == to_username).first()
                    )
                    if not partner:
                        continue

                    # ✅ A checagem de status deve ficar AQUI, depois de definir 'partner'
                    if partner.presence_status != "Disponível":
                        continue

                    msg = Message(
                        sender_id=current_user.id,
                        receiver_id=partner.id,
                        content=content,
                    )
                    db.add(msg)
                    db.commit()
                    db.refresh(msg)
                    msg.sender = current_user
                    msg.receiver = partner

                    sender_data = _serialize_message(msg, current_user.id)
                    receiver_data = _serialize_message(msg, partner.id)
                finally:
                    db.close()

                await manager.send_to_user(
                    current_user.id, {"type": "message", "message": sender_data}
                )
                await manager.send_to_user(
                    partner.id, {"type": "message", "message": receiver_data}
                )

            elif action == "read":
                target_username = str(data.get("username", "")).strip().lower()
                if not target_username:
                    continue

                db = SessionLocal()
                try:
                    partner = (
                        db.query(User)
                        .filter(User.username == target_username)
                        .first()
                    )
                    if not partner:
                        continue

                    db.query(Message).filter(
                        Message.sender_id == partner.id,
                        Message.receiver_id == current_user.id,
                        Message.is_read.is_(False),
                    ).update({"is_read": True}, synchronize_session=False)
                    db.commit()
                finally:
                    db.close()

                await manager.send_to_user(
                    partner.id,
                    {"type": "read_receipt", "by": current_user.username},
                )

    except WebSocketDisconnect:
        went_offline = manager.disconnect(current_user.id, websocket)
        if went_offline:
            await manager.broadcast_presence(current_user.username, False)