import { useEffect, useRef, useState } from 'react';
import { Mic, RotateCcw, Square, Volume2 } from 'lucide-react';
import { useLanguage } from '../lib/i18n';

export interface RecordedAudioPayload {
  base64: string;
  mime: string;
  durationSec: number;
}

interface SpeakingRecorderProps {
  highlighted?: boolean;
  onAudioChange: (payload: RecordedAudioPayload | null) => void;
}

const MAX_SECONDS = 120;

export function SpeakingRecorder({ highlighted = false, onAudioChange }: SpeakingRecorderProps) {
  const { t } = useLanguage();
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [durationSec, setDurationSec] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);

  const cleanupMedia = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tTrack) => tTrack.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cleanupMedia();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const startRecording = async () => {
    setErrorMsg(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMsg(
        t(
          'Trình duyệt hiện tại chưa hỗ trợ ghi âm. Vui lòng dùng Chrome hoặc Edge.',
          'Ihr Browser unterstützt keine Audioaufnahme. Bitte verwenden Sie Chrome oder Edge.'
        )
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'];
      const mimeType = preferredTypes.find((mt) => MediaRecorder.isTypeSupported(mt)) || '';
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 32000 })
        : new MediaRecorder(stream, { audioBitsPerSecond: 32000 });

      chunksRef.current = [];
      secondsRef.current = 0;
      setSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        cleanupMedia();
        setRecording(false);
        const finalMime = recorder.mimeType || mimeType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const dur = Math.max(1, secondsRef.current);

        if (blob.size > 650000) {
          setErrorMsg(
            t(
              'Bản ghi âm hơi lớn. Thầy/bạn vui lòng ghi ngắn gọn hơn (tối đa 2 phút).',
              'Die Aufnahme ist zu groß. Bitte maximal 2 Minuten aufnehmen.'
            )
          );
          onAudioChange(null);
          return;
        }

        const reader = new FileReader();
        reader.onloadend = () => {
          const result = String(reader.result || '');
          const base64 = result.includes(',') ? result.split(',')[1] : '';
          if (!base64) {
            setErrorMsg(t('Không thể xử lý tệp ghi âm. Vui lòng thử lại.', 'Aufnahme konnte nicht verarbeitet werden.'));
            return;
          }
          if (previewUrl) URL.revokeObjectURL(previewUrl);
          setPreviewUrl(URL.createObjectURL(blob));
          setDurationSec(dur);
          onAudioChange({
            base64,
            mime: finalMime.split(';')[0] || 'audio/webm',
            durationSec: dur,
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(250);
      setRecording(true);

      timerRef.current = window.setInterval(() => {
        secondsRef.current += 1;
        setSeconds(secondsRef.current);
        if (secondsRef.current >= MAX_SECONDS) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      cleanupMedia();
      setRecording(false);
      setErrorMsg(
        t(
          'Không thể truy cập micro. Vui lòng cấp quyền micro trên trình duyệt.',
          'Kein Mikrofonzugriff. Bitte erlauben Sie das Mikrofon im Browser.'
        )
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const resetRecording = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setDurationSec(0);
    setSeconds(0);
    setErrorMsg(null);
    onAudioChange(null);
  };

  const formatSec = (s: number) => {
    const m = Math.floor(s / 60).toString().padStart(2, '0');
    const r = (s % 60).toString().padStart(2, '0');
    return `${m}:${r}`;
  };

  return (
    <div
      className={`rounded-xl border p-4 space-y-3 ${
        highlighted ? 'bg-amber-50/70 border-[#F59E0B]/60' : 'bg-zinc-50 border-zinc-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-zinc-900 flex items-center gap-1.5">
            <Volume2 className="h-4 w-4 text-[#DD0000]" />
            {t(
              `Ghi âm Sprechen tiếng Đức trực tiếp ${highlighted ? '(Khuyên dùng cho bài Nói)' : '(Tùy chọn)'}`,
              `Deutsch Sprechen direkt aufnehmen ${highlighted ? '(Empfohlen)' : '(Optional)'}`
            )}
          </p>
          <p className="text-[11px] text-zinc-500 mt-0.5">
            {t(
              'Tối đa 2 phút (02:00). Giáo viên sẽ nghe trực tiếp giọng nói tiếng Đức của bạn để chấm điểm.',
              'Maximal 2 Minuten (02:00). Ihre Lehrkraft hört Ihre Aufnahme direkt zur Bewertung an.'
            )}
          </p>
        </div>
        <span className="text-xs font-mono font-bold text-[#111827] bg-white px-2.5 py-1 rounded-lg border border-zinc-200">
          {recording
            ? `${t('Đang ghi', 'Aufnahme')} ${formatSec(seconds)} / 02:00`
            : previewUrl
            ? `${t('Đã ghi', 'Aufgenommen')} ${formatSec(durationSec)}`
            : '00:00 / 02:00'}
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs text-red-700 font-medium bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {errorMsg}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {!recording && !previewUrl && (
          <button
            type="button"
            onClick={() => void startRecording()}
            className="inline-flex items-center gap-2 rounded-xl bg-[#DD0000] hover:bg-[#DC2626] text-white font-bold px-4 py-2 text-xs transition cursor-pointer"
          >
            <Mic className="h-4 w-4" /> {t('Bắt đầu ghi âm', 'Aufnahme starten')}
          </button>
        )}

        {recording && (
          <button
            type="button"
            onClick={stopRecording}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111827] hover:bg-zinc-800 text-[#FFCE00] font-bold px-4 py-2 text-xs transition animate-pulse cursor-pointer"
          >
            <Square className="h-3.5 w-3.5 fill-current" /> {t('Dừng ghi âm', 'Aufnahme stoppen')}
          </button>
        )}

        {!recording && previewUrl && (
          <>
            <audio controls src={previewUrl} className="h-9 max-w-xs" />
            <button
              type="button"
              onClick={resetRecording}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-100 text-zinc-700 font-semibold px-3 py-2 text-xs transition cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {t('Ghi lại', 'Neu aufnehmen')}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
