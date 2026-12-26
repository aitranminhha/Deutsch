# Deutsch — Nền tảng Đào tạo & LMS Tiếng Đức (`deutsch-edu.cloud.run`)

Thiết kế & Phát triển thuộc hệ sinh thái **NAHA Software Co.,Ltd**

- Website: **https://deutsch-edu.cloud.run**
- Hotline: **0877 952 666**
- Email: tuyensinh@deutsch-edu.cloud.run
- Địa chỉ: 11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM

## Công nghệ
- Frontend: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 (Bảng màu cờ Đức Đen–Đỏ–Vàng, song ngữ Đức–Việt `DE | VI` dùng icon cờ SVG)
- Backend: Node.js 22 + Express 5 (`server.js`) — chấm điểm bài thi, luyện phát âm AI `de-DE` hỗ trợ `ä/ö/ü/ß`, phân quyền, quản trị
- Dữ liệu & Đăng nhập: Firebase Auth (Google Sign-In) + Cloud Firestore Enterprise (DB `deutsch-lms-db`)
- Hosting: Google Cloud Run (`deutsch-lms`, project `formal-shift-44flp`, region `asia-south1`)

## Cấu trúc
```
server.js                 API (Express) + phục vụ dist/
seedData.js               Dữ liệu mẫu Tiếng Đức (khóa học, bài viết, lớp học, đề thi Goethe, 12 câu phát âm de-DE, giáo án, vinh danh)
pronunciationScore.js     Bộ chấm phát âm Tiếng Đức trên server (hỗ trợ ä/ö/ü/ß & ae/oe/ue/ss)
firestore.rules           Luật bảo mật Firestore (server-authoritative)
firebase-blueprint.json   Mô hình dữ liệu Firestore
backup-db.js              Script sao lưu Firestore deutsch-lms-db về máy/Google Drive
src/
  App.tsx                 Điều hướng theo vai trò
  lib/i18n.tsx            Chuyển đổi song ngữ Đức – Việt (DE | VI)
  components/             PublicPortal, StudentDashboard, TeacherDashboard, AdminDashboard, PronunciationLab, DeutschLogo, LanguageSwitcher...
  lib/firebase.ts         Khởi tạo Firebase Web SDK
```

## Vai trò
- **ADMIN**: `aitranminhha@gmail.com` (tự động khi đăng nhập lần đầu)
- **TEACHER**: Admin cấp quyền trong Cổng Quản trị
- **STUDENT**: mặc định cho tài khoản mới

## Chạy & Build
```bash
npm install
npm run build          # tsc + vite build -> dist/
npm start              # node server.js (PORT mặc định 8080)
npm run lint:rules     # kiểm tra firestore.rules
npm run backup         # sao lưu deutsch-lms-db ra JSON
```

## Triển khai Cloud Run
```bash
npm run build && npm prune --omit=dev
CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud alpha run deploy deutsch-lms \
  --project=formal-shift-44flp --billing-project=formal-shift-44flp \
  --source . --no-build --base-image=nodejs22 --run-upload \
  --region=asia-south1 --allow-unauthenticated \
  --labels=managed-by=antigravity --max=1 --no-cpu-boost --quiet
```
Phát hành luật bảo mật:
```bash
gcloud alpha firebase security-rules release "cloud.firestore/deutsch-lms-db" \
  --source=firestore.rules --project=formal-shift-44flp --billing-project=formal-shift-44flp --quiet
```
