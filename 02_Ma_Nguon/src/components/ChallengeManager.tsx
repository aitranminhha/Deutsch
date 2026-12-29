import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  MessageSquare,
  Pencil,
  Play,
  RefreshCw,
  Search,
  Snowflake,
  Volume2,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import type { ChallengePrompt, ChallengeSubmission } from '../types';

interface ChallengeManagerProps {
  showToast: (msg: string, type?: 'success' | 'warning') => void;
}

export function ChallengeManager({ showToast }: ChallengeManagerProps) {
  const [subTab, setSubTab] = useState<'submissions' | 'prompts'>('submissions');
  const [loading, setLoading] = useState(true);
  const [submissions, setSubmissions] = useState<ChallengeSubmission[]>([]);
  const [prompts, setPrompts] = useState<ChallengePrompt[]>([]);

  // Filters for submissions
  const [filterDay, setFilterDay] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'all' | 'unreviewed' | 'reviewed'>('all');
  const [filterStudent, setFilterStudent] = useState<string>('');

  // Feedback drafts
  const [feedbackDrafts, setFeedbackDrafts] = useState<Record<string, string>>({});
  const [savingFeedbackId, setSavingFeedbackId] = useState<string | null>(null);

  // Authenticated audio URLs
  const [audioUrls, setAudioUrls] = useState<Record<string, string>>({});
  const [loadingAudioId, setLoadingAudioId] = useState<string | null>(null);
  const audioUrlsRef = useRef<Record<string, string>>({});
  audioUrlsRef.current = audioUrls;

  // Prompt editing
  const [editingPrompt, setEditingPrompt] = useState<ChallengePrompt | null>(null);
  const [savingPrompt, setSavingPrompt] = useState(false);

  useEffect(() => {
    return () => {
      Object.values(audioUrlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  const loadAll = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const [subRes, promptRes] = await Promise.all([
        fetch('/api/challenge/teacher/submissions', {
          headers: { Authorization: `Bearer ${token}` },
        }),
        fetch('/api/challenge/teacher/prompts', {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      if (subRes.ok) {
        const d = await subRes.json();
        setSubmissions(d.submissions || []);
      }
      if (promptRes.ok) {
        const d = await promptRes.json();
        setPrompts(d.prompts || []);
      }
    } catch {
      showToast('Không thể tải dữ liệu quản lý Thử thách 30 ngày.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleLoadAudio = async (subId: string) => {
    if (audioUrls[subId]) return;
    const user = auth.currentUser;
    if (!user) return;
    setLoadingAudioId(subId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/challenge/submissions/${encodeURIComponent(subId)}/audio`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast('Không thể tải bản ghi âm của học viên.', 'warning');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      setAudioUrls((prev) => ({ ...prev, [subId]: url }));
    } catch {
      showToast('Lỗi khi tải file âm thanh.', 'warning');
    } finally {
      setLoadingAudioId(null);
    }
  };

  const handleSaveFeedback = async (subId: string) => {
    const sub = submissions.find((s) => s.id === subId);
    const text = (feedbackDrafts[subId] ?? sub?.teacher_feedback ?? '').trim();
    if (!text) {
      showToast('Vui lòng nhập nội dung góp ý trước khi lưu.', 'warning');
      return;
    }
    const user = auth.currentUser;
    if (!user) return;
    setSavingFeedbackId(subId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/challenge/teacher/submissions/${encodeURIComponent(subId)}/feedback`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ teacher_feedback: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể lưu góp ý.', 'warning');
        return;
      }
      setSubmissions((prev) => prev.map((s) => (s.id === subId ? data : s)));
      showToast('Đã lưu góp ý cho học viên!');
    } catch {
      showToast('Lỗi kết nối khi lưu góp ý.', 'warning');
    } finally {
      setSavingFeedbackId(null);
    }
  };

  const handleSavePrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPrompt || savingPrompt) return;
    const user = auth.currentUser;
    if (!user) return;
    setSavingPrompt(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/challenge/teacher/prompts/${editingPrompt.day_number}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(editingPrompt),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || 'Không thể cập nhật đề bài.', 'warning');
        return;
      }
      setPrompts((prev) =>
        prev
          .map((p) => (p.day_number === editingPrompt.day_number ? data : p))
          .sort((a, b) => a.day_number - b.day_number)
      );
      setEditingPrompt(null);
      showToast(`Đã cập nhật đề bài Ngày ${data.day_number}!`);
    } catch {
      showToast('Lỗi kết nối khi cập nhật đề bài.', 'warning');
    } finally {
      setSavingPrompt(false);
    }
  };

  const handlePreviewDe = (text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'de-DE';
    utter.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
    if (deVoice) utter.voice = deVoice;
    window.speechSynthesis.speak(utter);
  };

  const filteredSubmissions = useMemo(() => {
    return submissions.filter((s) => {
      if (filterDay !== 'ALL' && Number(s.day_number) !== Number(filterDay)) return false;
      const hasFeedback = Boolean(s.teacher_feedback && s.teacher_feedback.trim());
      if (filterStatus === 'unreviewed' && (hasFeedback || s.status === 'FROZEN')) return false;
      if (filterStatus === 'reviewed' && !hasFeedback) return false;
      if (
        filterStudent.trim() &&
        !(s.student_name || '').toLowerCase().includes(filterStudent.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [submissions, filterDay, filterStatus, filterStudent]);

  return (
    <div className="space-y-5 animate-de-fade">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-[#111827] flex items-center gap-2">
            <Flame className="h-5 w-5 text-orange-500 fill-orange-500" />
            Quản lý Thử thách nói tiếng Đức 30 ngày
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Nghe bài ghi âm riêng tư của học viên, gửi góp ý và tùy chỉnh bộ đề 30 ngày.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('submissions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === 'submissions'
                ? 'bg-[#111827] text-[#FFCE00]'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:border-[#111827]'
            }`}
          >
            Bài nộp học viên ({submissions.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('prompts')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              subTab === 'prompts'
                ? 'bg-[#111827] text-[#FFCE00]'
                : 'bg-white border border-zinc-200 text-zinc-600 hover:border-[#111827]'
            }`}
          >
            Đề bài 30 ngày ({prompts.length})
          </button>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="inline-flex items-center gap-1 rounded-xl bg-white border border-zinc-200 px-3 py-2 text-xs font-bold text-zinc-700 hover:border-zinc-300 cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} /> Làm mới
          </button>
        </div>
      </div>

      {subTab === 'submissions' ? (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm grid sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">Lọc theo ngày (1–30)</label>
              <select
                aria-label="Lọc theo ngày thử thách"
                value={filterDay}
                onChange={(e) => setFilterDay(e.target.value)}
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold bg-white outline-none"
              >
                <option value="ALL">Tất cả các ngày</option>
                {Array.from({ length: 30 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={String(d)}>
                    Ngày {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">Trạng thái góp ý</label>
              <select
                aria-label="Lọc theo trạng thái góp ý"
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value as typeof filterStatus)}
                className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold bg-white outline-none"
              >
                <option value="all">Tất cả</option>
                <option value="unreviewed">Chưa góp ý</option>
                <option value="reviewed">Đã góp ý</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-zinc-600 mb-1">Tìm theo học viên</label>
              <div className="relative">
                <Search className="h-3.5 w-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Nhập tên học viên..."
                  value={filterStudent}
                  onChange={(e) => setFilterStudent(e.target.value)}
                  className="w-full rounded-xl border border-zinc-300 pl-8 pr-3 py-2 text-xs outline-none"
                />
              </div>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
              Đang tải bài nộp...
            </div>
          ) : filteredSubmissions.length === 0 ? (
            <div className="bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
              Không có bài nộp nào phù hợp với bộ lọc.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredSubmissions.map((sub) => {
                const draftText = feedbackDrafts[sub.id] ?? sub.teacher_feedback ?? '';
                const hasFeedback = Boolean(sub.teacher_feedback && sub.teacher_feedback.trim());
                return (
                  <div key={sub.id} className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-xs font-black">
                          Ngày {sub.day_number}
                        </span>
                        <span className="font-extrabold text-sm text-zinc-900">
                          {sub.student_name || 'Học viên Deutsch'}
                        </span>
                        <span className="text-xs text-zinc-500">• {sub.submission_date}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {sub.status === 'FROZEN' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-700 px-2.5 py-0.5 text-xs font-bold">
                            <Snowflake className="h-3.5 w-3.5" /> Vé đóng băng
                          </span>
                        ) : (
                          <>
                            <span className="rounded-full bg-zinc-100 text-zinc-700 px-2.5 py-0.5 text-xs font-bold">
                              {sub.duration_seconds}s
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                hasFeedback
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {hasFeedback ? (
                                <>
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Đã góp ý
                                </>
                              ) : (
                                <>
                                  <MessageSquare className="h-3.5 w-3.5" /> Chưa góp ý
                                </>
                              )}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {sub.status === 'SUBMITTED' && (
                      <div className="space-y-3">
                        <div>
                          {audioUrls[sub.id] ? (
                            <audio controls playsInline src={audioUrls[sub.id]} className="w-full h-10" />
                          ) : (
                            <button
                              type="button"
                              disabled={loadingAudioId === sub.id}
                              onClick={() => void handleLoadAudio(sub.id)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 px-3.5 py-2 text-xs font-bold text-[#111827] cursor-pointer"
                            >
                              <Play className="h-3.5 w-3.5 text-[#DD0000]" />
                              {loadingAudioId === sub.id ? 'Đang tải audio...' : 'Nghe bài nói của học viên'}
                            </button>
                          )}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-2">
                          <textarea
                            rows={2}
                            placeholder="Nhập góp ý chi tiết về phát âm (ä, ö, ü, ß), ngữ điệu, từ vựng..."
                            value={draftText}
                            onChange={(e) =>
                              setFeedbackDrafts((prev) => ({ ...prev, [sub.id]: e.target.value }))
                            }
                            className="flex-1 rounded-xl border border-zinc-300 px-3.5 py-2 text-xs sm:text-sm outline-none focus:border-[#111827]"
                          />
                          <button
                            type="button"
                            disabled={savingFeedbackId === sub.id}
                            onClick={() => void handleSaveFeedback(sub.id)}
                            className="rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 text-white font-bold px-4 py-2.5 text-xs sm:text-sm shrink-0 cursor-pointer"
                          >
                            {savingFeedbackId === sub.id ? 'Đang lưu...' : 'Lưu góp ý'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Sub-tab 2: 30-day Prompts Manager */
        <div className="grid lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-2xl border border-zinc-200 p-5 shadow-sm h-fit">
            <h3 className="text-base font-extrabold text-[#111827] mb-3">
              {editingPrompt ? `Chỉnh sửa Đề bài Ngày ${editingPrompt.day_number}` : 'Chọn một ngày để chỉnh sửa'}
            </h3>
            {editingPrompt ? (
              <form onSubmit={handleSavePrompt} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Tiêu đề (Tiếng Việt) *</label>
                  <input
                    type="text"
                    required
                    value={editingPrompt.title_vi}
                    onChange={(e) => setEditingPrompt({ ...editingPrompt, title_vi: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Đề bài / Gợi ý cảm xúc *</label>
                  <textarea
                    rows={3}
                    required
                    value={editingPrompt.prompt_vi}
                    onChange={(e) => setEditingPrompt({ ...editingPrompt, prompt_vi: e.target.value })}
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Mẫu câu tiếng Đức *</label>
                  <textarea
                    rows={2}
                    required
                    value={editingPrompt.sample_sentence_de}
                    onChange={(e) =>
                      setEditingPrompt({ ...editingPrompt, sample_sentence_de: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Nghĩa tiếng Việt</label>
                  <input
                    type="text"
                    value={editingPrompt.sample_meaning_vi}
                    onChange={(e) =>
                      setEditingPrompt({ ...editingPrompt, sample_meaning_vi: e.target.value })
                    }
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-zinc-700 mb-1">Thời lượng yêu cầu (giây)</label>
                  <input
                    type="number"
                    min={15}
                    max={300}
                    required
                    value={editingPrompt.required_seconds}
                    onChange={(e) =>
                      setEditingPrompt({ ...editingPrompt, required_seconds: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-zinc-300 px-3 py-2 text-sm outline-none"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={savingPrompt}
                    className="flex-1 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold py-2.5 text-xs cursor-pointer"
                  >
                    {savingPrompt ? 'Đang lưu...' : 'Lưu đề bài'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPrompt(null)}
                    className="rounded-xl border border-zinc-300 px-3 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                </div>
              </form>
            ) : (
              <p className="text-xs text-zinc-500 leading-relaxed">
                Nhấn nút <strong>Sửa</strong> ở bất kỳ ngày nào bên cạnh (Ngày 1–30) để cập nhật tiêu đề, đề bài, câu mẫu tiếng Đức hoặc thời lượng yêu cầu.
              </p>
            )}
          </div>

          <div className="lg:col-span-2 space-y-2.5">
            {prompts.map((p) => (
              <div
                key={p.day_number}
                className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm flex flex-wrap items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className="rounded-full bg-[#111827] text-[#FFCE00] px-2.5 py-0.5 text-[11px] font-black">
                      Ngày {p.day_number}
                    </span>
                    <span className="rounded-full bg-orange-50 text-orange-700 border border-orange-200 px-2 py-0.5 text-[11px] font-bold">
                      {p.required_seconds} giây
                    </span>
                  </div>
                  <p className="font-bold text-sm text-zinc-900">{p.title_vi}</p>
                  <p className="text-xs text-zinc-600 mt-0.5">{p.prompt_vi}</p>
                  <p className="text-xs font-semibold text-[#111827] mt-1">
                    DE: “{p.sample_sentence_de}”
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handlePreviewDe(p.sample_sentence_de)}
                    className="text-xs font-bold text-zinc-700 hover:text-[#DD0000] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" /> Nghe
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingPrompt(p)}
                    className="text-xs font-bold text-[#111827] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" /> Sửa
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
