import json
import re
import secrets
import unicodedata
import urllib.request
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.config import settings
from app.database import get_db
from app.models import User, UserProfile
from app.rate_limit import enforce_rate_limit
from app.schemas import (
    ChangePasswordRequest,
    GuestLoginIn,
    LoginRequest,
    RegisterRequest,
    UserAuthenticatedOut,
)
from app.security import (
    COOKIE_NAME,
    build_initials,
    create_access_token,
    get_current_user,
    hash_password,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["Autenticação"])

# Controle de tentativas falhas: { identifier: (tentativas, bloqueado_ate) }
FAILED_ATTEMPTS: dict[str, tuple[int, datetime | None]] = {}
MAX_ATTEMPTS = 5
COOLDOWN_MINUTES = 5

BRT = timezone(timedelta(hours=-3))
GUEST_COOKIE_MAX_AGE = 30 * 24 * 60 * 60  # 30 dias em segundos


def _serialize_user(user: User) -> UserAuthenticatedOut:
    return UserAuthenticatedOut(
        id=user.id,
        username=user.username,
        email=user.email,
        full_name=user.full_name,
        role_line=user.role_line,
        unit_line=user.unit_line,
        avatar_url=user.avatar_url,
        verified=user.verified,
        verified_type=user.verified_type or ("blue" if user.verified else "none"),
        presence_status=user.presence_status,
        initials=build_initials(user.full_name),
    )


def _set_auth_cookie(
    response: Response,
    token: str,
    max_age: int | None = None,
) -> None:
    response.set_cookie(
        key=COOKIE_NAME,
        value=token,
        httponly=True,
        samesite="none",
        secure=True,  # Em produção com HTTPS, alterar para True
        max_age=max_age or (settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60),
        path="/",
    )


def generate_guest_username(full_name: str, db: Session) -> str:
    normalized = (
        unicodedata.normalize("NFKD", full_name)
        .encode("ascii", "ignore")
        .decode("ascii")
        .lower()
    )
    parts = [re.sub(r"[^a-z0-9]", "", p) for p in normalized.split()]
    parts = [p for p in parts if p]
    base = ".".join(parts[:2]) or "convidado"

    for _ in range(10):
        candidate = f"{base}.{secrets.token_hex(2)}"
        if not db.query(User.id).filter(User.username == candidate).first():
            return candidate

    return f"convidado.{secrets.token_hex(4)}"


def get_state_from_ip(ip: str | None) -> str:
    if (
        not ip
        or ip in {"127.0.0.1", "::1"}
        or ip.startswith(("10.", "192.168.", "172."))
    ):
        return "CE"
    try:
        url = f"http://ip-api.com/json/{ip}?fields=status,countryCode,region"
        with urllib.request.urlopen(url, timeout=2) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            if data.get("status") == "success" and data.get("countryCode") == "BR":
                return data.get("region") or "Não informado"
    except Exception:
        pass
    return "Não informado"

"""
@router.post(
    "/register",
    response_model=UserAuthenticatedOut,
    status_code=status.HTTP_201_CREATED,
)
def register(
    payload: RegisterRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    normalized_username = payload.username.strip().lower()
    normalized_email = payload.email.strip().lower()

    existing = (
        db.query(User)
        .filter(
            or_(User.username == normalized_username, User.email == normalized_email)
        )
        .first()
    )
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Já existe um colaborador cadastrado com este username ou e-mail.",
        )

    new_user = User(
        username=normalized_username,
        email=normalized_email,
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role_line=payload.role_line.strip(),
        unit_line=payload.unit_line.strip(),
    )
    db.add(new_user)
    db.flush()

    new_profile = UserProfile(
        user_id=new_user.id,
        empresa=payload.empresa.strip(),
        unidade=payload.unidade.strip(),
        departamento=payload.departamento.strip(),
        aniversario=payload.aniversario,
        estado=payload.estado,
        data_entrada=payload.data_entrada,
    )
    db.add(new_profile)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(str(new_user.id))
    _set_auth_cookie(response, token)
    return _serialize_user(new_user)
"""


@router.post(
    "/guest",
    response_model=UserAuthenticatedOut,
    status_code=status.HTTP_201_CREATED,
)
def guest_login(
    payload: GuestLoginIn,
    request: Request,
    response: Response,
    db: Session = Depends(get_db),
):
    clean_name = " ".join(payload.full_name.strip().split())
    if len(clean_name) < 4 or len(clean_name) > 30:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Informe um nome entre 4 e 30 caracteres.",
        )

    forwarded_for = request.headers.get("x-forwarded-for")
    client_ip = (
        forwarded_for.split(",")[0].strip()
        if forwarded_for
        else (request.client.host if request.client else None)
    )

    # Anti-spam: máx. 3 contas de convidado a cada 60s por IP
    enforce_rate_limit(
        user_id=f"ip:{client_ip or 'unknown'}",
        scope="guest_register",
        max_requests=3,
        window_seconds=60,
        label="criações de conta de convidado",
    )

    username = generate_guest_username(clean_name, db)
    random_password = secrets.token_urlsafe(32)
    estado = get_state_from_ip(client_ip)
    today_brt = datetime.now(BRT).date()

    new_user = User(
        username=username,
        email=f"{username}@convidado.hapvida.local",
        password_hash=hash_password(random_password),
        full_name=clean_name,
        role_line="CONVIDADO",
        unit_line="HAPVIDA - VISITANTE",
        verified=False,
        verified_type="none",
        presence_status="Disponível",
    )
    db.add(new_user)
    db.flush()

    profile = UserProfile(
        user_id=new_user.id,
        empresa="HAPVIDA ASSISTENCIA MEDICA S.A.",
        unidade="Visitante / Acesso Convidado",
        departamento="Visitantes",
        estado=estado,
        data_entrada=today_brt,
    )
    db.add(profile)
    db.commit()
    db.refresh(new_user)

    token = create_access_token(
        str(new_user.id),
        expires_delta=timedelta(days=30),
    )
    _set_auth_cookie(response, token, max_age=GUEST_COOKIE_MAX_AGE)
    return _serialize_user(new_user)


@router.post("/login", response_model=UserAuthenticatedOut)
def login(
    payload: LoginRequest,
    response: Response,
    db: Session = Depends(get_db),
):
    key = payload.identifier.strip().lower()
    now = datetime.now(timezone.utc)

    attempts, blocked_until = FAILED_ATTEMPTS.get(key, (0, None))
    if blocked_until and now < blocked_until:
        remaining = int((blocked_until - now).total_seconds() // 60) + 1
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Muitas tentativas inválidas. Tente novamente em {remaining} minuto(s).",
        )

    user = (
        db.query(User)
        .filter(or_(User.email == key, User.username == key))
        .first()
    )

    if not user or not verify_password(payload.password, user.password_hash):
        attempts += 1
        if attempts >= MAX_ATTEMPTS:
            FAILED_ATTEMPTS[key] = (
                attempts,
                now + timedelta(minutes=COOLDOWN_MINUTES),
            )
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Limite de tentativas atingido. Aguarde 5 minutos.",
            )
        FAILED_ATTEMPTS[key] = (attempts, None)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas.",
        )

    FAILED_ATTEMPTS.pop(key, None)
    user.last_seen_at = now
    db.commit()
    db.refresh(user)

    token = create_access_token(str(user.id))
    _set_auth_cookie(response, token)
    return _serialize_user(user)


@router.get("/me", response_model=UserAuthenticatedOut)
def get_me(current_user: User = Depends(get_current_user)):
    return _serialize_user(current_user)


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(payload.current_password, current_user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A senha atual está incorreta.",
        )

    current_user.password_hash = hash_password(payload.new_password)
    db.commit()
    return {"message": "Senha alterada com sucesso."}


@router.post("/logout")
def logout(response: Response):
    response.delete_cookie(
        key=COOKIE_NAME,
        path="/",
        httponly=True,
        secure=True,
        samesite="none",
    )
    return {"message": "Logout realizado com sucesso."}