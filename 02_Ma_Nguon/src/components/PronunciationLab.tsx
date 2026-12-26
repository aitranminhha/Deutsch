import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, History, Mic, Sparkles, Square, Volume2 } from 'lucide-react';
import { auth } from '../lib/firebase';
import { scorePronunciation } from '../lib/pronunciationScore';
import { useLanguage } from '../lib/i18n';
import type { PronunciationAttempt, PronunciationSentence, PronunciationWordResult } from '../types';

interface PronunciationLabProps {
  showToast: (msg: string, type?: 'success' | 'warning') => void;
  onProgressUpdated?: (streakDays: number, courseProgress: number) => void;
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  [index: number]: SpeechRecognitionAlternativeLike;
  length: number;
  isFinal?: boolean;
}

interface SpeechRecognitionEventLike {
  resultIndex?: number;
  results: {
    [index: number]: SpeechRecognitionResultLike;
    length: number;
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const LEVELS = ['Tất cả', 'A1–A2 Cơ bản', 'B1 Trung cấp', 'B2 Nâng cao'] as const;

export function PronunciationLab({ showToast, onProgressUpdated }: PronunciationLabProps) {
  const { t } = useLanguage();
  const [sentences, setSentences] = useState<PronunciationSentence[]>([]);
  const [attempts, setAttempts] = useState<PronunciationAttempt[]>([]);
  const [selectedLevel, setSelectedLevel] = useState<string>('Tất cả');
  const [activeSentenceId, setActiveSentenceId] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [saving, setSaving] = useState(false);
  const [micWarning, setMicWarning] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<{
    transcript: string;
    accuracy: number;
    score: number;
    words: PronunciationWordResult[];
  } | null>(null);

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const finalSegmentsRef = useRef<string[]>([]);
  const latestInterimRef = useRef<string>('');
  const bestConfidenceRef = useRef<number>(0);
  const submittedForSessionRef = useRef<boolean>(false);

  const speechSupported =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as Record<string, unknown>).SpeechRecognition ||
        (window as unknown as Record<string, unknown>).webkitSpeechRecognition
    );

  const loadData = useCallback(async () => {
    const user = auth.currentUser;
    if (!user) return;
    setLoading(true);
    try {
      const token = await user.getIdToken();
      const [sentRes, attRes] = await Promise.all([
        fetch('/api/pronunciation/sentences', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/pronunciation/attempts', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (sentRes.ok) {
        const data = await sentRes.json();
        const list: PronunciationSentence[] = data.sentences || [];
        setSentences(list);
        if (list.length > 0) {
          setActiveSentenceId((prev) => prev || list[0].id);
        }
      }
      if (attRes.ok) {
        const data = await attRes.json();
        setAttempts(data.attempts || []);
      }
    } catch {
      showToast('Không thể tải dữ liệu luyện phát âm tiếng Đức.', 'warning');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void loadData();
    return () => {
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, [loadData]);

  const filteredSentences =
    selectedLevel === 'Tất cả' ? sentences : sentences.filter((s) => s.level === selectedLevel);
  const activeSentence =
    filteredSentences.find((s) => s.id === activeSentenceId) || filteredSentences[0] || sentences[0] || null;

  const handleSpeakSample = () => {
    if (!activeSentence || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      showToast(t('Trình duyệt không hỗ trợ phát giọng mẫu.', 'Sprachausgabe wird nicht unterstützt.'), 'warning');
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(activeSentence.text);
    utter.lang = 'de-DE';
    utter.rate = 0.88;
    const voices = window.speechSynthesis.getVoices();
    const deVoice = voices.find((v) => v.lang.toLowerCase().startsWith('de'));
    if (deVoice) utter.voice = deVoice;
    window.speechSynthesis.speak(utter);
  };

  const finalizeAndScore = useCallback(
    async (sentence: PronunciationSentence) => {
      if (submittedForSessionRef.current) return;
      submittedForSessionRef.current = true;
      if (silenceTimerRef.current) {
        window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      const combined = [...finalSegmentsRef.current, latestInterimRef.current]
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim();

      setListening(false);

      if (!combined) {
        setMicWarning(
          t(
            'Chưa thu được giọng nói tiếng Đức từ micro. Thầy/bạn vui lòng kiểm tra lại micro (hoặc tăng âm lượng micro) rồi bấm Đọc & Chấm điểm lại nhé.',
            'Es wurde keine deutsche Sprache erkannt. Bitte prüfen Sie Ihr Mikrofon und versuchen Sie es erneut.'
          )
        );
        return;
      }

      const conf = bestConfidenceRef.current > 0 ? bestConfidenceRef.current : 0.8;
      const preview = scorePronunciation(sentence.text, combined, conf);
      setLastResult({
        transcript: combined,
        accuracy: preview.accuracy,
        score: preview.score,
        words: preview.words,
      });

      const user = auth.currentUser;
      if (!user) return;
      setSaving(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/pronunciation/attempts', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            sentenceId: sentence.id,
            transcript: combined,
            confidence: conf,
          }),
        });
        const data = await res.json();
        if (res.ok && data.attempt) {
          setLastResult({
            transcript: data.attempt.transcript,
            accuracy: data.attempt.accuracy,
            score: data.attempt.score,
            words: data.words || preview.words,
          });
          setAttempts((prev) => [data.attempt, ...prev].slice(0, 20));
          if (typeof data.streakDays === 'number' && typeof data.courseProgress === 'number') {
            onProgressUpdated?.(data.streakDays, data.courseProgress);
          }
          showToast(t(`Điểm phát âm AI (de-DE): ${data.attempt.score}/100!`, `KI-Aussprache-Punkte: ${data.attempt.score}/100!`));
        }
      } catch {
        showToast(t('Đã chấm điểm nhưng chưa lưu được lịch sử.', 'Bewertet, aber Verlauf konnte nicht gespeichert werden.'), 'warning');
      } finally {
        setSaving(false);
      }
    },
    [onProgressUpdated, showToast, t]
  );

  const stopListeningAndScore = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    if (activeSentence) {
      void finalizeAndScore(activeSentence);
    } else {
      setListening(false);
    }
  };

  const handlePracticeSpeech = async () => {
    if (!activeSentence || listening || saving) return;
    const win = window as unknown as Record<string, new () => SpeechRecognitionLike>;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      showToast(
        t(
          'Vui lòng dùng trình duyệt Chrome hoặc Edge trên máy tính/Android để chấm phát âm AI tiếng Đức.',
          'Bitte nutzen Sie Google Chrome oder Microsoft Edge für die KI-Aussprachebewertung.'
        ),
        'warning'
      );
      return;
    }

    setMicWarning(null);
    setLastResult(null);
    setLiveTranscript('');
    finalSegmentsRef.current = [];
    latestInterimRef.current = '';
    bestConfidenceRef.current = 0;
    submittedForSessionRef.current = false;

    // Warm up microphone permission first so SpeechRecognition doesn't silently return empty
    if (navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        stream.getTracks().forEach((tr) => tr.stop());
      } catch {
        setMicWarning(
          t(
            'Trình duyệt chưa được cấp quyền Micro. Vui lòng bấm cho phép Micro trên thanh địa chỉ.',
            'Mikrofonzugriff verweigert. Bitte erlauben Sie das Mikrofon in der Adressleiste.'
          )
        );
        return;
      }
    }

    const recognition = new SpeechRec();
    recognition.lang = 'de-DE';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;
    recognitionRef.current = recognition;

    const currentSentence = activeSentence;
    setListening(true);

    recognition.onresult = (event) => {
      const finals: string[] = [];
      let interim = '';

      for (let i = 0; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (!res || res.length === 0) continue;

        let bestAlt = res[0];
        let bestScore = scorePronunciation(currentSentence.text, bestAlt.transcript, bestAlt.confidence).score;
        for (let k = 1; k < res.length; k += 1) {
          const alt = res[k];
          const s = scorePronunciation(currentSentence.text, alt.transcript, alt.confidence).score;
          if (s > bestScore) {
            bestAlt = alt;
            bestScore = s;
          }
        }

        const text = (bestAlt.transcript || '').trim();
        if (!text) continue;

        if (res.isFinal) {
          finals.push(text);
          if (bestAlt.confidence > bestConfidenceRef.current) {
            bestConfidenceRef.current = bestAlt.confidence;
          }
        } else {
          interim = interim ? `${interim} ${text}` : text;
        }
      }

      finalSegmentsRef.current = finals;
      latestInterimRef.current = interim;

      const displayNow = [...finals, interim].join(' ').replace(/\s+/g, ' ').trim();
      setLiveTranscript(displayNow);

      // Auto-finalize ~1.6s after the speaker finishes speaking a non-empty German phrase
      if (displayNow) {
        if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = window.setTimeout(() => {
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          void finalizeAndScore(currentSentence);
        }, 1600);
      }
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'aborted') return;
      if (silenceTimerRef.current) window.clearTimeout(silenceTimerRef.current);
      setListening(false);
      submittedForSessionRef.current = true;
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setMicWarning(t('Trình duyệt chưa cấp quyền Micro. Vui lòng bật quyền Micro cho trang web.', 'Mikrofonzugriff wurde blockiert.'));
      } else if (ev.error === 'network') {
        setMicWarning(t('Kết nối nhận diện giọng nói của trình duyệt tạm gián đoạn. Vui lòng thử lại.', 'Netzwerkfehler bei der Spracherkennung.'));
      } else {
        setMicWarning(t('Chưa nghe rõ giọng đọc tiếng Đức từ micro. Vui lòng nói rõ hơn và thử lại.', 'Sprache nicht klar erkannt. Bitte lauter sprechen und erneut versuchen.'));
      }
    };

    recognition.onend = () => {
      if (!submittedForSessionRef.current) {
        void finalizeAndScore(currentSentence);
      }
    };

    try {
      recognition.start();
    } catch {
      setListening(false);
      setMicWarning(t('Không thể khởi động micro lúc này. Vui lòng tải lại trang và thử lại.', 'Mikrofon konnte nicht gestartet werden.'));
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-zinc-200 p-8 text-center text-sm text-zinc-500">
        {t('Đang tải phòng luyện phát âm AI Tiếng Đức (de-DE)...', 'KI-Aussprachestudio Deutsch (de-DE) wird geladen...')}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 animate-de-fade">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#111827] flex items-center gap-2">
            <Sparkles className="h-6 w-6 text-[#DD0000]" /> {t('Luyện phát âm AI Tiếng Đức (de-DE)', 'KI-Aussprachetraining Deutsch (de-DE)')}
          </h1>
          <p className="text-sm text-zinc-500 mt-0.5">
            {t(
              'Nghe giọng chuẩn bản xứ Đức (ä, ö, ü, ß), đọc lại và nhận điểm từng từ ngay lập tức.',
              'Hören Sie hochdeutsche Beispielsätze (ä, ö, ü, ß), sprechen Sie nach und erhalten Sie sofortiges Wort-Feedback.'
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {LEVELS.map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => setSelectedLevel(lvl)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition cursor-pointer ${
                selectedLevel === lvl
                  ? 'bg-[#111827] text-[#FFCE00]'
                  : 'bg-white text-zinc-600 border border-zinc-200 hover:border-[#111827]'
              }`}
            >
              {lvl === 'Tất cả' ? t('Tất cả', 'Alle') : lvl}
            </button>
          ))}
        </div>
      </div>

      {!speechSupported && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
          {t(
            'Trình duyệt hiện tại chưa hỗ trợ chấm phát âm trực tiếp. Vui lòng mở bằng Google Chrome hoặc Microsoft Edge trên máy tính / Android để sử dụng đầy đủ tính năng này.',
            'Ihr Browser unterstützt keine direkte Spracherkennung. Bitte nutzen Sie Google Chrome oder Microsoft Edge.'
          )}
        </div>
      )}

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left: Sentence List */}
        <div className="bg-white rounded-2xl border border-zinc-200 p-4 shadow-sm space-y-2 max-h-[540px] overflow-y-auto">
          <h2 className="text-xs font-bold uppercase text-zinc-500 px-2 pb-1">
            {t('Chọn câu luyện tập (12 câu chuẩn Đức)', 'Übungssatz wählen (12 Sätze)')}
          </h2>
          {filteredSentences.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => {
                setActiveSentenceId(s.id);
                setLastResult(null);
                setMicWarning(null);
                setLiveTranscript('');
              }}
              className={`w-full text-left p-3 rounded-xl border transition cursor-pointer ${
                activeSentence?.id === s.id
                  ? 'bg-red-50/70 border-[#DD0000]'
                  : 'bg-zinc-50/60 border-zinc-200 hover:border-zinc-300'
              }`}
            >
              <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#111827] text-[#FFCE00] mb-1">
                {s.level}
              </span>
              <p className="text-sm font-semibold text-zinc-900 leading-snug">{s.text}</p>
            </button>
          ))}
        </div>

        {/* Right: Practice Card + History */}
        <div className="lg:col-span-2 space-y-6">
          {activeSentence && (
            <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm space-y-5">
              <div className="flex items-center justify-between">
                <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                  {t('Cấp độ', 'Niveau')}: {activeSentence.level}
                </span>
                <span className="text-xs font-semibold text-zinc-500">Hochdeutsch (de-DE)</span>
              </div>

              <div className="bg-zinc-50 rounded-2xl p-5 border border-zinc-200 space-y-2">
                <p className="text-xl sm:text-2xl font-extrabold text-[#111827] leading-relaxed">
                  {lastResult
                    ? lastResult.words.map((w, idx) => (
                        <span
                          key={idx}
                          className={`inline-block mr-2 px-1.5 py-0.5 rounded-lg ${
                            w.correct ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {w.word}
                        </span>
                      ))
                    : activeSentence.text}
                </p>
                <p className="text-sm text-zinc-600">{activeSentence.meaning}</p>
                <p className="text-xs text-[#B91C1C] font-medium pt-1">
                  {t('Mẹo phát âm', 'Aussprache-Tipp')}: {activeSentence.tip}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={handleSpeakSample}
                  className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 font-bold px-4 py-2.5 text-sm transition cursor-pointer"
                >
                  <Volume2 className="h-4 w-4 text-[#DD0000]" /> {t('Nghe mẫu (de-DE)', 'Anhören (de-DE)')}
                </button>
                {!listening ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handlePracticeSpeech()}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] disabled:opacity-60 font-bold px-5 py-2.5 text-sm text-white transition cursor-pointer shadow-sm"
                  >
                    <Mic className="h-4 w-4 text-[#FFCE00]" />
                    {saving ? t('Đang chấm điểm...', 'Wird bewertet...') : t('Đọc & Chấm điểm AI', 'Sprechen & KI-Check')}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopListeningAndScore}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#111827] hover:bg-zinc-800 font-bold px-5 py-2.5 text-sm text-[#FFCE00] transition animate-pulse cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    {t('Dừng & Chấm điểm', 'Stoppen & Bewerten')}
                  </button>
                )}
              </div>

              {listening && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-[#111827]">
                  <p className="font-bold text-xs uppercase tracking-wider text-[#B45309] mb-1">
                    {t(
                      'Đang lắng nghe tiếng Đức (de-DE)... (tự chấm khi bạn đọc xong)',
                      'Hört Deutsch (de-DE) zu... (automatische Bewertung nach dem Sprechen)'
                    )}
                  </p>
                  <p className="italic text-zinc-700">
                    {liveTranscript
                      ? `„${liveTranscript}“`
                      : t('Hãy đọc to, rõ câu tiếng Đức ở trên...', 'Bitte sprechen Sie den deutschen Satz laut und deutlich...')}
                  </p>
                </div>
              )}

              {micWarning && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-sm text-amber-900 font-medium">
                  {micWarning}
                </div>
              )}

              {lastResult && (
                <div className="rounded-2xl border border-amber-300 bg-amber-50/60 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-zinc-900 flex items-center gap-1.5">
                      <Award className="h-5 w-5 text-[#DD0000]" />
                      {t('Kết quả chấm phát âm Tiếng Đức', 'Ergebnis der Aussprachebewertung')}
                    </span>
                    <span className="text-2xl font-extrabold text-[#111827]">{lastResult.score} / 100</span>
                  </div>
                  <p className="text-xs text-zinc-600">
                    {t('Độ chính xác từng từ', 'Wortgenauigkeit')}: <strong>{lastResult.accuracy}%</strong> •{' '}
                    {t('AI nghe được', 'KI erkannt')}: <span className="italic">„{lastResult.transcript}“</span>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Recent Attempts */}
          <div className="bg-white rounded-2xl border border-zinc-200 p-6 shadow-sm">
            <h3 className="font-bold text-zinc-900 flex items-center gap-2 mb-4">
              <History className="h-4 w-4 text-[#DD0000]" /> {t('Lịch sử luyện phát âm gần đây', 'Letzte Ausspracheübungen')}
            </h3>
            {attempts.length === 0 ? (
              <p className="text-sm text-zinc-400">
                {t('Bạn chưa có lượt luyện nào. Hãy bấm “Đọc & Chấm điểm AI”!', 'Noch keine Versuche. Klicken Sie auf „Sprechen & KI-Check“!')}
              </p>
            ) : (
              <div className="space-y-2.5">
                {attempts.slice(0, 6).map((a) => (
                  <div
                    key={a.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-zinc-50 border border-zinc-200 px-4 py-2.5 text-sm"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-zinc-800 truncate">{a.sentence}</p>
                      <p className="text-xs text-zinc-500 truncate">
                        {t('Bạn đọc', 'Gesprochen')}: „{a.transcript}“
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-full bg-[#111827] text-[#FFCE00] text-xs font-extrabold shrink-0">
                      {a.score}/100 ({a.accuracy}%)
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
