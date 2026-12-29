import React, { useCallback, useEffect, useState } from 'react';
import {
  BookOpen,
  Download,
  Edit3,
  FileText,
  Flame,
  GraduationCap,
  LogOut,
  Pencil,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Volume2,
} from 'lucide-react';
import { DeutschLogo } from './DeutschLogo';
import { LanguageSwitcher } from './LanguageSwitcher';
import { RichTextEditor } from './RichTextEditor';
import { ChallengeManager } from './ChallengeManager';
import { auth } from '../lib/firebase';
import { useLanguage } from '../lib/i18n';
import type {
  AppView,
  Assignment,
  ClassRoom,
  LessonPlan,
  PronunciationSentence,
  Submission,
  UserProfile,
} from '../types';

interface TeacherDashboardProps {
  profile: UserProfile;
  classes: ClassRoom[];
  submissions: Submission[];
  assignments: Assignment[];
  onExamCreated?: () => void;
  onSwitchView: (view: AppView) => void;
  onSignOut: () => void;
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

interface DraftQuizQuestion {
  question: string;
  options: [string, string, string, string];
  correct: number;
  explanation: string;
}

const emptyQuizQuestion = (): DraftQuizQuestion => ({
  question: '',
  options: ['', '', '', ''],
  correct: 0,
  explanation: '',
});

export function TeacherDashboard({
  profile,
  classes,
  submissions,
  assignments,
  onExamCreated,
  onSwitchView,
  onSignOut,
  showToast,
}: TeacherDashboardProps) {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'grading' | 'create' | 'lessons' | 'pronunciation' | 'challenge30' | 'classes'>('grading');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'graded'>('all');
  const [scopeFilter, setScopeFilter] = useState<'mine' | 'all'>('all');
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score?: string; feedback?: string }>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);

  const [newAssign, setNewAssign] = useState({
    title: '',
    duration: '45 phút',
    deadline: '2027-01-10',
    type: 'Bài tập',
    classId: 'ALL',
    description: '',
  });
  const [quizMinutes, setQuizMinutes] = useState(15);
  const [quizQuestions, setQuizQuestions] = useState<DraftQuizQuestion[]>([emptyQuizQuestion()]);
  const [creatingAssign, setCreatingAssign] = useState(false);

  const [newClass, setNewClass] = useState({
    name: '',
    courseTitle: 'Tiếng Đức B1–B2 Du học nghề Đức (Ausbildung)',
    schedule: 'Thứ 2 - Thứ 4 - Thứ 6 • 19:00 - 21:00',
    location: '11 Nguyễn Thái Học, P. Tam Thắng, TP.HCM',
    mode: 'Trực tiếp',
    studentCount: 15,
  });
  const [creatingClass, setCreatingClass] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassRoom | null>(null);
  const [savingClassEdit, setSavingClassEdit] = useState(false);

  // Lesson plans state
  const [lessonPlans, setLessonPlans] = useState<LessonPlan[]>([]);
  const [loadingLessons, setLoadingLessons] = useState(false);
  const [editingLessonId, setEditingLessonId] = useState<string | null>(null);
  const [lessonForm, setLessonForm] = useState({
    title: '',
    classId: 'ALL',
    lessonDate: new Date().toISOString().slice(0, 10),
    objectives: '',
    content: '',
    homeworkNote: '',
    driveLink: '',
  });
  const [lessonAttachment, setLessonAttachment] = useState<{
    base64: string;
    name: string;
    mime: string;
  } | null>(null);
  const [savingLesson, setSavingLesson] = useState(false);

  const manageableClasses =
    profile.role === 'ADMIN' ? classes : classes.filter((c) => c.teacherId === profile.uid);

  const loadLessonPlans = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoadingLessons(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/teacher/lesson-plans', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setLessonPlans(data.lessonPlans || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingLessons(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'lessons') {
      void loadLessonPlans();
    }
  }, [tab, loadLessonPlans]);

  // AI Pronunciation Sentences state (de-DE)
  const [pronunciations, setPronunciations] = useState<PronunciationSentence[]>([]);
  const [loadingPron, setLoadingPron] = useState(false);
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

  const loadPronunciations = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoadingPron(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/pronunciation/sentences', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setPronunciations(data.sentences || []);
      }
    } catch {
      showToast('Không thể tải danh sách câu luyện phát âm.', 'warning');
    } finally {
      setLoadingPron(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (tab === 'pronunciation') {
      void loadPronunciations();
    }
  }, [tab, loadPronunciations]);

  const handleSavePronunciation = async (e: React.FormEvent) => {
    e.preventDefault();
    const user = auth.currentUser;
    if (!user || savingPron) return;
    setSavingPron(true);
    try {
      const token = await user.getIdToken();
      const url = editingPronId
        ? `/api/teacher/pronunciation/${encodeURIComponent(editingPronId)}`
        : '/api/teacher/pronunciation';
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
      const res = await fetch(`/api/teacher/pronunciation/${encodeURIComponent(id)}`, {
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

  const canGradeSubmission = (sub: Submission) => {
    if (profile.role === 'ADMIN') return true;
    if (!sub.assignmentId) return false;
    const assign = assignments.find((a) => a.id === sub.assignmentId);
    if (assign?.teacherId === profile.uid) return true;
    if (assign?.classId && assign.classId !== 'ALL') {
      const cls = classes.find((c) => c.id === assign.classId);
      if (cls?.teacherId === profile.uid) return true;
    }
    return false;
  };

  const pendingCount = submissions.filter((s) => s.status === 'pending').length;
  const visibleSubmissions = submissions.filter((s) => {
    const statusOk = statusFilter === 'all' ? true : s.status === statusFilter;
    const scopeOk = scopeFilter === 'all' ? true : canGradeSubmission(s);
    return statusOk && scopeOk;
  });

  const handleLoadAudio = async (subId: string) => {
    if (audioUrls[subId] || loadingAudioId === subId) return;
    const user = auth.currentUser;
    if (!user) return;
    setLoadingAudioId(subId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/submissions/${encodeURIComponent(subId)}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải bản ghi âm.', 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrls((prev) => ({ ...prev, [subId]: url }));
    } catch {
      showToast('Lỗi kết nối khi tải bản ghi âm.', 'warning');
    } finally {
      setLoadingAudioId(null);
    }
  };

  const handleSaveGrade = async (sub: Submission) => {
    if (!canGradeSubmission(sub)) {
      showToast('Chỉ giáo viên phụ trách bài tập mới được chấm bài này.', 'warning');
      return;
    }
    const draft = gradeDrafts[sub.id] || {};
    const scoreStr = (draft.score || '').trim();
    const numeric = Number(scoreStr);
    if (!scoreStr || Number.isNaN(numeric) || numeric < 0 || numeric > 10) {
      showToast('Vui lòng nhập điểm hợp lệ từ 0 đến 10 trước khi lưu!', 'warning');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;

    setSavingId(sub.id);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/submissions/${encodeURIComponent(sub.id)}/grade`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          score: numeric,
          feedback: (draft.feedback || 'Sehr gut! Đã hoàn thành tốt bài làm.').trim().slice(0, 2000),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu điểm lúc này.', 'warning');
        return;
      }
      showToast(`Đã lưu điểm (${data.score ?? scoreStr}/10) và gửi nhận xét cho ${sub.studentName}!`);
    } catch {
      showToast('Lỗi kết nối khi lưu điểm.', 'warning');
    } finally {
      setSavingId(null);
    }
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAssign.title.trim() || creatingAssign) return;
    const user = auth.currentUser;
    if (!user) return;

    setCreatingAssign(true);
    try {
      const token = await user.getIdToken();
      if (newAssign.type === 'Đề thi trắc nghiệm') {
        const res = await fetch('/api/teacher/exams', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            title: newAssign.title.trim().slice(0, 200),
            description: newAssign.description.trim().slice(0, 600),
            durationMinutes: quizMinutes,
            classId: newAssign.classId,
            questions: quizQuestions,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          showToast(data.error || 'Không thể xuất bản đề thi trắc nghiệm.', 'warning');
          return;
        }
        setNewAssign({
          title: '',
          duration: '45 phút',
          deadline: '2027-01-10',
          type: 'Đề thi trắc nghiệm',
          classId: 'ALL',
          description: '',
        });
        setQuizQuestions([emptyQuizQuestion()]);
        onExamCreated?.();
        showToast('Đã xuất bản đề thi trắc nghiệm Tiếng Đức sang mục Kỳ thi trực tuyến của học viên!');
        return;
      }

      if (!newAssign.deadline) {
        showToast('Vui lòng chọn hạn nộp.', 'warning');
        return;
      }

      const res = await fetch('/api/teacher/assignments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newAssign.title.trim().slice(0, 200),
          type: newAssign.type,
          duration: newAssign.duration.trim().slice(0, 60) || '45 phút',
          deadline: newAssign.deadline,
          classId: newAssign.classId,
          description: newAssign.description.trim().slice(0, 1500),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể xuất bản bài tập.', 'warning');
        return;
      }
      setNewAssign({
        title: '',
        duration: '45 phút',
        deadline: '2027-01-10',
        type: 'Bài tập',
        classId: 'ALL',
        description: '',
      });
      showToast('Đã xuất bản bài tập mới tới học viên!');
    } catch {
      showToast('Lỗi kết nối khi tạo bài tập.', 'warning');
    } finally {
      setCreatingAssign(false);
    }
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClass.name.trim() || creatingClass) return;
    const user = auth.currentUser;
    if (!user) return;

    setCreatingClass(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/teacher/classes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: newClass.name.trim().slice(0, 140),
          courseTitle: newClass.courseTitle.trim().slice(0, 160),
          schedule: newClass.schedule.trim().slice(0, 160),
          location: newClass.location.trim().slice(0, 200),
          mode: newClass.mode,
          studentCount: Number(newClass.studentCount) || 12,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể tạo lớp học.', 'warning');
        return;
      }
      setNewClass({ ...newClass, name: '' });
      showToast('Đã thêm lớp học mới vào hệ thống!');
    } catch {
      showToast('Lỗi kết nối khi tạo lớp học.', 'warning');
    } finally {
      setCreatingClass(false);
    }
  };

  const handleSaveClassEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClass || savingClassEdit) return;
    const user = auth.currentUser;
    if (!user) return;

    setSavingClassEdit(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/classes/${encodeURIComponent(editingClass.id)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: editingClass.name,
          courseTitle: editingClass.courseTitle,
          schedule: editingClass.schedule,
          location: editingClass.location,
          mode: editingClass.mode,
          studentCount: Number(editingClass.studentCount),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật lớp học.', 'warning');
        return;
      }
      setEditingClass(null);
      showToast('Đã cập nhật thông tin & sĩ số lớp học!');
    } catch {
      showToast('Lỗi kết nối khi cập nhật lớp học.', 'warning');
    } finally {
      setSavingClassEdit(false);
    }
  };

  const handlePickLessonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ];
    if (!allowed.includes(file.type) && !/\.(pdf|doc|docx)$/i.test(file.name)) {
      showToast('Chỉ hỗ trợ tệp Word (.doc, .docx) hoặc PDF (.pdf).', 'warning');
      return;
    }
    if (file.size > 650 * 1024) {
      showToast('Tệp vượt quá 650KB. Với giáo án nặng hơn, thầy/cô tải lên Google Drive rồi dán link nhé.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : '';
      if (base64) {
        setLessonAttachment({
          base64,
          name: file.name,
          mime: file.type || (file.name.endsWith('.pdf') ? 'application/pdf' : 'application/msword'),
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleDownloadLessonFile = async (lp: LessonPlan) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/lesson-plans/${encodeURIComponent(lp.id)}/file`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải tệp bài giảng.', 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = lp.attachmentName || 'bai-giang.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      showToast('Lỗi kết nối khi tải tệp bài giảng.', 'warning');
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    const plainText = lessonForm.content.replace(/<[^>]+>/g, '').trim();
    if (!lessonForm.title.trim() || !plainText || savingLesson) {
      if (!plainText) showToast('Vui lòng nhập nội dung chi tiết giáo án.', 'warning');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;

    setSavingLesson(true);
    try {
      const token = await user.getIdToken();
      const url = editingLessonId
        ? `/api/teacher/lesson-plans/${encodeURIComponent(editingLessonId)}`
        : '/api/teacher/lesson-plans';
      const method = editingLessonId ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...lessonForm,
          ...(lessonAttachment
            ? {
                attachmentBase64: lessonAttachment.base64,
                attachmentName: lessonAttachment.name,
                attachmentMime: lessonAttachment.mime,
              }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu giáo án.', 'warning');
        return;
      }
      if (editingLessonId) {
        setLessonPlans((prev) => prev.map((lp) => (lp.id === editingLessonId ? data : lp)));
        showToast('Đã cập nhật giáo án!');
      } else {
        setLessonPlans((prev) => [data, ...prev]);
        showToast('Đã lưu giáo án mới!');
      }
      setEditingLessonId(null);
      setLessonAttachment(null);
      setLessonForm({
        title: '',
        classId: 'ALL',
        lessonDate: new Date().toISOString().slice(0, 10),
        objectives: '',
        content: '',
        homeworkNote: '',
        driveLink: '',
      });
    } catch {
      showToast('Lỗi kết nối khi lưu giáo án.', 'warning');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleDeleteLesson = async (id: string) => {
    const user = auth.currentUser;
    if (!user) return;
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/teacher/lesson-plans/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setLessonPlans((prev) => prev.filter((lp) => lp.id !== id));
        showToast('Đã xóa giáo án.');
      }
    } catch {
      showToast('Không thể xóa giáo án lúc này.', 'warning');
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-zinc-100">
      <aside className="w-full md:w-64 bg-[#18181B] text-white flex flex-col shrink-0">
        <div className="h-1 w-full de-flag-bar" />
        <div className="p-5 border-b border-zinc-800 space-y-3">
          <div className="flex items-center gap-2.5">
            <DeutschLogo variant="dark" className="h-9 w-9 rounded-xl shrink-0" />
            <div className="min-w-0">
              <span className="font-extrabold text-base leading-none block">
                Deutsch <span className="text-[#FFCE00]">Teacher</span>
              </span>
              <p className="text-[11px] text-zinc-400 mt-0.5 truncate">{profile.displayName}</p>
            </div>
          </div>
          <LanguageSwitcher variant="dark" compact />
        </div>

        <nav className="p-3 space-y-1 flex-1">
          <button
            type="button"
            onClick={() => setTab('grading')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'grading' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <span className="flex items-center gap-3">
              <Edit3 className={`h-4 w-4 ${tab === 'grading' ? 'text-[#FFCE00]' : ''}`} /> {t('Chấm bài', 'Bewerten')}
            </span>
            {pendingCount > 0 && (
              <span className="rounded-full bg-[#FFCE00] text-[#111827] px-2 py-0.5 text-xs font-extrabold">
                {pendingCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('create')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'create' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Plus className={`h-4 w-4 ${tab === 'create' ? 'text-[#FFCE00]' : ''}`} />{' '}
            {t('Soạn bài & Tổ chức thi', 'Aufgaben & Tests')}
          </button>
          <button
            type="button"
            onClick={() => setTab('lessons')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'lessons' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <FileText className={`h-4 w-4 ${tab === 'lessons' ? 'text-[#FFCE00]' : ''}`} />{' '}
            {t('Soạn giáo án', 'Unterrichtsplanung')}
          </button>
          <button
            type="button"
            onClick={() => setTab('pronunciation')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'pronunciation' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Sparkles className={`h-4 w-4 ${tab === 'pronunciation' ? 'text-[#FFCE00]' : ''}`} />{' '}
            {t('Luyện phát âm AI (de-DE)', 'KI-Aussprache (de-DE)')}
          </button>
          <button
            type="button"
            onClick={() => setTab('challenge30')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'challenge30' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Flame className={`h-4 w-4 ${tab === 'challenge30' ? 'text-[#FFCE00]' : ''}`} />{' '}
            {t('Thử thách nói 30 ngày', '30-Tage Sprech-Challenge')}
          </button>
          <button
            type="button"
            onClick={() => setTab('classes')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition cursor-pointer ${
              tab === 'classes' ? 'bg-[#DD0000] text-white' : 'text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            <Users className={`h-4 w-4 ${tab === 'classes' ? 'text-[#FFCE00]' : ''}`} />{' '}
            {t('Quản lý lớp học', 'Kurse verwalten')}
          </button>
        </nav>

        <div className="p-3 border-t border-zinc-800 space-y-1.5">
          <button
            type="button"
            onClick={() => onSwitchView('lms-student')}
            className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-zinc-300 hover:bg-zinc-800 transition cursor-pointer"
          >
            <GraduationCap className="h-4 w-4" /> {t('Xem giao diện Học viên', 'Lernenden-Ansicht')}
          </button>
          {profile.role === 'ADMIN' && (
            <button
              type="button"
              onClick={() => onSwitchView('lms-admin')}
              className="w-full flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold text-[#FFCE00] hover:bg-zinc-800 transition cursor-pointer"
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
            <LogOut className="h-4 w-4" /> {t('Đăng xuất', 'Abmelden')}
          </button>
        </div>
      </aside>

      <main className="flex-1 p-5 sm:p-8 overflow-y-auto">
        {tab === 'grading' && (
          <div className="max-w-4xl mx-auto space-y-5 animate-de-fade">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-[#111827]">
                  {t('Chấm bài Tự luận (Schreiben) & Nói (Sprechen)', 'Schreiben & Sprechen bewerten')}
                </h1>
                <p className="text-sm text-zinc-500">
                  {t('Hiện có', 'Aktuell')} <strong>{pendingCount}</strong>{' '}
                  {t('bài nộp đang chờ chấm điểm.', 'offene Abgaben.')}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full p-1">
                  {[
                    { id: 'mine', label: t('Lớp tôi phụ trách', 'Meine Kurse') },
                    { id: 'all', label: t('Mọi lớp', 'Alle Kurse') },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setScopeFilter(sc.id as typeof scopeFilter)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        scopeFilter === sc.id
                          ? 'bg-[#DD0000] text-white'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="h-5 w-px bg-zinc-300 hidden sm:block" />
                <div className="flex items-center gap-1.5 bg-white border border-zinc-200 rounded-full p-1">
                  {[
                    { id: 'all', label: t('Tất cả', 'Alle') },
                    { id: 'pending', label: `${t('Chờ chấm', 'Offen')} (${pendingCount})` },
                    { id: 'graded', label: t('Đã chấm', 'Bewertet') },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id as typeof statusFilter)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition cursor-pointer ${
                        statusFilter === f.id
                          ? 'bg-[#111827] text-[#FFCE00]'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {visibleSubmissions.map((sub) => {
                const isAllowedToGrade = canGradeSubmission(sub);
                return (
                  <div key={sub.id} className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="font-bold text-zinc-900 text-lg">{sub.studentName}</h3>
                        <p className="text-sm text-[#DD0000] font-semibold">{sub.assignmentTitle}</p>
                        <p className="text-xs text-zinc-400 mt-0.5">
                          {t('Nộp lúc', 'Eingereicht')}: {new Date(sub.submittedAt).toLocaleString('vi-VN')}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          sub.status === 'graded'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {sub.status === 'graded' ? `${t('Đã chấm', 'Bewertet')} (${sub.score}/10)` : t('Chờ chấm', 'Offen')}
                      </span>
                    </div>

                    <div className="bg-zinc-50 rounded-xl p-4 text-sm text-zinc-700 border border-zinc-200 leading-relaxed whitespace-pre-line">
                      „{sub.content}“
                    </div>

                    {sub.hasAudio && (
                      <div className="flex flex-wrap items-center gap-3 bg-amber-50/70 border border-amber-200 rounded-xl p-3">
                        <Volume2 className="h-4 w-4 text-[#DD0000] shrink-0" />
                        {audioUrls[sub.id] ? (
                          <audio controls src={audioUrls[sub.id]} className="h-9 max-w-sm" />
                        ) : (
                          <button
                            type="button"
                            disabled={loadingAudioId === sub.id}
                            onClick={() => void handleLoadAudio(sub.id)}
                            className="rounded-lg bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold px-3.5 py-1.5 text-xs cursor-pointer"
                          >
                            {loadingAudioId === sub.id
                              ? t('Đang tải bản ghi...', 'Wird geladen...')
                              : `${t('Nghe bản ghi Sprechen', 'Sprechen-Audio anhören')} (${sub.audioDurationSec || 0}s)`}
                          </button>
                        )}
                      </div>
                    )}

                    {sub.status === 'pending' ? (
                      <div className="space-y-2 pt-2">
                        <div className="grid sm:grid-cols-4 gap-3">
                          <input
                            type="number"
                            min="0"
                            max="10"
                            step="0.5"
                            disabled={!isAllowedToGrade}
                            placeholder={t('Điểm (0-10)', 'Note (0-10)')}
                            value={gradeDrafts[sub.id]?.score || ''}
                            onChange={(e) =>
                              setGradeDrafts({
                                ...gradeDrafts,
                                [sub.id]: { ...gradeDrafts[sub.id], score: e.target.value },
                              })
                            }
                            className="rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-[#DD0000] disabled:bg-zinc-100"
                          />
                          <input
                            type="text"
                            disabled={!isAllowedToGrade}
                            placeholder={t('Nhập nhận xét chi tiết cho học viên...', 'Detailliertes Feedback eingeben...')}
                            value={gradeDrafts[sub.id]?.feedback || ''}
                            onChange={(e) =>
                              setGradeDrafts({
                                ...gradeDrafts,
                                [sub.id]: { ...gradeDrafts[sub.id], feedback: e.target.value },
                              })
                            }
                            className="sm:col-span-2 rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none focus:border-[#DD0000] disabled:bg-zinc-100"
                          />
                          <button
                            type="button"
                            disabled={!isAllowedToGrade || savingId === sub.id}
                            onClick={() => void handleSaveGrade(sub)}
                            className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-50 text-white font-bold py-2 text-sm transition cursor-pointer"
                          >
                            {savingId === sub.id ? t('Đang lưu...', 'Speichern...') : t('Lưu điểm', 'Note speichern')}
                          </button>
                        </div>
                        {!isAllowedToGrade && (
                          <p className="text-xs text-amber-800 font-medium">
                            {t(
                              'Chỉ giáo viên phụ trách bài tập mới được chấm bài nộp này.',
                              'Nur die zuständige Lehrkraft oder Admins können diese Abgabe bewerten.'
                            )}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm text-zinc-600 bg-emerald-50/70 border border-emerald-200 rounded-xl p-3.5">
                        <strong className="text-emerald-800">{t('Nhận xét đã gửi:', 'Gesendetes Feedback:')}</strong>{' '}
                        {sub.feedback}
                        {sub.gradedBy && (
                          <span className="block text-xs text-zinc-400 mt-1">
                            {t('GV chấm:', 'Bewertet von:')} {sub.gradedBy}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
              {visibleSubmissions.length === 0 && (
                <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
                  {t('Không có bài nộp nào trong mục này.', 'Keine Abgaben in dieser Kategorie.')}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'create' && (
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-xl font-extrabold text-[#111827] mb-4">
                {t('Tạo bài tập / Đề thi Tiếng Đức mới', 'Neue Deutsch-Aufgabe / Prüfung erstellen')}
              </h2>
              <form onSubmit={handleCreateAssignment} className="space-y-4">
                <div>
                  <label htmlFor="assign-title" className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Tiêu đề bài tập / đề thi *', 'Titel *')}
                  </label>
                  <input
                    id="assign-title"
                    type="text"
                    required
                    maxLength={200}
                    placeholder="VD: Goethe B1 Schreiben — E-Mail über deine Ausbildung"
                    value={newAssign.title}
                    onChange={(e) => setNewAssign({ ...newAssign, title: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>

                <div>
                  <label htmlFor="assign-class" className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Áp dụng cho lớp học *', 'Für Kurs *')}
                  </label>
                  <select
                    id="assign-class"
                    value={newAssign.classId}
                    onChange={(e) => setNewAssign({ ...newAssign, classId: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm bg-white outline-none"
                  >
                    <option value="ALL">{t('Tất cả các lớp (Chung)', 'Alle Kurse')}</option>
                    {manageableClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} — {cls.courseTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="assign-type" className="block text-xs font-bold text-zinc-700 mb-1">
                      {t('Hình thức bài', 'Aufgabentyp')}
                    </label>
                    <select
                      id="assign-type"
                      value={newAssign.type}
                      onChange={(e) => setNewAssign({ ...newAssign, type: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm bg-white outline-none"
                    >
                      <option value="Bài tập">Bài tập (Übung)</option>
                      <option value="Tự luận">Tự luận (Schreiben)</option>
                      <option value="Thực hành">Thực hành (Sprechen 2p)</option>
                      <option value="Đề thi trắc nghiệm">Đề thi trắc nghiệm (A/B/C/D)</option>
                    </select>
                  </div>
                  {newAssign.type === 'Đề thi trắc nghiệm' ? (
                    <div>
                      <label htmlFor="quiz-minutes" className="block text-xs font-bold text-zinc-700 mb-1">
                        {t('Thời gian làm bài (phút)', 'Prüfungsdauer (Min.)')}
                      </label>
                      <input
                        id="quiz-minutes"
                        type="number"
                        min={1}
                        max={180}
                        value={quizMinutes}
                        onChange={(e) => setQuizMinutes(Math.max(1, Number(e.target.value) || 15))}
                        className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm outline-none"
                      />
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="assign-duration" className="block text-xs font-bold text-zinc-700 mb-1">
                        {t('Thời lượng gợi ý', 'Empfohlene Dauer')}
                      </label>
                      <input
                        id="assign-duration"
                        type="text"
                        value={newAssign.duration}
                        onChange={(e) => setNewAssign({ ...newAssign, duration: e.target.value })}
                        className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm outline-none"
                      />
                    </div>
                  )}
                </div>

                {newAssign.type !== 'Đề thi trắc nghiệm' && (
                  <div>
                    <label htmlFor="assign-deadline" className="block text-xs font-bold text-zinc-700 mb-1">
                      {t('Hạn nộp *', 'Abgabefrist *')}
                    </label>
                    <input
                      id="assign-deadline"
                      type="date"
                      required
                      value={newAssign.deadline}
                      onChange={(e) => setNewAssign({ ...newAssign, deadline: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="assign-desc" className="block text-xs font-bold text-zinc-700 mb-1">
                    {newAssign.type === 'Đề thi trắc nghiệm'
                      ? t('Mô tả ngắn về đề thi', 'Kurzbeschreibung der Prüfung')
                      : t('Nội dung đề bài / Hướng dẫn chi tiết', 'Aufgabenstellung / Hinweise')}
                  </label>
                  <textarea
                    id="assign-desc"
                    rows={3}
                    maxLength={1500}
                    placeholder="Nhập đề bài hoặc hướng dẫn chi tiết cho học viên..."
                    value={newAssign.description}
                    onChange={(e) => setNewAssign({ ...newAssign, description: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>

                {newAssign.type === 'Đề thi trắc nghiệm' && (
                  <div className="space-y-3 border-t border-zinc-200 pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase text-[#DD0000]">
                        {t('Soạn câu hỏi trắc nghiệm', 'Multiple-Choice-Fragen')} ({quizQuestions.length})
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuizQuestions((prev) => [...prev, emptyQuizQuestion()])}
                        className="text-xs font-bold text-[#111827] hover:underline cursor-pointer"
                      >
                        + {t('Thêm câu hỏi', 'Frage hinzufügen')}
                      </button>
                    </div>
                    <div className="space-y-3 max-h-[380px] overflow-y-auto pr-1">
                      {quizQuestions.map((q, qIdx) => (
                        <div key={qIdx} className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-zinc-700">Câu {qIdx + 1} *</span>
                            {quizQuestions.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setQuizQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))}
                                className="text-xs text-red-600 font-semibold hover:underline cursor-pointer"
                              >
                                {t('Xóa', 'Löschen')}
                              </button>
                            )}
                          </div>
                          <input
                            type="text"
                            required
                            placeholder="Nhập nội dung câu hỏi tiếng Đức..."
                            value={q.question}
                            onChange={(e) => {
                              const next = [...quizQuestions];
                              next[qIdx] = { ...next[qIdx], question: e.target.value };
                              setQuizQuestions(next);
                            }}
                            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-xs bg-white outline-none"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            {q.options.map((opt, oIdx) => (
                              <div key={oIdx} className="flex items-center gap-1.5">
                                <input
                                  type="radio"
                                  name={`correct-${qIdx}`}
                                  checked={q.correct === oIdx}
                                  onChange={() => {
                                    const next = [...quizQuestions];
                                    next[qIdx] = { ...next[qIdx], correct: oIdx };
                                    setQuizQuestions(next);
                                  }}
                                  title="Chọn đáp án đúng"
                                  className="cursor-pointer"
                                />
                                <input
                                  type="text"
                                  required
                                  placeholder={`Đáp án ${String.fromCharCode(65 + oIdx)}`}
                                  value={opt}
                                  onChange={(e) => {
                                    const next = [...quizQuestions];
                                    const opts = [...next[qIdx].options] as [string, string, string, string];
                                    opts[oIdx] = e.target.value;
                                    next[qIdx] = { ...next[qIdx], options: opts };
                                    setQuizQuestions(next);
                                  }}
                                  className="w-full rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs bg-white outline-none"
                                />
                              </div>
                            ))}
                          </div>
                          <input
                            type="text"
                            placeholder="Giải thích đáp án đúng (hiển thị sau khi nộp bài)..."
                            value={q.explanation}
                            onChange={(e) => {
                              const next = [...quizQuestions];
                              next[qIdx] = { ...next[qIdx], explanation: e.target.value };
                              setQuizQuestions(next);
                            }}
                            className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs bg-white outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={creatingAssign}
                  className="w-full rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-3 text-sm transition cursor-pointer"
                >
                  {creatingAssign
                    ? t('Đang xuất bản...', 'Wird veröffentlicht...')
                    : newAssign.type === 'Đề thi trắc nghiệm'
                    ? t('+ Xuất bản Đề thi trắc nghiệm', '+ Online-Prüfung veröffentlichen')
                    : t('+ Xuất bản bài tập', '+ Aufgabe veröffentlichen')}
                </button>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-bold text-[#111827] mb-4">
                {t('Danh sách bài tập đã xuất bản', 'Veröffentlichte Aufgaben')} ({assignments.length})
              </h2>
              <div className="space-y-3 max-h-[620px] overflow-y-auto pr-1">
                {assignments.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold uppercase text-[#DD0000]">{a.type}</span>
                      <span className="text-[11px] font-semibold bg-[#111827] text-[#FFCE00] px-2 py-0.5 rounded-full">
                        {a.className || 'Tất cả các lớp'}
                      </span>
                    </div>
                    <p className="font-bold text-zinc-900 text-sm mt-1">{a.title}</p>
                    <p className="text-xs text-zinc-500 mt-1">
                      {a.duration} • Hạn: {a.deadline} • GV: {a.teacherName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {tab === 'lessons' && (
          <div className="max-w-6xl mx-auto grid lg:grid-cols-2 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-xl font-extrabold text-[#111827] mb-1">
                {editingLessonId
                  ? t('Chỉnh sửa giáo án', 'Unterrichtsplan bearbeiten')
                  : t('Soạn giáo án giảng dạy Tiếng Đức mới', 'Neuen Unterrichtsplan erstellen')}
              </h2>
              <p className="text-xs text-zinc-500 mb-4">
                {t(
                  'Soạn bài trực tiếp trên trình soạn thảo, đính kèm tệp Word/PDF (≤ 650KB) hoặc gắn link Google Drive.',
                  'Erstellen Sie strukturierte Unterrichtspläne mit Word/PDF-Anhang (≤ 650KB) oder Google Drive-Link.'
                )}
              </p>
              <form onSubmit={handleSaveLesson} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Tiêu đề bài giảng / Lektion *', 'Titel / Lektion *')}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={200}
                    placeholder="VD: Lektion 5 — Goethe B1 Sprechen & Wortschatz Beruf"
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm({ ...lessonForm, title: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">{t('Lớp giảng dạy', 'Kurs')}</label>
                    <select
                      value={lessonForm.classId}
                      onChange={(e) => setLessonForm({ ...lessonForm, classId: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm bg-white outline-none"
                    >
                      <option value="ALL">Chung nhiều lớp</option>
                      {manageableClasses.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          {cls.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">{t('Ngày giảng dạy', 'Datum')}</label>
                    <input
                      type="date"
                      value={lessonForm.lessonDate}
                      onChange={(e) => setLessonForm({ ...lessonForm, lessonDate: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">{t('Mục tiêu buổi học', 'Lernziele')}</label>
                  <input
                    type="text"
                    maxLength={1000}
                    placeholder="Học viên đạt được kỹ năng / ngữ pháp tiếng Đức nào sau buổi học..."
                    value={lessonForm.objectives}
                    onChange={(e) => setLessonForm({ ...lessonForm, objectives: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Nội dung chi tiết giáo án *', 'Inhalt des Unterrichtsplans *')}
                  </label>
                  <RichTextEditor
                    value={lessonForm.content}
                    onChange={(html) => setLessonForm((prev) => ({ ...prev, content: html }))}
                    placeholder="1. Aufwärmen (10p)... 2. Grammatik & Wortschatz (30p)... 3. Sprechen/Schreiben (40p)..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">
                    {t('Dặn dò / Bài tập về nhà', 'Hausaufgaben / Hinweise')}
                  </label>
                  <input
                    type="text"
                    maxLength={1000}
                    placeholder="Nhắc học viên làm bài trên LMS..."
                    value={lessonForm.homeworkNote}
                    onChange={(e) => setLessonForm({ ...lessonForm, homeworkNote: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2 text-sm outline-none"
                  />
                </div>
                <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-zinc-700">
                      {t('Đính kèm bài giảng (Word / PDF ≤ 650KB)', 'Material anhängen (Word / PDF ≤ 650KB)')}
                    </span>
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#111827] hover:bg-zinc-800 text-[#FFCE00] font-bold px-3 py-1.5 text-xs cursor-pointer">
                      <Upload className="h-3.5 w-3.5" /> {t('Chọn tệp Word / PDF', 'Word / PDF wählen')}
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        onChange={handlePickLessonFile}
                        className="hidden"
                      />
                    </label>
                  </div>
                  {lessonAttachment && (
                    <div className="flex items-center justify-between text-xs bg-amber-50 border border-amber-200 text-amber-900 px-3 py-1.5 rounded-lg">
                      <span className="truncate font-semibold">Đã chọn: {lessonAttachment.name}</span>
                      <button
                        type="button"
                        onClick={() => setLessonAttachment(null)}
                        className="text-red-600 font-bold ml-2 cursor-pointer"
                      >
                        Bỏ
                      </button>
                    </div>
                  )}
                  <div>
                    <input
                      type="url"
                      maxLength={500}
                      placeholder="Hoặc dán link Google Drive (nếu tệp slide/PDF nặng hơn 650KB)..."
                      value={lessonForm.driveLink}
                      onChange={(e) => setLessonForm({ ...lessonForm, driveLink: e.target.value })}
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs outline-none"
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingLesson}
                    className="flex-1 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                  >
                    {savingLesson
                      ? t('Đang lưu...', 'Speichern...')
                      : editingLessonId
                      ? t('Cập nhật giáo án', 'Aktualisieren')
                      : t('Lưu giáo án', 'Unterrichtsplan speichern')}
                  </button>
                  {editingLessonId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingLessonId(null);
                        setLessonAttachment(null);
                        setLessonForm({
                          title: '',
                          classId: 'ALL',
                          lessonDate: new Date().toISOString().slice(0, 10),
                          objectives: '',
                          content: '',
                          homeworkNote: '',
                          driveLink: '',
                        });
                      }}
                      className="rounded-xl border border-zinc-300 px-4 py-2.5 text-sm font-semibold text-zinc-600 cursor-pointer"
                    >
                      {t('Hủy sửa', 'Abbrechen')}
                    </button>
                  )}
                </div>
              </form>
            </div>

            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">
                {t('Kho giáo án của tôi', 'Meine Unterrichtspläne')} ({lessonPlans.length})
              </h2>
              {loadingLessons ? (
                <p className="text-sm text-zinc-500">Đang tải giáo án...</p>
              ) : (
                <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
                  {lessonPlans.map((lp) => (
                    <div key={lp.id} className="p-4 rounded-xl bg-zinc-50 border border-zinc-200 space-y-2">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-bold bg-[#111827] text-[#FFCE00] px-2 py-0.5 rounded-full">
                              {lp.className || 'Chung'}
                            </span>
                            <span className="text-xs text-zinc-500">Ngày dạy: {lp.lessonDate}</span>
                          </div>
                          <h3 className="font-bold text-zinc-900 mt-1">{lp.title}</h3>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingLessonId(lp.id);
                              setLessonAttachment(null);
                              setLessonForm({
                                title: lp.title,
                                classId: lp.classId || 'ALL',
                                lessonDate: lp.lessonDate || new Date().toISOString().slice(0, 10),
                                objectives: lp.objectives || '',
                                content: lp.content || '',
                                homeworkNote: lp.homeworkNote || '',
                                driveLink: lp.driveLink || '',
                              });
                            }}
                            className="text-xs font-bold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" /> {t('Sửa', 'Bearbeiten')}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteLesson(lp.id)}
                            className="text-xs font-bold text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" /> {t('Xóa', 'Löschen')}
                          </button>
                        </div>
                      </div>
                      {lp.objectives && <p className="text-xs text-[#B91C1C] font-medium">Mục tiêu: {lp.objectives}</p>}
                      <div
                        className="text-xs text-zinc-700 bg-white p-3 rounded-lg border border-zinc-200 prose prose-sm max-w-none"
                        dangerouslySetInnerHTML={{ __html: lp.content }}
                      />
                      {(lp.attachmentName || lp.driveLink) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          {lp.attachmentName && (
                            <button
                              type="button"
                              onClick={() => void handleDownloadLessonFile(lp)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-[#FFCE00] font-bold px-3 py-1.5 text-xs cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" /> Tải tệp: {lp.attachmentName}
                            </button>
                          )}
                          {lp.driveLink && (
                            <a
                              href={lp.driveLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-lg bg-red-50 hover:bg-red-100 text-[#DD0000] font-bold px-3 py-1.5 text-xs border border-red-200"
                            >
                              Mở file Drive
                            </a>
                          )}
                        </div>
                      )}
                      {lp.homeworkNote && <p className="text-xs text-zinc-500">Dặn dò: {lp.homeworkNote}</p>}
                    </div>
                  ))}
                  {lessonPlans.length === 0 && (
                    <p className="text-sm text-zinc-400">
                      Chưa có giáo án nào. Thầy/cô hãy soạn giáo án Tiếng Đức đầu tiên bên trái!
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'classes' && (
          <div className="max-w-5xl mx-auto space-y-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h1 className="text-2xl font-extrabold text-[#111827] mb-4">
                {t('Danh sách lớp phụ trách', 'Verwaltete Deutsch-Kurse')}
              </h1>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {classes.map((cls) => {
                  const canEdit = profile.role === 'ADMIN' || cls.teacherId === profile.uid;
                  return (
                    <div
                      key={cls.id}
                      className="p-5 rounded-xl border border-zinc-200 bg-zinc-50 space-y-1.5 flex flex-col justify-between"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-block text-[11px] font-bold uppercase text-[#DD0000]">
                            {cls.mode}
                          </span>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setEditingClass({ ...cls })}
                              className="inline-flex items-center gap-1 text-xs font-bold text-[#111827] hover:underline cursor-pointer"
                            >
                              <Pencil className="h-3 w-3" /> {t('Sửa', 'Bearbeiten')}
                            </button>
                          )}
                        </div>
                        <h3 className="font-bold text-[#111827]">{cls.name}</h3>
                        <p className="text-xs font-semibold text-zinc-700">{cls.courseTitle}</p>
                        <p className="text-xs text-zinc-500">{cls.schedule}</p>
                        <p className="text-xs text-zinc-500">{cls.location}</p>
                      </div>
                      <p className="text-xs font-bold text-zinc-700 pt-2 border-t border-zinc-200">
                        {t('Sĩ số', 'Teilnehmer')}: {cls.studentCount} {t('học viên', 'Lernende')}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {editingClass && (
              <div className="bg-amber-50/70 rounded-2xl border border-[#FFCE00] p-6 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-lg font-extrabold text-[#111827]">
                    {t('Chỉnh sửa lớp', 'Kurs bearbeiten')}: {editingClass.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingClass(null)}
                    className="text-xs font-bold text-zinc-600 hover:underline cursor-pointer"
                  >
                    {t('Đóng', 'Schließen')}
                  </button>
                </div>
                <form onSubmit={handleSaveClassEdit} className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Tên lớp *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.name}
                      onChange={(e) => setEditingClass({ ...editingClass, name: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Chương trình *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.courseTitle}
                      onChange={(e) => setEditingClass({ ...editingClass, courseTitle: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Lịch học *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.schedule}
                      onChange={(e) => setEditingClass({ ...editingClass, schedule: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Phòng học / Zoom *</label>
                    <input
                      type="text"
                      required
                      value={editingClass.location}
                      onChange={(e) => setEditingClass({ ...editingClass, location: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Hình thức / Trạng thái</label>
                    <select
                      value={editingClass.mode}
                      onChange={(e) => setEditingClass({ ...editingClass, mode: e.target.value })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm outline-none"
                    >
                      <option>Trực tiếp</option>
                      <option>Trực tuyến (Zoom)</option>
                      <option>Sắp diễn ra</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-zinc-700 mb-1">Sĩ số học viên *</label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      required
                      value={editingClass.studentCount}
                      onChange={(e) => setEditingClass({ ...editingClass, studentCount: Number(e.target.value) })}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-sm outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={savingClassEdit}
                    className="sm:col-span-2 rounded-xl bg-[#111827] hover:bg-zinc-800 text-[#FFCE00] font-bold py-2.5 text-sm transition cursor-pointer"
                  >
                    {savingClassEdit ? 'Đang lưu thay đổi...' : 'Lưu thay đổi lớp học'}
                  </button>
                </form>
              </div>
            )}

            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
              <h2 className="text-lg font-extrabold text-[#111827] mb-4">{t('Mở lớp học Tiếng Đức mới', 'Neuen Kurs eröffnen')}</h2>
              <form onSubmit={handleCreateClass} className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tên lớp *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: Tiếng Đức A1 Cấp tốc K26"
                    value={newClass.name}
                    onChange={(e) => setNewClass({ ...newClass, name: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Chương trình khóa học *</label>
                  <input
                    type="text"
                    required
                    placeholder="Chương trình khóa học"
                    value={newClass.courseTitle}
                    onChange={(e) => setNewClass({ ...newClass, courseTitle: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Lịch học *</label>
                  <input
                    type="text"
                    required
                    placeholder="Lịch học (VD: T2-T4-T6 19:00)"
                    value={newClass.schedule}
                    onChange={(e) => setNewClass({ ...newClass, schedule: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Phòng học / Zoom *</label>
                  <input
                    type="text"
                    required
                    placeholder="Phòng học / Zoom"
                    value={newClass.location}
                    onChange={(e) => setNewClass({ ...newClass, location: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Hình thức / Trạng thái</label>
                  <select
                    value={newClass.mode}
                    onChange={(e) => setNewClass({ ...newClass, mode: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2.5 text-sm bg-white outline-none"
                  >
                    <option>Trực tiếp</option>
                    <option>Trực tuyến (Zoom)</option>
                    <option>Sắp diễn ra</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Sĩ số học viên *</label>
                  <input
                    type="number"
                    min={0}
                    max={500}
                    required
                    value={newClass.studentCount}
                    onChange={(e) => setNewClass({ ...newClass, studentCount: Number(e.target.value) })}
                    className="w-full rounded-xl border border-zinc-300 px-3.5 py-2.5 text-sm outline-none focus:border-[#111827]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={creatingClass}
                  className="sm:col-span-2 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold py-2.5 text-sm transition cursor-pointer"
                >
                  {creatingClass ? 'Đang tạo lớp...' : '+ Thêm lớp học mới'}
                </button>
              </form>
            </div>
          </div>
        )}

        {tab === 'pronunciation' && (
          <div className="max-w-5xl mx-auto grid lg:grid-cols-3 gap-6 animate-de-fade">
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm h-fit">
              <h2 className="text-lg font-extrabold text-[#111827] mb-1 flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-[#DD0000]" />
                {editingPronId ? 'Chỉnh sửa câu luyện phát âm' : 'Soạn câu luyện phát âm (de-DE)'}
              </h2>
              <p className="text-xs text-zinc-500 mb-4">
                Giáo viên có thể thêm, sửa, xóa câu mẫu; dữ liệu đồng bộ ngay sang phòng Luyện phát âm AI của Học viên.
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

              {loadingPron ? (
                <p className="text-sm text-zinc-500 py-8 text-center">Đang tải danh sách câu luyện phát âm...</p>
              ) : (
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
              )}
            </div>
          </div>
        )}

        {tab === 'challenge30' && (
          <div className="max-w-5xl mx-auto">
            <ChallengeManager showToast={showToast} />
          </div>
        )}
      </main>
    </div>
  );
}
