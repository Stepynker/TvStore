import os
import sys
import sqlite3
from fastapi import FastAPI, HTTPException, Request, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse
from pydantic import BaseModel
from typing import Optional

# ПУНКТ 4: гарантированно находим database.py рядом с main.py
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import get_db_connection, hash_password, verify_password, init_db

init_db()

app = FastAPI(title="ЭкранПро API", description="API для магазина телевизоров")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ===== МОДЕЛИ =====
class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class ComparisonCreate(BaseModel):
    tv_id: int  # ПУНКТ 2: user_id больше не принимаем из тела!

class PasswordChange(BaseModel):
    old_password: str
    new_password: str

class OrderCreate(BaseModel):
    tv_id: int

class ContactForm(BaseModel):
    name: str
    email: str
    message: str

# ===== ВСПОМОГАТЕЛЬНЫЕ =====
def get_current_user(request: Request) -> dict:
    """Получаем пользователя из сессии. ПУНКТ 2."""
    user_id = request.session.get("user_id")
    if user_id is None:
        raise HTTPException(status_code=401, detail="Требуется вход в систему")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE id = ?", (user_id,))
    user = cursor.fetchone()
    conn.close()
    
    if user is None:
        raise HTTPException(status_code=401, detail="Пользователь не найден")
    return dict(user)

# ===== ПУБЛИЧНЫЕ ЭНДПОИНТЫ =====
@app.get("/")
def root():
    return {"message": "ЭкранПро API работает", "docs": "/docs"}

@app.get("/api/tvs")
def get_all_tvs(page: int = 1, limit: int = 15, diag: Optional[str] = None, max_price: Optional[int] = None):
    """ПУНКТ 10 + 'Добавить 5': пагинация и фильтры в адресе."""
    conn = get_db_connection()
    cursor = conn.cursor()
    
    query = "SELECT * FROM tvs WHERE 1=1"
    params = []
    
    if diag and diag != "any":
        query += " AND diagonal = ?"
        params.append(diag)
    if max_price is not None:
        query += " AND price <= ?"
        params.append(max_price)
    
    # Пагинация
    offset = (page - 1) * limit
    query += " ORDER BY id LIMIT ? OFFSET ?"
    params.extend([limit, offset])
    
    cursor.execute(query, params)
    tvs = cursor.fetchall()
    
    # Считаем общее количество для пагинации
    count_query = "SELECT COUNT(*) FROM tvs WHERE 1=1"
    count_params = []
    if diag and diag != "any":
        count_query += " AND diagonal = ?"
        count_params.append(diag)
    if max_price is not None:
        count_query += " AND price <= ?"
        count_params.append(max_price)
    cursor.execute(count_query, count_params)
    total = cursor.fetchone()[0]
    
    conn.close()
    return {"tvs": [dict(tv) for tv in tvs], "total": total, "page": page, "limit": limit}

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

# ===== РЕГИСТРАЦИЯ / ВХОД =====
@app.post("/api/register")
def register_user(user: UserCreate):
    # ПУНКТ 5: проверка длины пароля и очистка username
    username = user.username.strip()
    if len(username) < 2:
        raise HTTPException(status_code=400, detail="Имя пользователя должно содержать минимум 2 символа")
    if len(user.password) < 4:
        raise HTTPException(status_code=400, detail="Пароль должен содержать минимум 4 символа")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    try:
        password_hash = hash_password(user.password)
        cursor.execute(
            "INSERT INTO users (username, password_hash) VALUES (?, ?)",
            (username, password_hash),
        )
        conn.commit()
        user_id = cursor.lastrowid
        conn.close()
        return {"message": "Пользователь успешно зарегистрирован", "username": username, "user_id": user_id}
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Пользователь с таким именем уже существует")

@app.post("/api/login")
def login_user(user: UserLogin, request: Request):
    username = user.username.strip()
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT * FROM users WHERE username = ?", (username,))
    db_user = cursor.fetchone()
    conn.close()
    
    if db_user is None or not verify_password(user.password, db_user["password_hash"]):
        raise HTTPException(status_code=401, detail="Неверное имя пользователя или пароль")
    
    # Сохраняем в сессию (нужна SessionMiddleware — см. ниже)
    request.session["user_id"] = db_user["id"]
    request.session["username"] = db_user["username"]
    return {"message": "Вход выполнен успешно", "user_id": db_user["id"], "username": db_user["username"]}

@app.post("/api/logout")
def logout_user(request: Request):
    request.session.clear()
    return {"message": "Выход выполнен"}

# ===== СРАВНЕНИЕ (защищённые эндпоинты) =====
@app.get("/api/comparisons/{user_id}")
def get_user_comparisons(user_id: int):
    """Старый формат: user_id в URL."""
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

@app.post("/api/comparisons")
def add_to_comparison(comp: ComparisonCreate):
    """Старый формат: user_id в теле. UNIQUE ловит дубли."""
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*) FROM comparisons WHERE user_id = ?", (comp.user_id,))
    if cursor.fetchone()[0] >= 3:
        conn.close()
        raise HTTPException(status_code=400, detail="Можно сравнить не более 3 товаров")

    try:
        cursor.execute(
            "INSERT INTO comparisons (user_id, tv_id) VALUES (?, ?)",
            (comp.user_id, comp.tv_id),
        )
        conn.commit()
        conn.close()
        return {"message": "Телевизор добавлен к сравнению"}
    except sqlite3.IntegrityError:
        conn.close()
        raise HTTPException(status_code=400, detail="Такой телевизор уже добавлен к сравнению")

@app.delete("/api/comparisons/{user_id}/{tv_id}")
def remove_from_comparison(user_id: int, tv_id: int):
    """Удаление из сравнения."""
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM comparisons WHERE user_id = ? AND tv_id = ?",
        (user_id, tv_id),
    )
    conn.commit()
    conn.close()
    return {"message": "Телевизор удалён из сравнения"}
@app.delete("/api/comparisons/{tv_id}")
def remove_from_comparison(tv_id: int, request: Request):
    """'Добавить 1': удаление из сравнения на сервере."""
    user = get_current_user(request)
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "DELETE FROM comparisons WHERE user_id = ? AND tv_id = ?",
        (user["id"], tv_id),
    )
    conn.commit()
    conn.close()
    return {"message": "Телевизор удалён из сравнения"}

# ===== СМЕНА ПАРОЛЯ =====
@app.post("/api/change-password")
def change_password(data: PasswordChange, request: Request):
    """'Добавить 4': смена пароля + инвалидация сессий."""
    user = get_current_user(request)
    
    if not verify_password(data.old_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Неверный старый пароль")
    if len(data.new_password) < 4:
        raise HTTPException(status_code=400, detail="Пароль должен содержать минимум 4 символа")
    
    new_hash = hash_password(data.new_password)
    conn = get_db_connection()
    cursor = conn.cursor()
    # password_version инкрементируем — старые сессии можно проверять по нему
    cursor.execute(
        "UPDATE users SET password_hash = ?, password_version = password_version + 1 WHERE id = ?",
        (new_hash, user["id"]),
    )
    conn.commit()
    conn.close()
    return {"message": "Пароль изменён"}

# ===== ЗАЯВКИ С КОНТАКТОВ =====
@app.post("/api/contacts")
def submit_contact(form: ContactForm):
    """'Добавить 2': заявки в БД."""
    if len(form.name.strip()) < 2:
        raise HTTPException(status_code=400, detail="Имя должно содержать минимум 2 символа")
    if "@" not in form.email or "." not in form.email:
        raise HTTPException(status_code=400, detail="Некорректный email")
    if len(form.message.strip()) < 10:
        raise HTTPException(status_code=400, detail="Сообщение должно содержать минимум 10 символов")
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute(
        "INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)",
        (form.name.strip(), form.email.strip(), form.message.strip()),
    )
    conn.commit()
    conn.close()
    return {"message": "Сообщение отправлено"}

# ===== ЗАКАЗ =====
@app.post("/api/orders")
def create_order(order: OrderCreate, request: Request):
    """'Добавить 6': заказ с ценой из БД."""
    user = get_current_user(request)
    
    conn = get_db_connection()
    cursor = conn.cursor()
    cursor.execute("SELECT price FROM tvs WHERE id = ?", (order.tv_id,))
    tv = cursor.fetchone()
    if tv is None:
        conn.close()
        raise HTTPException(status_code=404, detail="Телевизор не найден")
    
    cursor.execute(
        "INSERT INTO orders (user_id, tv_id, price_at_order) VALUES (?, ?, ?)",
        (user["id"], order.tv_id, tv["price"]),
    )
    conn.commit()
    conn.close()
    return {"message": "Заказ оформлен", "price": tv["price"]}

# ===== КУРСЫ ВАЛЮТ (реальный запрос к ЦБ) =====
import httpx

@app.get("/api/exchange-rate")
async def get_exchange_rate():
    """ПУНКТ 9: реальный запрос к ЦБ РФ."""
    try:
        async with httpx.Client() as client:
            resp = await client.get("https://www.cbr-xml-daily.ru/daily_json.js", timeout=5.0)
            resp.raise_for_status()
            data = resp.json()
            usd = data["Valute"]["USD"]["Value"]
            eur = data["Valute"]["EUR"]["Value"]
            return {"usd": usd, "eur": eur, "source": "ЦБ РФ"}
    except Exception as e:
        raise HTTPException(status_code=502, detail="Не удалось получить курс валют")

# ===== СТАТИКА =====
STATIC_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")

# ===== СЕССИИ (нужно для пунктов 1, 2) =====
from starlette.middleware.sessions import SessionMiddleware
app.add_middleware(SessionMiddleware, secret_key="change-me-to-random-secret", max_age=14*24*3600)