from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os
from fastapi.responses import HTMLResponse, FileResponse
from pydantic import BaseModel
import sqlite3
import uvicorn
from .database import get_db_connection, hash_password, verify_password, init_db

# Инициализация БД при запуске
init_db()

app = FastAPI(title="ЭкранПро API", description="API для магазина телевизоров")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class UserCreate(BaseModel):
    username: str
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class ComparisonCreate(BaseModel):
    user_id: int
    tv_id: int


@app.get("/", response_class=HTMLResponse)
async def read_index():
    index_path = os.path.join(os.path.dirname(os.path.dirname(__file__)), "index.html")
    return FileResponse(index_path)


@app.get("/api/tvs")
def get_all_tvs():
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM tvs")
    tvs = cursor.fetchall()
    conn.close()
    return [dict(tv) for tv in tvs]


@app.get("/api/tvs/{tv_id}")
def get_tv_by_id(tv_id: int):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM tvs WHERE id = ?", (tv_id,))
    tv = cursor.fetchone()
    conn.close()
    if tv is None:
        raise HTTPException(status_code=404, detail="Телевизор не найден")
    return dict(tv)


@app.post("/api/register")
def register_user(user: UserCreate):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        password_hash = hash_password(user.password)
        cursor.execute(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            (user.username, password_hash),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Пользователь с таким именем уже существует")
    conn.close()
    return {"message": "Пользователь успешно зарегистрирован", "username": user.username}


@app.post("/api/login")
def login_user(user: UserLogin):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE username = ?", (user.username,))
    db_user = cursor.fetchone()
    conn.close()
    if db_user is None:
        raise HTTPException(status_code=401, detail="Неверное имя пользователя или пароль")
    if not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверное имя пользователя или пароль")
    return {"message": "Вход выполнен успешно", "user_id": db_user["id"], "username": db_user["username"]}


@app.post("/api/comparisons")
def add_to_comparison(comparison: ComparisonCreate):
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO comparisons (user_id, tv_id) VALUES (?, ?)",
            (comparison.user_id, comparison.tv_id),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Такой телевизор уже добавлен к сравнению")
    conn.close()
    return {"message": "Телевизор добавлен к сравнению"}


@app.get("/api/comparisons/{user_id}")
def get_user_comparisons(user_id: int):
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        """
        SELECT tvs.* FROM tvs
        INNER JOIN comparisons ON tvs.id = comparisons.tv_id
        WHERE comparisons.user_id = ?
        """,
        (user_id,),
    )
    rows = cursor.fetchall()
    conn.close()
    return [dict(row) for row in rows]


STATIC_DIR = os.path.dirname(os.path.dirname(__file__))
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")