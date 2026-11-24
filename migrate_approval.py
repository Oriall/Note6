"""
Migration: them cot approval_status vao bang "User" (SQLite).

Chay:   python migrate_approval.py                 (dung database.db cung thu muc voi file nay)
        python migrate_approval.py duong/dan/db    (chi dinh file DB khac)

- An toan khi chay nhieu lan (da co cot thi bo qua).
- Tu dong sao luu DB truoc khi sua: database.db.bak-YYYYmmdd-HHMMSS
- Moi tai khoan hien co (admin, sinh vien cu, tai khoan nhap tu .txt) duoc dat
  approval_status = 'approved' nen van dang nhap binh thuong.
- Nen tat server Flask truoc khi chay.
"""
import shutil
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

DEFAULT_DB = Path(__file__).resolve().parent / "database.db"
VALID = ("pending", "approved", "rejected")


def main():
    db_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_DB
    if not db_path.is_file():
        sys.exit(f"[LOI] Khong tim thay file database: {db_path}")

    con = sqlite3.connect(str(db_path))
    try:
        has_table = con.execute(
            "SELECT 1 FROM sqlite_master WHERE type='table' AND name='User'").fetchone()
        if not has_table:
            sys.exit('[LOI] Khong co bang "User" trong DB nay. Kiem tra lai duong dan.')

        cols = {r[1] for r in con.execute('PRAGMA table_info("User")')}
        if "approval_status" in cols:
            print("[OK] Cot approval_status da ton tai, khong can lam gi.")
            report(con)
            return

        # Sao luu truoc khi sua
        stamp = datetime.now().strftime("%Y%m%d-%H%M%S")
        backup = db_path.with_name(f"{db_path.name}.bak-{stamp}")
        con.close()
        shutil.copy2(db_path, backup)
        print(f"[BACKUP] Da sao luu: {backup}")

        con = sqlite3.connect(str(db_path))
        with con:  # tu commit / rollback neu loi
            con.execute(
                'ALTER TABLE "User" '
                "ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'approved'")
            # Phong ho: dam bao moi dong cu deu la 'approved'
            con.execute(
                'UPDATE "User" SET approval_status = \'approved\' '
                "WHERE approval_status IS NULL OR approval_status = ''")
        print("[OK] Da them cot approval_status (mac dinh 'approved').")
        report(con)
    finally:
        con.close()


def report(con):
    print("-" * 40)
    print("Thong ke tai khoan theo approval_status:")
    for status, n in con.execute(
            'SELECT approval_status, COUNT(*) FROM "User" GROUP BY approval_status'):
        flag = "" if status in VALID else "  <-- gia tri la, hay kiem tra"
        print(f"  {status:<10} {n}{flag}")
    print("-" * 40)


if __name__ == "__main__":
    main()