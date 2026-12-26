# Hướng dẫn Sao lưu Dữ liệu Firestore — Dự án **Deutsch** (`deutsch-lms-db`)

Bộ công cụ này sao lưu toàn bộ 16 collection dữ liệu của hệ thống **Deutsch LMS** (`https://deutsch-edu.cloud.run`) từ Cloud Firestore (`formal-shift-44flp / deutsch-lms-db`) thành tệp JSON độc lập với `iEnglish`.

## Cách chạy trên máy tính cá nhân (Windows / macOS / Linux)

1. **Lần đầu tiên trên máy:** đăng nhập quyền đọc Google Cloud bằng tài khoản `aitranminhha@gmail.com`:
   ```bash
   gcloud auth application-default login
   ```
2. **Chạy sao lưu** (khuyên dùng ngay trong thư mục mã nguồn `02_Ma_Nguon`, nơi đã cài sẵn `firebase-admin`):
   ```bash
   cd 02_Ma_Nguon
   npm run backup
   ```
   Hoặc chạy từ thư mục `08_Backup` (sau khi chạy `npm install firebase-admin` 1 lần):
   ```bash
   node backup-db.js
   ```
3. **Vị trí lưu tệp kết quả:**
   - Trên Windows có cài Google Drive Desktop: tự động lưu vào `G:\My Drive\iDeutsch\08_Backup\backups\` (hoặc `G:\My Drive\Deutsch\08_Backup\backups\`).
   - Trên máy khác: lưu vào `./backups/deutsch-lms-db-backup-<YYYY-MM-DDTHH-MM-SS>.json`.
