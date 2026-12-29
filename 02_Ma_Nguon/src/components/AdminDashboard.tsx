import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  GraduationCap,
  LogOut,
  MessageSquare,
  Pencil,
  PenTool,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  UserCheck,
  Users,
  Volume2,
} from 'lucide-react';
import { DeutschLogo } from './DeutschLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { ChallengeManager } from './ChallengeManager';
import { auth } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import type {
  AdminStats,
  AppView,
  Article,
  ClassRoom,
  Consultation,
  Course,
  HonorStudent,
  PronunciationSentence,
  TuitionOrder,
  UserProfile,
  UserRole,
} from '../types';

interface AdminDashboardProps {
  profile: UserProfile;
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  onCatalogMutated: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function AdminDashboard({
  profile,
  onSwitchView,
  onSignOut,
  onCatalogMutated,
  showToast,
}: AdminDashboardProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<
    'consultations' | 'users' | 'courses' | 'honors' | 'articles' | 'pronunciation' | 'challenge30' | 'payment'
  >('consultations');
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [orders, setOrders] = useState<TuitionOrder[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [honors, setHonors] = useState<HonorStudent[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [pronunciations, setPronunciations] = useState<PronunciationSentence[]>([]);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [editingPronId, setEditingPronId] = useState<string | null>(null);
  const [pronFilterLevel, setPronFilterLevel] = useState<string>('Tất cả');
  const [pronForm, setPronForm] = useState({
    level: 'A1–A2 Cơ bản',
    text: '',
    meaning: '',
    tip: '',
    order: 1,
  });
  const [savingPron, setSavingPron] = useState(false);

  const [editingHonorId, setEditingHonorId] = useState<string | null>(null);
  const [honorForm, setHonorForm] = useState({
    name: '',
    avatarUrl: '/avatars/avatar-1.svg',
    className: '',
    courseTitle: 'Tiếng Đức B1–B2 Du học nghề Đức (Ausbildung)',
    score: '',
    rank: 1,
    achievement: '',
  });
  const [savingHonor, setSavingHonor] = useState(false);

  const [editingArticleId, setEditingArticleId] = useState<string | null>(null);
  const [articleForm, setArticleForm] = useState({
    title: '',
    category: 'Góc học tập',
    readTime: '5 phút đọc',
    date: new Date().toISOString().slice(0, 10),
    summary: '',
    content: '',
  });
  const [savingArticle, setSavingArticle] = useState(false);

  const [paymentForm, setPaymentForm] = useState({
    bankBin: '970436',
    bankName: 'Vietcombank',
    accountNo: '',
    accountName: '',
    note: 'Chuyển khoản đúng mã đơn để trung tâm kích hoạt khóa học Tiếng Đức nhanh nhất.',
  });
  const [savingPayment, setSavingPayment] = useState(false);
  const [previewQr, setPreviewQr] = useState(false);

  const [newCourse, setNewCourse] = useState({
    title: '',
    category: 'Chứng chỉ',
    price: '',
    sessions: '',
    level: 'A1 – B2',
    badge: 'Khóa mới',
    featuresText: '',
  });
  const [savingCourse, setSavingCourse] = useState(false);

  const fetchOverview = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoading(true);
    setErrorBanner(null);
    try {
      const token = await user.getIdToken();
      const [res, payRes] = await Promise.all([
        fetch('/api/admin/overview', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/payment/config'),
      ]);
      const data = await res.json();
      if (!res.ok) {
        setErrorBanner(data.error || 'Không thể tải dữ liệu quản trị.');
        return;
      }
      setStats(data.stats);
      setConsultations(data.consultations || []);
      setUsers(data.users || []);
      setCourses(data.courses || []);
      setOrders(data.orders || []);
      setClasses(data.classes || []);
      setHonors(data.honors || []);
      setArticles(data.articles || []);
      setPronunciations(data.pronunciationSentences || []);

      if (payRes.ok) {
        const payData = await payRes.json();
        if (payData.configured) {
          setPaymentForm({
            bankBin: payData.bankBin || '970436',
            bankName: payData.bankName || 'Vietcombank',
            accountNo: payData.accountNo || '',
            accountName: payData.accountName || '',
            note: payData.note || '',
          });
        }
      }
    } catch {
      setErrorBanner('Lỗi kết nối khi tải dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  const updateConsultationStatus = async (id: string, status: Consultation['status']) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/consultations/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật trạng thái.', 'warning');
        return;
      }
      setConsultations((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      showToast(`Đã cập nhật trạng thái: ${status}.`);
    } catch {
      showToast('Không thể cập nhật trạng thái lúc này.', 'warning');
    }
  };

  const updateUserRole = async (uid: string, role: UserRole) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/users/${uid}/role`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ role }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật vai trò.', 'warning');
        return;
      }
      setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, role } : u)));
      showToast(`Đã cập nhật vai trò người dùng thành ${role}.`);
    } catch {
      showToast('Lỗi khi cập nhật vai trò người dùng.', 'warning');
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingCourse) return;
    setSavingCourse(true);
    try {
      const token = await user.getIdToken();
      const features = newCourse.featuresText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean);
      const res = await fetch('/api/admin/courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newCourse.title,
          category: newCourse.category,
          price: newCourse.price,
          sessions: newCourse.sessions,
          level: newCourse.level,
          badge: newCourse.badge,
          features,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể thêm khóa học.', 'warning');
        return;
      }
      setCourses((prev) => [...prev, data]);
      setNewCourse({
        title: '',
        category: 'Chứng chỉ',
        price: '',
        sessions: '',
        level: 'A1 – B2',
        badge: 'Khóa mới',
        featuresText: '',
      });
      onCatalogMutated();
      showToast('Đã thêm khóa học Tiếng Đức mới và đồng bộ ra Trang chủ!');
    } catch {
      showToast('Lỗi khi thêm khóa học.', 'warning');
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async (id: string, title: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/courses/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể xóa khóa học.', 'warning');
        return;
      }
      setCourses((prev) => prev.filter((c) => c.id !== id));
      onCatalogMutated();
      showToast(`Đã xóa khóa học: ${title}`);
    } catch {
      showToast('Lỗi khi xóa khóa học.', 'warning');
    }
  };

  const handleSavePaymentConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingPayment) return;
    setSavingPayment(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/admin/payment-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(paymentForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu cấu hình ngân hàng.', 'warning');
        return;
      }
      showToast('Đã lưu thông tin tài khoản ngân hàng nhận học phí!');
    } catch {
      showToast('Lỗi kết nối khi lưu cấu hình thanh toán.', 'warning');
    } finally {
      setSavingPayment(false);
    }
  };

  const handleUpdateOrderStatus = async (orderId: string, status: 'paid' | 'cancelled') => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật đơn hàng.', 'warning');
        return;
      }
      setOrders((prev) => prev.map((o) => (o.id === orderId ? data : o)));
      showToast(
        status === 'paid'
          ? `Đã xác nhận thanh toán đơn ${data.code} và kích hoạt khóa học cho học viên!`
          : `Đã hủy đơn ${data.code}.`
      );
    } catch {
      showToast('Lỗi kết nối khi cập nhật đơn hàng.', 'warning');
    }
  };

  const handleSaveHonor = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingHonor) return;
    setSavingHonor(true);
    try {
      const token = await user.getIdToken();
      const url = editingHonorId ? `/api/admin/honors/${encodeURIComponent(editingHonorId)}` : '/api/admin/honors';
      const method = editingHonorId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(honorForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu học viên vinh danh.', 'warning');
        return;
      }
      if (editingHonorId) {
        setHonors((prev) => prev.map((h) => (h.id === editingHonorId ? data : h)).sort((a, b) => a.rank - b.rank));
        showToast('Đã cập nhật học viên vinh danh!');
      } else {
        setHonors((prev) => [...prev, data].sort((a, b) => a.rank - b.rank));
        showToast('Đã thêm học viên vinh danh mới!');
      }
      setEditingHonorId(null);
      setHonorForm({
        name: '',
        avatarUrl: '/avatars/avatar-1.svg',
        className: '',
        courseTitle: 'Tiếng Đức B1–B2 Du học nghề Đức (Ausbildung)',
        score: '',
        rank: 1,
        achievement: '',
      });
      onCatalogMutated();
    } catch {
      showToast('Lỗi kết nối khi lưu học viên vinh danh.', 'warning');
    } finally {
      setSavingHonor(false);
    }
  };

  const handleDeleteHonor = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/honors/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setHonors((prev) => prev.filter((h) => h.id !== id));
        onCatalogMutated();
        showToast('Đã xóa khỏi bảng vinh danh.');
      }
    } catch {
      showToast('Không thể xóa mục vinh danh.', 'warning');
    }
  };

  const handleSaveArticle = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingArticle) return;
    setSavingArticle(true);
    try {
      const token = await user.getIdToken();
      const url = editingArticleId
        ? `/api/admin/articles/${encodeURIComponent(editingArticleId)}`
        : '/api/admin/articles';
      const method = editingArticleId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(articleForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu bài viết.', 'warning');
        return;
      }
      if (editingArticleId) {
        setArticles((prev) => prev.map((a) => (a.id === editingArticleId ? data : a)));
        showToast('Đã cập nhật bài viết!');
      } else {
        setArticles((prev) => [...prev, data]);
        showToast('Đã đăng bài viết mới ra Trang chủ!');
      }
      setEditingArticleId(null);
      setArticleForm({
        title: '',
        category: 'Góc học tập',
        readTime: '5 phút đọc',
        date: new Date().toISOString().slice(0, 10),
        summary: '',
        content: '',
      });
      onCatalogMutated();
    } catch {
      showToast('Lỗi kết nối khi lưu bài viết.', 'warning');
    } finally {
      setSavingArticle(false);
    }
  };

  const handleDeleteArticle = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/articles/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setArticles((prev) => prev.filter((a) => a.id !== id));
        onCatalogMutated();
        showToast('Đã xóa bài viết.');
      }
    } catch {
      showToast('Không thể xóa bài viết.', 'warning');
    }
  };

  const handleSavePronunciation = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingPron) return;
    setSavingPron(true);
    try {
      const token = await user.getIdToken();
      const url = editingPronId
        ? `/api/admin/pronunciation/${encodeURIComponent(editingPronId)}`
        : '/api/admin/pronunciation';
      const method = editingPronId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(pronForm),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu câu luyện phát âm.', 'warning');
        return;
      }
      if (editingPronId) {
        setPronunciations((prev) =>
          prev
            .map((p) => (p.id === editingPronId ? data : p))
            .sort((a, b) => Number(a.order ?? 999) - Number(b.order ?? 999))
        );
        showToast('Đã cập nhật câu luyện phát âm tiếng Đức!');
      } else {
        setPronunciations((prev) =>
          [...prev, data].sort((a, b) => Number(a.order ?? 999) - Number(b.order ?? 999))
        );
        showToast('Đã thêm câu luyện phát âm tiếng Đức mới!');
      }
      setEditingPronId(null);
      setPronForm({
        level: 'A1–A2 Cơ bản',
        text: '',
        meaning: '',
        tip: '',
        order: pronunciations.length + 2,
      });
    } catch {
      showToast('Lỗi kết nối khi lưu câu luyện phát âm.', 'warning');
    } finally {
      setSavingPron(false);
    }
  };

  const handleDeletePronunciation = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/pronunciation/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setPronunciations((prev) => prev.filter((p) => p.id !== id));
        if (editingPronId === id) {
          setEditingPronId(null);
          setPronForm({ level: 'A1–A2 Cơ bản', text: '', meaning: '', tip: '', order: 1 });
        }
        showToast('Đã xóa câu luyện phát âm.');
      } else {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || 'Không thể xóa câu luyện phát âm.', 'warning');
      }
    } catch {
      showToast('Không thể xóa câu luyện phát âm.', 'warning');
    }
  };

  const handlePreviewPronunciation = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Trình duyệt không hỗ trợ phát giọng mẫu de-DE.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'de-DE';
    utter.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
    if (deVoice) utter.voice = deVoice;
    window.speechSynthesis.speak(utter);
  };

  const kpis = [
    {
      label: t('Tài khoản LMS', 'LMS-Konten'),
      value: stats ? String(stats.totalUsers) : '—',
      trend: `${stats?.teacherCount ?? 0} GV / Quản trị`,
      icon: Users,
      color: 'text-[#111827] bg-zinc-200',
    },
    {
      label: t('Yêu cầu tư vấn', 'Beratungsanfragen'),
      value: stats ? String(stats.totalConsultations) : '—',
      trend: `${stats?.newConsultations ?? 0} yêu cầu mới chưa xử lý`,
      icon: MessageSquare,
      color: 'text-[#B45309] bg-amber-100',
    },
    {
      label: t('Đơn học phí', 'Kursbestellungen'),
      value: String(orders.length),
      trend: `${orders.filter((o) => o.status === 'awaiting_confirmation').length} đơn chờ xác nhận CK`,
      icon: BookOpen,
      color: 'text-[#DD0000] bg-red-100',
    },
    {
      label: t('Hoạt động học tập', 'Lernaktivitäten'),
      value: stats ? String(stats.totalExamAttempts) : '—',
      trend: `${stats?.pendingSubmissions ?? 0} bài tự luận chờ chấm`,
      icon: BarChart3,
      color: 'text-[#111827] bg-[#FFCE00]/40',
    },
  ];

  return (
    <div className="min-h-screen bg-zinc-100 flex flex-col">
      <div className="h-1.5 w-full de-flag-bar" />
      <header className="bg-[#111827] text-white px-6 py-4 flex flex-wrap items-center justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <DeutschLogo variant="dark" className="h-9 w-9 rounded-xl shadow" />
          <div>
            <h1 className="font-extrabold text-lg leading-none">
              Deutsch <span className="text-[#FFCE00]">Admin Portal</span>
            </h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              {t('Trung tâm quản trị & vận hành', 'Verwaltungs- & Steuerungszentrum')} • {profile.email}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <LanguageSwitcher variant="dark" compact />
          <button
            type="button"
            onClick={() => onSwitchView('lms-teacher')}
            className="rounded-lg bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <PenTool className="h-3.5 w-3.5 text-[#FFCE00]" /> {t('Cổng Giáo viên', 'Lehrkräfte')}
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('lms-student')}
            className="rounded-lg bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold transition flex items-center gap-1.5 cursor-pointer"
          >
            <GraduationCap className="h-3.5 w-3.5 text-[#FFCE00]" /> {t('Cổng Học viên', 'Lernende')}
          </button>
          <button
            type="button"
            onClick={() => onSwitchView('public')}
            className="rounded-lg bg-[#DD0000] hover:bg-[#DC2626] px-3.5 py-2 text-xs font-bold transition cursor-pointer"
          >
            {t('Trang chủ', 'Startseite')}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="rounded-lg bg-zinc-800 hover:bg-zinc-700 px-3 py-2 text-xs font-semibold transition flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" /> {t('Đăng xuất', 'Abmelden')}
          </button>
        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto p-5 sm:p-8 space-y-6">
        {errorBanner && (
          <div role="alert" className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {errorBanner}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {kpis.map((k, idx) => (
            <div key={idx} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-zinc-500 uppercase">{k.label}</span>
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center ${k.color}`}>
                  <k.icon className="h-5 w-5" />
                </div>
              </div>
              <p className="text-2xl font-extrabold text-[#111827]">{k.value}</p>
              <p className="text-xs font-semibold text-[#DD0000] mt-1">{k.trend}</p>
            </div>
          ))}
        </div>

        {/* Sub-navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'consultations', label: `${t('Đăng ký tư vấn', 'Beratung')} (${consultations.length})` },
              { id: 'users', label: `${t('Học viên & Xếp lớp', 'Benutzer & Kurse')} (${users.length})` },
              { id: 'courses', label: `${t('Khóa học', 'Kursprogramm')} (${courses.length})` },
              { id: 'honors', label: `${t('Vinh danh', 'Bestenliste')} (${honors.length})` },
              { id: 'articles', label: `${t('Tin tức & Góc học tập', 'Lernblog')} (${articles.length})` },
              { id: 'pronunciation', label: `${t('Luyện phát âm AI (de-DE)', 'KI-Aussprache (de-DE)')} (${pronunciations.length})` },
              { id: 'challenge30', label: t('Thử thách 30 ngày', '30-Tage Challenge') },
              { id: 'payment', label: `${t('VietQR & Học phí', 'VietQR & Gebühren')} (${orders.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`px-4 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#111827] text-[#FFCE00] shadow-sm'
                    : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#111827]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => void fetchOverview()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-zinc-200 hover:border-zinc-300 px-3.5 py-2 text-xs font-bold text-zinc-700 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> {t('Làm mới', 'Aktualisieren')}
          </button>
        </div>

        {/* Tab 1: Consultations */}
        {tab === 'consultations' && (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden animate-de-fade">
            <div className="p-6 border-b border-zinc-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-extrabold text-[#111827]">
                  Danh sách Đăng ký tư vấn tuyển sinh từ Trang chủ
                </h2>
                <p className="text-xs text-zinc-500">
                  Mọi đăng ký từ form tư vấn Tiếng Đức được đồng bộ ngay lập tức về trung tâm quản trị.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                  <tr>
                    <th className="py-3.5 px-6 font-bold">Họ và tên</th>
                    <th className="py-3.5 px-6 font-bold">Liên hệ</th>
                    <th className="py-3.5 px-6 font-bold">Khóa học quan tâm</th>
                    <th className="py-3.5 px-6 font-bold">Thời gian</th>
                    <th className="py-3.5 px-6 font-bold">Trạng thái</th>
                    <th className="py-3.5 px-6 font-bold text-right">Cập nhật</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {consultations.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50">
                      <td className="py-4 px-6 font-bold text-zinc-900">{item.name}</td>
                      <td className="py-4 px-6 text-zinc-600">
                        <div>{item.phone}</div>
                        {item.email && <div className="text-xs text-zinc-400">{item.email}</div>}
                      </td>
                      <td className="py-4 px-6 text-[#111827] font-medium">{item.course}</td>
                      <td className="py-4 px-6 text-zinc-500 text-xs">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            item.status === 'Mới'
                              ? 'bg-amber-100 text-amber-900'
                              : item.status === 'Đã đăng ký'
                              ? 'bg-[#111827] text-[#FFCE00]'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {item.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right space-x-2">
                        {item.status !== 'Đã liên hệ' && (
                          <button
                            type="button"
                            onClick={() => void updateConsultationStatus(item.id, 'Đã liên hệ')}
                            className="text-xs font-bold text-[#DD0000] hover:underline cursor-pointer"
                          >
                            Đã liên hệ
                          </button>
                        )}
                        {item.status !== 'Đã đăng ký' && (
                          <button
                            type="button"
                            onClick={() => void updateConsultationStatus(item.id, 'Đã đăng ký')}
                            className="text-xs font-bold text-[#111827] hover:underline cursor-pointer"
                          >
                            Chốt ghi danh
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {consultations.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-zinc-400">
                        Chưa có yêu cầu tư vấn nào.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 2: Users & RBAC */}
        {tab === 'users' && (
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm overflow-hidden animate-de-fade">
            <div className="p-6 border-b border-zinc-200">
              <h2 className="text-lg font-extrabold text-[#111827] flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#DD0000]" /> Quản lý Học viên, Xếp lớp &amp; Phân quyền RBAC
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Phân quyền vai trò Học viên (STUDENT), Giáo viên (TEACHER) hoặc Quản trị viên (ADMIN).
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                  <tr>
                    <th className="py-3.5 px-6 font-bold">Họ và tên</th>
                    <th className="py-3.5 px-6 font-bold">Email</th>
                    <th className="py-3.5 px-6 font-bold">Streak / Tiến độ</th>
                    <th className="py-3.5 px-6 font-bold">Xếp lớp học</th>
                    <th className="py-3.5 px-6 font-bold">Vai trò hiện tại</th>
                    <th className="py-3.5 px-6 font-bold text-right">Phân quyền</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {users.map((u) => (
                    <tr key={u.uid} className="hover:bg-zinc-50">
                      <td className="py-4 px-6 font-bold text-zinc-900">{u.displayName}</td>
                      <td className="py-4 px-6 text-zinc-600">{u.email}</td>
                      <td className="py-4 px-6 text-xs text-zinc-500">
                        {u.streakDays || 0} ngày • {u.courseProgress || 0}%
                      </td>
                      <td className="py-4 px-6">
                        <select
                          aria-label={`Chọn lớp học cho ${u.displayName}`}
                          value={u.enrolledClassId || ''}
                          onChange={async (e) => {
                            const classId = e.target.value;
                            const cur = auth.currentUser;
                            if (!cur) return;
                            try {
                              const tk = await cur.getIdToken();
                              const r = await fetch(`/api/admin/users/${encodeURIComponent(u.uid)}/class`, {
                                method: 'PATCH',
                                headers: {
                                  'Content-Type': 'application/json',
                                  Authorization: `Bearer ${tk}`,
                                },
                                body: JSON.stringify({ classId }),
                              });
                              if (r.ok) {
                                const updated = await r.json();
                                setUsers((prev) =>
                                  prev.map((x) =>
                                    x.uid === u.uid
                                      ? {
                                          ...x,
                                          enrolledClassId: updated.enrolledClassId,
                                          enrolledCourseTitle: updated.enrolledCourseTitle,
                                        }
                                      : x
                                  )
                                );
                                showToast('Đã cập nhật lớp học cho học viên!');
                              }
                            } catch {
                              showToast('Không thể cập nhật lớp học.', 'warning');
                            }
                          }}
                          className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs bg-white outline-none max-w-[190px]"
                        >
                          <option value="">Tất cả lớp (Chưa xếp lớp)</option>
                          {classes.map((cls) => (
                            <option key={cls.id} value={cls.id}>
                              {cls.name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-4 px-6">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                            u.role === 'ADMIN'
                              ? 'bg-[#111827] text-[#FFCE00]'
                              : u.role === 'TEACHER'
                              ? 'bg-red-100 text-[#B91C1C]'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-right">
                        <select
                          aria-label={`Chọn vai trò cho ${u.displayName}`}
                          value={u.role}
                          onChange={(e) => void updateUserRole(u.uid, e.target.value as UserRole)}
                          className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs font-semibold bg-white outline-none"
                        >
                          <option value="STUDENT">STUDENT</option>
                          <option value="TEACHER">TEACHER</option>
                          <option value="ADMIN">ADMIN</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tab 3: Courses */}
        {tab === 'courses' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4 flex items-center gap-2">
                <Plus className="h-5 w-5 text-[#DD0000]" /> Thêm khóa học Tiếng Đức mới
              </h2>
              <form onSubmit={handleAddCourse} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tên khóa học *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Luyện thi TELC B2 Cấp tốc"
                    value={newCourse.title}
                    onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Học phí *</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: 6.500.000 đ"
                      value={newCourse.price}
                      onChange={(e) => setNewCourse({ ...newCourse, price: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Thời lượng *</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: 30 buổi"
                      value={newCourse.sessions}
                      onChange={(e) => setNewCourse({ ...newCourse, sessions: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Danh mục</label>
                    <input
                      type="text"
                      placeholder="Chứng chỉ"
                      value={newCourse.category}
                      onChange={(e) => setNewCourse({ ...newCourse, category: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Trình độ</label>
                    <input
                      type="text"
                      placeholder="A1 – B2"
                      value={newCourse.level}
                      onChange={(e) => setNewCourse({ ...newCourse, level: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Quyền lợi nổi bật</label>
                  <textarea
                    rows={3}
                    placeholder="Mỗi dòng 1 ý"
                    value={newCourse.featuresText}
                    onChange={(e) => setNewCourse({ ...newCourse, featuresText: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingCourse}
                  className="w-full rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                >
                  {savingCourse ? 'Đang lưu...' : 'Thêm khóa học'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">
                Danh mục khóa học hiện tại ({courses.length})
              </h2>
              <div className="space-y-3">
                {courses.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-[11px] font-bold uppercase text-[#DD0000]">{c.category}</span>
                      <p className="font-bold text-zinc-900">{c.title}</p>
                      <p className="text-xs text-zinc-500">
                        {c.price} • {c.sessions} • {c.level}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteCourse(c.id, c.title)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:bg-red-50 px-3 py-1.5 rounded-lg transition cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Xóa
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Payment Config & Tuition Orders */}
        {tab === 'payment' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-1">Cấu hình Tài khoản VietQR</h2>
              <p className="text-xs text-zinc-500 mb-4">
                Thông tin này dùng để tự động tạo mã QR chuyển khoản học phí cho học viên Deutsch.
              </p>
              <form onSubmit={handleSavePaymentConfig} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Chọn nhanh ngân hàng</label>
                  <select
                    value={
                      ['970436', '970407', '970422', '970416', '970418', '970415', '970432', '970423'].includes(
                        paymentForm.bankBin
                      )
                        ? paymentForm.bankBin
                        : ''
                    }
                    onChange={(e) => {
                      const map: Record<string, string> = {
                        '970436': 'Vietcombank',
                        '970407': 'Techcombank',
                        '970422': 'MBBank',
                        '970416': 'ACB',
                        '970418': 'BIDV',
                        '970415': 'VietinBank',
                        '970432': 'VPBank',
                        '970423': 'TPBank',
                      };
                      const bin = e.target.value;
                      if (!bin) return;
                      setPaymentForm({
                        ...paymentForm,
                        bankBin: bin,
                        bankName: map[bin] || paymentForm.bankName,
                      });
                    }}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white outline-none"
                  >
                    <option value="970436">Vietcombank (BIN: 970436)</option>
                    <option value="970407">Techcombank (BIN: 970407)</option>
                    <option value="970422">MBBank (BIN: 970422)</option>
                    <option value="970416">ACB (BIN: 970416)</option>
                    <option value="970418">BIDV (BIN: 970418)</option>
                    <option value="970415">VietinBank (BIN: 970415)</option>
                    <option value="970432">VPBank (BIN: 970432)</option>
                    <option value="970423">TPBank (BIN: 970423)</option>
                    <option value="">Ngân hàng khác (tự nhập mã BIN)</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Mã BIN *</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: 970436"
                      value={paymentForm.bankBin}
                      onChange={(e) => setPaymentForm({ ...paymentForm, bankBin: e.target.value.trim() })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm font-mono outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Tên ngân hàng *</label>
                    <input
                      type="text"
                      required
                      placeholder="Vietcombank"
                      value={paymentForm.bankName}
                      onChange={(e) => setPaymentForm({ ...paymentForm, bankName: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    Số tài khoản (không gồm mã BIN) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 0451001719566"
                    value={paymentForm.accountNo}
                    onChange={(e) => setPaymentForm({ ...paymentForm, accountNo: e.target.value.trim() })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm font-mono outline-none"
                  />
                  {paymentForm.bankBin &&
                    paymentForm.accountNo.length > 14 &&
                    paymentForm.accountNo.startsWith(paymentForm.bankBin) && (
                      <p className="text-[11px] text-amber-800 font-semibold mt-1">
                        Lưu ý: Số tài khoản đang bắt đầu bằng mã BIN ({paymentForm.bankBin}). Thầy kiểm tra xem có bị lặp mã BIN ở đầu không nhé!
                      </p>
                    )}
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tên chủ tài khoản (không dấu) *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: TRAN MINH HA"
                    value={paymentForm.accountName}
                    onChange={(e) => setPaymentForm({ ...paymentForm, accountName: e.target.value.toUpperCase() })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Ghi chú cho học viên</label>
                  <textarea
                    rows={2}
                    placeholder="Ghi chú hiển thị trên màn hình QR"
                    value={paymentForm.note}
                    onChange={(e) => setPaymentForm({ ...paymentForm, note: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingPayment}
                    className="flex-1 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                  >
                    {savingPayment ? 'Đang lưu...' : 'Lưu thông tin'}
                  </button>
                  {paymentForm.bankBin && paymentForm.accountNo && paymentForm.accountName && (
                    <button
                      type="button"
                      onClick={() => setPreviewQr((v) => !v)}
                      className="rounded-xl border border-zinc-300 hover:bg-zinc-50 text-zinc-700 font-bold px-3 py-2.5 text-xs transition cursor-pointer"
                    >
                      {previewQr ? 'Ẩn QR' : 'Thử QR'}
                    </button>
                  )}
                </div>
                {previewQr && paymentForm.bankBin && paymentForm.accountNo && paymentForm.accountName && (
                  <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 text-center space-y-1.5">
                    <p className="text-[11px] font-bold text-zinc-600">
                      Quét thử 10.000 đ để kiểm tra đúng tài khoản:
                    </p>
                    <img
                      src={`https://img.vietqr.io/image/${paymentForm.bankBin}-${paymentForm.accountNo}-compact2.png?amount=10000&addInfo=TESTQR&accountName=${encodeURIComponent(paymentForm.accountName)}`}
                      alt="Mã QR kiểm tra"
                      className="w-44 mx-auto rounded-lg bg-white border border-zinc-200"
                    />
                  </div>
                )}
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">
                Danh sách Đơn đăng ký &amp; Học phí ({orders.length})
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">Mã đơn</th>
                      <th className="py-3 px-4 font-bold">Học viên</th>
                      <th className="py-3 px-4 font-bold">Khóa học &amp; Số tiền</th>
                      <th className="py-3 px-4 font-bold">Trạng thái</th>
                      <th className="py-3 px-4 font-bold text-right">Xác nhận</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {orders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">{ord.code}</td>
                        <td className="py-3.5 px-4">
                          <div className="font-bold text-zinc-900">{ord.studentName}</div>
                          {ord.email && <div className="text-xs text-zinc-400">{ord.email}</div>}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-medium text-zinc-800">{ord.courseTitle}</div>
                          <div className="text-xs font-bold text-[#DD0000]">
                            {ord.amount.toLocaleString('vi-VN')} đ
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                              ord.status === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.status === 'awaiting_confirmation'
                                ? 'bg-amber-100 text-amber-900'
                                : ord.status === 'cancelled'
                                ? 'bg-zinc-200 text-zinc-600'
                                : 'bg-red-100 text-[#B91C1C]'
                            }`}
                          >
                            {ord.status === 'paid'
                              ? 'Đã thanh toán'
                              : ord.status === 'awaiting_confirmation'
                              ? 'Chờ xác nhận'
                              : ord.status === 'cancelled'
                              ? 'Đã hủy'
                              : 'Chờ thanh toán'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          {ord.status !== 'paid' && ord.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleUpdateOrderStatus(ord.id, 'paid')}
                                className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                              >
                                Xác nhận đã thu
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleUpdateOrderStatus(ord.id, 'cancelled')}
                                className="text-xs font-bold text-red-600 hover:underline cursor-pointer"
                              >
                                Hủy
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                    {orders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-zinc-400">
                          Chưa có đơn đăng ký học phí nào.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Honor Roll CMS */}
        {tab === 'honors' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-3">
                {editingHonorId ? 'Chỉnh sửa Học viên Vinh danh' : 'Thêm Học viên Vinh danh'}
              </h2>
              <form onSubmit={handleSaveHonor} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Họ và tên học viên *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Nguyễn Khánh Linh"
                    value={honorForm.name}
                    onChange={(e) => setHonorForm({ ...honorForm, name: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Thứ hạng (#)</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      required
                      value={honorForm.rank}
                      onChange={(e) => setHonorForm({ ...honorForm, rank: Number(e.target.value) })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Điểm số *</label>
                    <input
                      type="text"
                      required
                      placeholder="VD: 96 / 100"
                      value={honorForm.score}
                      onChange={(e) => setHonorForm({ ...honorForm, score: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Lớp học *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Tiếng Đức B1 Ausbildung K18"
                    value={honorForm.className}
                    onChange={(e) => setHonorForm({ ...honorForm, className: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Chọn nhanh ảnh đại diện</label>
                  <div className="flex flex-wrap gap-2 mb-2">
                    {[1, 2, 3, 4, 5, 6].map((n) => {
                      const url = `/avatars/avatar-${n}.svg`;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setHonorForm({ ...honorForm, avatarUrl: url })}
                          className={`rounded-full p-0.5 border-2 cursor-pointer ${
                            honorForm.avatarUrl === url ? 'border-[#DD0000]' : 'border-transparent'
                          }`}
                        >
                          <img src={url} alt={`Avatar ${n}`} className="h-8 w-8 rounded-full" />
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    placeholder="Hoặc dán link ảnh đại diện..."
                    value={honorForm.avatarUrl}
                    onChange={(e) => setHonorForm({ ...honorForm, avatarUrl: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-1.5 text-xs outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Thành tích nổi bật</label>
                  <input
                    type="text"
                    placeholder="VD: Đậu Goethe B1 cả 4 kỹ năng & Streak 48 ngày"
                    value={honorForm.achievement}
                    onChange={(e) => setHonorForm({ ...honorForm, achievement: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingHonor}
                    className="flex-1 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold py-2.5 text-sm cursor-pointer"
                  >
                    {savingHonor ? 'Đang lưu...' : editingHonorId ? 'Cập nhật' : 'Thêm vào Bảng vàng'}
                  </button>
                  {editingHonorId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHonorId(null);
                        setHonorForm({
                          name: '',
                          avatarUrl: '/avatars/avatar-1.svg',
                          className: '',
                          courseTitle: 'Tiếng Đức B1–B2 Du học nghề Đức (Ausbildung)',
                          score: '',
                          rank: 1,
                          achievement: '',
                        });
                      }}
                      className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">
                Danh sách Vinh danh trên Trang chủ ({honors.length})
              </h2>
              <div className="space-y-3">
                {honors.map((h) => (
                  <div
                    key={h.id}
                    className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <img src={h.avatarUrl} alt={h.name} className="h-11 w-11 rounded-full border border-white shadow-sm" />
                      <div>
                        <p className="font-bold text-zinc-900">
                          #{h.rank} {h.name} <span className="text-[#DD0000]">({h.score})</span>
                        </p>
                        <p className="text-xs text-zinc-500">
                          {h.className} • {h.achievement}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingHonorId(h.id);
                          setHonorForm({
                            name: h.name,
                            avatarUrl: h.avatarUrl,
                            className: h.className,
                            courseTitle: h.courseTitle || '',
                            score: h.score,
                            rank: h.rank,
                            achievement: h.achievement || '',
                          });
                        }}
                        className="text-xs font-bold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteHonor(h.id)}
                        className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 6: Articles / Tin tức & Góc học tập CMS */}
        {tab === 'articles' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-3">
                {editingArticleId ? 'Chỉnh sửa Bài viết' : 'Đăng Bài viết Góc học tập Tiếng Đức'}
              </h2>
              <form onSubmit={handleSaveArticle} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tiêu đề bài viết *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Cách dùng 4 cách Nominativ, Akkusativ, Dativ, Genitiv"
                    value={articleForm.title}
                    onChange={(e) => setArticleForm({ ...articleForm, title: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Danh mục</label>
                    <input
                      type="text"
                      value={articleForm.category}
                      onChange={(e) => setArticleForm({ ...articleForm, category: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Thời gian đọc</label>
                    <input
                      type="text"
                      value={articleForm.readTime}
                      onChange={(e) => setArticleForm({ ...articleForm, readTime: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tóm tắt ngắn *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="Mô tả ngắn hiển thị ngoài thẻ bài viết..."
                    value={articleForm.summary}
                    onChange={(e) => setArticleForm({ ...articleForm, summary: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Nội dung đầy đủ *</label>
                  <textarea
                    rows={5}
                    required
                    placeholder="Nhập nội dung chi tiết bài viết..."
                    value={articleForm.content}
                    onChange={(e) => setArticleForm({ ...articleForm, content: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingArticle}
                    className="flex-1 rounded-xl bg-[#111827] hover:bg-zinc-800 text-[#FFCE00] font-bold py-2.5 text-sm cursor-pointer"
                  >
                    {savingArticle ? 'Đang lưu...' : editingArticleId ? 'Cập nhật bài viết' : 'Đăng bài viết'}
                  </button>
                  {editingArticleId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingArticleId(null);
                        setArticleForm({
                          title: '',
                          category: 'Góc học tập',
                          readTime: '5 phút đọc',
                          date: new Date().toISOString().slice(0, 10),
                          summary: '',
                          content: '',
                        });
                      }}
                      className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">
                Bài viết Tin tức &amp; Góc học tập ({articles.length})
              </h2>
              <div className="space-y-3">
                {articles.map((art) => (
                  <div
                    key={art.id}
                    className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-bold uppercase text-[#DD0000]">
                        {art.category} • {art.date}
                      </span>
                      <p className="font-bold text-zinc-900 mt-0.5">{art.title}</p>
                      <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{art.summary}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingArticleId(art.id);
                          setArticleForm({
                            title: art.title,
                            category: art.category,
                            readTime: art.readTime,
                            date: art.date,
                            summary: art.summary,
                            content: art.content,
                          });
                        }}
                        className="text-xs font-bold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" /> Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteArticle(art.id)}
                        className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Xóa
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 7: AI Pronunciation Sentences (de-DE) */}
        {tab === 'pronunciation' && (
          <div className="grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm h-fit">
              <h2 className="text-lg font-extrabold text-[#111827] mb-1 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#DD0000]" />
                {editingPronId ? 'Chỉnh sửa câu luyện phát âm' : 'Thêm câu luyện phát âm (de-DE)'}
              </h2>
              <p className="text-xs text-zinc-500 mb-4">
                Đồng bộ trực tiếp với phòng Luyện phát âm AI Tiếng Đức (de-DE) của Học viên.
              </p>
              <form onSubmit={handleSavePronunciation} className="space-y-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Cấp độ *</label>
                    <select
                      aria-label="Chọn cấp độ câu luyện phát âm"
                      value={pronForm.level}
                      onChange={(e) => setPronForm({ ...pronForm, level: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white outline-none"
                    >
                      <option value="A1–A2 Cơ bản">A1–A2 Cơ bản</option>
                      <option value="B1 Trung cấp">B1 Trung cấp</option>
                      <option value="B2 Nâng cao">B2 Nâng cao</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Thứ tự</label>
                    <input
                      type="number"
                      min={1}
                      max={9999}
                      value={pronForm.order}
                      onChange={(e) => setPronForm({ ...pronForm, order: Number(e.target.value) })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Câu tiếng Đức (de-DE) *</label>
                  <textarea
                    rows={2}
                    required
                    placeholder="VD: Guten Morgen, wie geht es Ihnen heute?"
                    value={pronForm.text}
                    onChange={(e) => setPronForm({ ...pronForm, text: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Nghĩa tiếng Việt *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Chào buổi sáng, hôm nay Ngài/Bạn có khỏe không?"
                    value={pronForm.meaning}
                    onChange={(e) => setPronForm({ ...pronForm, meaning: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Mẹo phát âm (ä, ö, ü, ß, nhịp câu)</label>
                  <textarea
                    rows={2}
                    placeholder="VD: Chu tròn môi khi đọc ö và kéo dài nguyên âm..."
                    value={pronForm.tip}
                    onChange={(e) => setPronForm({ ...pronForm, tip: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingPron}
                    className="flex-1 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-2.5 text-sm cursor-pointer"
                  >
                    {savingPron ? 'Đang lưu...' : editingPronId ? 'Cập nhật câu' : 'Thêm câu mới'}
                  </button>
                  {editingPronId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPronId(null);
                        setPronForm({
                          level: 'A1–A2 Cơ bản',
                          text: '',
                          meaning: '',
                          tip: '',
                          order: pronunciations.length + 1,
                        });
                      }}
                      className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold cursor-pointer"
                    >
                      Hủy
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="lg:col-span-2 bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-extrabold text-[#111827]">
                  Ngân hàng câu Luyện phát âm AI Tiếng Đức ({pronunciations.length})
                </h2>
                <div className="flex flex-wrap gap-1.5">
                  {['Tất cả', 'A1–A2 Cơ bản', 'B1 Trung cấp', 'B2 Nâng cao'].map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setPronFilterLevel(lvl)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        pronFilterLevel === lvl
                          ? 'bg-[#111827] text-[#FFCE00]'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-3">
                {pronunciations
                  .filter((p) => pronFilterLevel === 'Tất cả' || p.level === pronFilterLevel)
                  .map((p) => (
                    <div
                      key={p.id}
                      className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-wrap items-start justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-1">
                          <span className="inline-block rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-[11px] font-bold">
                            {p.level}
                          </span>
                          {typeof p.order === 'number' && (
                            <span className="text-[11px] font-semibold text-zinc-400">#{p.order}</span>
                          )}
                        </div>
                        <p className="font-extrabold text-zinc-900 text-sm sm:text-base">{p.text}</p>
                        <p className="text-xs text-zinc-600 mt-0.5">{p.meaning}</p>
                        {p.tip && (
                          <p className="text-xs text-[#B91C1C] mt-1 font-medium">
                            Mẹo: {p.tip}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => handlePreviewPronunciation(p.text)}
                          className="text-xs font-bold text-[#111827] hover:text-[#DD0000] inline-flex items-center gap-1 cursor-pointer"
                          title="Nghe mẫu giọng Đức (de-DE)"
                        >
                          <Volume2 className="h-3.5 w-3.5" /> Nghe mẫu
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPronId(p.id);
                            setPronForm({
                              level: p.level || 'A1–A2 Cơ bản',
                              text: p.text,
                              meaning: p.meaning,
                              tip: p.tip || '',
                              order: p.order ?? 1,
                            });
                          }}
                          className="text-xs font-bold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" /> Sửa
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePronunciation(p.id)}
                          className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Xóa
                        </button>
                      </div>
                    </div>
                  ))}
                {pronunciations.filter((p) => pronFilterLevel === 'Tất cả' || p.level === pronFilterLevel).length === 0 && (
                  <p className="text-sm text-zinc-500 text-center py-8">
                    Chưa có câu luyện phát âm nào ở cấp độ này.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'challenge30' && <ChallengeManager showToast={showToast} />}
      </main>
    </div>
  );
}
