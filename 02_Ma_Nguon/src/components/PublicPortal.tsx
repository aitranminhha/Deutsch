import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CheckCircle,
  ChevronRight,
  Clock,
  Flame,
  GraduationCap,
  Mail,
  MapPin,
  Menu,
  Phone,
  Play,
  Search,
  ShieldCheck,
  Trophy,
  X,
} from 'lucide-react';
import { DeutschLogo } from './DeutschLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useLanguage } from '../lib/i18n';
import type { Article, Course, HonorStudent, UserProfile } from '../types';

interface PublicPortalProps {
  courses: Course[];
  articles: Article[];
  honors: HonorStudent[];
  catalogLoading: boolean;
  userProfile: UserProfile | null;
  onOpenLms: (preferredView?: 'student' | 'teacher' | 'admin') => void;
  onStartTrialExam: () => void;
  onEnrollCourse: (course: Course) => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function PublicPortal({
  courses,
  articles,
  honors,
  catalogLoading,
  userProfile,
  onOpenLms,
  onStartTrialExam,
  onEnrollCourse,
  showToast,
}: PublicPortalProps) {
  const { t } = useLanguage();
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [consultModalCourse, setConsultModalCourse] = useState<string | null>(null);
  const [consultForm, setConsultForm] = useState({ name: '', phone: '', email: '' });
  const [consultSubmitting, setConsultSubmitting] = useState(false);
  const [consultError, setConsultError] = useState<string | null>(null);
  const [readingArticle, setReadingArticle] = useState<Article | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const categories = useMemo(() => {
    const unique = Array.from(new Set(courses.map((c) => c.category)));
    return ['ALL', ...unique];
  }, [courses]);

  const filteredCourses = useMemo(() => {
    if (selectedCategory === 'ALL') return courses;
    return courses.filter((c) => c.category === selectedCategory);
  }, [courses, selectedCategory]);

  const scrollToSection = (id: string) => {
    setMobileMenuOpen(false);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleConsultSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!consultModalCourse) return;
    setConsultError(null);
    setConsultSubmitting(true);

    try {
      const res = await fetch('/api/consultations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: consultForm.name.trim(),
          phone: consultForm.phone.trim(),
          email: consultForm.email.trim(),
          course: consultModalCourse,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConsultError(
          data.error ||
            t('Không thể gửi yêu cầu tư vấn. Vui lòng kiểm tra lại thông tin.', 'Anfrage konnte nicht gesendet werden.')
        );
        return;
      }
      setConsultForm({ name: '', phone: '', email: '' });
      setConsultModalCourse(null);
      showToast(
        t(
          'Đăng ký tư vấn thành công! Đội ngũ tuyển sinh Deutsch sẽ liên hệ sớm nhất.',
          'Anfrage erfolgreich gesendet! Unser Deutsch-Beratungsteam meldet sich in Kürze.'
        )
      );
    } catch {
      setConsultError(
        t(
          'Kết nối tạm gián đoạn. Vui lòng thử lại hoặc gọi hotline 0877 952 666.',
          'Verbindung unterbrochen. Bitte versuchen Sie es erneut oder rufen Sie 0877 952 666 an.'
        )
      );
    } finally {
      setConsultSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-zinc-50">
      {/* Subtle German Tricolore Top Ribbon */}
      <div className="h-1.5 w-full de-flag-bar" />

      {/* Header */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-zinc-200/80 shadow-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-3">
          <button
            type="button"
            id="brand-home-btn"
            className="flex items-center gap-3 text-left group cursor-pointer shrink-0"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          >
            <DeutschLogo className="h-11 w-11 shadow-md rounded-2xl group-hover:scale-105 transition duration-200" />
            <div>
              <div className="leading-none flex items-baseline">
                <span className="text-xl font-extrabold tracking-tight text-[#111827]">Deutsch</span>
                <span className="text-xl font-bold text-[#DD0000]">.edu</span>
              </div>
              <p className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400 mt-1">
                NAHA Ecosystem
              </p>
            </div>
          </button>

          <nav
            className="hidden lg:flex items-center gap-7 text-sm font-semibold text-zinc-600"
            aria-label={t('Điều hướng chính', 'Hauptnavigation')}
          >
            <button
              type="button"
              onClick={() => scrollToSection('courses')}
              className="hover:text-[#DD0000] transition cursor-pointer"
            >
              {t('Khóa học', 'Kurse')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('courses')}
              className="hover:text-[#DD0000] transition cursor-pointer"
            >
              {t('Học phí', 'Gebühren')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('honors')}
              className="hover:text-[#DD0000] transition cursor-pointer"
            >
              {t('Vinh danh', 'Bestenliste')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('news')}
              className="hover:text-[#DD0000] transition cursor-pointer"
            >
              {t('Tin tức & Góc học tập', 'Lernblog')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('footer')}
              className="hover:text-[#DD0000] transition cursor-pointer"
            >
              {t('Liên hệ', 'Kontakt')}
            </button>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher variant="light" />
            <button
              type="button"
              aria-label={t('Tìm kiếm khóa học, bài viết, học viên', 'Kurse, Artikel und Lernende suchen')}
              title={t('Tìm kiếm', 'Suchen')}
              onClick={() => {
                setSearchQuery('');
                setSearchOpen(true);
              }}
              className="p-2.5 rounded-full text-zinc-600 hover:text-[#DD0000] hover:bg-zinc-100 border border-zinc-200 transition cursor-pointer"
            >
              <Search className="h-4 w-4" />
            </button>
            <button
              type="button"
              id="header-lms-btn"
              onClick={() => onOpenLms()}
              className="flex items-center gap-2 rounded-full bg-[#DD0000] hover:bg-[#DC2626] px-4 sm:px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md hover:shadow-lg transition transform hover:-translate-y-0.5 cursor-pointer"
            >
              <GraduationCap className="h-4 w-4 text-[#FFCE00]" />
              <span>
                {userProfile ? t('Vào Cổng LMS', 'Zum LMS-Portal') : t('Vào Cổng LMS', 'LMS anmelden')}
              </span>
            </button>

            <button
              type="button"
              aria-label={t('Mở menu điều hướng', 'Menü öffnen')}
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl text-zinc-600 hover:bg-zinc-100"
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav */}
        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-zinc-200 bg-white px-4 py-4 space-y-2 shadow-lg animate-de-fade">
            <button
              type="button"
              onClick={() => scrollToSection('courses')}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              {t('Khóa học & Học phí', 'Kurse & Gebühren')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('honors')}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              {t('Vinh danh Học viên Xuất sắc', 'Bestenliste')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('news')}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              {t('Tin tức & Góc học tập', 'News & Lernblog')}
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('footer')}
              className="block w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
            >
              {t('Liên hệ (Hotline: 0877 952 666)', 'Kontakt (Hotline: 0877 952 666)')}
            </button>
          </div>
        )}
      </header>

      {/* Hero Section — German Black / Crimson / Gold */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#111827] via-[#18181B] to-[#3B0A0A] text-white py-20 lg:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-96 w-96 rounded-full bg-[#DD0000]/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-[#FFCE00]/12 blur-3xl"
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-6 text-center lg:text-left">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.2em] text-[#FFCE00]">
              <span className="h-2 w-2 rounded-full bg-[#DD0000]" />
              {t('Hệ thống đào tạo Tiếng Đức chuẩn Goethe / TELC', 'Deutsch lernen nach Goethe- & TELC-Standard')}
            </p>
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.14] tracking-tight">
              {t('Chinh phục Tiếng Đức', 'Meistere Deutsch')}{' '}
              <span className="text-[#FFCE00]">{t('Chuẩn Quốc Tế', 'für Ausbildung & Zukunft')}</span>
            </h1>
            <p className="text-base sm:text-lg text-zinc-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
              {t(
                'Lộ trình bài bản từ A1 đến B2/C1 cho Du học nghề Đức (Ausbildung), kết hợp nền tảng LMS thông minh, thi thử Goethe/TELC và phòng luyện phát âm AI chuẩn de-DE.',
                'Strukturierter Lernweg von A1 bis B2/C1 für Ausbildung und Studium in Deutschland — mit modernem LMS, Goethe/TELC-Prüfungstraining und KI-Aussprachestudio (de-DE).'
              )}
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center lg:justify-start pt-2">
              <button
                type="button"
                id="hero-courses-btn"
                onClick={() => scrollToSection('courses')}
                className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-7 py-3.5 shadow-lg hover:shadow-xl transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {t('Khám phá khóa học', 'Kurse entdecken')} <ArrowRight className="h-4 w-4 text-[#FFCE00]" />
              </button>
              <button
                type="button"
                id="hero-exam-btn"
                onClick={onStartTrialExam}
                className="rounded-xl bg-white/10 hover:bg-white/20 border border-[#FFCE00]/40 text-white font-bold px-7 py-3.5 backdrop-blur-sm transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current text-[#FFCE00]" /> {t('Vào thi thử ngay', 'Probetest starten')}
              </button>
            </div>
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-6 pt-4 text-sm text-zinc-300">
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-[#FFCE00] shrink-0" />{' '}
                {t('850+ học viên A1–B2 & Ausbildung', '850+ aktive Deutsch-Lernende')}
              </span>
              <span className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-[#FFCE00] shrink-0" />{' '}
                {t('Giảng viên Goethe C1/C2 & bản xứ', 'Goethe C1/C2 & muttersprachliche Lehrkräfte')}
              </span>
            </div>
          </div>

          {/* Hero Visual Summary Panel */}
          <div className="hidden lg:block">
            <div className="rounded-2xl bg-white/8 backdrop-blur-md border border-white/15 p-7 shadow-2xl space-y-5">
              <div className="flex items-center justify-between border-b border-white/15 pb-5">
                <div className="flex items-center gap-3.5">
                  <div className="h-12 w-12 rounded-xl bg-[#FFCE00] flex items-center justify-center text-[#111827] shadow-md">
                    <Flame className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-xs text-zinc-300 uppercase font-semibold tracking-wider">
                      {t('Chuỗi học tập (Lernserie)', 'Lernserie (Streak)')}
                    </p>
                    <p className="text-xl font-extrabold">{t('21 ngày liên tiếp', '21 Tage in Folge')}</p>
                  </div>
                </div>
                <span className="rounded-full bg-[#DD0000]/30 border border-[#DD0000]/60 px-3 py-1 text-xs font-bold text-amber-200">
                  {t('Top 5% Học viên', 'Top 5% Lernende')}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-xl bg-black/40 p-4 border border-white/10">
                  <p className="text-xs text-zinc-300">{t('Tiến độ B1 Ausbildung', 'Fortschritt B1 Ausbildung')}</p>
                  <p className="text-2xl font-bold mt-1">82%</p>
                  <div className="w-full h-2 bg-white/15 rounded-full mt-2.5 overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#DD0000] to-[#FFCE00] rounded-full w-[82%]" />
                  </div>
                </div>
                <div className="rounded-xl bg-black/40 p-4 border border-white/10">
                  <p className="text-xs text-zinc-300">{t('Điểm thi thử Goethe', 'Goethe-Probetest')}</p>
                  <p className="text-2xl font-bold mt-1 text-[#FFCE00]">92 / 100</p>
                  <p className="text-xs text-zinc-300 mt-1">Lesen, Hören &amp; Sprechen</p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1 text-xs text-zinc-200">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#FFCE00]" />{' '}
                  {t('Chấm bài Schreiben & Sprechen 1-1 + AI de-DE', '1-zu-1 Schreiben & Sprechen + KI de-DE')}
                </span>
                <button
                  type="button"
                  onClick={() => onOpenLms()}
                  className="font-bold text-[#FFCE00] hover:text-amber-300 underline underline-offset-4 cursor-pointer"
                >
                  {t('Trải nghiệm →', 'Jetzt testen →')}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Courses & Tuition Section */}
      <section id="courses" className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <span className="text-sm font-bold uppercase tracking-wider text-[#DD0000]">
            {t('Lộ trình đào tạo Tiếng Đức', 'Deutsch-Kursprogramm')}
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-[#111827] mt-2">
            {t('Khóa học & Học phí minh bạch', 'Kurse & transparente Gebühren')}
          </h2>
          <p className="text-zinc-600 mt-3 leading-relaxed">
            {t(
              'Lựa chọn chương trình phù hợp với mục tiêu Goethe, TELC hay Du học nghề Đức (Ausbildung). Học phí trọn gói tích hợp đầy đủ tài khoản LMS.',
              'Wählen Sie das passende Programm für Goethe, TELC oder Ihre Ausbildung in Deutschland — inklusive vollständigem LMS-Zugang.'
            )}
          </p>
        </div>

        {/* Category filter */}
        {categories.length > 2 && (
          <div className="flex flex-wrap items-center justify-center gap-2.5 mb-10">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 rounded-full text-sm font-semibold transition cursor-pointer ${
                  selectedCategory === cat
                    ? 'bg-[#111827] text-[#FFCE00] shadow-sm'
                    : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#111827] hover:text-[#111827]'
                }`}
              >
                {cat === 'ALL' ? t('Tất cả', 'Alle') : cat}
              </button>
            ))}
          </div>
        )}

        {catalogLoading ? (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[1, 2, 3, 4].map((skeleton) => (
              <div key={skeleton} className="bg-white rounded-2xl border border-zinc-200 p-6 h-96 animate-pulse">
                <div className="h-24 rounded-xl bg-zinc-200 mb-4" />
                <div className="h-6 bg-zinc-200 rounded w-1/2 mb-3" />
                <div className="space-y-2">
                  <div className="h-4 bg-zinc-100 rounded" />
                  <div className="h-4 bg-zinc-100 rounded w-5/6" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {filteredCourses.map((course) => (
              <div
                key={course.id}
                className="group flex flex-col bg-white rounded-2xl border border-zinc-200 shadow-sm hover:shadow-xl transition duration-300 overflow-hidden"
              >
                <div className={`bg-gradient-to-r ${course.color} p-5 text-white`}>
                  <span className="inline-block rounded-full bg-white/20 backdrop-blur-sm px-3 py-1 text-xs font-bold mb-3">
                    {course.badge}
                  </span>
                  <h3 className="text-lg font-bold leading-snug">{course.title}</h3>
                  <p className="text-xs text-white/85 mt-1">{course.level}</p>
                </div>

                <div className="p-5 flex-1 flex flex-col">
                  <div className="mb-4 pb-4 border-b border-zinc-100">
                    <p className="text-2xl font-extrabold text-[#111827]">{course.price}</p>
                    <p className="text-xs text-zinc-500 flex items-center gap-1.5 mt-1">
                      <Clock className="h-3.5 w-3.5 text-[#DD0000]" /> {course.sessions}
                    </p>
                  </div>

                  <ul className="space-y-2.5 text-sm text-zinc-600 mb-6 flex-1">
                    {course.features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-[#DD0000] shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>

                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => onEnrollCourse(course)}
                      className="w-full rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold py-2.5 text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
                    >
                      {t('Đăng ký & Thanh toán', 'Anmelden & Zahlen')} <ChevronRight className="h-4 w-4 text-[#FFCE00]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConsultError(null);
                        setConsultModalCourse(course.title);
                      }}
                      className="w-full rounded-xl border border-zinc-200 hover:border-[#111827] text-zinc-700 hover:text-[#111827] font-semibold py-2 text-xs transition cursor-pointer"
                    >
                      {t('Đăng ký tư vấn miễn phí', 'Kostenlose Beratung')}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Honor Roll / Vinh danh Học viên */}
      {honors.length > 0 && (
        <section id="honors" className="py-16 bg-gradient-to-b from-zinc-100/70 to-white border-t border-zinc-200 w-full">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[#B45309]">
                <Trophy className="h-4 w-4 text-[#DD0000]" /> {t('Bảng Vàng Thành Tích', 'Ehrentafel')}
              </span>
              <h2 className="text-3xl font-extrabold text-[#111827] mt-2">
                {t('Vinh danh Học viên Xuất sắc', 'Unsere besten Lernenden')}
              </h2>
              <p className="text-zinc-600 mt-2 text-sm">
                {t(
                  'Chúc mừng các học viên đạt chứng chỉ Goethe/TELC, phát âm AI de-DE xuất sắc và trúng tuyển Ausbildung Đức.',
                  'Herzlichen Glückwunsch an unsere Spitzenlernenden bei Goethe/TELC, KI-Aussprache und Ausbildung.'
                )}
              </p>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {honors.map((h) => {
                const isTop3 = h.rank <= 3;
                const badgeStyle =
                  h.rank === 1
                    ? 'bg-[#FFCE00] text-[#111827]'
                    : h.rank === 2
                    ? 'bg-[#DD0000] text-white'
                    : h.rank === 3
                    ? 'bg-[#111827] text-[#FFCE00]'
                    : 'bg-zinc-200 text-zinc-800';
                return (
                  <div
                    key={h.id}
                    className={`rounded-2xl p-5 border transition shadow-sm hover:shadow-md flex items-center gap-4 ${
                      h.rank === 1
                        ? 'bg-gradient-to-br from-amber-50 to-white border-[#FFCE00]'
                        : 'bg-white border-zinc-200'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={h.avatarUrl}
                        alt={h.name}
                        className="h-16 w-16 rounded-full object-cover border-2 border-white shadow"
                      />
                      <span
                        className={`absolute -bottom-1 -right-1 h-6 w-6 rounded-full flex items-center justify-center text-xs font-extrabold shadow ${badgeStyle}`}
                      >
                        #{h.rank}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-bold text-zinc-900 truncate">{h.name}</h3>
                        <span className="text-xs font-extrabold text-[#DD0000] bg-red-50 px-2 py-0.5 rounded-full shrink-0">
                          {h.score}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#111827] truncate mt-0.5">{h.className}</p>
                      <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{h.achievement}</p>
                      {isTop3 && (
                        <span className="inline-block text-[10px] font-bold text-[#B45309] mt-1">
                          ★ TOP {h.rank} {t('XUẤT SẮC', 'AUSGEZEICHNET')}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* News & Study Corner */}
      <section id="news" className="py-20 bg-white border-t border-zinc-200 w-full">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-sm font-bold uppercase tracking-wider text-[#DD0000]">
                {t('Góc học thuật Tiếng Đức', 'Deutsch-Lernblog & Tipps')}
              </span>
              <h2 className="text-3xl font-extrabold text-[#111827] mt-2">
                {t('Tin tức & Góc học tập', 'Neuigkeiten & Lerntipps')}
              </h2>
            </div>
            <p className="text-sm text-zinc-500 max-w-md">
              {t(
                'Bí quyết nhớ giống der/die/das, luyện phát âm Umlaute chuẩn bản xứ và cẩm nang Du học nghề Đức (Ausbildung).',
                'Praxisnahe Tipps zu Artikeln (der/die/das), Umlauten (ä, ö, ü) und dem Weg zur Ausbildung in Deutschland.'
              )}
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {articles.map((item) => (
              <article
                key={item.id}
                className="bg-zinc-50 rounded-2xl border border-zinc-200 p-6 hover:border-[#DD0000] hover:shadow-md transition flex flex-col"
              >
                <div className="flex items-center justify-between mb-4">
                  <span className={`px-3 py-1 rounded-full text-xs font-bold ${item.tagColor}`}>
                    {item.category}
                  </span>
                  <span className="text-xs text-zinc-400">{item.readTime}</span>
                </div>
                <h3
                  onClick={() => setReadingArticle(item)}
                  className="text-lg font-bold text-zinc-900 mb-3 leading-snug hover:text-[#DD0000] cursor-pointer"
                >
                  {item.title}
                </h3>
                <p className="text-sm text-zinc-600 mb-6 flex-1 leading-relaxed">{item.summary}</p>
                <div className="flex items-center justify-between pt-4 border-t border-zinc-200 text-xs text-zinc-500">
                  <span>{item.date}</span>
                  <button
                    type="button"
                    onClick={() => setReadingArticle(item)}
                    className="font-bold text-[#DD0000] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {t('Đọc tiếp', 'Weiterlesen')} <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer id="footer" className="bg-[#111827] text-zinc-300 mt-auto">
        <div className="h-1 w-full de-flag-bar" />
        <div className="py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid md:grid-cols-4 gap-10">
            <div className="md:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <DeutschLogo variant="dark" className="h-10 w-10 rounded-xl shadow" />
                <div>
                  <span className="text-xl font-extrabold text-white">Deutsch</span>
                  <span className="text-xl font-bold text-[#FFCE00]">.edu</span>
                </div>
              </div>
              <p className="text-sm text-zinc-400 max-w-md leading-relaxed">
                {t(
                  'Hệ thống đào tạo Tiếng Đức và nền tảng LMS toàn diện. Đồng hành cùng học viên Việt Nam chinh phục chứng chỉ Goethe/TELC và Du học nghề Đức (Ausbildung).',
                  'Umfassende Deutsch-Lernplattform und LMS. Wir begleiten Lernende aus Vietnam auf dem Weg zu Goethe/TELC-Zertifikaten und zur Ausbildung in Deutschland.'
                )}
              </p>
            </div>
            <div className="space-y-3 text-sm">
              <h4 className="font-bold text-[#FFCE00] uppercase tracking-wider text-xs">
                {t('Chương trình đào tạo', 'Kursprogramme')}
              </h4>
              <ul className="space-y-2 text-zinc-400">
                <li>Tiếng Đức A1–A2 (Goethe/TELC)</li>
                <li>Tiếng Đức B1–B2 Ausbildung</li>
                <li>Giao tiếp Tiếng Đức phản xạ AI</li>
                <li>Luyện thi Goethe / ÖSD / TestDaF</li>
              </ul>
            </div>
            <div className="space-y-3 text-sm">
              <h4 className="font-bold text-[#FFCE00] uppercase tracking-wider text-xs">
                {t('Liên hệ chính thức', 'Offizieller Kontakt')}
              </h4>
              <ul className="space-y-2.5 text-zinc-400">
                <li className="flex items-start gap-2">
                  <MapPin className="h-4 w-4 text-[#FFCE00] shrink-0 mt-0.5" />
                  <span>11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM</span>
                </li>
                <li className="flex items-center gap-2">
                  <Phone className="h-4 w-4 text-[#DD0000] shrink-0" />
                  <a href="tel:0877952666" className="hover:text-white transition">
                    0877 952 666 (Hotline)
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-[#FFCE00] shrink-0" />
                  <a href="mailto:tuyensinh@deutsch-edu.cloud.run" className="hover:text-white transition">
                    tuyensinh@deutsch-edu.cloud.run
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 pt-6 border-t border-zinc-800 text-xs text-zinc-500 flex flex-col sm:flex-row justify-between gap-2">
            <span>© 2026 deutsch-edu.cloud.run. {t('Tất cả quyền được bảo lưu.', 'Alle Rechte vorbehalten.')}</span>
            <span className="text-zinc-300 font-medium">
              Thiết kế &amp; Phát triển thuộc hệ sinh thái NAHA Software Co.,Ltd
            </span>
          </div>
        </div>
      </footer>

      {/* Consultation Modal */}
      {consultModalCourse && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full overflow-hidden shadow-2xl relative animate-de-fade">
            <div className="h-1.5 w-full de-flag-bar" />
            <div className="p-6 relative">
              <button
                type="button"
                aria-label={t('Đóng hộp thoại tư vấn', 'Beratungsfenster schließen')}
                onClick={() => setConsultModalCourse(null)}
                className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 p-1 rounded-lg hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="mb-5">
                <span className="text-xs font-bold uppercase text-[#DD0000]">
                  {t('Đăng ký tư vấn lộ trình Tiếng Đức', 'Kostenlose Kursberatung')}
                </span>
                <h3 className="text-xl font-extrabold text-[#111827] mt-1">{consultModalCourse}</h3>
              </div>
              {consultError && (
                <div
                  role="alert"
                  className="mb-4 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-medium text-red-700"
                >
                  {consultError}
                </div>
              )}
              <form onSubmit={handleConsultSubmit} className="space-y-4">
                <div>
                  <label htmlFor="consult-name" className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Họ và tên *', 'Vollständiger Name *')}
                  </label>
                  <input
                    id="consult-name"
                    type="text"
                    required
                    maxLength={120}
                    placeholder={t('Ví dụ: Nguyễn Văn A', 'z.B. Nguyen Van A')}
                    value={consultForm.name}
                    onChange={(e) => setConsultForm({ ...consultForm, name: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#DD0000] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="consult-phone" className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Số điện thoại *', 'Telefonnummer *')}
                  </label>
                  <input
                    id="consult-phone"
                    type="tel"
                    required
                    maxLength={20}
                    placeholder="0877xxxxxx"
                    value={consultForm.phone}
                    onChange={(e) => setConsultForm({ ...consultForm, phone: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#DD0000] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="consult-email" className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Email (không bắt buộc)', 'E-Mail (optional)')}
                  </label>
                  <input
                    id="consult-email"
                    type="email"
                    maxLength={200}
                    placeholder="email@example.com"
                    value={consultForm.email}
                    onChange={(e) => setConsultForm({ ...consultForm, email: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#DD0000] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={consultSubmitting}
                  className="w-full rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-3 text-sm shadow-md transition cursor-pointer"
                >
                  {consultSubmitting
                    ? t('Đang gửi thông tin...', 'Wird gesendet...')
                    : t('Gửi thông tin tư vấn', 'Beratung anfordern')}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Article Reader Modal */}
      {readingArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] overflow-y-auto shadow-2xl relative animate-de-fade">
            <div className="h-1.5 w-full de-flag-bar sticky top-0" />
            <div className="p-6 sm:p-8 relative">
              <button
                type="button"
                aria-label={t('Đóng bài viết', 'Artikel schließen')}
                onClick={() => setReadingArticle(null)}
                className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 p-1.5 rounded-lg hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="flex items-center gap-3 mb-4">
                <span className={`px-3 py-1 rounded-full text-xs font-bold ${readingArticle.tagColor}`}>
                  {readingArticle.category}
                </span>
                <span className="text-xs text-zinc-500">{readingArticle.readTime}</span>
                <span className="text-xs text-zinc-400">• {readingArticle.date}</span>
              </div>
              <h3 className="text-2xl font-extrabold text-[#111827] leading-snug mb-4">{readingArticle.title}</h3>
              <p className="text-sm font-medium text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-xl p-4 mb-5">
                {readingArticle.summary}
              </p>
              <div className="space-y-4 text-sm sm:text-base text-zinc-700 leading-relaxed whitespace-pre-line">
                {readingArticle.content}
              </div>
              <div className="mt-8 pt-5 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-zinc-500 flex items-center gap-1.5">
                  <BookOpen className="h-4 w-4 text-[#DD0000]" /> {t('Ban Học thuật Deutsch.edu', 'Deutsch-Redaktion')}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setReadingArticle(null);
                    setConsultModalCourse(t('Tư vấn lộ trình Tiếng Đức cá nhân hóa', 'Individuelle Deutsch-Beratung'));
                  }}
                  className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
                >
                  {t('Nhận tư vấn lộ trình học', 'Lernberatung anfordern')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Search Modal */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 backdrop-blur-sm p-4 pt-20">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl relative animate-de-fade">
            <div className="h-1 w-full de-flag-bar" />
            <div className="p-5">
              <div className="flex items-center gap-3 border-b border-zinc-200 pb-3">
                <Search className="h-5 w-5 text-[#DD0000] shrink-0" />
                <input
                  type="text"
                  autoFocus
                  placeholder={t(
                    'Tìm khóa học (A1, B1, Ausbildung, Goethe...), bài viết hoặc học viên vinh danh...',
                    'Suche nach Kursen (A1, B1, Ausbildung, Goethe...), Artikeln oder Lernenden...'
                  )}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full text-sm outline-none text-zinc-900"
                />
                <button
                  type="button"
                  aria-label={t('Đóng tìm kiếm', 'Suche schließen')}
                  onClick={() => setSearchOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="mt-4 max-h-[60vh] overflow-y-auto space-y-4">
                {(() => {
                  const q = searchQuery.trim().toLowerCase();
                  const matchedCourses = courses.filter(
                    (c) =>
                      !q ||
                      c.title.toLowerCase().includes(q) ||
                      c.category.toLowerCase().includes(q) ||
                      c.level.toLowerCase().includes(q)
                  );
                  const matchedArticles = articles.filter(
                    (a) =>
                      !q ||
                      a.title.toLowerCase().includes(q) ||
                      a.summary.toLowerCase().includes(q) ||
                      a.category.toLowerCase().includes(q)
                  );
                  const matchedHonors = honors.filter(
                    (h) =>
                      !q ||
                      h.name.toLowerCase().includes(q) ||
                      h.className.toLowerCase().includes(q) ||
                      h.achievement.toLowerCase().includes(q)
                  );

                  if (matchedCourses.length === 0 && matchedArticles.length === 0 && matchedHonors.length === 0) {
                    return (
                      <p className="py-8 text-center text-sm text-zinc-400">
                        {t(`Không tìm thấy kết quả phù hợp cho “${searchQuery}”.`, `Keine Treffer für „${searchQuery}“.`)}
                      </p>
                    );
                  }

                  return (
                    <>
                      {matchedCourses.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-[#DD0000] mb-2">{t('Khóa học', 'Kurse')}</p>
                          <div className="space-y-1.5">
                            {matchedCourses.slice(0, 4).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  scrollToSection('courses');
                                }}
                                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-zinc-50 hover:bg-red-50/70 border border-zinc-200 flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="font-bold text-sm text-zinc-900">{c.title}</span>
                                <span className="text-xs font-bold text-[#111827] shrink-0">{c.price}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {matchedArticles.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-[#B45309] mb-2">
                            {t('Tin tức & Góc học tập', 'News & Lernblog')}
                          </p>
                          <div className="space-y-1.5">
                            {matchedArticles.slice(0, 4).map((a) => (
                              <button
                                key={a.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  setReadingArticle(a);
                                }}
                                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-zinc-50 hover:bg-amber-50/70 border border-zinc-200 cursor-pointer"
                              >
                                <p className="font-bold text-sm text-zinc-900">{a.title}</p>
                                <p className="text-xs text-zinc-500 truncate">{a.summary}</p>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                      {matchedHonors.length > 0 && (
                        <div>
                          <p className="text-[11px] font-bold uppercase text-[#111827] mb-2">
                            {t('Vinh danh học viên', 'Bestenliste')}
                          </p>
                          <div className="space-y-1.5">
                            {matchedHonors.slice(0, 3).map((h) => (
                              <button
                                key={h.id}
                                type="button"
                                onClick={() => {
                                  setSearchOpen(false);
                                  scrollToSection('honors');
                                }}
                                className="w-full text-left px-3.5 py-2.5 rounded-xl bg-zinc-50 hover:bg-zinc-100 border border-zinc-200 flex items-center justify-between gap-2 cursor-pointer"
                              >
                                <span className="font-bold text-sm text-zinc-900">
                                  #{h.rank} {h.name} ({h.className})
                                </span>
                                <span className="text-xs font-bold text-[#DD0000]">{h.score}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
