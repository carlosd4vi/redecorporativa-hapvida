import uuid
from pathlib import Path
import boto3
from botocore.client import Config
from fastapi import HTTPException, UploadFile, status
from app.config import settings

ALLOWED_IMAGE_TYPES = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
}
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
LOCAL_UPLOAD_DIR = Path("uploads")


def _get_s3_client():
    return boto3.client(
        "s3",
        endpoint_url=settings.S3_ENDPOINT_URL,
        aws_access_key_id=settings.S3_ACCESS_KEY_ID,
        aws_secret_access_key=settings.S3_SECRET_ACCESS_KEY,
        region_name=settings.S3_REGION,
        config=Config(signature_version="s3v4"),
    )


async def upload_image_to_storage(file: UploadFile, folder: str) -> str:
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato inválido. Envie JPG, PNG, WebP ou GIF.",
        )

    contents = await file.read()
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A imagem excede o limite de 5 MB.",
        )

    ext = ALLOWED_IMAGE_TYPES[file.content_type]
    filename = f"{uuid.uuid4().hex}.{ext}"

    # Modo local automático (enquanto não configurar S3/R2 no .env)
    if not settings.S3_ACCESS_KEY_ID or not settings.S3_BUCKET_NAME:
        target_dir = LOCAL_UPLOAD_DIR / folder
        target_dir.mkdir(parents=True, exist_ok=True)
        file_path = target_dir / filename
        file_path.write_bytes(contents)
        return f"http://localhost:8000/uploads/{folder}/{filename}"

    # Modo Object Storage (S3 / Cloudflare R2 / Supabase S3)
    object_key = f"{folder}/{filename}"
    try:
        s3 = _get_s3_client()
        s3.put_object(
            Bucket=settings.S3_BUCKET_NAME,
            Key=object_key,
            Body=contents,
            ContentType=file.content_type,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Falha no Object Storage: {str(exc)}",
        )

    base_url = settings.S3_PUBLIC_BASE_URL.rstrip("/")
    return f"{base_url}/{object_key}"


def delete_image_from_storage(image_url: str | None) -> None:
    if not image_url:
        return

    # Modo local (se a imagem estiver salva em /uploads/)
    local_prefix = "http://localhost:8000/uploads/"
    if image_url.startswith(local_prefix):
        rel_path = image_url.replace(local_prefix, "", 1)
        file_path = LOCAL_UPLOAD_DIR / rel_path
        if file_path.exists():
            file_path.unlink()
        return

    # Modo Object Storage (Cloudflare R2 / S3)
    if (
        not settings.S3_ACCESS_KEY_ID
        or not settings.S3_BUCKET_NAME
        or not settings.S3_PUBLIC_BASE_URL
    ):
        return

    prefix = settings.S3_PUBLIC_BASE_URL.rstrip("/") + "/"
    if not image_url.startswith(prefix):
        return

    object_key = image_url.replace(prefix, "", 1)
    s3 = _get_s3_client()
    s3.delete_object(Bucket=settings.S3_BUCKET_NAME, Key=object_key)