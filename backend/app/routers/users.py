from datetime import datetime, timezone
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy import text
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import User, UserProfile
from app.schemas import NewCollaboratorOut, UserProfileFullOut, UserProfileUpdate
from app.security import build_initials, get_current_user
from app.storage import upload_image_to_storage, delete_image_from_storage

router = APIRouter(prefix="/users", tags=["Usuários e Perfis"])


def _build_full_profile(
    user: User, current_user: User, db: Session
) -> UserProfileFullOut:
    p = user.profile

    followers_count = (
        db.execute(
            text("SELECT COUNT(*) FROM user_follows WHERE following_id = :id"),
            {"id": user.id},
        ).scalar()
        or 0
    )

    following_count = (
        db.execute(
            text("SELECT COUNT(*) FROM user_follows WHERE follower_id = :id"),
            {"id": user.id},
        ).scalar()
        or 0
    )

    is_following = False
    if current_user.id != user.id:
        is_following = bool(
            db.execute(
                text("""
                    SELECT 1 FROM user_follows
                    WHERE follower_id = :me AND following_id = :target
                """),
                {"me": current_user.id, "target": user.id},
            ).fetchone()
        )

    return UserProfileFullOut(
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
        is_own_profile=(user.id == current_user.id),
        followers_count=followers_count,
        following_count=following_count,
        is_following=is_following,
        empresa=p.empresa if p else "",
        unidade=p.unidade if p else user.unit_line,
        departamento=p.departamento if p else "",
        aniversario=p.aniversario if p else None,
        estado=p.estado if p else None,
        data_entrada=p.data_entrada if p else None,
        sobre_mim=(p.sobre_mim or "") if p else "",
        instituicao=(p.instituicao or "") if p else "",
        ensinos=(p.ensinos or "") if p else "",
        cursos=(p.cursos or "") if p else "",
        data_formacao=(p.data_formacao or "") if p else "",
        competencias=(p.competencias or "") if p else "",
        ferramentas=(p.ferramentas or "") if p else "",
        cursos_complementares=(p.cursos_complementares or "") if p else "",
        certificacoes=(p.certificacoes or "") if p else "",
        idiomas=(p.idiomas or "") if p else "",
        experiencias=(p.experiencias or "") if p else "",
        experiencias_anteriores=(p.experiencias_anteriores or "") if p else "",
        interesses_carreira=(p.interesses_carreira or "") if p else "",
    )

MONTHS_PT = {
    1: "JAN", 2: "FEV", 3: "MAR", 4: "ABR",
    5: "MAI", 6: "JUN", 7: "JUL", 8: "AGO",
    9: "SET", 10: "OUT", 11: "NOV", 12: "DEZ",
}


def _format_joined_date(dt: datetime | None) -> str:
    if not dt:
        return "RECENTE"
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    month = MONTHS_PT.get(dt.month, "")
    return f"{dt.day:02d} {month} {dt.year}"

@router.get("/new-collaborators", response_model=list[NewCollaboratorOut])
def list_new_collaborators(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    users = (
        db.query(User)
        .order_by(User.created_at.desc())
        .limit(10)
        .all()
    )

    result = []
    for u in users:
        raw_date = u.profile.data_entrada if (u.profile and u.profile.data_entrada) else None
        joined_at = (
            str(raw_date).split("-")[::-1]
            if raw_date
            else None
        )
        formatted_date = (
            "/".join(joined_at)
            if joined_at
            else _format_joined_date(u.created_at)
        )

        result.append(
            NewCollaboratorOut(
                id=str(u.id),
                username=u.username,
                full_name=u.full_name,
                role_line=u.role_line,
                unit_line=u.unit_line,
                avatar_url=u.avatar_url,
                verified=bool(u.verified),
                verified_type=u.verified_type or ("blue" if u.verified else "none"),
                initials=build_initials(u.full_name),
                joined_at=formatted_date,
            )
        )

    return result


@router.get("/{username}", response_model=UserProfileFullOut)
def get_user_profile(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    user = (
        db.query(User)
        .filter(User.username == username.strip().lower())
        .first()
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )

    return _build_full_profile(user, current_user, db)


@router.patch("/{username}", response_model=UserProfileFullOut)
def update_user_profile(
    username: str,
    payload: UserProfileUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    normalized = username.strip().lower()
    if current_user.username != normalized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode editar o seu próprio perfil.",
        )

    profile = (
        db.query(UserProfile)
        .filter(UserProfile.user_id == current_user.id)
        .first()
    )
    if not profile:
        profile = UserProfile(
            user_id=current_user.id,
            empresa="NDI NOTRE DAME INTERMEDICA SAUDE S.A.",
            unidade=current_user.unit_line,
            departamento="",
        )
        db.add(profile)

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(profile, field, value)

    profile.updated_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(current_user)

    return _build_full_profile(current_user, current_user, db)


@router.post("/{username}/avatar")
async def upload_user_avatar(
    username: str,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    normalized = username.strip().lower()
    if current_user.username != normalized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode alterar a foto do seu próprio perfil.",
        )

    old_avatar_url = current_user.avatar_url

    new_avatar_url = await upload_image_to_storage(
        file=file,
        folder=f"avatars/{current_user.username}",
    )

    current_user.avatar_url = new_avatar_url
    db.commit()
    db.refresh(current_user)

    if old_avatar_url and old_avatar_url != new_avatar_url:
        try:
            delete_image_from_storage(old_avatar_url)
        except Exception as e:
            print(f"[R2] Erro ao apagar avatar antigo {old_avatar_url}: {e}")

    return {"avatar_url": new_avatar_url}


@router.delete("/{username}/avatar")
def remove_user_avatar(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    normalized = username.strip().lower()
    if current_user.username != normalized:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Você só pode remover a foto do seu próprio perfil.",
        )

    old_avatar_url = current_user.avatar_url
    current_user.avatar_url = None
    db.commit()

    if old_avatar_url:
        try:
            delete_image_from_storage(old_avatar_url)
        except Exception as e:
            print(f"[R2] Erro ao apagar avatar antigo {old_avatar_url}: {e}")

    return {"avatar_url": ""}


@router.post("/{username}/follow")
def toggle_follow(
    username: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    target = db.execute(
        text("SELECT id FROM users WHERE LOWER(username) = LOWER(:u)"),
        {"u": username.strip()},
    ).fetchone()

    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )

    target_id = target.id
    if target_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Você não pode seguir a si mesmo.",
        )

    existing = db.execute(
        text("""
            SELECT 1 FROM user_follows
            WHERE follower_id = :follower_id AND following_id = :following_id
        """),
        {"follower_id": current_user.id, "following_id": target_id},
    ).fetchone()

    if existing:
        db.execute(
            text("""
                DELETE FROM user_follows
                WHERE follower_id = :follower_id AND following_id = :following_id
            """),
            {"follower_id": current_user.id, "following_id": target_id},
        )
        is_following = False
    else:
        db.execute(
            text("""
                INSERT INTO user_follows (follower_id, following_id)
                VALUES (:follower_id, :following_id)
            """),
            {"follower_id": current_user.id, "following_id": target_id},
        )
        db.execute(
            text("""
                INSERT INTO notifications (
                    recipient_id, actor_id, type, message, post_id, target_tab, is_read
                )
                VALUES (
                    :recipient_id, :actor_id, 'follow', :message, NULL, 'profile', FALSE
                )
            """),
            {
                "recipient_id": target_id,
                "actor_id": current_user.id,
                "message": f"{current_user.full_name} começou a seguir você.",
            },
        )
        is_following = True

    db.commit()

    followers_count = (
        db.execute(
            text("SELECT COUNT(*) FROM user_follows WHERE following_id = :id"),
            {"id": target_id},
        ).scalar()
        or 0
    )

    return {
        "is_following": is_following,
        "followers_count": followers_count,
    }

def _list_follow_users(rows) -> list[dict]:
    return [
        {
            "id": str(row.id),
            "username": row.username,
            "full_name": row.full_name,
            "role_line": row.role_line,
            "unit_line": row.unit_line,
            "avatar_url": row.avatar_url,
            "verified": bool(row.verified),
            "verified_type": row.verified_type or ("blue" if row.verified else "none"),
            "initials": build_initials(row.full_name),
        }
        for row in rows
    ]


@router.get("/{username}/followers")
def get_user_followers(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = (
        db.query(User)
        .filter(User.username == username.strip().lower())
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )

    rows = db.execute(
        text("""
            SELECT u.id, u.username, u.full_name, u.role_line, u.unit_line,
                   u.avatar_url, u.verified, u.verified_type
            FROM user_follows f
            JOIN users u ON u.id = f.follower_id
            WHERE f.following_id = :target_id
            ORDER BY f.created_at DESC
        """),
        {"target_id": target.id},
    ).fetchall()

    return _list_follow_users(rows)


@router.get("/{username}/following")
def get_user_following(
    username: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target = (
        db.query(User)
        .filter(User.username == username.strip().lower())
        .first()
    )
    if not target:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Colaborador não encontrado.",
        )
    rows = db.execute(
        text("""
            SELECT u.id, u.username, u.full_name, u.role_line, u.unit_line,
                   u.avatar_url, u.verified, u.verified_type
            FROM user_follows f
            JOIN users u ON u.id = f.following_id
            WHERE f.follower_id = :target_id
            ORDER BY f.created_at DESC
        """),
        {"target_id": target.id},
    ).fetchall()

    return _list_follow_users(rows)