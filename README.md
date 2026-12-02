# IT-E6 Portal

Cổng web lưu trữ, đóng góp và quản lý đề thi dành cho sinh viên ngành **IT-E6** (Đại học Bách khoa Hà Nội - HUST), xây dựng bằng **Flask**, **SQLite** và **Google Drive API**.

## Tính năng chính

- **Xác thực & phân quyền (`/login`, `/register`, `/logout`)**
  - Đăng nhập bằng MSSV hoặc email, hỗ trợ ghi nhớ đăng nhập (`Flask-Login`).
  - Đăng ký tài khoản với cơ chế xét duyệt (`approval_status`).
  - Hai vai trò: `student` (Sinh viên IT-E6) và `admin` (Quản trị / Ban học tập).
- **Kho đề thi & đóng góp đề (`/dashboard`, `/contribute`)**
  - Tải lên tệp `.pdf`, `.jpg`, `.jpeg`, `.png`, `.zip` (tối đa `128 MB`).
  - Tự động đọc thông tin tệp bằng **PyMuPDF** (số trang, kích thước, text layer, tạo tối đa `8` ảnh xem trước) và kiểm tra mã băm `sha256`.
  - Lưu siêu dữ liệu đề thi: mã `vault_id`, môn học, nguồn đề (các trường/khoa thuộc ĐHBK Hà Nội), khóa (`K66`, `K67`, `K68`), thời lượng, số câu hỏi, thang điểm (`10`, `4`, `100`), ma trận độ khó (`nb_th`, `vd`, `vdc`) và trạng thái (`draft`, `pending`, `published`).
  - Tự động dọn các tệp đã tải lên nhưng chưa lưu thành đề thi sau `24` giờ.
- **Tag môn học (`subjects.py`)**
  - Gắn nhãn màu kiểu GitHub label và cho phép tạo nhanh tag môn học mới qua `/api/subjects` (tối đa `80` môn, tự chống trùng tên không phân biệt dấu/hoa thường và dọn tag rác không gắn đề thi).
- **Lưu trữ Google Drive (`drive_storage.py`)**
  - Tệp đề thi gốc được đẩy lên Google Drive thay vì lưu lâu dài trên ổ đĩa server; ảnh thumbnail xem trước được cache trong `uploads/`.
- **Tính điểm tiếng Nhật (`/tinh-diem-nhat`)**
  - Trang công cụ hỗ trợ sinh viên tính điểm học phần tiếng Nhật.
- **Trang quản trị (`/admin`)**
  - Quản lý người dùng: thêm, chỉnh sửa, xóa, duyệt đơn lẻ/hàng loạt và import danh sách tài khoản.
  - Quản lý đề thi: duyệt công khai, chỉnh sửa thông tin, xóa đề thi cùng tệp đính kèm.

## Công nghệ sử dụng

- **Backend:** Python, Flask, Flask-Login, Werkzeug, SQLite (`database.db`), PyMuPDF (`pymupdf`), Google Drive API (`google-api-python-client`, `google-auth`, `google-auth-oauthlib`), `python-dotenv`, `requests`.
- **Frontend:** Jinja2 templates, HTML/CSS/JavaScript thuần.

## Cấu trúc thư mục

```text
Note6/
├── app.py                 # Ứng dụng Flask chính, định nghĩa schema SQLite và toàn bộ routes/API
├── subjects.py            # Quản lý tag môn học có màu và chuẩn hóa danh mục trường/khoa
├── drive_storage.py       # Tích hợp upload/download/xóa tệp trên Google Drive
├── drive_auth.py          # Script chạy 1 lần để lấy GOOGLE_REFRESH_TOKEN qua OAuth
├── migrate_approval.py    # Script backup và nâng cấp database.db cho bảng Subject & Source
├── test_drive.py          # Script kiểm tra nhanh kết nối upload/xóa trên Google Drive
├── requirements.txt       # Danh sách thư viện Python
├── templates/             # Giao diện Jinja2 (login, register, dashboard, upload, admin, japanese...)
├── static/                # Tài nguyên CSS và JavaScript
└── uploads/               # Cache ảnh thumbnail và tệp cục bộ cũ (được gitignore)
```

## Cài đặt & chạy cục bộ

### 1. Cài đặt thư viện

Khuyến nghị tạo virtual environment trước khi cài:

```bash
python -m venv .venv
```

Kích hoạt môi trường ảo rồi cài các gói phụ thuộc:

```bash
pip install -r requirements.txt
pip install python-dotenv
```

### 2. Cấu hình biến môi trường (`.env`)

Tạo tệp `.env` ở thư mục gốc dự án với các biến sau:

```env
SECRET_KEY=thay-bang-chuoi-bi-mat-ngau-nhien-dai

# ID thư mục Google Drive chứa tệp đề thi (phần cuối URL thư mục Drive)
DRIVE_FOLDER_ID=your_drive_folder_id

# Cách 1: OAuth (tài khoản Google cá nhân - lấy bằng drive_auth.py)
GOOGLE_CLIENT_ID=your_client_id
GOOGLE_CLIENT_SECRET=your_client_secret
GOOGLE_REFRESH_TOKEN=your_refresh_token

# Cách 2: Service Account (dùng cho Shared Drive của Google Workspace)
# GOOGLE_SERVICE_ACCOUNT_FILE=path/to/service-account.json

# Tuỳ chọn: ghi đè tài khoản admin mặc định được seed lần đầu
# SEED_MSSV=20235678
# SEED_EMAIL=20235678@sis.hust.edu.vn
# SEED_PASSWORD=ITE6@2025
```

> **Lấy thông tin OAuth cho Google Drive (Cách 1):**
> 1. Tạo OAuth client ID loại **Desktop app** trên Google Cloud Console và tải về thành `client_secret.json` đặt ở thư mục gốc dự án.
> 2. Chạy `python drive_auth.py`, đăng nhập Google để lấy `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` và `GOOGLE_REFRESH_TOKEN`.
> 3. (Tuỳ chọn) Chạy `python test_drive.py` để xác nhận upload và xóa tệp thử nghiệm thành công.

### 3. Chạy ứng dụng

```bash
python app.py
```

- Lần chạy đầu tiên sẽ tự tạo `database.db`, bảng dữ liệu, danh mục mẫu và tài khoản quản trị seed (nếu chưa có user nào trong DB).
- Truy cập ứng dụng tại: `http://127.0.0.1:5000`

> **Lưu ý bảo mật:** Không commit `.env`, `client_secret.json`, `database.db` hay thư mục `uploads/` lên Git (các tệp này đã được liệt kê trong `.gitignore`). Khi triển khai thực tế, hãy đặt `SECRET_KEY` mạnh, đổi mật khẩu tài khoản seed và bật `SESSION_COOKIE_SECURE = True` trong `app.py` nếu chạy HTTPS.

## Nâng cấp cơ sở dữ liệu cũ

Nếu bạn đang dùng tệp `database.db` phiên bản cũ chưa có cột màu cho `Subject` hoặc danh mục `Source` mới, hãy chạy:

```bash
python migrate_approval.py
```

Script sẽ tự động sao lưu `database.db` thành `database.db.bak-<thời-gian>` trước khi cập nhật dữ liệu.
