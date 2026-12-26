import { ArrowRight, ExternalLink, GraduationCap, PenTool, ShieldCheck, X } from 'lucide-react';
import { DeutschLogo } from './DeutschLogo';
import { getStandaloneBrowserUrl, isEmbeddedWebview } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';

interface AuthGateModalProps {
  open: boolean;
  signingIn: boolean;
  errorMessage: string | null;
  needsStandaloneBrowser: boolean;
  onClose: () => void;
  onSignInGoogle: () => void;
}

export function AuthGateModal({
  open,
  signingIn,
  errorMessage,
  needsStandaloneBrowser,
  onClose,
  onSignInGoogle,
}: AuthGateModalProps) {
  const { t } = useLanguage();
  if (!open) return null;

  const embedded = isEmbeddedWebview();
  const standaloneUrl = getStandaloneBrowserUrl();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-de-fade">
        <div className="h-1.5 w-full de-flag-bar" />
        <div className="p-7 sm:p-8 relative">
          <button
            type="button"
            aria-label={t('Đóng cửa sổ đăng nhập', 'Anmeldefenster schließen')}
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="flex flex-col items-center text-center mb-6">
            <DeutschLogo className="h-14 w-14 rounded-2xl shadow-lg mb-4" />
            <h2 className="text-2xl font-extrabold text-[#111827]">
              {t('Đăng nhập Hệ thống LMS Deutsch', 'Anmeldung zum Deutsch LMS')}
            </h2>
            <p className="text-sm text-zinc-500 mt-1.5">
              {t(
                'Sử dụng tài khoản Google để truy cập cổng học tập tiếng Đức, làm bài thi trực tuyến, luyện phát âm AI và đồng bộ điểm số.',
                'Melden Sie sich mit Ihrem Google-Konto an, um auf das Deutsch-Lernportal, Online-Prüfungen und das KI-Aussprachetraining zuzugreifen.'
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mb-6 text-center">
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3">
              <GraduationCap className="h-5 w-5 text-[#111827] mx-auto mb-1" />
              <p className="text-xs font-bold text-zinc-900">{t('Học viên', 'Lernende')}</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">{t('Thi thử & bài tập', 'Prüfungen & Übungen')}</p>
            </div>
            <div className="rounded-xl bg-red-50 border border-red-100 p-3">
              <PenTool className="h-5 w-5 text-[#DD0000] mx-auto mb-1" />
              <p className="text-xs font-bold text-zinc-900">{t('Giáo viên', 'Lehrkräfte')}</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">{t('Soạn bài & chấm điểm', 'Unterricht & Bewertung')}</p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 p-3">
              <ShieldCheck className="h-5 w-5 text-[#B45309] mx-auto mb-1" />
              <p className="text-xs font-bold text-zinc-900">{t('Quản trị', 'Verwaltung')}</p>
              <p className="text-[11px] text-zinc-500 mt-0.5">{t('KPI & tuyển sinh', 'KPI & Beratung')}</p>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="mb-4 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-medium text-amber-900"
            >
              {errorMessage}
            </div>
          )}

          <button
            type="button"
            id="google-signin-btn"
            disabled={signingIn}
            onClick={onSignInGoogle}
            className="w-full rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-3.5 px-5 text-sm shadow-md hover:shadow-lg transition flex items-center justify-center gap-2.5 cursor-pointer"
          >
            <span>
              {signingIn
                ? t('Đang xác thực với Google...', 'Google-Anmeldung läuft...')
                : t('Đăng nhập bằng Google', 'Mit Google anmelden')}
            </span>
            <ArrowRight className="h-4 w-4 text-[#FFCE00]" />
          </button>

          {(embedded || needsStandaloneBrowser) && (
            <div className="mt-4 pt-4 border-t border-zinc-100 text-center">
              <p className="text-xs text-zinc-500 mb-2">
                {t(
                  'Nếu trình duyệt nhúng chặn cửa sổ đăng nhập, hãy mở trực tiếp trong tab mới:',
                  'Falls der eingebettete Browser das Anmeldefenster blockiert, öffnen Sie die Seite in einem neuen Tab:'
                )}
              </p>
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#DD0000] hover:underline"
              >
                {t('Mở trình duyệt để đăng nhập', 'Im Browser anmelden')} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
