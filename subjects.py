"""
Tag mon hoc (kieu GitHub label) + chuan hoa ten truong/vien trong danh muc nguon de.

Dung trong app.py:
    import subjects
    subjects.migrate(db)                         # trong init_db()
    subjects.cleanup_unused(db, limit)           # trong cleanup_stale_uploads()
    subjects.register(app, get_db, verify_csrf, jerr)
"""
import re
import sqlite3
import unicodedata
from datetime import datetime, timedelta, timezone

from flask import jsonify, request
from flask_login import current_user, login_required

VN_TZ = timezone(timedelta(hours=7))

# Mau tu dong gan cho tag moi (xoay vong), tuong thich nen toi cua giao dien
PALETTE = ["#ffc174", "#f59e0b", "#ff8a65", "#e57373", "#ba68c8", "#7986cb",
           "#4fc3f7", "#4db6ac", "#81c784", "#aed581", "#dce775", "#a1887f"]

MAX_SUBJECTS = 80
NAME_MIN, NAME_MAX = 2, 40
NAME_RE = re.compile(r"^\w[\w \-+#./&(),']*$")

# Danh muc nguon de chuan (6 truong + cac khoa quan nganh/dai cuong cua DHBK Ha Noi).
# Thu tu o day la thu tu them vao DB moi; DB cu giu nguyen id va chi duoc bo sung phan con thieu.
SOURCES = [
    "Khoa Toán - Tin",
    "Trường CNTT&TT (SoICT) - Khoa Khoa học máy tính",
    "Trường CNTT&TT (SoICT) - Khoa Kỹ thuật máy tính",
    "Khoa Vật lý Kỹ thuật",
    "Khoa Ngoại ngữ",
    "Trường CNTT&TT (SoICT)",
    "Trường Điện - Điện tử",
    "Trường Cơ khí",
    "Trường Hóa và Khoa học sự sống",
    "Trường Vật liệu",
    "Trường Kinh tế",
    "Khoa Khoa học và Công nghệ giáo dục",
    "Khoa Lý luận Chính trị",
    "Khoa Giáo dục Thể chất",
    "Khoa Giáo dục Quốc phòng - An ninh",
    "Nguồn khác / chưa rõ",
]

# Ten cu trong DB -> ten dung (giu nguyen id nen cac de thi cu van tro dung).
# Gom ca ten goc ban dau lan ten trung gian cua dot cap nhat truoc.
SOURCE_RENAMES = {
    "Viện Toán Tin - Đại học Bách Khoa Hà Nội": "Khoa Toán - Tin",
    "Viện Toán ứng dụng và Tin học (SAMI)": "Khoa Toán - Tin",
    "Khoa Khoa Học Máy Tính - SoICT HUST": "Trường CNTT&TT (SoICT) - Khoa Khoa học máy tính",
    "Khoa Kỹ Thuật Máy Tính - SoICT HUST": "Trường CNTT&TT (SoICT) - Khoa Kỹ thuật máy tính",
    "Viện Vật Lý Kỹ Thuật - HUST": "Khoa Vật lý Kỹ thuật",
    "Viện Vật lý kỹ thuật (SEP)": "Khoa Vật lý Kỹ thuật",
    "Khoa Ngoại Ngữ - ĐHBK Hà Nội": "Khoa Ngoại ngữ",
    "Khoa Ngoại ngữ (SOFL)": "Khoa Ngoại ngữ",
}


def _now():
    return datetime.now(VN_TZ).strftime("%Y-%m-%d %H:%M:%S")


def name_key(name):
    """Khoa so sanh: bo dau, bo khoang trang thua, khong phan biet hoa thuong."""
    s = unicodedata.normalize("NFD", name.replace("đ", "d").replace("Đ", "D"))
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"\s+", " ", s).strip().casefold()


def clean_name(raw):
    name = unicodedata.normalize("NFC", re.sub(r"\s+", " ", str(raw or ""))).strip()
    if not NAME_MIN <= len(name) <= NAME_MAX:
        return None, f"Tên môn từ {NAME_MIN} đến {NAME_MAX} ký tự."
    if not NAME_RE.match(name):
        return None, "Tên môn chỉ gồm chữ, số, khoảng trắng và các ký tự - + # . / & ( ) , '"
    return name, None


# ----------------------------------------------------------------------------
# Migration / don dep
# ----------------------------------------------------------------------------
def migrate(db):
    """Them cot cho bang Subject cu, gan mau, doi ten nguon de cho dung. Chay lap lai an toan."""
    cols = {r[1] for r in db.execute("PRAGMA table_info(Subject)")}
    for col, ddl in (("color", "TEXT"), ("created_by", "INTEGER"), ("created_at", "TEXT")):
        if col not in cols:
            db.execute(f"ALTER TABLE Subject ADD COLUMN {col} {ddl}")

    for r in db.execute("SELECT id FROM Subject WHERE color IS NULL ORDER BY id").fetchall():
        db.execute("UPDATE Subject SET color = ? WHERE id = ?",
                   (PALETTE[(r[0] - 1) % len(PALETTE)], r[0]))

    for old, new in SOURCE_RENAMES.items():
        has_old = db.execute("SELECT 1 FROM Source WHERE name = ?", (old,)).fetchone()
        has_new = db.execute("SELECT 1 FROM Source WHERE name = ?", (new,)).fetchone()
        if has_old and not has_new:
            db.execute("UPDATE Source SET name = ? WHERE name = ?", (new, old))

    # Bo sung cac truong/khoa con thieu (khong dong vao muc da co)
    have = {r[0] for r in db.execute("SELECT name FROM Source")}
    db.executemany("INSERT INTO Source (name) VALUES (?)", [(n,) for n in SOURCES if n not in have])


def cleanup_unused(db, limit):
    """Xoa tag do nguoi dung tao nhung khong de thi nao dung sau khi qua han (tranh tag rac)."""
    db.execute(
        """DELETE FROM Subject
           WHERE created_by IS NOT NULL AND created_at < ?
             AND NOT EXISTS (SELECT 1 FROM Exam WHERE Exam.subject_id = Subject.id)""",
        (limit,))


# ----------------------------------------------------------------------------
# API
# ----------------------------------------------------------------------------
def _payload(row):
    return {"id": row["id"], "name": row["name"], "color": row["color"]}


def register(app, get_db, verify_csrf, jerr):
    @app.route("/api/subjects", methods=["POST"])
    @login_required
    def api_subject_create():
        verify_csrf()
        db = get_db()
        name, err = clean_name((request.get_json(silent=True) or {}).get("name"))
        if err:
            return jerr(err, 422)

        rows = db.execute("SELECT id, name, color FROM Subject").fetchall()
        key = name_key(name)
        for r in rows:                      # da co tag tuong tu -> dung lai, khong tao trung
            if name_key(r["name"]) == key:
                return jsonify({"ok": True, "created": False, "subject": _payload(r)})
        if len(rows) >= MAX_SUBJECTS:
            return jerr(f"Đã đạt giới hạn {MAX_SUBJECTS} môn. Hãy dùng tag có sẵn "
                        "hoặc nhờ Ban học tập dọn bớt.", 409)

        color = PALETTE[len(rows) % len(PALETTE)]
        try:
            cur = db.execute(
                "INSERT INTO Subject (name, color, created_by, created_at) VALUES (?,?,?,?)",
                (name, color, current_user.id, _now()))
            db.commit()
        except sqlite3.IntegrityError:      # hai nguoi tao cung luc
            db.rollback()
            r = db.execute("SELECT id, name, color FROM Subject WHERE name = ?", (name,)).fetchone()
            if r:
                return jsonify({"ok": True, "created": False, "subject": _payload(r)})
            return jerr("Không thể tạo tag. Hãy thử lại.", 409)

        row = db.execute("SELECT id, name, color FROM Subject WHERE id = ?", (cur.lastrowid,)).fetchone()
        return jsonify({"ok": True, "created": True, "subject": _payload(row)}), 201