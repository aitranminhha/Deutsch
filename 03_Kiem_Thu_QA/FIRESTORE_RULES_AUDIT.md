# Báo cáo Kiểm toán Bảo mật & QA — Dự án **Deutsch** (`deutsch-lms-db`)

- **Ngày kiểm toán:** 2026-12-26
- **Database:** `formal-shift-44flp / deutsch-lms-db`
- **Tệp kiểm toán:** `02_Ma_Nguon/firestore.rules`
- **Đơn vị kiểm toán độc lập:** `firebase-rules-auditor` (theo thang điểm `firebase-score-rules` 1–5)

## 1. Kết quả Chấm điểm Bảo mật
- **Điểm số chính thức:** **5 / 5** (0 lỗ hổng nghiêm trọng, 0 lỗ hổng trung bình, 0 phát hiện tồn đọng)
- **Kiểm tra cú pháp (`npm run lint:rules`):** Đạt (0 cảnh báo / 0 lỗi)

## 2. Tóm tắt Đánh giá Kỹ thuật
- Toàn bộ thao tác `create`, `update`, `delete` từ phía trình duyệt bị chặn (`if false`) trên mọi collection và catch-all `/{document=**}`; mọi thay đổi dữ liệu đều đi qua Express backend xác thực Firebase ID Token bằng `firebase-admin`.
- Các collection chứa dữ liệu nhạy cảm / PII / đáp án đề thi (`consultations`, `exams`, `orders`, `settings`, `submissionAudio`, `pronunciationAttempts`, `lessonPlans`, `lessonFiles`, `courses`, `articles`, `honorStudents`) chặn hoàn toàn truy cập trực tiếp từ client.
- `users/{userId}` chỉ cho phép chủ tài khoản hoặc quản trị viên chính đã xác minh email (`request.auth.token.get('email', '') == 'aitranminhha@gmail.com' && request.auth.token.get('email_verified', false) == true`) đọc hồ sơ.
- `examAttempts` và `submissions` tách riêng `allow get` (null-safe) và `allow list`, cách ly học viên chỉ đọc được bài làm của chính mình (`ownerId == request.auth.uid`).

## 3. Kiểm thử Chức năng & Build
- `tsc --noEmit && vite build`: Thành công (`dist/` sẵn sàng).
- Kiểm thử bộ chấm phát âm tiếng Đức (`pronunciationScore.js`):
  - Giữ nguyên ký tự `ä, ö, ü, ß` và đối chiếu linh hoạt `ae/ä`, `oe/ö`, `ue/ü`, `ss/ß` — đạt **100% accuracy** cho cả 2 bộ test.
- Kiểm tra quét toàn mã nguồn (`rg -i "ienglish|ielts|en-US"`): Sạch hoàn toàn, không còn sót dữ liệu/cấu hình của dự án cũ.
