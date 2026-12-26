# Bàn Giao Khởi Tạo Dự Án Website & LMS Tiếng Đức — **Deutsch** (`deutsch-edu.cloud.run`)

> **Tài liệu dành cho phiên trò chuyện mới bên trong Antigravity Project `Deutsch`.**
> Dự án này được sao chép toàn bộ cấu trúc chuẩn và mã nguồn nền tảng (v2.3 hoàn chỉnh) từ dự án **iEnglish**, nhưng là **một dự án hoàn toàn độc lập** dành cho dạy và học **Tiếng Đức**.

---

## 1. Tài nguyên đã gắn sẵn vào Project `Deutsch`
- **Antigravity Project:** `Deutsch` (độc lập với `iEnglish`).
- **GitHub Repository:** `https://github.com/aitranminhha/Deutsch` (chứa cấu trúc thư mục chuẩn + mã nguồn nền tảng trong `02_Ma_Nguon/`).
- **Google Drive Folder:** `iDeutsch` — `https://drive.google.com/drive/folders/1dCKt29gU9ZRrwFgfCdy3lMx1jfis5ayQ` (ID: `1dCKt29gU9ZRrwFgfCdy3lMx1jfis5ayQ`), đã có sẵn cây thư mục `00_Quan_Ly_Du_An` → `08_Backup` và `upload`.
- **Tên miền triển khai:** `https://deutsch-edu.cloud.run` (chữ thường theo chuẩn `.cloud.run`; dịch vụ Cloud Run đề xuất: `deutsch-lms`, tách biệt hoàn toàn với `ienglish-lms` và `ienglish-edu.cloud.run`).

---

## 2. Yêu cầu chuẩn của Thầy cho dự án **Deutsch**
1. **Giao tiếp:** Xưng **"em"**, gọi người dùng là **"thầy"**, ngôn ngữ tiếng Việt ngắn gọn, rõ ràng.
2. **Nhận diện thương hiệu & Màu sắc theo cờ nước Đức:**
   - **Bảng màu chuẩn cờ Đức:**
     - Đen / Than chì đậm: `#111827` / `#18181B` (chủ đạo, header/sidebar/text mạnh)
     - Đỏ cờ Đức: `#DD0000` / `#DC2626` (nút hành động chính CTA, điểm nhấn)
     - Vàng cờ Đức: `#FFCE00` / `#F59E0B` (huy hiệu, viền nhấn, badge nổi bật)
   - **Logo mới (SVG):** Thiết kế `DeutschLogo.tsx`, `public/favicon.svg`, và lưu bản gốc vào `05_Thiet_Ke_UI_UX/deutsch-logo.svg` mang phong cách 3 dải màu Đen – Đỏ – Vàng của cờ Đức.
3. **Song ngữ Đức – Việt (Deutsch – Tiếng Việt) dùng icon cờ:**
   - Bộ chuyển đổi ngôn ngữ `DE | VI` đặt nổi bật trên thanh điều hướng Public Portal và các Cổng LMS.
   - **Bắt buộc dùng SVG icon cờ Đức (`FlagDE`) và cờ Việt Nam (`FlagVN`)** (không dùng emoji cờ vì Windows Chrome hiển thị chữ `DE`/`VN` thay vì hình cờ).
   - Chuyển đổi mượt toàn bộ menu, Hero, tiêu đề các phần, nút bấm, nhãn chức năng giữa **Deutsch** và **Tiếng Việt**.
4. **Thông tin tổ chức & Quản trị (giữ chuẩn NAHA):**
   - **Hotline chính thức:** `0877 952 666`
   - **Địa chỉ:** `11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM`
   - **Footer:** `Thiết kế & Phát triển thuộc hệ sinh thái NAHA Software Co.,Ltd`
   - **Tài khoản Admin chính:** `aitranminhha@gmail.com`
5. **Chuyển đổi 100% nội dung sang Tiếng Đức (`seedData.js`, giao diện, bài học, bài thi):**
   - **4 khóa học Tiếng Đức:** Tiếng Đức A1–A2 (Nền tảng Goethe/TELC), Tiếng Đức B1–B2 Du học nghề Đức (Ausbildung), Giao tiếp Tiếng Đức phản xạ AI, Luyện thi Chứng chỉ Goethe/ÖSD/TestDaF.
   - **3 bài viết Góc học tập:** Bí quyết nhớ giống `der / die / das`, Luyện phát âm chuẩn Umlaute (`ä, ö, ü`) & âm `ch/r`, Lộ trình Du học nghề Đức (Ausbildung).
   - **Luyện phát âm AI (`PronunciationLab.tsx` & `pronunciationScore.js` / `src/lib/pronunciationScore.ts`):**
     - 12 câu luyện phát âm tiếng Đức chia 3 cấp độ (`A1–A2 Cơ bản`, `B1 Trung cấp`, `B2 Nâng cao`).
     - Chuyển `SpeechSynthesis` và `SpeechRecognition` sang **`de-DE`**.
     - Cập nhật regex chấm phát âm giữ lại ký tự tiếng Đức **`ä, ö, ü, ß`** (`[^a-z0-9äöüß'\s-]`) và hỗ trợ đối chiếu linh hoạt `ae/ä`, `oe/ö`, `ue/ü`, `ss/ß`.
     - Giữ nguyên cơ chế chống lỗi `0/100` đã tối ưu: `continuous = true`, `interimResults = true`, warm-up mic qua `getUserMedia`, hiển thị live transcript, cảnh báo khi không nhận được giọng nói thay vì chấm `0/100`.
   - **Dữ liệu mẫu hoàn chỉnh:** Lớp học Tiếng Đức, Bài tập Tự luận & Ghi âm nói 2 phút tiếng Đức, Đề thi trắc nghiệm Tiếng Đức có tính giờ & chấm tự động trên server, 6 học viên **Vinh danh Học viên Xuất sắc** kèm 6 avatar SVG mới phối màu Đen – Đỏ – Vàng (`/avatars/avatar-1..6.svg`), Giáo án giảng dạy Tiếng Đức mẫu, Lịch sử nộp bài & Đăng ký tư vấn mẫu.
   - **Giữ nguyên đầy đủ 100% tính năng LMS đã hoàn thiện từ `iEnglish` v2.3:**
     - **Cổng công khai:** Hero, Khóa học & Học phí, Đăng ký & Thanh toán VietQR, Đăng ký tư vấn, Vinh danh Học viên Xuất sắc, Tin tức & Góc học tập, Icon kính lúp tìm kiếm (giữa menu Liên hệ và nút Vào Cổng LMS) mở hộp tìm kiếm trực tiếp.
     - **Cổng Học viên (6 tab):** Tổng quan, Bài tập về nhà (lọc đúng lớp + Ghi âm nói 2 phút), Thi trực tuyến có đồng hồ đếm ngược, Luyện phát âm AI (`de-DE`), Bảng điểm, Học phí & Thanh toán VietQR.
     - **Cổng Giáo viên (4 tab):** Chấm bài (lọc theo `Lớp tôi phụ trách / Mọi lớp`, nghe lại audio, khóa quyền chỉ GV phụ trách lớp/bài hoặc Admin mới chấm được), Tạo bài tập & Bộ soạn Đề thi trắc nghiệm A/B/C/D, **Soạn giáo án** (trình soạn thảo `RichTextEditor` giống Word thu nhỏ + Upload file Word/PDF ≤ 650KB + link Google Drive), Quản lý lớp học (Sĩ số, Hình thức, sửa lớp).
     - **Cổng Quản trị (6 tab):** Tư vấn tuyển sinh, Học viên & Xếp lớp (phân quyền `STUDENT`/`TEACHER`/`ADMIN`), Quản lý Khóa học, Quản lý Vinh danh Học viên, Quản lý Bài viết Góc học tập, Cấu hình VietQR (có nút Thử QR 10.000đ) & Duyệt học phí.

---

## 3. Lưu ý QUAN TRỌNG về Hạ tầng Google Cloud & Tách biệt 2 dự án
- **Tuyệt đối không chỉnh sửa hay làm ảnh hưởng hệ thống `iEnglish`:**
  - Không đụng vào Firestore database `ienglish-db`, Cloud Run service `ienglish-lms`, hoặc tên miền `ienglish-edu.cloud.run`.
- **Trạng thái Firestore DB cần xử lý ở phiên `Deutsch`:**
  - Dự án Google Cloud Starter Tier hiện có là `formal-shift-44flp` (region `asia-south1`).
  - Database `deutsch-db` đã được tạo tạm trước đó nhưng bị thiếu cờ `--enable-firestore-data-access` (hiện đang ở chế độ `firestoreDataAccessMode: DISABLED`).
  - **Giải pháp sạch nhất (không cần xóa gì nếu không muốn):** Tạo mới một database chuẩn tên **`deutsch-lms-db`** với đầy đủ cờ bắt buộc theo Starter Tier:
    ```bash
    CLOUDSDK_CORE_INTERACTIVE_UX_STYLE=OFF gcloud firestore databases create \
      --project=formal-shift-44flp --billing-project=formal-shift-44flp \
      --database=deutsch-lms-db --location=asia-south1 \
      --edition=enterprise --enable-firestore-data-access --enable-realtime-updates \
      --free-tier-limited --quiet
    ```
  - Cập nhật `"firestoreDatabaseId": "deutsch-lms-db"` vào `firebase-applet-config.json` và dùng đúng database ID này trong `server.js` và `backup-db.js`.
  - Release `firestore.rules` (đã đạt chuẩn bảo mật 5/5 — toàn bộ client write bị chặn, mọi ghi dữ liệu đi qua Express + `firebase-admin`) vào `cloud.firestore/deutsch-lms-db`, và chạy kiểm toán bảo mật bằng subagent `research` trước khi triển khai.
- **Triển khai Cloud Run & Firebase Auth:**
  - Triển khai service mới **`deutsch-lms`** (region `asia-south1`, Starter Tier flags: `--source . --no-build --base-image=nodejs22 --run-upload --allow-unauthenticated --labels=managed-by=antigravity --max=1 --no-cpu-boost --quiet`).
  - Map tên miền **`deutsch-edu.cloud.run`** cho service `deutsch-lms`.
  - **RẤT QUAN TRỌNG khi bật Authorized Domains Firebase Auth:** Vì dùng chung Firebase project `formal-shift-44flp`, khi chạy `gcloud alpha firebase auth providers enable --redirect-uris=...`, **bắt buộc truyền GỘP TẤT CẢ URL** của cả `deutsch-lms` (`deutsch-edu.cloud.run` + URL `.run.app`) **VÀ** `ienglish-lms` (`ienglish-edu.cloud.run` + URL `.run.app`) + `http://localhost` để không làm mất đăng nhập Google của `iEnglish`!
- **Backup Script (`08_Backup/backup-db.js`):**
  - Trỏ `DATABASE_ID` sang `deutsch-lms-db` và tự nhận diện thư mục Windows `G:\My Drive\iDeutsch\08_Backup\backups` (hoặc `G:\My Drive\Deutsch\08_Backup\backups`) để thầy sao lưu dữ liệu độc lập với `iEnglish`.

---

## 4. Các bước tiếp theo cần thực hiện trong phiên mới tại Project `Deutsch`
1. **Khởi tạo Database chuẩn `deutsch-lms-db`** trên `formal-shift-44flp` (`asia-south1`, bật `--enable-firestore-data-access --enable-realtime-updates --free-tier-limited`) và cập nhật `firebase-applet-config.json`.
2. **Chuyển đổi mã nguồn `02_Ma_Nguon/` sang dự án Deutsch:** giao diện màu cờ Đức (Đen–Đỏ–Vàng), Logo SVG mới, Song ngữ Đức–Việt (`DE`/`VI`) dùng icon cờ SVG, nội dung/khóa học/bài viết/vinh danh/lớp học/đề thi/giáo án Tiếng Đức, Luyện phát âm AI `de-DE` hỗ trợ `ä/ö/ü/ß`.
3. **Kiểm toán bảo mật `firestore.rules` (≥ 4/5, mục tiêu 5/5), build & triển khai Cloud Run `deutsch-lms`**, gắn tên miền `https://deutsch-edu.cloud.run`, cấu hình Firebase Auth giữ nguyên domain của `iEnglish` và thêm `deutsch-edu.cloud.run`.
4. **Đồng bộ toàn bộ mã nguồn, tài liệu Word hướng dẫn (vào `07_Cong_nghe_lap_trinh`) và bộ `backup-db.js` (vào `08_Backup`)** lên GitHub `aitranminhha/Deutsch` và Google Drive `iDeutsch`.
