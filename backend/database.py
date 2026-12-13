import sqlite3
import bcrypt
import os

# Абсолютный путь к БД — всегда в папке backend
DB_NAME = os.path.join(os.path.dirname(os.path.abspath(__file__)), "tvstore.db")


def get_db_connection():
    conn = sqlite3.connect(DB_NAME)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")  # пункт 3
    return conn


def hash_password(password):
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')


def verify_password(plain_password, hashed_password):
    return bcrypt.checkpw(
        plain_password.encode('utf-8'),
        hashed_password.encode('utf-8')
    )


def init_db():
    conn = get_db_connection()
    cursor = conn.cursor()

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            password_version INTEGER DEFAULT 1
        )
    ''')

    cursor.execute('''
        CREATE TABLE IF NOT EXISTS tvs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT NOT NULL,
            price INTEGER NOT NULL,
            diagonal TEXT NOT NULL,
            area TEXT NOT NULL,
            description TEXT,
            image_url TEXT
        )
    ''')

    # ПУНКТ 3: UNIQUE(user_id, tv_id) — защита от дублей
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS comparisons (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            tv_id INTEGER NOT NULL,
            FOREIGN KEY (user_id) REFERENCES users (id),
            FOREIGN KEY (tv_id) REFERENCES tvs (id),
            UNIQUE(user_id, tv_id)
        )
    ''')

    # ПУНКТ "Добавить 2": таблица заявок с контактов
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT NOT NULL,
            message TEXT NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # ПУНКТ "Добавить 6": таблица заказов
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            tv_id INTEGER NOT NULL,
            price_at_order INTEGER NOT NULL,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (tv_id) REFERENCES tvs (id)
        )
    ''')

    cursor.execute("SELECT COUNT(*) FROM tvs")
    if cursor.fetchone()[0] == 0:
        tvs_data = [
            ('Samsung 32" HD', 25000, "32", "до 10 м²", "Базовая модель для кухни.", "/images/tv1.webp"),
            ('LG 32" Smart TV', 28000, "32", "до 10 м²", "Smart TV на webOS.", "/images/tv2.webp"),
            ('TCL 40" FHD', 32000, "40", "12-15 м²", "Отличное соотношение цены и качества.", "/images/tv3.webp"),
            ('LG NanoCell 43"', 42000, "43", "12-15 м²", "Технология NanoCell для чистых цветов.", "/images/tv4.webp"),
            ('Samsung Crystal 43"', 38000, "43", "12-15 м²", "Кристаллический дисплей.", "/images/tv5.webp"),
            ('Philips Ambilight 50"', 55000, "50", "18-22 м²", "Уникальная подсветка Ambilight.", "/images/tv6.webp"),
            ('Hisense 50" 4K', 45000, "50", "18-22 м²", "Доступный 4K с поддержкой HDR.", "/images/tv7.webp"),
            ('Samsung Crystal 55"', 52000, "55", "20-25 м²", "Хит продаж 2024 года.", "/images/tv8.webp"),
            ('LG OLED 55"', 89000, "55", "20-25 м²", "Идеальный чёрный цвет OLED.", "/images/tv9.webp"),
            ('Sony Bravia 55"', 78000, "55", "20-25 м²", "Премиальный процессор Sony.", "/images/tv10.webp"),
            ('Samsung QLED 65"', 110000, "65", "30+ м²", "Квантовые точки для яркости.", "/images/tv11.webp"),
            ('LG OLED 65"', 135000, "65", "30+ м²", "Максимальный размер для кино.", "/images/tv12.webp"),
            ('Xiaomi TV A2 43"', 30000, "43", "12-15 м²", "Бюджетный смарт-телевизор.", "/images/tv13.webp"),
            ('Haier 50" 4K', 40000, "50", "18-22 м²", "Надёжный бренд с хорошей гарантией.", "/images/tv14.webp"),
            ('Kivi 43" Android TV', 27000, "43", "12-15 м²", "Чистый Android TV без рекламы.", "/images/tv15.webp"),
        ]
        cursor.executemany('''
            INSERT INTO tvs (title, price, diagonal, area, description, image_url)
            VALUES (?, ?, ?, ?, ?, ?)
        ''', tvs_data)
        conn.commit()
        print("База данных создана и наполнена 15 телевизорами.")
    else:
        print("База данных уже существует.")

    conn.close()


if __name__ == "__main__":
    init_db()