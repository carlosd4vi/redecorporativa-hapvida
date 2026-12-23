from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import Base, engine
from app.routers import auth, chat, notifications, posts, users
from pathlib import Path
from fastapi.staticfiles import StaticFiles

# Cria tabelas caso ainda não existam
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Hapvida Conecta API", version="1.0.0")


Path("uploads").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[settings.FRONTEND_URL],
    allow_credentials=True,  # Obrigatório para cookies HttpOnly
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(posts.router)
app.include_router(chat.router)
app.include_router(notifications.router)
app.include_router(users.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}