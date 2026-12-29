import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  Calendar,
  CheckCircle,
  ClipboardList,
  Clock,
  CreditCard,
  Flame,
  LayoutDashboard,
  LogOut,
  PenTool,
  Play,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { DeutschLogo } from './DeutschLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SpeakingRecorder, type RecordedAudioPayload } from './SpeakingRecorder';
import { PronunciationLab } from './PronunciationLab';
import { SpeakingChallenge30 } from './SpeakingChallenge30';
import { CheckoutModal } from './CheckoutModal';
import { auth } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import type {
  AppView,
  Assignment,
  ClassRoom,
  Exam,
  ExamAttempt,
  ExamQuestionResult,
  HonorStudent,
  PaymentConfig,
  Submission,
  TuitionOrder,
  UserProfile,
} from '../types';

interface StudentDashboardProps {
  profile: UserProfile;
  classes: ClassRoom[];
  assignments: Assignment[];
  exams: Exam[];
  honors: HonorStudent[];
  mySubmissions: Submission[];
  myAttempts: ExamAttempt[];
  initialTab?: 'overview' | 'homework' | 'exam' | 'pronunciation' | 'challenge30' | 'grades' | 'tuition';
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function StudentDashboard({
  profile,
  classes,
  assignments,
  exams,
  honors,
  mySubmissions,
  myAttempts,
  initialTab = 'overview',
  onSwitchView,
  onSignOut,
  showToast,
}: StudentDashboardProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<
    'overview' | 'homework' | 'exam' | 'pronunciation' | 'challenge30' | 'grades' | 'tuition'
  >(initialTab);
  const visibleAssignments = useMemo(() => {
    if (!profile.enrolledClassId) return assignments;
    return assignments.filter(
      (a) => !a.classId || a.classId === 'ALL' || a.classId === profile.enrolledClassId
    );
  }, [assignments, profile.enrolledClassId]);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timeLeft, setTimeLeft] = useState(300);
  const [savingExam, setSavingExam] = useState(false);
  const [serverResults, setServerResults] = useState<Record<string, ExamQuestionResult>>({});
  const [submittedAttempt, setSubmittedAttempt] = useState<ExamAttempt | null>(null);

  // Homework submission modal
  const [activeAssignment, setActiveAssignment] = useState<Assignment | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [recordedAudio, setRecordedAudio] = useState<RecordedAudioPayload | null>(null);
  const [submittingHomework, setSubmittingHomework] = useState(false);

  // Tuition orders state
  const [myOrders, setMyOrders] = useState<TuitionOrder[]>([]);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfig | null>(null);
  const [checkoutOrder, setCheckoutOrder] = useState<TuitionOrder | null>(null);

  const loadOrders = async () => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const [ordersRes, cfgRes] = await Promise.all([
        fetch('/api/orders/mine', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/payment/config'),
      ]);
      if (ordersRes.ok) {
        const d = await ordersRes.json();
        setMyOrders(d.orders || []);
      }
      if (cfgRes.ok) {
        setPaymentConfig(await cfgRes.json());
      }
    } catch {
      // ignore transient error
    }
  };

  useEffect(() => {
    if (tab === 'tuition') {
      void loadOrders();
    }
  }, [tab]);

  const activeExam = useMemo(() => {
    if (selectedExamId) {
      return exams.find((e) => e.id === selectedExamId) || exams[0] || null;
    }
    return exams[0] || null;
  }, [exams, selectedExamId]);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const submitExamToServer = async (autoTimedOut = false) => {
    if (!activeExam || examSubmitted || savingExam) return;
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setSavingExam(true);
    const timeSpentSeconds = Math.max(0, activeExam.durationSeconds - timeLeft);
    const stringAnswers: Record<string, number> = {};
    for (const [k, v] of Object.entries(answers)) {
      stringAnswers[String(k)] = v;
    }

    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch(`/api/exams/${encodeURIComponent(activeExam.id)}/submit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          answers: stringAnswers,
          timeSpentSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || t('Không thể nộp bài thi lúc này.', 'Abgabe fehlgeschlagen.'), 'warning');
        return;
      }

      setServerResults(data.results || {});
      setSubmittedAttempt(data.attempt || null);
      setExamSubmitted(true);
      showToast(
        autoTimedOut
          ? t('Hết giờ làm bài! Hệ thống đã tự động chấm và lưu kết quả.', 'Zeit abgelaufen! Automatisch ausgewertet.')
          : t(
              `Nộp bài thành công! Bạn đạt ${data.attempt?.scoreTen ?? 0}/10 điểm.`,
              `Erfolgreich abgegeben! Ergebnis: ${data.attempt?.scoreTen ?? 0}/10 Punkte.`
            ),
        autoTimedOut ? 'warning' : 'success'
      );
    } catch {
      showToast(t('Kết nối tạm gián đoạn khi nộp bài. Vui lòng thử lại.', 'Verbindungsfehler bei der Abgabe.'), 'warning');
    } finally {
      setSavingExam(false);
    }
  };

  useEffect(() => {
    if (!examStarted || examSubmitted) return;
    if (timeLeft <= 0) {
      void submitExamToServer(true);
      return;
    }
    const timer = window.setInterval(() => {
      setTimeLeft((sec) => Math.max(0, sec - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [examStarted, examSubmitted, timeLeft]);

  const startExam = (exam?: Exam) => {
    const target = exam || activeExam;
    if (!target) return;
    setSelectedExamId(target.id);
    setAnswers({});
    setServerResults({});
    setSubmittedAttempt(null);
    setTimeLeft(target.durationSeconds || 300);
    setExamSubmitted(false);
    setExamStarted(true);
  };

  const formatTime = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const averageScore = useMemo(() => {
    const scores: number[] = [];
    for (const a of myAttempts) {
      if (typeof a.scoreTen === 'number') scores.push(a.scoreTen);
    }
    for (const s of mySubmissions) {
      const parsed = Number(s.score);
      if (s.status === 'graded' && !Number.isNaN(parsed)) scores.push(parsed);
    }
    if (scores.length === 0) return t('Chưa có điểm', 'Noch keine Note');
    const avg = scores.reduce((sum, n) => sum + n, 0) / scores.length;
    return `${avg.toFixed(1)} / 10`;
  }, [myAttempts, mySubmissions, t]);

  const handleSubmitHomework = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAssignment || submittingHomework) return;
    if (!submissionText.trim() && !recordedAudio) {
      showToast(
        t(
          'Vui lòng nhập nội dung bài làm hoặc ghi âm Sprechen trước khi gửi.',
          'Bitte geben Sie Text ein oder nehmen Sie eine Sprechen-Audioaufnahme auf.'
        ),
        'warning'
      );
      return;
    }
    const currentUser = auth.currentUser;
    if (!currentUser) return;

    setSubmittingHomework(true);
    try {
      const idToken = await currentUser.getIdToken();
      const res = await fetch('/api/submissions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          assignmentId: activeAssignment.id,
          content: submissionText.trim().slice(0, 5000),
          ...(recordedAudio
            ? {
                audioBase64: recordedAudio.base64,
                audioMime: recordedAudio.mime,
                audioDurationSec: recordedAudio.durationSec,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || t('Không thể nộp bài lúc này.', 'Abgabe fehlgeschlagen.'), 'warning');
        return;
      }
      setSubmissionText('');
      setRecordedAudio(null);
      setActiveAssignment(null);
      showToast(
        t(
          'Đã nộp bài thành công! Giáo viên sẽ chấm và gửi nhận xét trong thời gian sớm nhất.',
          'Erfolgreich eingereicht! Ihre Lehrkraft bewertet Ihre Arbeit in Kürze.'
        )
      );
    } catch {
      showToast(t('Kết nối tạm gián đoạn khi nộp bài. Vui lòng thử lại.', 'Verbindungsfehler.'), 'warning');
    } finally {
      setSubmittingHomework(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-100">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-[#111827] text-white flex flex-col shrink-0">
        <div className="h-1 w-full de-flag-bar" />
        <div className="p-5 border-b border-zinc-800 space-y-3">
          <div className="flex items-center gap-2.5">
            <DeutschLogo variant="dark" className="h-9 w-9 rounded-xl shrink-0" />
            <div className="min-w-0">
              <span className="font-extrabold text-base leading-none block">
                Deutsch <span className="text-[#FFCE00]">LMS</span>
              </span>
              <p className="text-[11px] text-zinc-400 mt-0.5 truncate">{t('Cổng Học viên', 'Lernportal')}</p>
            </div>
          </div>
          <LanguageSwitcher variant="dark" compact />
        </div>

        <nav className="p-3 space-y-1 flex-1">
          {[
            { id: 'overview', label: t('Tổng quan', 'Übersicht'), icon: LayoutDashboard },
            { id: 'homework', label: t('Bài tập về nhà', 'Hausaufgaben'), icon: ClipboardList },
            { id: 'exam', label: t('Kỳ thi trực tuyến', 'Online-Prüfungen'), icon: Trophy },
            { id: 'pronunciation', label: t('Luyện phát âm AI (de-DE)', 'KI-Aussprache (de-DE)'), icon: Sparkles },
            { id: 'challenge30', label: t('Thử thách nói 30 ngày', '30-Tage Sprech-Challenge'), icon: Flame },
            { id: 'grades', label: t('Bảng điểm cá nhân', 'Meine Noten'), icon: BarChart3 },
            { id: 'tuition', label: t('Học phí & Thanh toán', 'Gebühren & VietQR'), icon: CreditCard },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as typeof tab)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
                tab === item.id
                  ? 'bg-[#DD0000] text-white shadow-sm'
                  : 'text-zinc-300 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <item.icon className={`h-4 w-4 ${tab === item.id ? 'text-[#FFCE00]' : ''}`} />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="p-3 border-t border-zinc-800 space-y-1.5">
          {(profile.role === 'TEACHER' || profile.role === 'ADMIN') && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-teacher')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-[#FFCE00] hover:bg-zinc-800 transition cursor-pointer"
            >
              <PenTool className="h-4 w-4" /> {t('Chuyển sang Cổng Giáo viên', 'Zum Lehrkraft-Portal')}
            </button>
          )}
          {profile.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-admin')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-amber-200 hover:bg-zinc-800 transition cursor-pointer"
            >
              <ShieldCheck className="h-4 w-4" /> {t('Chuyển sang Cổng Quản trị', 'Zum Admin-Portal')}
            </button>
          )}
          <button
            type="button"
            onClick={() => onSwitchView('public')}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#FFCE00] hover:bg-amber-400 text-[#111827] transition cursor-pointer"
          >
            <BookOpen className="h-4 w-4" /> {t('Quay lại Trang chủ', 'Zur Startseite')}
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-medium text-zinc-400 hover:bg-zinc-800 transition cursor-pointer"
          >
            <LogOut className="h-4 w-4" /> {t('Đăng xuất', 'Abmelden')} ({profile.email})
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab === 'overview' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-de-fade">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#111827]">
                  {t('Xin chào', 'Hallo')}, {profile.displayName}!
                </h1>
                <p className="text-sm text-zinc-500 mt-0.5">
                  {t(
                    'Hôm nay là một ngày tuyệt vời để duy trì chuỗi học tập tiếng Đức của bạn.',
                    'Ein großartiger Tag, um deine Deutsch-Lernserie fortzusetzen.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('exam')}
                className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-5 py-2.5 text-sm shadow-sm flex items-center gap-2 self-start cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current text-[#FFCE00]" /> {t('Vào thi thử ngay', 'Probetest starten')}
              </button>
            </div>

            <div className="grid sm:grid-cols-3 gap-5">
              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-500 uppercase">
                    {t('Tiến độ', 'Fortschritt')} {profile.enrolledCourseTitle || 'Tiếng Đức B1–B2'}
                  </span>
                  <BookOpen className="h-5 w-5 text-[#111827]" />
                </div>
                <p className="text-3xl font-extrabold text-[#111827]">{profile.courseProgress || 15}%</p>
                <div className="w-full h-2.5 bg-zinc-100 rounded-full mt-3 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#DD0000] to-[#FFCE00] rounded-full transition-all duration-500"
                    style={{ width: `${Math.min(100, profile.courseProgress || 15)}%` }}
                  />
                </div>
              </div>

              <div className="bg-gradient-to-br from-[#111827] via-[#7F1D1D] to-[#DD0000] rounded-2xl p-5 text-white shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-[#FFCE00] uppercase">
                    {t('Chuỗi ngày học (Streak)', 'Lernserie (Streak)')}
                  </span>
                  <Flame className="h-6 w-6 text-[#FFCE00]" />
                </div>
                <p className="text-3xl font-extrabold">
                  {profile.streakDays || 1} {t('Ngày', 'Tage')}
                </p>
                <p className="text-xs text-zinc-200 mt-2">
                  {t(
                    `Hoàn thành 1 bài thi hôm nay để nâng chuỗi học tập lên ${(profile.streakDays || 1) + 1} ngày!`,
                    `Schließe heute eine Übung ab für ${(profile.streakDays || 1) + 1} Tage in Folge!`
                  )}
                </p>
              </div>

              <div className="bg-white rounded-2xl p-5 border border-zinc-200 shadow-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-zinc-500 uppercase">{t('Điểm trung bình', 'Durchschnitt')}</span>
                  <Award className="h-5 w-5 text-[#DD0000]" />
                </div>
                <p className="text-3xl font-extrabold text-[#111827]">{averageScore}</p>
                <p className="text-xs text-[#DD0000] font-semibold mt-2">
                  {myAttempts.length} {t('bài thi thử', 'Tests')} • {mySubmissions.length} {t('bài đã nộp', 'Abgaben')}
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-[#111827] mb-4 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#DD0000]" /> {t('Lịch học & Lớp học sắp tới', 'Stundenplan & Kurse')}
              </h2>
              <div className="divide-y divide-zinc-100">
                {classes.length === 0 ? (
                  <p className="py-4 text-sm text-zinc-500">
                    {t('Chưa có lịch học nào được cập nhật.', 'Noch kein Stundenplan verfügbar.')}
                  </p>
                ) : (
                  classes.map((cls) => (
                    <div key={cls.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="font-bold text-zinc-900">
                          {cls.name} — {cls.courseTitle} ({cls.teacherName})
                        </p>
                        <p className="text-xs text-zinc-500 mt-0.5">
                          {cls.schedule} • {cls.location}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${
                          cls.mode === 'Sắp diễn ra'
                            ? 'bg-red-100 text-[#B91C1C]'
                            : 'bg-zinc-900 text-[#FFCE00]'
                        }`}
                      >
                        {cls.mode}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {honors.length > 0 && (
              <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-bold text-[#111827] flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-[#F59E0B]" /> {t('Vinh danh Học viên Xuất sắc', 'Top-Lernende')}
                  </h2>
                  <span className="text-xs font-semibold text-[#DD0000]">
                    {t('Bảng vàng thành tích Deutsch', 'Deutsch Ehrentafel')}
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-4">
                  {honors.slice(0, 3).map((h) => (
                    <div
                      key={h.id}
                      className={`rounded-xl p-4 border flex items-center gap-3 ${
                        h.rank === 1 ? 'bg-amber-50/70 border-[#FFCE00]' : 'bg-zinc-50 border-zinc-200'
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={h.avatarUrl}
                          alt={h.name}
                          className="h-12 w-12 rounded-full object-cover border border-white shadow-sm"
                        />
                        <span className="absolute -bottom-1 -right-1 h-5 w-5 rounded-full bg-[#111827] text-[#FFCE00] text-[10px] font-extrabold flex items-center justify-center">
                          #{h.rank}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-sm text-zinc-900 truncate">{h.name}</p>
                        <p className="text-[11px] text-zinc-500 truncate">{h.className}</p>
                        <p className="text-xs font-extrabold text-[#DD0000] mt-0.5">{h.score}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'homework' && (
          <div className="max-w-4xl mx-auto space-y-5 animate-de-fade">
            <div>
              <h1 className="text-2xl font-extrabold text-[#111827]">{t('Bài tập về nhà được giao', 'Deine Hausaufgaben')}</h1>
              <p className="text-sm text-zinc-500 mt-0.5">
                {t(
                  'Nộp bài tự luận Schreiben hoặc ghi âm Sprechen 2 phút tiếng Đức trực tiếp để giáo viên chấm điểm.',
                  'Reiche Schreiben-Aufgaben oder 2-minütige Sprechen-Aufnahmen direkt zur Bewertung ein.'
                )}
              </p>
            </div>
            <div className="space-y-4">
              {visibleAssignments.map((item) => {
                const alreadySubmitted = mySubmissions.find((s) => s.assignmentId === item.id);
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-zinc-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-block rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-xs font-bold">
                          {item.type}
                        </span>
                        <span className="inline-block rounded-full bg-zinc-100 text-zinc-700 px-2.5 py-0.5 text-xs font-semibold">
                          {item.className || t('Tất cả các lớp', 'Alle Kurse')}
                        </span>
                        {alreadySubmitted && (
                          <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                            {alreadySubmitted.status === 'graded'
                              ? `${t('Đã chấm', 'Bewertet')} (${alreadySubmitted.score}/10)`
                              : t('Đã nộp • Chờ chấm', 'Eingereicht • Offen')}
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-zinc-900 text-base">{item.title}</h3>
                      {item.description && <p className="text-xs text-zinc-600 max-w-2xl">{item.description}</p>}
                      <p className="text-xs text-zinc-500 pt-1 flex flex-wrap items-center gap-4">
                        <span>{t('Thời lượng', 'Dauer')}: {item.duration}</span>
                        <span>{t('Hạn nộp', 'Frist')}: {item.deadline}</span>
                        <span>{t('GV', 'Lehrkraft')}: {item.teacherName}</span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setActiveAssignment(item);
                          setSubmissionText('');
                        }}
                        className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-4 py-2.5 text-sm transition flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="h-3.5 w-3.5 text-[#FFCE00]" />{' '}
                        {alreadySubmitted ? t('Nộp lại bài', 'Neu abgeben') : t('Nộp bài ngay', 'Jetzt abgeben')}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {tab === 'exam' && (
          <div className="max-w-3xl mx-auto animate-de-fade">
            {!activeExam ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-zinc-500">
                {t('Hiện chưa có đề thi trắc nghiệm nào được mở.', 'Derzeit sind keine Online-Prüfungen verfügbar.')}
              </div>
            ) : !examStarted ? (
              <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center shadow-sm space-y-5">
                <div className="h-16 w-16 rounded-2xl bg-[#111827] text-[#FFCE00] flex items-center justify-center mx-auto">
                  <Trophy className="h-9 w-9" />
                </div>
                <h1 className="text-2xl font-extrabold text-[#111827]">{activeExam.title}</h1>
                <p className="text-zinc-600 text-sm max-w-lg mx-auto leading-relaxed">{activeExam.description}</p>

                {exams.length > 1 && (
                  <div className="max-w-md mx-auto text-left">
                    <label htmlFor="exam-picker" className="block text-xs font-bold text-zinc-600 mb-1.5">
                      {t('Chọn đề thi:', 'Prüfung wählen:')}
                    </label>
                    <select
                      id="exam-picker"
                      value={activeExam.id}
                      onChange={(e) => setSelectedExamId(e.target.value)}
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm bg-white outline-none"
                    >
                      {exams.map((ex) => (
                        <option key={ex.id} value={ex.id}>
                          {ex.title} ({ex.questions.length} câu • {Math.round(ex.durationSeconds / 60)} phút)
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <button
                  type="button"
                  id="start-exam-btn"
                  onClick={() => startExam(activeExam)}
                  className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-8 py-3.5 shadow-md transition cursor-pointer"
                >
                  {t('Bắt đầu làm bài', 'Prüfung starten')} ({formatTime(activeExam.durationSeconds)})
                </button>
              </div>
            ) : (
              <div className="space-y-6">
                <div className="sticky top-4 z-20 bg-white rounded-2xl border border-zinc-200 p-4 shadow-md flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold text-[#111827]">{activeExam.title}</h2>
                    <p className="text-xs text-zinc-500">
                      {t('Đã trả lời', 'Beantwortet')}: {Object.keys(answers).length}/{activeExam.questions.length}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className={`px-3.5 py-1.5 rounded-xl font-mono font-bold text-sm flex items-center gap-1.5 ${
                        timeLeft < 60 ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      <Clock className="h-4 w-4" /> {formatTime(timeLeft)}
                    </div>
                    {!examSubmitted && (
                      <button
                        type="button"
                        disabled={savingExam}
                        onClick={() => void submitExamToServer(false)}
                        className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold px-4 py-1.5 text-sm transition cursor-pointer"
                      >
                        {savingExam ? t('Đang chấm...', 'Auswertung...') : t('Nộp bài', 'Abgeben')}
                      </button>
                    )}
                  </div>
                </div>

                {examSubmitted && submittedAttempt && (
                  <div className="bg-gradient-to-r from-[#111827] via-[#7F1D1D] to-[#DD0000] text-white rounded-2xl p-6 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase font-bold text-[#FFCE00]">
                        {t('Kết quả đã được lưu vào Bảng điểm', 'Ergebnis in den Noten gespeichert')}
                      </p>
                      <h3 className="text-2xl sm:text-3xl font-extrabold mt-1">
                        {t('Bạn đạt', 'Ergebnis')}: {submittedAttempt.correctCount} / {submittedAttempt.totalQuestions} (
                        {submittedAttempt.scoreTen}/10)
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => startExam(activeExam)}
                      className="rounded-xl bg-[#FFCE00] text-[#111827] font-bold px-5 py-2.5 text-sm shadow hover:bg-amber-400 transition cursor-pointer"
                    >
                      {t('Làm lại đề này', 'Wiederholen')}
                    </button>
                  </div>
                )}

                <div className="space-y-5">
                  {activeExam.questions.map((q, index) => {
                    const userAns = answers[q.id];
                    const res = serverResults[String(q.id)];
                    const isCorrect = res?.isCorrect ?? false;
                    return (
                      <div key={q.id} className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
                        <p className="font-bold text-zinc-900 mb-4">
                          <span className="text-[#DD0000]">{t('Câu', 'Frage')} {index + 1}:</span> {q.question}
                        </p>
                        <div className="grid sm:grid-cols-2 gap-3">
                          {q.options.map((opt, optIdx) => {
                            let btnClass = 'border-zinc-200 hover:border-[#111827] hover:bg-zinc-50';
                            if (userAns === optIdx) {
                              btnClass = 'border-[#111827] bg-amber-50 ring-2 ring-amber-200 font-semibold';
                            }
                            if (examSubmitted && res) {
                              if (optIdx === res.correct) {
                                btnClass = 'border-emerald-600 bg-emerald-50 text-emerald-900 font-bold';
                              } else if (userAns === optIdx && !isCorrect) {
                                btnClass = 'border-red-500 bg-red-50 text-red-900';
                              } else {
                                btnClass = 'border-zinc-200 opacity-60';
                              }
                            }
                            return (
                              <button
                                key={optIdx}
                                type="button"
                                disabled={examSubmitted}
                                onClick={() => setAnswers({ ...answers, [q.id]: optIdx })}
                                className={`text-left px-4 py-3 rounded-xl border text-sm transition flex items-center justify-between cursor-pointer disabled:cursor-default ${btnClass}`}
                              >
                                <span>
                                  {String.fromCharCode(65 + optIdx)}. {opt}
                                </span>
                                {examSubmitted && res && optIdx === res.correct && (
                                  <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                        {examSubmitted && res && (
                          <div
                            className={`mt-4 p-4 rounded-xl text-sm ${
                              isCorrect
                                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                                : 'bg-amber-50 text-amber-900 border border-amber-200'
                            }`}
                          >
                            <p className="font-bold mb-1">
                              {isCorrect
                                ? t('Chính xác!', 'Richtig!')
                                : `${t('Chưa đúng. Đáp án đúng là', 'Leider falsch. Richtige Antwort:')} ${String.fromCharCode(65 + res.correct)}.`}
                            </p>
                            <p className="text-xs leading-relaxed">{res.explanation}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'grades' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h1 className="text-2xl font-extrabold text-[#111827] mb-1">{t('Bảng điểm cá nhân', 'Meine Notenübersicht')}</h1>
              <p className="text-sm text-zinc-500 mb-5">
                {t(
                  'Tổng hợp điểm bài thi trắc nghiệm Tiếng Đức và bài tập Schreiben / Sprechen được giáo viên chấm.',
                  'Übersicht über Online-Prüfungen sowie bewertete Schreiben- und Sprechen-Aufgaben.'
                )}
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">{t('Hạng mục', 'Aufgabe / Test')}</th>
                      <th className="py-3 px-4 font-bold">{t('Phân loại', 'Typ')}</th>
                      <th className="py-3 px-4 font-bold">{t('Điểm số', 'Note')}</th>
                      <th className="py-3 px-4 font-bold">{t('Nhận xét / Chi tiết', 'Feedback / Details')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {myAttempts.map((att) => (
                      <tr key={att.id}>
                        <td className="py-3.5 px-4 font-semibold text-zinc-900">{att.examTitle}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-xs font-bold">
                            {t('Thi trắc nghiệm', 'Online-Test')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold text-[#DD0000]">{att.scoreTen} / 10</td>
                        <td className="py-3.5 px-4 text-zinc-500 text-xs">
                          {t('Đúng', 'Richtig')} {att.correctCount}/{att.totalQuestions} •{' '}
                          {new Date(att.submittedAt).toLocaleString('vi-VN')}
                        </td>
                      </tr>
                    ))}
                    {mySubmissions.map((sub) => (
                      <tr key={sub.id}>
                        <td className="py-3.5 px-4 font-semibold text-zinc-900">{sub.assignmentTitle}</td>
                        <td className="py-3.5 px-4">
                          <span className="rounded-full bg-red-100 text-[#B91C1C] px-2.5 py-0.5 text-xs font-bold">
                            {t('Bài nộp tự luận / Nói', 'Schreiben / Sprechen')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-bold">
                          {sub.status === 'graded' ? (
                            <span className="text-emerald-700">{sub.score} / 10</span>
                          ) : (
                            <span className="text-[#B45309]">{t('Đang chờ chấm', 'Offen')}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-zinc-500 text-xs">
                          {sub.status === 'graded'
                            ? sub.feedback || t('Đã hoàn thành tốt bài làm.', 'Gut gemacht!')
                            : t('Đã gửi tới giáo viên phụ trách.', 'An die Lehrkraft übermittelt.')}
                        </td>
                      </tr>
                    ))}
                    {myAttempts.length === 0 && mySubmissions.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-zinc-400">
                          {t(
                            'Bạn chưa có điểm nào. Hãy thử làm bài thi trắc nghiệm hoặc nộp bài tập về nhà!',
                            'Noch keine Ergebnisse vorhanden.'
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {tab === 'pronunciation' && <PronunciationLab showToast={showToast} />}

        {tab === 'challenge30' && (
          <SpeakingChallenge30 currentUserId={profile.uid} showToast={showToast} />
        )}

        {tab === 'tuition' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
                <div>
                  <h1 className="text-2xl font-extrabold text-[#111827]">{t('Học phí & Thanh toán', 'Gebühren & Zahlungen')}</h1>
                  <p className="text-sm text-zinc-500">
                    {t(
                      'Theo dõi các đơn đăng ký khóa học Tiếng Đức và thanh toán qua mã VietQR.',
                      'Verwalte deine Kursanmeldungen und zahle einfach per VietQR.'
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onSwitchView('public')}
                  className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-4 py-2 text-xs transition cursor-pointer"
                >
                  {t('Xem thêm khóa học', 'Weitere Kurse ansehen')}
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-zinc-50 text-zinc-600 border-b border-zinc-200">
                    <tr>
                      <th className="py-3 px-4 font-bold">{t('Mã đơn', 'Code')}</th>
                      <th className="py-3 px-4 font-bold">{t('Khóa học', 'Kurs')}</th>
                      <th className="py-3 px-4 font-bold">{t('Học phí', 'Betrag')}</th>
                      <th className="py-3 px-4 font-bold">{t('Trạng thái', 'Status')}</th>
                      <th className="py-3 px-4 font-bold text-right">{t('Thao tác', 'Aktion')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {myOrders.map((ord) => (
                      <tr key={ord.id}>
                        <td className="py-3.5 px-4 font-mono font-bold text-[#111827]">{ord.code}</td>
                        <td className="py-3.5 px-4 font-semibold text-zinc-900">{ord.courseTitle}</td>
                        <td className="py-3.5 px-4 font-bold text-[#DD0000]">
                          {ord.amount.toLocaleString('vi-VN')} đ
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
                              ? t('Đã thanh toán', 'Bezahlt')
                              : ord.status === 'awaiting_confirmation'
                              ? t('Chờ xác nhận', 'Prüfung läuft')
                              : ord.status === 'cancelled'
                              ? t('Đã hủy', 'Storniert')
                              : t('Chờ thanh toán', 'Ausstehend')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          {(ord.status === 'pending' || ord.status === 'awaiting_confirmation') && (
                            <button
                              type="button"
                              onClick={() => setCheckoutOrder(ord)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] hover:bg-zinc-800 text-[#FFCE00] font-bold px-3 py-1.5 text-xs cursor-pointer"
                            >
                              <QrCode className="h-3.5 w-3.5" /> {t('Mở mã QR', 'QR öffnen')}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {myOrders.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-zinc-400">
                          {t(
                            'Bạn chưa có đơn đăng ký học phí nào. Hãy chọn khóa học ở Trang chủ để đăng ký & thanh toán!',
                            'Noch keine Kursbestellungen vorhanden.'
                          )}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Homework Submission Modal */}
      {activeAssignment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl relative animate-de-fade my-8">
            <div className="h-1.5 w-full de-flag-bar" />
            <div className="p-6 relative">
              <button
                type="button"
                aria-label={t('Đóng hộp thoại nộp bài', 'Abgabefenster schließen')}
                onClick={() => {
                  setActiveAssignment(null);
                  setRecordedAudio(null);
                }}
                className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-700 p-1 rounded-lg hover:bg-zinc-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
              <span className="text-xs font-bold uppercase text-[#DD0000]">{t('Nộp bài tập Deutsch LMS', 'Aufgabe abgeben')}</span>
              <h3 className="text-xl font-extrabold text-[#111827] mt-1">{activeAssignment.title}</h3>
              {activeAssignment.description && (
                <p className="text-xs text-zinc-600 mt-2 bg-zinc-50 p-3 rounded-xl border border-zinc-200">
                  {activeAssignment.description}
                </p>
              )}
              <form onSubmit={handleSubmitHomework} className="mt-4 space-y-4">
                <SpeakingRecorder
                  highlighted={
                    activeAssignment.title.toLowerCase().includes('sprechen') ||
                    activeAssignment.title.toLowerCase().includes('speaking') ||
                    activeAssignment.title.toLowerCase().includes('nói') ||
                    activeAssignment.type.toLowerCase().includes('thực hành')
                  }
                  onAudioChange={setRecordedAudio}
                />
                <div>
                  <label htmlFor="submission-content" className="block text-xs font-bold text-zinc-700 mb-1.5">
                    {t('Nội dung bài làm (Schreiben hoặc ghi chú Sprechen)', 'Antworttext (Schreiben oder Notizen zu Sprechen)')}
                  </label>
                  <textarea
                    id="submission-content"
                    rows={5}
                    maxLength={5000}
                    placeholder={t(
                      'Nhập nội dung bài làm tiếng Đức hoặc ghi chú cho bản ghi âm tại đây...',
                      'Geben Sie Ihren deutschen Text oder Notizen zur Aufnahme ein...'
                    )}
                    value={submissionText}
                    onChange={(e) => setSubmissionText(e.target.value)}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm focus:border-[#DD0000] focus:ring-2 focus:ring-red-100 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAssignment(null);
                      setRecordedAudio(null);
                    }}
                    className="rounded-xl border border-zinc-200 px-4 py-2.5 text-sm font-semibold text-zinc-600 hover:bg-zinc-50 cursor-pointer"
                  >
                    {t('Hủy', 'Abbrechen')}
                  </button>
                  <button
                    type="submit"
                    disabled={submittingHomework}
                    className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold px-5 py-2.5 text-sm transition cursor-pointer"
                  >
                    {submittingHomework ? t('Đang gửi bài...', 'Wird gesendet...') : t('Gửi bài cho Giáo viên', 'An Lehrkraft senden')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      <CheckoutModal
        open={Boolean(checkoutOrder)}
        order={checkoutOrder}
        paymentConfig={paymentConfig}
        onClose={() => setCheckoutOrder(null)}
        onOrderUpdated={(updated) => {
          setMyOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
        }}
        showToast={showToast}
      />
    </div>
  );
}
