import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lock,
  Mic,
  Play,
  RotateCcw,
  Send,
  Snowflake,
  Square,
  Trophy,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type {
  ChallengeBadge,
  ChallengeBadgeCode,
  ChallengeEnrollment,
  ChallengeLeaderboardEntry,
  ChallengePrompt,
  ChallengeSubmission,
} from '../types';

interface SpeakingChallenge30Props {
  currentUserId: string;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

function getVnNowParts(): { dateKey: string; year: number; month: number; day: number; secondsLeftToday: number } {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const getNum = (type: string) => Number(parts.find((p) => p.type === type)?.value || 0);
  const year = getNum('year');
  const month = getNum('month');
  const day = getNum('day');
  const hour = getNum('hour');
  const minute = getNum('minute');
  const second = getNum('second');

  const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const elapsedToday = hour * 3600 + minute * 60 + second;
  const secondsLeftToday = Math.max(0, 24 * 3600 - elapsedToday - 1);
  return { dateKey, year, month, day, secondsLeftToday };
}

function formatCountdown(totalSec: number): string {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatDurationLabel(sec: number): string {
  if (sec >= 120) return `${sec} giây (${Math.floor(sec / 60)} phút)`;
  return `${sec} giây`;
}

function pickSupportedAudioMime(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return undefined;
  }
  const candidates = [
    'audio/mp4;codecs=mp4a.40.2',
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((m) => MediaRecorder.isTypeSupported(m));
}

const BADGE_META: Record<
  ChallengeBadgeCode,
  { days: number; title: string; subtitle: string; gradient: string }
> = {
  DAY_7: {
    days: 7,
    title: 'Chiến binh 7 ngày',
    subtitle: '7 ngày liên tiếp',
    gradient: 'from-amber-400 via-orange-500 to-red-500',
  },
  DAY_14: {
    days: 14,
    title: 'Bứt phá 14 ngày',
    subtitle: '14 ngày bền bỉ',
    gradient: 'from-sky-400 via-blue-500 to-indigo-600',
  },
  DAY_30: {
    days: 30,
    title: 'Huyền thoại 30 ngày',
    subtitle: 'Chinh phục 30 ngày',
    gradient: 'from-emerald-400 via-teal-500 to-cyan-600',
  },
};

export function SpeakingChallenge30({ currentUserId, showToast }: SpeakingChallenge30Props) {
  const [activeTab, setActiveTab] = useState<'personal' | 'friends'>('personal');
  const [loading, setLoading] = useState(true);
  const [enrollment, setEnrollment] = useState<ChallengeEnrollment | null>(null);
  const [todayPrompt, setTodayPrompt] = useState<ChallengePrompt | null>(null);
  const [allPrompts, setAllPrompts] = useState<ChallengePrompt[]>([]);
  const [selectedDay, setSelectedDay] = useState<number>(1);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState<string | null>(null);
  const [submissions, setSubmissions] = useState<ChallengeSubmission[]>([]);
  const [badges, setBadges] = useState<ChallengeBadge[]>([]);
  const [earlyPercentile, setEarlyPercentile] = useState(72);
  const [todayVn, setTodayVn] = useState(() => getVnNowParts().dateKey);

  const [leaderboard, setLeaderboard] = useState<ChallengeLeaderboardEntry[]>([]);
  const [loadingBoard, setLoadingBoard] = useState(false);

  // Live countdown to 23:59:59 VN time
  const [secondsLeft, setSecondsLeft] = useState(() => getVnNowParts().secondsLeftToday);
  useEffect(() => {
    const timer = window.setInterval(() => {
      const vn = getVnNowParts();
      setSecondsLeft(vn.secondsLeftToday);
      setTodayVn(vn.dateKey);
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Recording / Upload state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [draftAudioDataUrl, setDraftAudioDataUrl] = useState<string | null>(null);
  const [draftDurationSec, setDraftDurationSec] = useState(0);
  const [draftSourceLabel, setDraftSourceLabel] = useState<string>('');
  const [micError, setMicError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordSecRef = useRef(0);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Private audio playback for own submission history
  const [historyAudioUrls, setHistoryAudioUrls] = useState<Record<string, string>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const historyAudioRef = useRef<Record<string, string>>({});
  historyAudioRef.current = historyAudioUrls;

  const stopRecorderCleanup = useCallback(() => {
    if (recordTimerRef.current) {
      window.clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopRecorderCleanup();
      Object.values(historyAudioRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, [stopRecorderCleanup]);

  const loadMyChallenge = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/challenge/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setEnrollment(data.enrollment || null);
        setTodayPrompt(data.todayPrompt || null);
        setAllPrompts(data.allPrompts || []);
        if (data.enrollment?.current_day) {
          setSelectedDay(Number(data.enrollment.current_day));
        }
        setSubmissions(data.submissions || []);
        setBadges(data.badges || []);
        if (typeof data.earlyPercentile === 'number') setEarlyPercentile(data.earlyPercentile);
        if (data.todayVn) setTodayVn(data.todayVn);
      }
    } catch {
      showToast('Không thể tải dữ liệu Thử thách 30 ngày.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  const loadLeaderboard = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoadingBoard(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/challenge/leaderboard', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLeaderboard(data.leaderboard || []);
      }
    } catch {
      showToast('Không thể tải bảng xếp hạng bạn bè.', 'warning');
    } finally {
      setLoadingBoard(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadMyChallenge();
  }, [loadMyChallenge]);

  useEffect(() => {
    if (activeTab === 'friends') {
      void loadLeaderboard();
    }
  }, [activeTab, loadLeaderboard]);

  const handleStartRecording = async () => {
    setMicError(null);
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setMicError('Trình duyệt trên máy chưa hỗ trợ ghi âm trực tiếp. Bạn có thể chọn "Tải file âm thanh" bên cạnh.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickSupportedAudioMime();
      const options: MediaRecorderOptions = { audioBitsPerSecond: 32000 };
      if (mimeType) options.mimeType = mimeType;

      let recorder: MediaRecorder;
      try {
        recorder = new MediaRecorder(stream, options);
      } catch {
        recorder = new MediaRecorder(stream);
      }

      chunksRef.current = [];
      recordSecRef.current = 0;
      setRecordSeconds(0);
      setDraftAudioDataUrl(null);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stopRecorderCleanup();
        setRecording(false);
        const finalType = recorder.mimeType || mimeType || 'audio/mp4';
        const blob = new Blob(chunksRef.current, { type: finalType });
        if (blob.size < 500) {
          setMicError('Bản ghi âm quá ngắn hoặc không có tiếng. Vui lòng thử lại.');
          return;
        }
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') {
            setDraftAudioDataUrl(reader.result);
            setDraftDurationSec(Math.max(1, recordSecRef.current));
            setDraftSourceLabel(`Bản ghi âm trực tiếp (${Math.max(1, recordSecRef.current)}s)`);
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(500);
      setRecording(true);

      recordTimerRef.current = window.setInterval(() => {
        recordSecRef.current += 1;
        setRecordSeconds(recordSecRef.current);
        if (recordSecRef.current >= 150) {
          try {
            recorder.stop();
          } catch {
            // ignore
          }
        }
      }, 1000);
    } catch {
      setMicError(
        'Không thể truy cập Micro. Trên iPhone Safari / Android Chrome, hãy cấp quyền Micro trong Cài đặt trình duyệt hoặc tải lên file âm thanh có sẵn.'
      );
    }
  };

  const handleStopRecording = () => {
    try {
      mediaRecorderRef.current?.stop();
    } catch {
      stopRecorderCleanup();
      setRecording(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMicError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 700 * 1024) {
      setMicError('Tệp âm thanh vượt quá 700KB. Vui lòng chọn tệp m4a/mp3/webm nhẹ hơn hoặc ghi âm trực tiếp.');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result.startsWith('data:audio/')
          ? reader.result
          : reader.result.replace(/^data:[^;]+;/, 'data:audio/mp4;');
        setDraftAudioDataUrl(dataUrl);
        setDraftSourceLabel(`Tệp tải lên: ${file.name}`);

        const probe = document.createElement('audio');
        probe.preload = 'metadata';
        probe.src = dataUrl;
        probe.onloadedmetadata = () => {
          const d = Number.isFinite(probe.duration) ? Math.max(1, Math.round(probe.duration)) : 30;
          setDraftDurationSec(d);
        };
        probe.onerror = () => {
          setDraftDurationSec(30);
        };
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitChallenge = async () => {
    if (!draftAudioDataUrl || submitting) return;
    const user = auth.currentUser;
    if (!user) return;
    setSubmitting(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/challenge/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          audioDataUrl: draftAudioDataUrl,
          durationSeconds: Math.max(1, draftDurationSec),
          dayNumber: selectedDay,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể nộp bài thử thách.', 'warning');
        return;
      }
      setEnrollment(data.enrollment);
      setSubmissions((prev) => [data.submission, ...prev.filter((s) => s.id !== data.submission.id)]);
      if (Array.isArray(data.newlyEarnedBadges) && data.newlyEarnedBadges.length > 0) {
        setBadges((prev) => [...prev, ...data.newlyEarnedBadges]);
        showToast('Tuyệt vời! Bạn vừa mở khóa huy hiệu Streak mới!');
      } else {
        showToast(`Chúc mừng! Đã hoàn thành bài nói Ngày ${selectedDay} & giữ vững Streak!`);
      }
      if (typeof data.earlyPercentile === 'number') setEarlyPercentile(data.earlyPercentile);
      setDraftAudioDataUrl(null);
      setDraftDurationSec(0);
      setDraftSourceLabel('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      showToast('Lỗi kết nối khi nộp bài thử thách.', 'warning');
    } finally {
      setSubmitting(false);
    }
  };

  const activePrompt = useMemo(
    () => allPrompts.find((p) => Number(p.day_number) === selectedDay) || todayPrompt,
    [allPrompts, selectedDay, todayPrompt]
  );

  const handleListenSampleDe = () => {
    if (!activePrompt || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast('Trình duyệt không hỗ trợ phát giọng mẫu de-DE.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activePrompt.sample_sentence_de);
    utter.lang = 'de-DE';
    utter.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
    if (deVoice) utter.voice = deVoice;
    window.speechSynthesis.speak(utter);
  };

  const handleLoadPrivateAudio = async (subId: string) => {
    if (historyAudioUrls[subId]) return;
    const user = auth.currentUser;
    if (!user) return;
    setLoadingAudioId(subId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/challenge/submissions/${encodeURIComponent(subId)}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải bản ghi âm riêng tư.', 'warning');
        return;
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setHistoryAudioUrls((prev) => ({ ...prev, [subId]: blobUrl }));
    } catch {
      showToast('Lỗi khi tải bản ghi âm.', 'warning');
    } finally {
      setLoadingAudioId(null);
    }
  };

  // Monthly calendar data (Mon -> Sun) in Asia/Ho_Chi_Minh
  const calendarData = useMemo(() => {
    const { year, month } = getVnNowParts();
    const firstDayUtc = new Date(Date.UTC(year, month - 1, 1));
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const startWeekday = (firstDayUtc.getUTCDay() + 6) % 7; // 0 = T2 ... 6 = CN

    const statusByDate = new Map<string, 'SUBMITTED' | 'FROZEN'>();
    for (const s of submissions) {
      if (s.submission_date) {
        const existing = statusByDate.get(s.submission_date);
        if (existing !== 'SUBMITTED') {
          statusByDate.set(s.submission_date, s.status);
        }
      }
    }

    const cells: Array<{
      key: string;
      dayNum: number | null;
      dateKey?: string;
      status?: 'SUBMITTED' | 'FROZEN';
      connectLeft?: boolean;
      connectRight?: boolean;
      isToday?: boolean;
    }> = [];

    for (let i = 0; i < startWeekday; i += 1) {
      cells.push({ key: `pad-${i}`, dayNum: null });
    }

    for (let d = 1; d <= daysInMonth; d += 1) {
      const dateKey = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const status = statusByDate.get(dateKey);
      const prevKey = `${year}-${String(month).padStart(2, '0')}-${String(d - 1).padStart(2, '0')}`;
      const nextKey = `${year}-${String(month).padStart(2, '0')}-${String(d + 1).padStart(2, '0')}`;
      const colIndex = (startWeekday + d - 1) % 7;

      cells.push({
        key: dateKey,
        dayNum: d,
        dateKey,
        status,
        connectLeft: status === 'SUBMITTED' && colIndex > 0 && statusByDate.get(prevKey) === 'SUBMITTED',
        connectRight: status === 'SUBMITTED' && colIndex < 6 && statusByDate.get(nextKey) === 'SUBMITTED',
        isToday: dateKey === todayVn,
      });
    }

    return { year, month, cells };
  }, [submissions, todayVn]);

  const earnedBadgeSet = useMemo(() => new Set(badges.map((b) => b.badge_code)), [badges]);
  const submittedToday = submissions.some((s) => s.submission_date === todayVn && s.status === 'SUBMITTED');
  const currentStreak = enrollment?.current_streak ?? 0;
  const freezeTicketsLeft = enrollment?.freeze_tickets_left ?? 1;
  const currentDay = enrollment?.current_day ?? 1;

  const completedDaySet = useMemo(() => {
    const set = new Set<number>();
    for (const s of submissions) {
      if (s.status === 'SUBMITTED') set.add(Number(s.day_number));
    }
    return set;
  }, [submissions]);

  const selectedDaySubmissions = useMemo(
    () => submissions.filter((s) => Number(s.day_number) === selectedDay && s.status === 'SUBMITTED'),
    [submissions, selectedDay]
  );

  const calendarSelectedSubmissions = useMemo(
    () =>
      selectedCalendarDate
        ? submissions.filter((s) => s.submission_date === selectedCalendarDate)
        : [],
    [submissions, selectedCalendarDate]
  );

  return (
    <div className="max-w-2xl mx-auto space-y-4 pb-8 animate-de-fade">
      {/* Top 2 Main Tabs (Mobile-First Duolingo Style) */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl bg-zinc-200/80 sticky top-2 z-10 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => setActiveTab('personal')}
          className={`py-3 rounded-xl text-sm font-black tracking-wide transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'personal'
              ? 'bg-white text-orange-600 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Flame className={`h-4 w-4 ${activeTab === 'personal' ? 'text-orange-500 fill-orange-500' : ''}`} />
          CÁ NHÂN
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('friends')}
          className={`py-3 rounded-xl text-sm font-black tracking-wide transition flex items-center justify-center gap-2 cursor-pointer ${
            activeTab === 'friends'
              ? 'bg-white text-[#111827] shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          <Users className="h-4 w-4" />
          BẠN BÈ
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-3xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
          Đang tải Thử thách nói tiếng Đức 30 ngày...
        </div>
      ) : activeTab === 'personal' ? (
        <div className="space-y-4">
          {/* 1. Hero Streak Card */}
          <div className="rounded-3xl bg-gradient-to-br from-orange-500 via-amber-500 to-red-500 p-5 sm:p-6 text-white shadow-lg relative overflow-hidden">
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/20 backdrop-blur-xs px-3 py-1 text-xs font-extrabold uppercase tracking-wider">
                  <Flame className="h-3.5 w-3.5 fill-yellow-200 text-yellow-200" /> Hội Streak
                </span>
                <div className="mt-2 flex items-baseline gap-2.5">
                  <span className="text-5xl sm:text-6xl font-black leading-none">{currentStreak}</span>
                  <span className="text-lg font-extrabold opacity-95">ngày liên tiếp</span>
                </div>
              </div>
              <div className="h-20 w-20 rounded-3xl bg-white/20 backdrop-blur-xs flex items-center justify-center shrink-0 border border-white/30">
                <Flame
                  className={`h-11 w-11 ${
                    currentStreak > 0 ? 'text-yellow-200 fill-yellow-200 animate-pulse' : 'text-white/70'
                  }`}
                />
              </div>
            </div>
            <p className="mt-3 text-xs sm:text-sm font-bold bg-black/15 rounded-2xl px-3.5 py-2.5">
              {submittedToday
                ? `Bạn đã nối dài streak sớm hơn ${earlyPercentile}% học viên khác hôm nay!`
                : `Hoàn thành bài nói hôm nay để vượt qua ${earlyPercentile}% học viên khác!`}
            </p>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 bg-sky-500/30 border border-sky-200/40 rounded-full px-3 py-1">
                <Snowflake className="h-3.5 w-3.5 text-sky-100" />
                Vé đóng băng tuần này: {freezeTicketsLeft}/1
              </span>
              <span className="opacity-90">Kỷ lục: {enrollment?.longest_streak ?? 0} ngày</span>
            </div>
          </div>

          {/* 2. 30-Day Challenge Prompt & Roadmap (Day 1..30) */}
          {activePrompt && (
            <div className="bg-white rounded-3xl border-2 border-zinc-200 p-5 shadow-sm space-y-4">
              {/* 30-Day Selector Strip */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-zinc-500">
                    Lộ trình 30 ngày (chạm để xem lại hoặc làm tiếp)
                  </span>
                  <span className="text-[11px] font-bold text-orange-600">
                    {completedDaySet.size}/30 ngày
                  </span>
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-1.5">
                  {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => {
                    const isDone = completedDaySet.has(d);
                    const isSelected = selectedDay === d;
                    const isTodayTarget = d === currentDay;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setSelectedDay(d);
                          setDraftAudioDataUrl(null);
                          setDraftDurationSec(0);
                          setDraftSourceLabel('');
                        }}
                        className={`shrink-0 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1 ${
                          isSelected
                            ? 'bg-[#111827] text-[#FFCE00] shadow-xs'
                            : isDone
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                            : isTodayTarget
                            ? 'bg-orange-100 text-orange-700 border border-orange-300'
                            : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                        }`}
                      >
                        {isDone && <span>✓</span>}
                        N{d}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111827] text-[#FFCE00] px-3 py-1 text-xs font-black">
                    NGÀY {selectedDay} / 30
                  </span>
                  {selectedDay > currentDay && (
                    <span className="rounded-full bg-sky-50 text-sky-700 border border-sky-200 px-2.5 py-0.5 text-[11px] font-bold">
                      Làm trước ngày tiếp theo
                    </span>
                  )}
                  {selectedDay < currentDay && completedDaySet.has(selectedDay) && (
                    <span className="rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-bold">
                      Đã hoàn thành
                    </span>
                  )}
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 text-[#B91C1C] border border-red-200 px-3 py-1 text-xs font-bold">
                  <Clock className="h-3.5 w-3.5" />
                  Còn {formatCountdown(secondsLeft)} (23:59 VN)
                </span>
              </div>

              <div>
                <h2 className="text-lg sm:text-xl font-black text-[#111827]">{activePrompt.title_vi}</h2>
                <p className="mt-1.5 text-sm text-zinc-700 leading-relaxed">{activePrompt.prompt_vi}</p>
              </div>

              <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-800">
                    Mẫu câu gợi ý tiếng Đức
                  </span>
                  <button
                    type="button"
                    onClick={handleListenSampleDe}
                    className="inline-flex items-center gap-1 rounded-full bg-white border border-amber-300 px-2.5 py-1 text-xs font-bold text-[#111827] hover:bg-amber-100 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#DD0000]" /> Nghe mẫu
                  </button>
                </div>
                <p className="text-sm sm:text-base font-extrabold text-[#111827]">
                  “{activePrompt.sample_sentence_de}”
                </p>
                <p className="text-xs text-zinc-600 italic">{activePrompt.sample_meaning_vi}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-zinc-50 border border-zinc-200 px-4 py-2.5 text-xs font-bold text-zinc-700">
                <span>Thời lượng yêu cầu cho Ngày {selectedDay}:</span>
                <span className="text-orange-600 font-black">
                  {formatDurationLabel(activePrompt.required_seconds)}
                </span>
              </div>

              {/* Inline past recordings for selectedDay */}
              {selectedDaySubmissions.length > 0 && (
                <div className="rounded-2xl bg-emerald-50/80 border border-emerald-200 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-900 flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                      Bạn đã nộp bài Ngày {selectedDay} ({selectedDaySubmissions[0].submission_date})
                    </span>
                    {selectedDay < 30 && (
                      <button
                        type="button"
                        onClick={() => setSelectedDay(selectedDay + 1)}
                        className="rounded-xl bg-[#111827] text-[#FFCE00] px-3 py-1.5 text-xs font-black hover:opacity-90 cursor-pointer"
                      >
                        Làm tiếp Ngày {selectedDay + 1} →
                      </button>
                    )}
                  </div>
                  {selectedDaySubmissions.map((sub) => (
                    <div key={sub.id} className="space-y-1.5">
                      {historyAudioUrls[sub.id] ? (
                        <audio controls playsInline src={historyAudioUrls[sub.id]} className="w-full h-9" />
                      ) : (
                        <button
                          type="button"
                          disabled={loadingAudioId === sub.id}
                          onClick={() => void handleLoadPrivateAudio(sub.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-emerald-300 px-3 py-1.5 text-xs font-bold text-[#111827] hover:bg-emerald-100 cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 text-[#DD0000]" />
                          {loadingAudioId === sub.id
                            ? 'Đang tải audio...'
                            : `Nghe lại bản ghi âm Ngày ${sub.day_number} (${sub.duration_seconds}s)`}
                        </button>
                      )}
                      {sub.teacher_feedback && (
                        <p className="text-xs text-zinc-700 bg-white/80 rounded-xl px-3 py-2 border border-emerald-200">
                          <strong>Góp ý ({sub.reviewed_by || 'Giáo viên'}):</strong> {sub.teacher_feedback}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* 3. Mobile-First Submission Controls */}
              <div className="pt-1 space-y-3">
                {submittedToday && selectedDay === currentDay && selectedDaySubmissions.length === 0 && (
                  <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-xs sm:text-sm font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    Bạn đã hoàn thành thử thách hôm nay! Có thể ghi âm thêm nếu muốn luyện tiếp.
                  </div>
                )}

                {micError && (
                  <div role="alert" className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-semibold text-red-700">
                    {micError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {!recording ? (
                    <button
                      type="button"
                      onClick={() => void handleStartRecording()}
                      className="w-full py-3.5 px-4 rounded-2xl bg-gradient-to-r from-orange-500 to-red-500 hover:brightness-105 text-white font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]"
                    >
                      <Mic className="h-5 w-5" />
                      Ghi âm trực tiếp
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleStopRecording}
                      className="w-full py-3.5 px-4 rounded-2xl bg-zinc-900 text-[#FFCE00] font-black text-sm shadow-md flex items-center justify-center gap-2 cursor-pointer animate-pulse"
                    >
                      <Square className="h-4 w-4 fill-current" />
                      Dừng ({formatCountdown(recordSeconds).slice(3)})
                    </button>
                  )}

                  <label className="w-full py-3.5 px-4 rounded-2xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-800 font-bold text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99]">
                    <Upload className="h-4 w-4" />
                    Tải file (mp3, m4a, wav)
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".mp3,.m4a,.wav,.webm,audio/*"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {draftAudioDataUrl && (
                  <div className="rounded-2xl bg-zinc-50 border-2 border-orange-300 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-zinc-800 truncate">{draftSourceLabel}</span>
                      <button
                        type="button"
                        onClick={() => {
                          setDraftAudioDataUrl(null);
                          setDraftDurationSec(0);
                          setDraftSourceLabel('');
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-xs font-bold text-zinc-500 hover:text-red-600 inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Ghi lại
                      </button>
                    </div>
                    <audio controls playsInline src={draftAudioDataUrl} className="w-full h-10" />
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmitChallenge()}
                      className="w-full py-3.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm shadow-sm flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Send className="h-4 w-4" />
                      {submitting ? 'Đang gửi bài...' : 'Nộp bài & Nối dài Streak'}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. Monthly Streak Calendar (T2 - CN) */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-black text-[#111827]">
                Lịch Streak tháng {calendarData.month}/{calendarData.year}
              </h3>
              <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 bg-sky-50 border border-sky-200 rounded-full px-2.5 py-1">
                <Snowflake className="h-3.5 w-3.5" /> Còn {freezeTicketsLeft} vé/tuần
              </span>
            </div>

            <div className="grid grid-cols-7 gap-y-2 text-center text-[11px] font-black text-zinc-400 mb-2">
              <span>T2</span>
              <span>T3</span>
              <span>T4</span>
              <span>T5</span>
              <span>T6</span>
              <span>T7</span>
              <span>CN</span>
            </div>

            <div className="grid grid-cols-7 gap-y-2 text-center">
              {calendarData.cells.map((cell) => {
                if (!cell.dayNum) {
                  return <div key={cell.key} className="h-10" />;
                }
                const isSubmitted = cell.status === 'SUBMITTED';
                const isFrozen = cell.status === 'FROZEN';
                const isCalSelected = cell.dateKey && selectedCalendarDate === cell.dateKey;
                return (
                  <div key={cell.key} className="relative h-10 flex items-center justify-center">
                    {isSubmitted && cell.connectLeft && (
                      <div className="absolute left-0 right-1/2 h-8 bg-gradient-to-r from-orange-500 to-red-500 -z-0" />
                    )}
                    {isSubmitted && cell.connectRight && (
                      <div className="absolute left-1/2 right-0 h-8 bg-gradient-to-r from-orange-500 to-red-500 -z-0" />
                    )}
                    <button
                      type="button"
                      disabled={!isSubmitted && !isFrozen}
                      onClick={() => {
                        if (cell.dateKey && (isSubmitted || isFrozen)) {
                          setSelectedCalendarDate((prev) => (prev === cell.dateKey ? null : cell.dateKey || null));
                        }
                      }}
                      className={`relative z-10 h-8 w-8 rounded-full flex items-center justify-center text-xs font-black transition ${
                        isSubmitted
                          ? `bg-gradient-to-br from-orange-500 to-red-500 text-white shadow-xs cursor-pointer ${
                              isCalSelected ? 'ring-2 ring-offset-2 ring-[#111827]' : ''
                            }`
                          : isFrozen
                          ? `bg-sky-100 text-sky-600 border-2 border-sky-400 cursor-pointer ${
                              isCalSelected ? 'ring-2 ring-offset-2 ring-sky-600' : ''
                            }`
                          : cell.isToday
                          ? 'bg-amber-100 text-[#111827] border-2 border-orange-400'
                          : 'text-zinc-500'
                      }`}
                      title={
                        isSubmitted
                          ? 'Chạm để nghe lại bản ghi âm ngày này'
                          : isFrozen
                          ? 'Đã dùng Vé đóng băng (FROZEN)'
                          : undefined
                      }
                    >
                      {isFrozen ? <Snowflake className="h-4 w-4 text-sky-600" /> : cell.dayNum}
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="mt-4 pt-3 border-t border-zinc-100 flex flex-wrap items-center gap-4 text-[11px] font-semibold text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-3 w-3 rounded-full bg-gradient-to-r from-orange-500 to-red-500 inline-block" /> Đã nộp bài (chạm để nghe lại)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Snowflake className="h-3.5 w-3.5 text-sky-600" /> Vé đóng băng (tự giữ streak)
              </span>
            </div>

            {selectedCalendarDate && calendarSelectedSubmissions.length > 0 && (
              <div className="mt-4 rounded-2xl bg-zinc-50 border border-zinc-200 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#111827]">
                    Bài nộp ngày {selectedCalendarDate}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedCalendarDate(null)}
                    className="text-xs font-bold text-zinc-500 hover:text-zinc-800 cursor-pointer"
                  >
                    Đóng
                  </button>
                </div>
                {calendarSelectedSubmissions.map((sub) => (
                  <div key={sub.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 font-black">
                        Ngày {sub.day_number}
                      </span>
                      <span className="font-bold text-zinc-600">
                        {sub.status === 'FROZEN' ? 'Vé đóng băng ❄️' : `${sub.duration_seconds}s`}
                      </span>
                    </div>
                    {sub.status === 'SUBMITTED' && (
                      historyAudioUrls[sub.id] ? (
                        <audio controls playsInline src={historyAudioUrls[sub.id]} className="w-full h-9" />
                      ) : (
                        <button
                          type="button"
                          disabled={loadingAudioId === sub.id}
                          onClick={() => void handleLoadPrivateAudio(sub.id)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-zinc-300 px-3 py-1.5 text-xs font-bold text-[#111827] cursor-pointer"
                        >
                          <Play className="h-3.5 w-3.5 text-[#DD0000]" />
                          {loadingAudioId === sub.id ? 'Đang tải audio...' : 'Nghe lại bản ghi âm'}
                        </button>
                      )
                    )}
                    {sub.teacher_feedback && (
                      <p className="text-xs text-zinc-700 bg-amber-50 border border-amber-200 rounded-xl px-3 py-2">
                        <strong>Góp ý ({sub.reviewed_by || 'Giáo viên'}):</strong> {sub.teacher_feedback}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Badges Showcase (7, 14, 30 days) */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-5 shadow-sm">
            <h3 className="text-base font-black text-[#111827] mb-3 flex items-center gap-2">
              <Award className="h-5 w-5 text-orange-500" /> Huy hiệu cột mốc
            </h3>
            <div className="grid grid-cols-3 gap-2.5">
              {(['DAY_7', 'DAY_14', 'DAY_30'] as ChallengeBadgeCode[]).map((code) => {
                const meta = BADGE_META[code];
                const earned = earnedBadgeSet.has(code);
                return (
                  <div
                    key={code}
                    className={`rounded-2xl p-3 text-center border transition ${
                      earned
                        ? `bg-gradient-to-br ${meta.gradient} text-white border-transparent shadow-sm`
                        : 'bg-zinc-50 text-zinc-400 border-zinc-200 opacity-65 grayscale'
                    }`}
                  >
                    <div className="mx-auto h-10 w-10 rounded-full bg-white/25 flex items-center justify-center mb-1.5">
                      {earned ? <Trophy className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                    </div>
                    <p className="text-xs font-black leading-tight">{meta.days} Ngày</p>
                    <p className="text-[10px] font-semibold mt-0.5 opacity-90">{meta.subtitle}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6. Submission History & Teacher Feedback */}
          <div className="bg-white rounded-3xl border border-zinc-200 p-5 shadow-sm space-y-3">
            <h3 className="text-base font-black text-[#111827]">
              Lịch sử bài nộp &amp; Góp ý giáo viên ({submissions.length})
            </h3>
            {submissions.length === 0 ? (
              <p className="text-xs text-zinc-500 text-center py-6">
                Bạn chưa có bài nộp nào. Hãy bắt đầu Ngày 1 ngay hôm nay!
              </p>
            ) : (
              <div className="space-y-3">
                {submissions.map((sub) => (
                  <div key={sub.id} className="rounded-2xl bg-zinc-50 border border-zinc-200 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-[11px] font-black">
                          Ngày {sub.day_number}
                        </span>
                        <span className="text-xs font-bold text-zinc-600">{sub.submission_date}</span>
                      </div>
                      {sub.status === 'FROZEN' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-700 px-2.5 py-0.5 text-[11px] font-bold">
                          <Snowflake className="h-3 w-3" /> Đóng băng giữ streak
                        </span>
                      ) : (
                        <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold">
                          Đã nộp • {sub.duration_seconds}s
                        </span>
                      )}
                    </div>

                    {sub.status === 'SUBMITTED' && (
                      <div>
                        {historyAudioUrls[sub.id] ? (
                          <audio controls playsInline src={historyAudioUrls[sub.id]} className="w-full h-9" />
                        ) : (
                          <button
                            type="button"
                            disabled={loadingAudioId === sub.id}
                            onClick={() => void handleLoadPrivateAudio(sub.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-zinc-300 hover:border-[#111827] px-3 py-1.5 text-xs font-bold text-[#111827] cursor-pointer"
                          >
                            <Play className="h-3.5 w-3.5 text-[#DD0000]" />
                            {loadingAudioId === sub.id ? 'Đang tải audio...' : 'Nghe lại bản ghi âm'}
                          </button>
                        )}
                      </div>
                    )}

                    {sub.teacher_feedback ? (
                      <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-zinc-800">
                        <p className="font-extrabold text-[#111827] mb-0.5">
                          Góp ý từ {sub.reviewed_by || 'Giáo viên'}:
                        </p>
                        <p className="leading-relaxed">{sub.teacher_feedback}</p>
                      </div>
                    ) : (
                      sub.status === 'SUBMITTED' && (
                        <p className="text-[11px] text-zinc-400 italic">Đang chờ giáo viên nghe và góp ý...</p>
                      )
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* TAB "BẠN BÈ" (Leaderboard — NO audio access for others) */
        <div className="bg-white rounded-3xl border border-zinc-200 p-5 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-black text-[#111827]">Bảng xếp hạng Bạn bè</h2>
              <p className="text-xs text-zinc-500">
                Xếp hạng theo chuỗi Streak hiện tại (bản ghi âm của mỗi người luôn được bảo mật riêng tư).
              </p>
            </div>
            <Trophy className="h-6 w-6 text-amber-500 shrink-0" />
          </div>

          {loadingBoard ? (
            <p className="text-sm text-zinc-500 text-center py-8">Đang tải bảng xếp hạng...</p>
          ) : leaderboard.length === 0 ? (
            <p className="text-sm text-zinc-500 text-center py-8">Chưa có học viên nào tham gia thử thách.</p>
          ) : (
            <div className="space-y-2.5">
              {leaderboard.map((entry, idx) => {
                const isMe = entry.user_id === currentUserId;
                return (
                  <div
                    key={entry.user_id}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 ${
                      isMe ? 'bg-orange-50/90 border-orange-300' : 'bg-zinc-50 border-zinc-200'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`h-7 w-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-[#111827]'
                            : idx === 1
                            ? 'bg-zinc-300 text-[#111827]'
                            : idx === 2
                            ? 'bg-orange-300 text-[#111827]'
                            : 'bg-zinc-200 text-zinc-600'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <img
                        src={entry.avatar_url || '/avatars/avatar-1.svg'}
                        alt={entry.display_name}
                        className="h-10 w-10 rounded-full border border-white shadow-xs shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="font-extrabold text-sm text-zinc-900 truncate">
                          {entry.display_name} {isMe && <span className="text-orange-600">(Bạn)</span>}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 mt-0.5 text-[11px]">
                          {entry.submitted_today ? (
                            <span className="text-emerald-700 font-bold">Đã nộp hôm nay ✅</span>
                          ) : (
                            <span className="text-zinc-500 font-medium">Chưa nộp hôm nay</span>
                          )}
                          {entry.highest_badge && (
                            <span className="rounded-full bg-amber-100 text-amber-900 px-2 py-0.5 font-bold">
                              🏅 {BADGE_META[entry.highest_badge].days}d
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 rounded-full bg-white border border-orange-200 px-3 py-1.5 shrink-0">
                      <Flame className="h-4 w-4 text-orange-500 fill-orange-500" />
                      <span className="text-sm font-black text-zinc-900">{entry.current_streak}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
