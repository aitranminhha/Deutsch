# Nhật ký Đóng gói & Phát hành — **Deutsch LMS** (`deutsch-edu.cloud.run`)

- **Ngày phát hành:** 2026-12-26
- **Phiên bản:** v1.0.0 (nền tảng LMS v2.3 chuyển đổi 100% Tiếng Đức)
- **Google Cloud Project:** `formal-shift-44flp` (Starter Tier, region `asia-south1`)
- **Cloud Run Service:** `deutsch-lms` (Revision: `deutsch-lms-00001-lxg`)
- **Cloud Run Default URL:** `https://deutsch-lms-612744810492.asia-south1.run.app`
- **Custom Domain:** `https://deutsch-edu.cloud.run`
- **Firestore Database:** `deutsch-lms-db` (Enterprise, Data Access Enabled, Realtime Updates Enabled, Free-Tier Limited)
- **Firestore Security Rules:** Đã kiểm toán độc lập đạt **5/5** và phát hành lên `cloud.firestore/deutsch-lms-db`
- **Firebase Auth Authorized Domains:** Đã cấu hình gộp đầy đủ cả `deutsch-edu.cloud.run` + URL `.run.app` của `deutsch-lms`, giữ nguyên toàn bộ domain của `ienglish-lms` (`ienglish-edu.cloud.run` + URL `.run.app`) và `localhost`.
- **Tách biệt hạ tầng:** Không chỉnh sửa hay ảnh hưởng tới `ienglish-db`, `ienglish-lms`, hoặc `ienglish-edu.cloud.run`.
