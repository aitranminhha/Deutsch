import { useState } from 'react';
import { CheckCircle, Copy, PhoneCall, QrCode, X } from 'lucide-react';
import { auth } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import type { PaymentConfig, TuitionOrder } from '../types';

interface CheckoutModalProps {
  open: boolean;
  order: TuitionOrder | null;
  paymentConfig: PaymentConfig | null;
  onClose: () => void;
  onOrderUpdated: (updated: TuitionOrder) => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function CheckoutModal({
  open,
  order,
  paymentConfig,
  onClose,
  onOrderUpdated,
  showToast,
}: CheckoutModalProps) {
  const { t } = useLanguage();
  const [notifying, setNotifying] = useState(false);

  if (!open || !order) return null;

  const formatVnd = (n: number) => `${n.toLocaleString('vi-VN')} đ`;

  const handleCopy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast(t(`Đã sao chép ${label}!`, `${label} kopiert!`));
    } catch {
      showToast(
        t('Không thể sao chép tự động, vui lòng bôi đen để chép.', 'Automatisches Kopieren fehlgeschlagen.'),
        'warning'
      );
    }
  };

  const handleNotifyTransferred = async () => {
    const user = auth.currentUser;
    if (!user || notifying) return;
    setNotifying(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/orders/${encodeURIComponent(order.id)}/notify`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || t('Không thể gửi xác nhận chuyển khoản.', 'Bestätigung fehlgeschlagen.'), 'warning');
        return;
      }
      onOrderUpdated(data);
      showToast(
        t(
          'Đã ghi nhận! Trung tâm sẽ xác nhận thanh toán trong giờ làm việc.',
          'Erfasst! Unser Team bestätigt Ihre Zahlung innerhalb der Geschäftszeiten.'
        )
      );
      onClose();
    } catch {
      showToast(t('Lỗi kết nối khi gửi xác nhận.', 'Verbindungsfehler bei der Bestätigung.'), 'warning');
    } finally {
      setNotifying(false);
    }
  };

  const isConfigured = Boolean(
    paymentConfig?.configured && paymentConfig.bankBin && paymentConfig.accountNo && paymentConfig.accountName
  );

  const qrUrl = isConfigured
    ? `https://img.vietqr.io/image/${paymentConfig!.bankBin}-${paymentConfig!.accountNo}-compact2.png?amount=${order.amount}&addInfo=${encodeURIComponent(order.code)}&accountName=${encodeURIComponent(paymentConfig!.accountName || '')}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl relative animate-de-fade my-8">
        <div className="h-1.5 w-full de-flag-bar" />
        <div className="p-6 relative">
          <button
            type="button"
            aria-label={t('Đóng hộp thoại thanh toán', 'Zahlungsfenster schließen')}
            onClick={onClose}
            className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 p-1 rounded-lg hover:bg-zinc-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <span className="text-xs font-bold uppercase text-[#DD0000] flex items-center gap-1.5">
            <QrCode className="h-4 w-4" /> {t('Thanh toán học phí trực tuyến (VietQR)', 'Online-Kursgebühr zahlen (VietQR)')}
          </span>
          <h3 className="text-xl font-extrabold text-[#111827] mt-1">{order.courseTitle}</h3>
          <p className="text-2xl font-extrabold text-[#DD0000] mt-1">{formatVnd(order.amount)}</p>

          {isConfigured ? (
            <div className="mt-4 space-y-4">
              <div className="flex justify-center bg-zinc-50 rounded-2xl p-4 border border-zinc-200">
                <img
                  src={qrUrl}
                  alt={`Mã QR chuyển khoản học phí ${order.code}`}
                  className="w-56 h-auto rounded-xl shadow-sm bg-white"
                />
              </div>

              <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-4 space-y-2 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">{t('Ngân hàng:', 'Bank:')}</span>
                  <span className="font-bold text-zinc-900">{paymentConfig!.bankName}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">{t('Số tài khoản:', 'Kontonummer:')}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(paymentConfig!.accountNo || '', t('số tài khoản', 'Kontonummer'))}
                    className="font-mono font-bold text-[#111827] inline-flex items-center gap-1.5 hover:underline cursor-pointer"
                  >
                    {paymentConfig!.accountNo} <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-zinc-500">{t('Chủ tài khoản:', 'Kontoinhaber:')}</span>
                  <span className="font-bold text-zinc-900">{paymentConfig!.accountName}</span>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1 border-t border-zinc-200">
                  <span className="text-zinc-500">{t('Nội dung CK:', 'Verwendungszweck:')}</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(order.code, t('nội dung chuyển khoản', 'Verwendungszweck'))}
                    className="font-mono font-extrabold text-[#DD0000] bg-red-50 px-2.5 py-1 rounded-lg border border-red-200 inline-flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
                  >
                    {order.code} <Copy className="h-3.5 w-3.5" />
                  </button>
                </div>
                {paymentConfig!.note && <p className="text-xs text-zinc-500 pt-1">{paymentConfig!.note}</p>}
              </div>

              <p className="text-xs text-zinc-500 leading-relaxed">
                {t(
                  'Vui lòng giữ nguyên mã chuyển khoản để hệ thống xác nhận nhanh. Cần hỗ trợ gọi Hotline ',
                  'Bitte geben Sie den Zahlungscode exakt an. Bei Fragen rufen Sie unsere Hotline an: '
                )}
                <a href="tel:0877952666" className="font-bold text-[#111827] underline">
                  0877 952 666
                </a>
                .
              </p>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                >
                  {t('Để sau', 'Später')}
                </button>
                {order.status === 'pending' && (
                  <button
                    type="button"
                    disabled={notifying}
                    onClick={() => void handleNotifyTransferred()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
                  >
                    <CheckCircle className="h-4 w-4 text-[#FFCE00]" />
                    {notifying ? t('Đang gửi...', 'Wird gesendet...') : t('Tôi đã chuyển khoản', 'Ich habe überwiesen')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="mt-5 rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-3 text-sm text-amber-950">
              <p className="font-bold">
                {t('Cổng chuyển khoản QR đang được cập nhật.', 'Das VietQR-Zahlungsportal wird derzeit eingerichtet.')}
              </p>
              <p className="text-xs leading-relaxed">
                {t(
                  `Đơn đăng ký mã ${order.code} của bạn đã được lưu. Vui lòng liên hệ trực tiếp Hotline tư vấn tuyển sinh để được hướng dẫn đóng học phí nhanh nhất:`,
                  `Ihre Anmeldung mit dem Code ${order.code} wurde gespeichert. Bitte kontaktieren Sie unsere Hotline:`
                )}
              </p>
              <a
                href="tel:0877952666"
                className="inline-flex items-center gap-2 rounded-xl bg-[#111827] text-white font-bold px-4 py-2.5 text-sm"
              >
                <PhoneCall className="h-4 w-4 text-[#FFCE00]" /> 0877 952 666
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
