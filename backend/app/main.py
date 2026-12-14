import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from app.database import SessionLocal, engine
from app.routers import admin, auth, student, teacher, webhooks
from app.seed import ensure_seed_data


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db = SessionLocal()
    try:
        ensure_seed_data(db)
    finally:
        db.close()
    yield


app = FastAPI(title="AIMS — Academic Intelligence & Management Suite API", version="0.3.0", lifespan=lifespan)

raw_origins = os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")
allow_origins = [o.strip() for o in raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(auth.users_router)
app.include_router(student.router)
app.include_router(teacher.router)
app.include_router(admin.router)
app.include_router(webhooks.router)


@app.get("/")
def home():
    return {"message": "AIMS FastAPI Backend is running successfully!"}


@app.get("/db-test")
@app.get("/api/health")
def test_database():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return {
            "status": "success",
            "message": "PostgreSQL database connected successfully!",
        }
    except Exception as e:
        return {
            "status": "error",
            "message": str(e),
        }
