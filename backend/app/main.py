import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.config import settings
from app.database import Base, engine
from app.routers import auth, chat, notifications, posts, users, reports, avisos
from pathlib import Path
from fastapi.staticfiles import StaticFiles

# Cria tabelas caso ainda não existam
Base.metadata.create_all(bind=engine)

is_production = os.getenv("ENVIRONMENT", "development").lower() == "production"

app = FastAPI(title="Hapvida Conecta API", version="1.0.0", docs_url=None if is_production else "/docs", redoc_url=None if is_production else "/redoc", openapi_url=None if is_production else "/openapi.json")


Path("uploads").mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

origins = [
    origin.strip().rstrip("/")
    for origin in settings.FRONTEND_URL.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(posts.router)
app.include_router(chat.router)
app.include_router(notifications.router)
app.include_router(users.router)
app.include_router(reports.router)
app.include_router(avisos.router)


@app.get("/health")
def health_check():
    return {"status": "ok"}