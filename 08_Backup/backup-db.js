/**
 * Deutsch (deutsch-edu.cloud.run) — Script sao lưu toàn bộ dữ liệu Firestore (deutsch-lms-db) về máy Local
 * Đơn vị: NAHA Software Co.,Ltd
 *
 * Cách chạy trên máy thầy (Windows / macOS / Linux):
 *   1. Lần đầu tiên chạy:
 *        gcloud auth application-default login
 *      (Đăng nhập bằng tài khoản Google aitranminhha@gmail.com)
 *   2. Cài thư viện (nếu chạy trực tiếp trong 08_Backup):
 *        npm install firebase-admin
 *      hoặc chạy trực tiếp từ thư mục 02_Ma_Nguon:
 *        npm run backup
 *   3. Chạy sao lưu:
 *        node backup-db.js
 *
 * Kết quả: Toàn bộ dữ liệu sẽ được lưu thành file JSON trong:
 *   - Windows (Google Drive Desktop): G:\My Drive\iDeutsch\08_Backup\backups\ (hoặc G:\My Drive\Deutsch\08_Backup\backups\)
 *   - Các máy khác: ./backups/
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ID = 'formal-shift-44flp';
const DATABASE_ID = 'deutsch-lms-db';

const COLLECTIONS = [
  'users',
  'courses',
  'articles',
  'classes',
  'assignments',
  'exams',
  'examAttempts',
  'submissions',
  'submissionAudio',
  'pronunciationAttempts',
  'orders',
  'settings',
  'consultations',
  'honorStudents',
  'lessonPlans',
  'lessonFiles',
];

function resolveBackupDir() {
  if (process.platform === 'win32') {
    const candidates = [
      'G:\\My Drive\\iDeutsch\\08_Backup',
      'G:\\My Drive\\Deutsch\\08_Backup',
    ];
    for (const root of candidates) {
      if (fs.existsSync(root)) {
        return path.join(root, 'backups');
      }
    }
  }
  return path.join(__dirname, 'backups');
}

async function main() {
  const app =
    getApps().length > 0
      ? getApps()[0]
      : initializeApp({
          projectId: PROJECT_ID,
        });

  const db = getFirestore(app, DATABASE_ID);

  console.log(`Đang kết nối Firestore [${PROJECT_ID} / ${DATABASE_ID}]...`);

  const exportPayload = {
    projectId: PROJECT_ID,
    databaseId: DATABASE_ID,
    exportedAt: new Date().toISOString(),
    counts: {},
    collections: {},
  };

  let totalDocs = 0;

  for (const colName of COLLECTIONS) {
    const snap = await db.collection(colName).get();
    const rows = snap.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
    exportPayload.collections[colName] = rows;
    exportPayload.counts[colName] = rows.length;
    totalDocs += rows.length;
    console.log(`  - ${colName}: ${rows.length} bản ghi`);
  }

  const backupDir = resolveBackupDir();
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const outFile = path.join(backupDir, `deutsch-lms-db-backup-${stamp}.json`);
  fs.writeFileSync(outFile, JSON.stringify(exportPayload, null, 2), 'utf8');

  console.log(`\nHoàn tất! Đã sao lưu tổng cộng ${totalDocs} bản ghi vào:\n  ${outFile}`);
}

main().catch((err) => {
  console.error('\nLỗi khi sao lưu dữ liệu Firestore:', err?.message || err);
  console.error(
    '\nGợi ý: Nếu chưa đăng nhập quyền đọc từ máy cá nhân, thầy hãy chạy lệnh sau 1 lần rồi chạy lại:\n' +
      '  gcloud auth application-default login\n'
  );
  process.exit(1);
});
